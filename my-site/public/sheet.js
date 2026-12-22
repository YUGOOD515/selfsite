// The front page: every project as a stamp on one perforated sheet, twelve units by eight.
import { content } from './words.js';
import { shots } from './strip.js';
import { color, BLACK, SANS, cover, emblem, rosette, perforate, perforateAlong } from './paper.js';

// id, column, row, width, height, print, emblem, figure, which picture
export const PLAN = [
  ['verdant', 0, 0, 5, 3, 'photo'],
  ['globe', 5, 0, 3, 3, 'rose', '§', '84'],
  ['tuntun', 8, 0, 4, 3, 'photo', '', '', 0],
  ['studyjourney', 0, 3, 3, 2, 'photo'],
  ['moviedb', 3, 3, 4, 3, 'photo'],
  ['bielanwei', 7, 3, 5, 3, 'photo', '', '', 2],
  ['cryptofactor', 0, 5, 3, 3, 'black', '', '8'],
  ['scent-dialogue', 3, 6, 2, 2, 'photo'],
  ['fogharbor', 5, 6, 3, 2, 'photo', '', '', 2],
  ['auto-research', 8, 6, 2, 2, 'line', '', '21'],
  ['quantchain', 10, 6, 2, 2, 'rose', 'Q', ''],
];
export const ORDER = ['verdant', 'cryptofactor', 'globe', 'tuntun', 'scent-dialogue', 'moviedb', 'studyjourney', 'quantchain', 'auto-research', 'bielanwei', 'fogharbor'];
export const place = (id) => { const [, x, y, w, h] = PLAN.find((p) => p[0] === id); return { x: x - 6 + w / 2, z: y - 4, w, h }; };
const pictures = {};
export const ready = Promise.all(PLAN.filter((p) => p[5] === 'photo').map(async ([id, , , , , , , , pick]) => {
  const im = (pictures[id] = new Image());
  im.src = shots(id)[pick || 0].small;
  await im.decode().catch(() => {});
}));
export function stamp(i) {
  const [id, , , w, h, kind, key, figure] = PLAN[i], U = innerWidth < 700 ? 130 : 170, W = w * U, H = h * U;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d'), m = U * 0.17, cap = U * 0.36, iw = W - 2 * m, ih = H - 2 * m;
  const solid = kind === 'rose' || kind === 'black', dark = kind === 'black';
  const text = dark ? '#fff' : solid ? BLACK : color.ink;
  c.imageSmoothingQuality = 'high';
  c.fillStyle = color.stock;
  c.fillRect(0, 0, W, H);
  if (solid) { c.fillStyle = dark ? BLACK : color.rose; c.fillRect(m, m, iw, ih); }
  if (kind === 'photo') cover(c, pictures[id], m, m, iw, ih - cap, id === 'moviedb' ? 0 : 0.2);
  else if (key) { const R = Math.min(iw, ih - cap) * (figure ? 0.36 : 0.44); emblem(c, key, figure ? m + U * 0.14 + R : W / 2, H - m - cap - R * 1.02, R, Math.max(4, R / 21), BLACK); }
  else { const R = Math.min(iw, ih - cap) * (figure && !dark ? 0.44 : 0.5); rosette(c, figure && !dark ? m + R * 0.98 : W / 2, m + (ih - cap) * 0.53, R, dark ? 5 : 3, 7, dark ? color.rose : color.deep, U / 150, 64); }
  if (figure) {
    const z = U * (dark ? 0.62 : 0.56);
    c.font = `790 ${z}px "Inter Tight"`;
    c.letterSpacing = -z * 0.045 + 'px';
    c.fillStyle = text;
    c.textAlign = 'right';
    c.fillText(figure, W - m - U * 0.12, m + U * 0.55);
    c.textAlign = 'left';
  }
  c.letterSpacing = '0px';
  c.font = `650 ${U * 0.17}px ${SANS}`;
  c.fillStyle = text;
  const inset = solid ? U * 0.12 : 0;
  c.fillText(content[id].title(), m + inset, H - m - U * (inset ? 0.12 : 0.06), iw - inset * 2);
  perforate(c, W, H, w * 5, h * 5, U * 0.047);
  return cv;
}
// The two pages of a pop-up opening. The upright one keeps the stamp's perforated edge.
function screen(c, W, H, s, fill, size) {
  c.fillStyle = fill;
  c.beginPath();
  for (let j = 0; j * s * 0.8 < H; j++)
    for (let i = 0; i * s < W + s; i++) {
      const y = j * s * 0.8, r = s * 0.46 * size(y / H), x = i * s + (j % 2) * s * 0.5;
      if (r > 0.55) { c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }
    }
  c.fill();
}
export function wall(id, wide, tall, { ground, arch, title = ['center', 0.9] }) {
  const U = 118, W = wide * U, H = tall * U, cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d'), name = content[id].name, night = document.documentElement.dataset.theme === 'dark';
  const [bg, dot, ink] = { rose: [color.rose, color.deep, BLACK], deep: [color.deep, color.rose, '#fff'], light: [color.stock, color.rose, color.ink], dark: [night ? '#202025' : BLACK, color.deep, '#fff'] }[ground];
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  screen(c, W, H, 13, dot, (v) => Math.sqrt(Math.max(0, (v - 0.34) / 0.66)) * (ground === 'rose' ? 0.9 : 0.74));
  const [align, share] = arch ? ['center', 0.76] : W < 900 ? ['center', 0.88] : title, edge = W * 0.05;
  c.font = '800 100px "Inter Tight"';
  c.letterSpacing = '-5.5px';
  const z = Math.min(((W * share) / c.measureText(name).width) * 100, H * 0.37);
  c.font = `800 ${z}px "Inter Tight"`;
  c.letterSpacing = -z * 0.055 + 'px';
  c.fillStyle = ink;
  c.textAlign = align;
  c.fillText(name, align === 'center' ? W / 2 - z * 0.027 : align === 'left' ? edge : W - edge, H * (arch ? 0.12 : 0.085) + z * 0.78);
  const frame = ground === 'light' && !night;
  c.strokeStyle = color.rose;
  c.lineWidth = U * 0.2;
  if (frame && !arch) c.strokeRect(0, 0, W, H);
  if (arch) {
    const R = Math.min(H * 0.44, W * 0.3), points = [[0, H]];
    for (let i = 0; i <= 40; i++) { const a = Math.PI + (i / 40) * (Math.PI / 2); points.push([R + R * Math.cos(a), R + R * Math.sin(a)]); }
    for (let i = 0; i <= 40; i++) { const a = -Math.PI / 2 + (i / 40) * (Math.PI / 2); points.push([W - R + R * Math.cos(a), R + R * Math.sin(a)]); }
    points.push([W, H]);
    c.globalCompositeOperation = 'destination-in';
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.closePath();
    c.fill();
    c.globalCompositeOperation = 'source-atop';
    if (frame) c.stroke();
    c.globalCompositeOperation = 'source-over';
    perforateAlong(c, points, U / 4, U * 0.045);
  } else perforate(c, W, H, Math.round(wide * 4), Math.round(tall * 4), U * 0.045);
  return cv;
}
export function floor(wide, deep, { ground }) {
  const U = 96, W = wide * U, H = deep * U, cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const c = cv.getContext('2d'), solid = ground === 'light';
  c.fillStyle = solid ? color.rose : color.stock;
  c.fillRect(0, 0, W, H);
  const tone = { rose: color.rose, deep: color.deep, light: color.stock, dark: color.ink }[ground];
  screen(c, W, H, 11, tone, (v) => Math.sqrt(solid ? Math.max(0, v * 0.6 - 0.05) : Math.max(0, 0.62 - 0.6 * v)));
  perforate(c, W, H, Math.round(wide * 4), Math.round(deep * 4), U * 0.045);
  return cv;
}
