// Artwork is type and vector geometry, in a 500 × 650 pt print space per fold.
const black = '#151517';
export const palette = {};
export function readPalette() {
  const style = getComputedStyle(document.documentElement);
  for (const name of ['ink', 'stock', 'cast', 'accent', 'deep', 'link', 'mono']) {
    palette[name] = style.getPropertyValue('--' + name).trim();
  }
}
if (typeof document !== 'undefined') readPalette();
let ink, rose, deep, mono;
const sans = '"Inter Tight", Arial, "Microsoft YaHei", sans-serif';
const { sin, cos, PI, abs, sqrt } = Math;
const series = [
  ['&', 'Creative coding', 'Aa', 'Inter Tight', 'Design'],
  ['V', 'Market data', 'ETH', 'Ethereum', 'Fingerprint'],
  ['ρ', 'Weekly factors', 'β', 'Factor model', 'Returns'],
  ['§', 'Jurisdictions', '84', 'Regulations', 'Globe'],
  ['T', 'Wuhan guide', 'AI', 'Itinerary', 'Travel'],
  ['S', 'Scent notes', '03', 'Fragrance', 'Diffusion'],
  ['M', 'Film index', '24', 'Frames / sec', 'Cinema'],
  ['J', 'Timetable', 'A+', 'Course plan', 'Semester'],
  ['Q', 'Panel data', 'FE', 'Fixed effects', 'Network'],
  ['Δ', 'Output', '21', 'Vehicle models', 'Forecast'],
  ['F', 'Episode ratings', '203', 'Episodes', 'Cinema'],
  ['7', 'Visual novel', '04', 'Endings', 'Harbor'],
  ['@', 'Contacts', 'Cc', 'Mail', 'Social'],
];
function type(ctx, text, x, y, size, weight = 600, color = ink, family = sans, width = 450) {
  ctx.font = weight + ' ' + size + 'px ' + family;
  ctx.fillStyle = color;
  ctx.fillText(text, x, y, width);
}
function line(ctx, x1, y1, x2, y2, width = 1.5, color = ink) {
  ctx.fillStyle = color;
  ctx.fillRect(x1, y1, x2 - x1 || width, y2 - y1 || width);
}
function circle(ctx, x, y, r, color) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

