import { makePrint, palette } from './print.js';

// Render the next spread without blocking pointer input or the active fold.
const font = new FontFace('Inter Tight', 'url("vendor/inter-tight.woff2")', { weight: '100 900' });
self.fonts.add(font);
const ready = font.load().catch(() => null);
self.onmessage = async ({ data }) => {
  const { index, title, width, image, body, colors, fold } = data;
  await ready;
  Object.assign(palette, colors);
  const sheet = makePrint(index, title, width, image, body, fold);
  image?.close();
  const bitmap = sheet.transferToImageBitmap();
  self.postMessage({ index, width, bitmap, fold }, [bitmap]);
};
