# kb-compressor

Compress a photo or signature to fit an **exact KB limit** (10 KB, 20 KB, 50 KB, 100 KB...) **entirely in the browser**. No upload, no server, no library.

Indian exam and government forms (SSC, RRB, IBPS, UPSC, NSDL PAN, Sarathi DL) reject photos that are even 1 KB over the limit. Most online compressors only let you pick a "quality %", so you guess again and again. This script searches for the highest quality that still fits under your limit.

## How it works
1. Scales the image to a sensible pixel budget for the target size.
2. Binary-searches JPEG quality with `canvas.toBlob()` until the file is just under the limit (1 KB safety margin, so a 20 KB target never goes above 19 KB).
3. If even the lowest quality is too big, it shrinks the pixel size and tries again.
4. Optional: sets the JPEG DPI in the JFIF header, and pads the file losslessly when a form also needs a **minimum** size (e.g. 10-20 KB).

## Usage
```html
<script src="kb-compressor.js"></script>
<script>
  const { blob, width, height, quality } = await compressToKB(file, 20);
  // with a range and DPI:
  await compressToKB(file, 50, { minKB: 20, dpi: 200 });
</script>
```
Open `index.html` for a tiny demo.

## Full tool
A full version with exam presets (photo + signature sizes), PAN, DPI, signature cleanup and JPG to PDF is free at **[toolskb.com](https://toolskb.com)**.

## License
MIT (c) 2026 Girish Kapale
