// Render the SVG cover once, with the same fonts and layout as the browser.
// The gallery still serves the original vector chart at every zoom level.
const { chromium } = require('playwright');
const fs = require('node:fs/promises');
const path = require('node:path');

async function buildCover() {
  const assets = path.resolve(__dirname, '../my-site/public/assets');
  const source = path.join(assets, 'autoResearch/figure-01.svg');
  const output = path.join(assets, 'thumbs/autoResearch/figure-01.webp');
  const svg = await fs.readFile(source, 'utf8');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    const preview = await page.evaluate(async (svg) => {
      const document = new DOMParser().parseFromString(svg, 'image/svg+xml');
      const { width, height } = document.documentElement.viewBox.baseVal;
      const image = new Image();
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      await image.decode();
      const canvas = window.document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = Math.round((canvas.width * height) / width);
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/webp', 0.96);
    }, svg);
    if (!preview.startsWith('data:image/webp;base64,')) throw Error('WebP rendering failed');
    await fs.mkdir(path.dirname(output), { recursive: true });
    await fs.writeFile(output, Buffer.from(preview.split(',')[1], 'base64'));
    console.log(output);
  } finally {
    await browser.close();
  }
}

buildCover().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