// The covers share a dot screen, each with its own silhouette in normalized coordinates.
function motif(issue, x, y) {
  const a = abs(x),
    b = abs(y);
  switch (series[issue][0]) {
    case 'V': {
      const r = Math.hypot(x * 1.1, y),
        theta = Math.atan2(y, x);
      return r < 0.97 && cos(r * 37 + 0.9 * sin(theta * 3)) > 0.02 && cos(theta + 0.65 + r * 3) < 0.88;
    }
    case 'ρ': {
      if (Math.max(a, b) >= 0.96) return 0;
      const j = (x + 0.96) / 0.24,
        k = (y + 0.96) / 0.24;
      return j % 1 < 0.9 && k % 1 < 0.9 ? 0.15 + 0.85 * sqrt(abs(matrix[Math.floor(j)][Math.floor(k)])) : 0;
    }
    case '§': {
      const r = Math.hypot(x, y);
      return r < 0.94 && (r > 0.85 || a < 0.05 || abs(Math.hypot(x * 1.9, y) - 0.9) < 0.07 ||
        b < 0.05 || abs(b - 0.46) < 0.05);
    }
    case 'T': {
      const r = Math.hypot(x, y + 0.29);
      return (r < 0.62 && r > 0.24) || (y > -0.06 && a < (0.94 - y) * 0.56);
    }
    case 'S':
      return (
        (y < -0.26 && Math.hypot(x, Math.min(y + 0.42, 0)) < 0.54) ||
        (y > -0.16 && y < 0.47 && (a < 0.105 || abs(a - 0.3) < 0.105)) ||
        (y > 0.56 && y < 0.92 && a < 0.54)
      );
    case 'M': {
      const u = 0.96 * x - 0.28 * y,
        v = 0.28 * x + 0.96 * y;
      const cutout = abs(v) > 0.39 && abs(v) < 0.52 && abs(u % 0.22) > 0.105;
      const play = u > -0.2 && abs(v) < (0.36 - u) * 0.62;
      return abs(u) < 0.84 && abs(v) < 0.61 && !cutout && !play;
    }
    case 'J': {
      const i = (x + 0.93) / 0.38,
        j = (y + 0.93) / 0.38;
      if (i < 0 || j < 0 || i > 5 || j > 5 || i % 1 > 0.86 || j % 1 > 0.86) return 0;
      return [0.16, 0.52, 1, 0.73, 0.36][(Math.floor(i) * 2 + Math.floor(j) ** 2) % 5];
    }
    case 'Q': {
      const u = abs((x - y) * 0.707),
        v = abs((x + y) * 0.707);
      return abs(Math.hypot(Math.max(abs(u - 0.51) - 0.12, 0), v) - 0.34) < 0.09 || (u < 0.35 && v < 0.085);
    }
    case 'Δ': {
      const trace = [
        274, 283, 272, 292, 283, 269, 257, 244, 226, 305, 304, 324, 289, 314, 327, 330, 332, 343, 325,
      ];
      const t = (x + 1) * 9,
        i = Math.min(17, Math.floor(t));
      const sample = trace[i] + (trace[i + 1] - trace[i]) * (t - i);
      return abs(y - (sample - 280) / 88) < 0.105;
    }
    case 'F': {
      const d = abs(y - 0.32 * sin(4 * x));
      return a < 0.96 && d < 0.42 && !(d > 0.22 && d < 0.35 && abs(x % 0.25) < 0.13);
    }
    case '7':
      return (
        (y > -0.32 && y < 0.58 && a < 0.19 + y * 0.16) ||
        (abs(y + 0.44) < 0.055 && a < 0.32) ||
        (abs(y + 0.68) < 0.105 && a < 0.15) ||
        (a > 0.27 && a < 0.9 && abs(y + 0.61 + 0.25 * a) < 0.045) ||
        abs(0.79 - y + 0.07 * sin(x * 11)) < 0.055
      );
    case '@':
      return a < 0.93 && b < 0.62 && (a > 0.82 || b > 0.52 || abs(y - 0.18 + 0.71 * a) < 0.07);
  }
}
function halftone(ctx, issue, color = ink) {
  // Sample an illuminated, rippled torus in oblique view. Radius controls ink coverage.
  for (let i = -23; i <= 23; i++) {
    for (let j = -23; j <= 23; j++) {
      const x = i / 22,
        y = j / 22;
      const u = 0.8 * x - 0.6 * y,
        v = (0.6 * x + 0.8 * y) * 1.32;
      const r = Math.hypot(u, v);
      const theta = Math.atan2(v, u);
      const d = (r - 0.63 + 0.09 * sin(3 * theta + issue)) / 0.345;
      const z = sqrt(Math.max(0, 1 - d * d));
      const shade = 0.56 + 0.33 * d * cos(theta - 1.16) + 0.16 * sin(theta) + 0.17 * z;
      const radius = issue
        ? 0.7 + 4.07 * motif(issue, i / 23, j / 23)
        : abs(d) < 1
          ? 1.1 + 4.6 * shade
          : 0.66;
      circle(ctx, 250 + 9.5 * i, 350 + 9.5 * j, radius, color);
    }
  }
}

export function drawIndexArt(canvas, issue) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.scale(canvas.width / 460, canvas.height / 460);
  ctx.translate(-20, -120);
  halftone(ctx, issue, getComputedStyle(canvas).color);
  ctx.restore();
}

function engrave(ctx, issue) {
  ctx.save();
  ctx.translate(250, 347);
  for (let i = 0; i < 86; i++) {
    const a = (i * PI) / 43;
    ctx.beginPath();
    for (let j = 0; j <= 200; j++) {
      const u = (j * PI) / 100;
      const r = 151 + 42 * cos(u * 3 + a) + 29 * cos(u * ((issue % 5) + 5) - a * 2);
      const x = r * cos(u),
        y = r * sin(u);
      if (j) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    }
    ctx.strokeStyle = ink;
    ctx.lineWidth = 1.26;
    ctx.stroke();
  }
  circle(ctx, 0, 0, 8, ink);
  ctx.restore();
}

function barcode(ctx, seed) {
  for (let i = 0; i < 120; i++) {
    const x = 26 + i * 3.74;
    line(ctx, x, 497, x, 556, 1 + 1.85 * (0.5 + 0.5 * cos(i * 51.92 + seed)));
  }
  type(
    ctx,
    '0  2  0  2  6      /      0  0  ' + String(seed + 1).padStart(2, '0'),
    26,
    582,
    18,
    600,
    ink,
    mono
  );
}

