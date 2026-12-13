import { makePrint, palette } from './print.js';

// Render the next spread without blocking pointer input or the active fold.
const font = new FontFace('Inter Tight', 'url("vendor/inter-tight.woff2")', { weight: '100 900' });
self.fonts.add(font);
const ready = font.load().catch(() => null);
self.onmessage = async ({ data }) => {
  const { index, title, width, image, body, colors, fold, previewWidth, draft } = data;
  await ready;
  Object.assign(palette, colors);
  // Reserve only the picture area. The real print replaces this draft once
  // its image has decoded, without changing the paper dimensions or type.
  const source = draft ? new OffscreenCanvas(16, 10) : image;
  const sheet = makePrint(index, title, width, source, body, fold);
  image?.close();
  // A smaller copy softens the passing print without applying a blur to the
  // entire viewport. Both resolutions use exactly the same lettering.
  let preview;
  if (previewWidth && width > previewWidth) {
    const small = new OffscreenCanvas(previewWidth * 6, Math.round(previewWidth * 1.3));
    const ctx = small.getContext('2d');
    ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(sheet, 0, 0, small.width, small.height);
    preview = small.transferToImageBitmap();
  }
  const bitmap = sheet.transferToImageBitmap();
  self.postMessage({ index, width, bitmap, fold, preview, draft, revision: data.revision }, preview ? [bitmap, preview] : [bitmap]);
};
