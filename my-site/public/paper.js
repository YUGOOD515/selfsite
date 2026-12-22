// Printing and cutting. Tone is carried by the size of dots on a turned screen.
import { motif, matrix } from './motif.js';
export { motif, matrix };
const { sin, cos, PI, min, max, sqrt, ceil, hypot } = Math;

export const SANS = '"Inter Tight", "Microsoft YaHei", "PingFang SC", "Yu Gothic UI", "Malgun Gothic", sans-serif';
export const color = {};
export const rgb = {};
export function readColors() {
  const style = getComputedStyle(document.documentElement);
  for (const name of ['paper', 'ink', 'rose', 'deep', 'stock', 'shade']) {
    const hex = style.getPropertyValue('--' + name).trim();
    color[name] = hex;
    rgb[name] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  }
}
export const BLACK = '#151517';
export const black = [0.082, 0.082, 0.09];
export const white = [1, 1, 1];

export function dots(ctx, w, h, tone, { cell = 5, fill = BLACK, angle = 0.3 } = {}) {
  const s = document.createElement('canvas');
  s.width = w;
  s.height = h;
  const g = s.getContext('2d', { willReadFrequently: true });
  tone(g);
  const d = g.getImageData(0, 0, w, h).data;
  const ca = cos(angle), sa = sin(angle), n = ceil(hypot(w, h) / cell / 2);
  ctx.fillStyle = fill;
  ctx.beginPath();
  for (let i = -n; i <= n; i++)
    for (let j = -n; j <= n; j++) {
      const x = w / 2 + (i * ca - j * sa) * cell, y = h / 2 + (i * sa + j * ca) * cell;
      if (x < 0 || y < 0 || x >= w || y >= h) continue;
      const k = ((y | 0) * w + (x | 0)) * 4;
      const v = (d[k + 3] / 255) * (1 - d[k] / 255);
      if (v < 0.03) continue;
      const r = cell * 0.66 * sqrt(v);
      ctx.moveTo(x + r, y);
      ctx.arc(x, y, r, 0, 7);
    }
  ctx.fill();
}
export const grad = (g, x0, y0, x1, y1, ...stops) => {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  stops.forEach((a, i) => q.addColorStop(i / (stops.length - 1), `rgba(0,0,0,${a})`));
  return q;
};
export const wash = (...a) => (g) => {
  g.fillStyle = grad(g, ...a);
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
};
// A cut-out as a two-colour separation: alpha is the silhouette, red is where ink goes.
// Theme colours are applied while drawing, so switching theme never re-cuts anything.
// Every rect or moveTo starts a new shape; shapes laid over each other join up.
function outlines(path, holes) {
  const list = [];
  if (holes) { const p = new Path2D(); path(p); return [p]; }
  const start = new Set(['moveTo', 'rect', 'roundRect']);
  path(new Proxy({}, { get: (_, key) => (...a) => { if (start.has(key) || !list.length) list.push(new Path2D()); list.at(-1)[key](...a); } }));
  return list;
}
export function cut(w, h, path, tone, { cell = 4, scale = 1.7, edge = true, angle, holes } = {}) {
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const x = c.getContext('2d');
  x.scale(scale, scale);
  const all = outlines(path, holes);
  // Outline first, fill over it: only the edge of the joined shape keeps its line.
  if (edge && !holes) { x.strokeStyle = '#a00'; x.lineWidth = 1.6; for (const p of all) x.stroke(p); }
  x.fillStyle = '#000';
  for (const p of all) x.fill(p, 'evenodd');
  x.globalCompositeOperation = 'source-atop';
  dots(x, w, h, tone, { cell, fill: '#f00', angle });
  if (edge && holes) {
    x.globalAlpha = 0.6;
    x.globalCompositeOperation = 'source-atop';
    x.strokeStyle = '#f00';
    x.lineWidth = 1.8;
    for (const p of all) x.stroke(p);
  }
  return c;
}
// The same cut-out, coloured for use in the page itself.
export function tinted(w, h, path, tone, { ink = color.ink, stock = color.stock, cell = 4, scale = 2, edge = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w * scale;
  c.height = h * scale;
  const x = c.getContext('2d');
  x.scale(scale, scale);
  const p = new Path2D();
  path(p);
  x.fillStyle = stock;
  x.fill(p, 'evenodd');
  x.save();
  x.clip(p, 'evenodd');
  dots(x, w, h, tone, { cell, fill: ink });
  x.restore();
  if (edge) {
    x.strokeStyle = ink;
    x.globalAlpha = 0.55;
    x.lineWidth = 0.8;
    x.stroke(p);
  }
  return c;
}
export const roof = (p, cx, y, w, h, lift = 6) => {
  p.moveTo(cx - w / 2, y - lift);
  p.quadraticCurveTo(cx - w * 0.3, y - 1, cx - w * 0.2, y - h);
  p.lineTo(cx + w * 0.2, y - h);
  p.quadraticCurveTo(cx + w * 0.3, y - 1, cx + w / 2, y - lift);
  p.quadraticCurveTo(cx + w * 0.42, y + 2, cx + w * 0.36, y + 3);
  p.lineTo(cx - w * 0.36, y + 3);
  p.quadraticCurveTo(cx - w * 0.42, y + 2, cx - w / 2, y - lift);
  p.closePath();
};
export function cover(c, im, x, y, w, h, top = 0.2) {
  if (!im?.naturalWidth) return;
  const k = max(w / im.naturalWidth, h / im.naturalHeight), sw = w / k, sh = h / k;
  c.drawImage(im, (im.naturalWidth - sw) / 2, (im.naturalHeight - sh) * top, sw, sh, x, y, w, h);
}
export function emblem(c, key, cx, cy, R, step, fill) {
  c.fillStyle = fill;
  c.beginPath();
  for (let y = -R; y <= R; y += step)
    for (let x = -R; x <= R; x += step) {
      const a = Number(motif(key, x / R, y / R)) || 0;
      if (a < 0.03) continue;
      const r = step * (0.12 + 0.44 * a);
      c.moveTo(cx + x + r, cy + y);
      c.arc(cx + x, cy + y, r, 0, 7);
    }
  c.fill();
}
export function rosette(c, cx, cy, R, m, q, stroke, width = 1, lines = 72) {
  c.strokeStyle = stroke;
  c.lineWidth = width;
  for (let i = 0; i < lines; i++) {
    const a = (i * PI * 2) / lines;
    c.beginPath();
    for (let j = 0; j <= 240; j++) {
      const u = (j * PI) / 120, r = R * (0.62 + 0.22 * cos(u * m + a) + 0.16 * cos(u * q - a * 2));
      j ? c.lineTo(cx + r * cos(u), cy + r * sin(u)) : c.moveTo(cx + r, cy);
    }
    c.stroke();
  }
}
// Half holes along every edge, so two neighbours on a sheet share whole ones.
export function perforate(c, W, H, nx, ny, r) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.fillStyle = '#000';
  c.beginPath();
  for (let k = 0; k < nx; k++) for (const y of [0, H]) { const x = ((k + 0.5) * W) / nx; c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }
  for (let k = 0; k < ny; k++) for (const x of [0, W]) { const y = ((k + 0.5) * H) / ny; c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }
  c.fill();
  c.restore();
}
export function postmark(a, b, mid) {
  const c = document.createElement('canvas');
  c.width = 640;
  c.height = 330;
  const x = c.getContext('2d'), R = 146, o = [164, 165];
  x.strokeStyle = x.fillStyle = '#f00';
  x.lineWidth = 5;
  for (const q of [R, R * 0.66]) { x.beginPath(); x.arc(...o, q, 0, 7); x.stroke(); }
  const ring = (s, up) => {
    x.font = `700 ${R * 0.21}px "Inter Tight"`;
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    [...s].forEach((ch, i) => {
      const th = (i - (s.length - 1) / 2) * 0.215 * (up ? 1 : -1) + (up ? -PI / 2 : PI / 2);
      x.save();
      x.translate(o[0] + cos(th) * R * 0.83, o[1] + sin(th) * R * 0.83);
      x.rotate(th + (up ? PI / 2 : -PI / 2));
      x.fillText(ch, 0, 0);
      x.restore();
    });
  };
  ring(a, true);
  ring(b, false);
  x.font = `790 ${R * 0.46}px "Inter Tight"`;
  x.fillText(mid, ...o);
  for (let k = 0; k < 5; k++) {
    x.beginPath();
    for (let q = 0; q <= 60; q++) {
      const X = o[0] + R * 1.04 + q * 5.2, Y = o[1] + (k - 2) * R * 0.3 + sin(q * 0.38) * R * 0.07;
      q ? x.lineTo(X, Y) : x.moveTo(X, Y);
    }
    x.stroke();
  }
  // worn rubber
  x.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 260; i++) { x.beginPath(); x.arc((sin(i * 91.7) * 0.5 + 0.5) * 640, (sin(i * 37.3) * 0.5 + 0.5) * 330, 1 + (i % 4) * 0.9, 0, 7); x.fill(); }
  return c;
}
export function wrap(g, text, width) {
  const rows = [''];
  for (const part of text.match(/[\p{Script=Latin}\p{Script=Hangul}\d’'%&.,“”"-]+|\s|./gu) || []) {
    if (part === '\n') { rows.push(''); continue; }
    if (g.measureText(rows.at(-1) + part).width > width && !/^[，。、！？」”,.）]/.test(part)) rows.push(part.trimStart());
    else rows[rows.length - 1] += part;
  }
  return rows;
}

export function perforateAlong(c, points, gap, r) {
  c.save();
  c.globalCompositeOperation = 'destination-out';
  c.beginPath();
  let left = gap / 2;
  for (let i = 1; i < points.length; i++) {
    const [ax, ay] = points[i - 1], [bx, by] = points[i], l = Math.hypot(bx - ax, by - ay);
    let d = left;
    for (; d < l; d += gap) { const x = ax + ((bx - ax) * d) / l, y = ay + ((by - ay) * d) / l; c.moveTo(x + r, y); c.arc(x, y, r, 0, 7); }
    left = d - l;
  }
  c.fill();
  c.restore();
}