// Eight published factors, in the order of the CryptoFactor correlation screenshot.
const matrix = [
  [1, 0.11, 0.07, 0.03, -0.02, -0.01, 0.03, 0.08],
  [0.11, 1, 0.13, 0.15, 0.08, 0.05, 0.29, 0.13],
  [0.07, 0.13, 1, 0.84, 0.25, 0.21, 0.28, 0.43],
  [0.03, 0.15, 0.84, 1, 0.34, 0.14, 0.37, 0.37],
  [-0.02, 0.08, 0.25, 0.34, 1, 0.31, 0.15, 0.04],
  [-0.01, 0.05, 0.21, 0.14, 0.31, 1, 0.05, 0.05],
  [0.03, 0.29, 0.28, 0.37, 0.15, 0.05, 1, 0.17],
  [0.08, 0.13, 0.43, 0.37, 0.04, 0.05, 0.17, 1],
];
function matrixPrint(ctx) {
  type(ctx, 'Market', 24, 182, 100, 790);
  type(ctx, 'CryptoFactor   /   Correlation', 26, 221, 25, 600, ink, mono);
  const names = ['MKT', 'SMB', 'MOM', 'MOM3w', 'M007-G', 'M007-N', 'CANTOR', 'ST'];
  for (let i = 0; i < 8; i++) {
    type(ctx, names[i], 25, 293 + i * 38, 18, 700, ink, mono);
    type(ctx, String(i + 1), 126 + i * 45, 253, 16, 600, ink, mono);
    for (let j = 0; j < 8; j++) {
      const v = matrix[i][j];
      const x = 107 + 46 * j,
        y = 264 + 38 * i;
      ctx.fillStyle = v < 0 ? '#d2d2d4' : v === 1 ? deep : v > 0.6 ? rose : v > 0.23 ? '#ff84af' : '#ffaacf';
      ctx.fillRect(x, y, 44, 36);
      type(
        ctx,
        v === 1 ? '1' : v.toFixed(2).replace('0.', '.'),
        x + 4,
        y + 24,
        16,
        650,
        v === 1 ? '#fff' : black,
        mono,
        37
      );
    }
  }
  type(ctx, '01 – 08    /    Factor index', 26, 592, 17, 600, ink, mono);
}
function codePrint(ctx) {
  type(ctx, '</>', 23, 277, 198, 770);
  line(ctx, 26, 308, 474, 308, 3);
  type(ctx, 'Python', 26, 364, 45, 700);
  [
    'import pandas as pd',
    '',
    'returns = prices.pct_change()',
    'matrix = returns.corr()',
    'print(matrix.round(2))',
  ].forEach((s, i) => {
    type(ctx, String(i + 1).padStart(2, '0'), 26, 413 + i * 34, 20, 650, palette.link, mono);
    type(ctx, s, 74, 413 + i * 34, 23, 600, ink, mono, 398);
  });
}
function punch(ctx) {
  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 14; i++)
    for (const y of [21, 629]) circle(ctx, ((i + 0.5) * 500) / 14, y, 8.25, '#000');
  ctx.restore();
}
function picture(ctx, image, issue) {
  const w = image.naturalWidth || image.width,
    h = image.naturalHeight || image.height;
  const width = Math.min(448, (288 * w) / h);
  const height = (width * h) / w;
  const left = (500 - width) / 2;
  ctx.save();
  ctx.filter = 'grayscale(100%) contrast(115%)';
  ctx.drawImage(image, left, 192, width, height);
  ctx.restore();
  ctx.strokeStyle = '#bcbcc0';
  ctx.strokeRect(left, 192, width, height);
  const caption = series[issue][1];
  type(ctx, caption, 26, 161, 60, 760);
  line(ctx, 26, 504, 474, 504, 3);
  type(ctx, 'Portfolio', 26, 568, 46, 700);
  type(ctx, 'Fig. ' + String(issue).padStart(2, '0'), 345, 568, 27, 650, ink, mono, 126);
}
function canvas() {
  return typeof document === 'undefined' ? new OffscreenCanvas(1, 1) : document.createElement('canvas');
}

let grain;
function newsprint(ctx) {
  if (!grain) {
    grain = canvas();
    grain.width = grain.height = 128;
    const g = grain.getContext('2d');
    const sample = g.createImageData(128, 128);
    let seed = 907;
    for (let k = 0; k < sample.data.length; k += 4) {
      seed = (seed * 16807) % 2147483647;
      const grey = seed % 2 ? 255 : 0;
      sample.data[k] = sample.data[k + 1] = sample.data[k + 2] = grey;
      sample.data[k + 3] = seed % 17;
    }
    g.putImageData(sample, 0, 0);
  }
  ctx.fillStyle = ctx.createPattern(grain, 'repeat');
  ctx.fillRect(0, 0, 500, 650);
}

