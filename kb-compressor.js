/**
 * kb-compressor.js - compress an image to fit an exact KB limit, fully in the browser.
 * No upload, no server. Used on https://toolskb.com
 * MIT License (c) 2026 Girish Kapale
 *
 * Usage:
 *   const out = await compressToKB(file, 20);            // JPG under 20 KB
 *   const out = await compressToKB(file, 50, {minKB: 20, dpi: 200});
 *   // out = { blob, width, height, quality }
 */
(function (root) {
  'use strict';

  const encode = (canvas, type, q) =>
    new Promise(res => canvas.toBlob(b => res(b), type, q));

  function drawScaled(img, w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.fillStyle = '#fff';            // JPG has no transparency: use a white background
    x.fillRect(0, 0, w, h);
    x.imageSmoothingQuality = 'high';
    x.drawImage(img, 0, 0, w, h);
    return c;
  }

  // Binary search for the highest JPEG quality whose output is <= maxBytes
  async function bestQuality(canvas, type, maxBytes) {
    let b = await encode(canvas, type, 0.95);
    if (b.size <= maxBytes) return { blob: b, quality: 0.95 };
    let lo = 0.05, hi = 0.95, got = null;
    for (let k = 0; k < 8; k++) {
      const m = (lo + hi) / 2;
      b = await encode(canvas, type, m);
      if (b.size <= maxBytes) { got = { blob: b, quality: m }; lo = m; } else hi = m;
      if (got && maxBytes - got.blob.size < maxBytes * 0.02) break; // close enough
    }
    return got;
  }

  // Set JFIF DPI and pad with a COM segment to reach a minimum size (pixels untouched)
  async function patchJpeg(blob, dpi, minBytes) {
    let u = new Uint8Array(await blob.arrayBuffer());
    const isJfif = u[2] === 0xFF && u[3] === 0xE0 && u[6] === 0x4A && u[7] === 0x46;
    if (dpi && isJfif) {
      u[13] = 1; u[14] = dpi >> 8; u[15] = dpi & 255; u[16] = dpi >> 8; u[17] = dpi & 255;
    }
    if (minBytes > u.length) {
      let need = minBytes - u.length + 200;
      const parts = [];
      while (need > 4) {
        const len = Math.min(65533, need - 2);
        const seg = new Uint8Array(len + 2);
        seg[0] = 0xFF; seg[1] = 0xFE; seg[2] = len >> 8; seg[3] = len & 255;
        seg.fill(32, 4);
        parts.push(seg); need -= seg.length;
      }
      const at = isJfif ? 4 + (u[4] << 8 | u[5]) : 2; // keep JFIF header right after SOI
      return new Blob([u.slice(0, at), ...parts, u.slice(at)], { type: 'image/jpeg' });
    }
    return new Blob([u], { type: 'image/jpeg' });
  }

  /**
   * @param {File|Blob} file   input image (JPG, PNG, WebP...)
   * @param {number} maxKB     upper limit in KB (1 KB = 1000 bytes here; a 1 KB safety margin is kept)
   * @param {object} [o]       { minKB, dpi, type: 'image/jpeg'|'image/webp' }
   */
  async function compressToKB(file, maxKB, o = {}) {
    const type = o.type || 'image/jpeg';
    const maxBytes = Math.round((maxKB > 2 ? maxKB - 1 : maxKB * 0.95) * 1000);
    const img = await createImageBitmap(file);

    // start near a sensible pixel budget (~0.11 bytes per pixel for photos)
    const capPx = Math.max(160 * 160, maxBytes / 0.11);
    let s = Math.min(1, Math.sqrt(capPx / (img.width * img.height)));
    let W = Math.max(1, Math.round(img.width * s)), H = Math.max(1, Math.round(img.height * s));

    for (let tries = 0; tries < 14; tries++) {
      const canvas = drawScaled(img, W, H);
      const r = await bestQuality(canvas, type, maxBytes);
      if (r) {
        let blob = r.blob;
        if (type === 'image/jpeg' && (o.dpi || (o.minKB && blob.size < o.minKB * 1000)))
          blob = await patchJpeg(blob, o.dpi, (o.minKB || 0) * 1000);
        return { blob, width: W, height: H, quality: r.quality };
      }
      // still too big at lowest quality: shrink pixels and retry
      W = Math.max(1, Math.round(W * 0.85)); H = Math.max(1, Math.round(H * 0.85));
    }
    throw new Error('Could not fit the image under ' + maxKB + ' KB');
  }

  root.compressToKB = compressToKB;
  if (typeof module !== 'undefined') module.exports = { compressToKB };
})(typeof window !== 'undefined' ? window : globalThis);