// The column on the back changes with each project. Keep the source text selectable in the reader.
function column(ctx, issue, body) {
  const [heading, paragraph] = body;
  const title = ['', 'WebMCP', 'Factors', 'Globe', 'Wuhan', 'Perfume', 'Library', 'Courses', 'Word2Vec', 'Output', 'Ratings', '7 days'][
    issue
  ];
  type(ctx, title, 25, 192, 90, 780);
  type(ctx, heading, 27, 245, 31, 650, ink, sans, 448);
  line(ctx, 26, 276, 474, 276, 4);
  // Fit the translated copy by measured width. Keep words intact in Latin and Korean text.
  const words = paragraph.trim().match(/[\p{Script=Latin}\p{Script=Hangul}\d’'%-]+|./gu);
  let lines;
  let size = 23;
  do {
    ctx.font = '500 ' + size + 'px ' + sans;
    lines = [''];
    for (const word of words) {
      const last = lines.length - 1;
      if (ctx.measureText(lines[last] + word).width > 438 && !/^[、。！？,.?!」”]/.test(word))
        lines.push(word.trimStart());
      else lines[last] += word;
    }
    if (lines.length <= 7 || size === 15) break;
    size--;
  } while (size >= 15);
  const spacing = Math.min(35, 210 / Math.max(1, lines.length - 1));
  lines.forEach((line, n) => type(ctx, line, 27, 321 + spacing * n, size, 500, ink, sans, 448));
  line(ctx, 26, 553, 474, 553, 1);
  type(ctx, 'folio.    /    ' + series[issue][1], 26, 588, 22, 650, ink, mono);
}
export function makePrint(issue, title, width, image, body, single = -1) {
  ({ accent: rose, deep, mono } = palette);
  const sheet = canvas();
  sheet.width = width * (single < 0 ? 6 : 1);
  sheet.height = Math.round(width * 1.3);
  const ctx = sheet.getContext('2d');
  const [symbol, section, letters, category, topic] = series[issue];
  ctx.scale(width / 500, sheet.height / 650);
  for (let i = 0; i < 6; i++) {
    if (single >= 0 && single !== i) continue;
    ctx.save();
    if (single < 0) ctx.translate(i * 500, 0);
    const pink = i === 1 || i === 4;
    // The two rose panels keep dark ink in both editions.
    ink = pink ? black : palette.ink;
    ctx.fillStyle = pink ? rose : palette.stock;
    ctx.fillRect(0, 0, 500, 650);
    const label = [
      title,
      topic,
      issue ? 'Project' : section,
      category,
      issue ? 'Form' : 'Geometry',
      issue ? 'Notes' : 'Source',
    ][i];
    type(ctx, label, 26, 81, 28, 720, ink, sans, 340);
    type(ctx, String(i + 1).padStart(2, '0') + ' / 06', 363, 79, 21, 650, ink, mono, 111);
    for (const y of [42, 98, 606]) line(ctx, 0, y, 500, y, y === 98 ? 2.5 : 1.3);
    if (i === 0) {
      halftone(ctx, issue);
      type(ctx, 'FOLIO   /   N° ' + String(issue + 1).padStart(2, '0'), 27, 588, 18, 700, ink, mono);
    } else if (i === 1) {
      ctx.textAlign = 'center';
      type(ctx, symbol, 250, 518, 518, 760, ink, sans, 452);
    } else if (i === 2) {
      if (image && (image.naturalWidth ?? image.width)) picture(ctx, image, issue);
      else if (!issue || symbol === 'ρ') matrixPrint(ctx);
      else if (symbol === '@') {
        type(ctx, 'GitHub', 24, 214, 105, 770);
        type(ctx, 'YUGOOD515', 26, 280, 44);
        line(ctx, 26, 327, 474, 327, 4);
        type(ctx, 'X', 24, 460, 115, 770);
        type(ctx, '@jvvvvb0', 26, 532, 44);
      } else codePrint(ctx);
    } else if (i === 3) {
      ctx.textAlign = 'center';
      type(ctx, letters, 250, 398, 365, 750, ink, sans, 449);
      ctx.textAlign = 'left';
      type(ctx, 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', 26, 458, 26, 650, ink, sans, 448);
      barcode(ctx, issue);
    } else if (i === 4) {
      engrave(ctx, issue);
    } else if (symbol === '@') {
      type(ctx, 'Mail', 26, 243, 136, 800);
      type(ctx, 'ccpcudati@gmail.com', 26, 325, 37, 600);
      barcode(ctx, issue);
    } else if (issue) {
      column(ctx, issue, body);
    } else {
      codePrint(ctx);
    }
    newsprint(ctx);
    if (single < 0) {
      // Shade the full stock before punching holes. Keep the unfolded proof neutral.
      const ridge = i % 2;
      const shadow = ctx.createLinearGradient(ridge ? 500 : 0, 0, ridge ? 0 : 500, 0);
      const open = i === 0 || i === 5;
      shadow.addColorStop(0, open ? '#2e243205' : '#201c2a58');
      shadow.addColorStop(0.022, open ? '#2e243205' : '#34263732');
      shadow.addColorStop(0.22, open ? '#15111804' : '#281b2e16');
      shadow.addColorStop(0.72, '#17151b02');
      shadow.addColorStop(0.982, '#ffffff0b');
      shadow.addColorStop(1, '#ffffff72');
      ctx.fillStyle = shadow;
      ctx.fillRect(0, 0, 500, 650);
    }
    punch(ctx);
    ctx.restore();
  }
  return sheet;
}
