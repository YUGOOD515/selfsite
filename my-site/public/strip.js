// The paper strip: what is printed on it, and how it gets from any shape to a straight run.
import { catalogue } from './catalogue.js';
import { content, t } from './words.js';
import { color, BLACK, SANS, emblem, rosette, wrap } from './paper.js';
import { stages } from './scenes.js';
const { sin, cos, PI, abs, min, max, floor, hypot } = Math;
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (x) => x * x * (3 - 2 * x);
const mix = (a, b, k) => a + (b - a) * k;

const KEY = { verdant: 'V', cryptofactor: 'ρ', globe: '§', tuntun: 'T', 'scent-dialogue': 'S', moviedb: 'M', studyjourney: 'J', quantchain: 'Q', 'auto-research': 'Δ', bielanwei: 'F', fogharbor: '7', intro: '@' };
// Figures come from each project's own copy.
const FACTS = {
  verdant: [['40%', '上下文与智能体成本降幅']],
  cryptofactor: [['8', '个周度因子'], ['4', '篇论文']],
  globe: [['84', '个法域'], ['385', '份文件']],
  tuntun: [['9', '步规划行程'], ['3', '套方案可对照']],
  'scent-dialogue': [['200', '中国赛区 Top 200']],
  moviedb: [['4', '处片源合为一库']],
  studyjourney: [],
  quantchain: [['12', '第十二届「明理杯」']],
  'auto-research': [['21', '个车型']],
  bielanwei: [['203', '集变成赛道'], ['4', '部剧']],
  fogharbor: [['7', '天循环'], ['4', '种结局']],
  intro: [['11', '件作品']],
};
export function shots(id) {
  if (id === 'intro') return Object.keys(KEY).filter((k) => k !== 'intro').map((k) => ({ ...shots(k)[k === 'bielanwei' ? 2 : 0], label: content[k].name, sources: null, group: null }));
  const key = content[id].gallery;
  if (!key) return [];
  const keys = id === 'fogharbor' ? ['galgameScenes', 'galgameEndings', 'galgamePortraits'] : [key];
  return keys.flatMap((k) => catalogue[k].images.map((item) => {
    const dir = catalogue[k].directory, plain = dir === 'autoResearch';
    return { ...item, group: k, full: `assets/${dir}/${encodeURIComponent(item.file)}`, small: plain ? `assets/${dir}/${item.file}` : `assets/thumbs/${dir}/${encodeURIComponent(item.file.replace(/\.[^.]+$/, '.webp'))}` };
  }));
}
const AREA = 0.83;
function plan(id) {
  const facts = FACTS[id].map(([n, l], i) => ({ type: 'fact', w: n.length > 2 ? 0.98 : 0.77, n, l, i }));
  const images = shots(id).map((shot, i) => ({ type: 'shot', w: shot.ratio * AREA + 0.036, shot, i }));
  // Pictures lead, with a figure after every other one.
  const list = [{ type: 'emblem', w: 0.77 }], put = (x) => x && list.push(x);
  if (id === 'intro') put(facts.shift());
  images.forEach((x, i) => { put(x); if (i % 2 === 0) put(facts.shift()); });
  facts.forEach(put);
  put({ type: 'rosette', w: 0.77 });
  let s = 0;
  for (const p of list) { p.from = s; s += p.w; p.to = s; p.state = 0; }
  return { id, list, total: s };
}
const HIGH = innerWidth < 700 ? 720 : 960;
const images = new Map();
function photo(src, ready) {
  let im = images.get(src);
  if (!im) { im = new Image(); im.decoding = 'async'; im.src = src; images.set(src, im); }
  if (!im.naturalWidth && !im.dead) im.decode().then(ready, () => { im.dead = !im.naturalWidth; });
  return im;
}
function type(g, s, x, y, z, weight, fill, width) {
  g.font = `${weight} ${z}px ${SANS}`;
  g.fillStyle = fill;
  g.letterSpacing = /[\u3000-\u9fff\uac00-\ud7af]/.test(s) ? '0px' : -z * 0.035 + 'px';
  g.fillText(s, x, y, width);
}
function print(panel, run, again) {
  const H = HIGH, W = Math.round(panel.w * H), c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d'), { stock, ink, rose, deep } = color;
  const n = Object.keys(KEY).indexOf(run.id), pad = H * 0.062;
  g.fillStyle = panel.type === 'fact' ? rose : stock;
  g.fillRect(0, 0, W, H);
  if (panel.type === 'emblem') emblem(g, KEY[run.id], W / 2, H / 2, W * 0.42, W * 0.0285, ink);
  else if (panel.type === 'rosette') rosette(g, W / 2, H / 2, W * 0.45, 3 + (n % 6), [7, 5, 8, 4, 9][n % 5], deep, H / 620);
  else if (panel.type === 'shot') {
    const im = photo(panel.shot.small, again), w = W - H * 0.036, h = H * AREA, x = H * 0.018, y = (H - h) / 2;
    if (im.naturalWidth || im.width) { g.imageSmoothingQuality = 'high'; g.drawImage(im, x, y, w, h); }
    else { g.fillStyle = ink; g.globalAlpha = 0.07; g.fillRect(x, y, w, h); g.globalAlpha = 1; }
  } else if (panel.type === 'fact') {
    g.font = `780 100px ${SANS}`;
    g.letterSpacing = '-4px';
    const z = min(H * 0.62, ((W - pad * 1.6) / g.measureText(panel.n).width) * 100);
    type(g, panel.n, pad * 0.7, H * 0.66, z, 780, BLACK);
    const label = t(panel.l);
    wrap(g, label, 1e4);
    type(g, label, pad, H * 0.8, H * 0.05, 640, BLACK, W - pad * 1.6);
  }
  // rules, ticks and the tear line between folds
  g.fillStyle = panel.type === 'fact' ? BLACK : ink;
  g.globalAlpha = 0.8;
  if (panel.type !== 'fact') { g.fillRect(0, H * 0.0725, W, H / 480); g.fillRect(0, H * 0.9275, W, H / 480); }
  if (panel.type === 'emblem') for (let x = pad; x < W; x += H * 0.05) g.fillRect(x, H * 0.0725, H / 520, Math.round(x / (H * 0.05)) % 4 ? H * 0.008 : H * 0.016);
  g.globalAlpha = 0.3;
  if (panel.type !== 'shot') for (let y = H * 0.09; y < H * 0.91; y += H * 0.014) g.fillRect(W - H / 480, y, H / 480, H * 0.007);
  return c;
}

// Paper beyond the window gathers just past its edge instead of running on for metres.
const gather = (x, W) => { const c = x - W / 2, over = abs(c) - W * 0.64; return over > 0 ? W / 2 + Math.sign(c) * W * (0.64 + 0.2 * (1 - Math.exp(-over / (W * 0.2)))) : x; };
const N = 460, SAMPLES = 640;
export function createStrip(engine) {
  let run = null, dirty = true;
  const verts = new Float32Array((N + 1) * 16), S = new Float32Array(N + 1);
  const out = { verts, parts: [] };
  const px = new Float32Array((SAMPLES + 1) * 6), len = new Float32Array(SAMPLES + 1);
  function drop() { for (const p of run?.list || []) engine.free(p.tex); }
  function load(id) {
    if (run?.id === id) return;
    drop();
    run = plan(id);
    dirty = true;
  }
  // Language or theme changed: reprint in place, keeping the old print until the new one is ready.
  const reprint = () => run?.list.forEach((p) => { if (!p.old) p.state = 0; });
  function feed(a, b, all) {
    if (!run) return false;
    for (const p of run.list) {
      if (p.state || p.to <= a || p.from >= b) continue;
      const mine = p;
      p.tex = engine.texture(print(p, run, () => { if (run?.list.includes(mine)) { p.state = 0; dirty = true; } }), p.tex);
      p.state = 1;
      dirty = true;
      if (!all) return true;
    }
    return false;
  }
  const printed = () => { const p = run?.list.find((x) => !x.tex); return p ? p.from / run.total : 1; };
  // The next project's strip is taped to the one in view, and the belt runs on to it.
  // Returns where the current view sits on the joined strip.
  function join(id, way, scroll, room) {
    const old = run.list.filter((p) => { const seen = p.tex && p.to > scroll - 0.4 && p.from < scroll + room + 0.4; if (!seen) engine.free(p.tex); return seen; });
    const next = plan(id);
    let edge = 0;
    if (way < 0) { edge = (next.list.find((p) => p.to >= room + 0.6) || next.list.at(-1)).to; next.list = next.list.map((p) => (p.from >= edge - 1e-6 ? { ...p, state: 1, held: true } : p)); }
    const shift = way > 0 ? -old.at(-1).to : edge - old[0].from;
    for (const p of old) { p.from += shift; p.to += shift; p.old = true; }
    run = { ...next, list: [...old, ...next.list], start: min(0, old[0].from), end: way > 0 ? next.total : old.at(-1).to };
    dirty = true;
    return scroll + shift;
  }
  function part(gap) {
    for (const p of run.list) if (p.old) { p.from -= gap; p.to -= gap; }
    run.start -= gap;
  }
  function settle() {
    run.list = run.list.filter((p) => { if (p.old) engine.free(p.tex); return !p.old; });
    for (const p of run.list) if (p.held) { p.held = false; p.state = 0; }
    run.start = 0;
    run.end = run.total;
    dirty = true;
  }
  // o: 0 in its stage shape, 1 straight. grow: how much of the strip has run in, by position.
  function bend({ time, o, view, scroll, slide, speed, from, to, squeeze, place }) {
    const stage = stages[run.id], cam = engine.cam, half = stage.half * (place?.k || 1);
    let l = 0;
    for (let i = 0; i <= SAMPLES; i++) {
      const p = stage.strip(i / SAMPLES, time), k = i * 6;
      px[k] = p[0] * squeeze; px[k + 1] = p[1]; px[k + 2] = p[2]; px[k + 3] = p[3]; px[k + 4] = p[4]; px[k + 5] = p[5];
      if (place) { px[k] = place.x + p[0] * place.k; px[k + 1] = p[1] * place.k; px[k + 2] = place.z + p[2] * place.k; }
      if (i) l += hypot(px[k] - px[k - 6], px[k + 1] - px[k - 5], px[k + 2] - px[k - 4]);
      len[i] = l;
    }
    const long = l / (2 * half), run0 = place ? min(long, run.total) : long, end = l * (run0 / long); // on stage the print repeats to fill the shape
    const a = clamp(scroll - (view.left + 40) / view.h - 0.5, run.start || 0, run.end || run.total), b = clamp(scroll + (view.W - view.left + 40) / view.h + 0.5, a + 0.01, run.end || run.total);
    const dep = cam.d * 0.84, ux = (dep * cam.a) / cam.f, uy = dep / cam.f, unit = (2 * uy) / view.H;
    const halfFlat = (view.h / 2) * unit;
    const slip = smooth(clamp(o * 1.25));
    let k = 0;
    const P = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, d = end * u;
      while (k < SAMPLES - 1 && len[k + 1] < d) k++;
      const f = clamp((d - len[k]) / (len[k + 1] - len[k] || 1)), q = k * 6;
      const ff = smooth(clamp(o * 1.5 - (1 - u) * 0.12 - abs(u - 0.3) * 0.38));
      const s = mix(u * run0, mix(a, b, u), slip); // one rate for the whole strip, so the print never folds over itself
      S[i] = s;
      const v = [0, 1, 2, 3, 4, 5].map((j) => mix(px[q + j], px[q + 6 + j], f));
      let L = hypot(v[3], v[4], v[5]) || 1;
      const X = gather(view.left + (s - scroll) * view.h + slide, view.W), away = max(0, abs(X / view.W - 0.5) - 0.36);
      const flex = clamp(speed * 0.05, -1, 1) * sin(X * 0.0052 + time * 5) * 26 + sin(time * 0.8 + X * 0.003) * 2.5;
      const nx = (X / view.W) * 2 - 1 - cam.sx, ny = 1 - ((view.y + flex) / view.H) * 2 - cam.sy, back = away * away * 9 * dep * 0.5;
      const cx = nx * ux, cy = ny * uy, cz = -dep - back + 0.02 * dep * sin(X * 0.004 + time * 0.6) * (0.3 + abs(clamp(speed * 0.06, -1, 1)));
      const flat = [0, 1, 2].map((j) => cam.eye[j] + cam.r[j] * cx + cam.u[j] * cy + cam.b[j] * cz);
      const arc = sin(ff * PI), h = mix(half, halfFlat, ff);
      const pt = [0, 1, 2].map((j) => mix(v[j], flat[j], ff) + arc * (cam.b[j] * 0.9 + cam.u[j] * 0.28 * sin(u * 9 - o * 7)) * (place?.k || 1));
      const w = [0, 1, 2].map((j) => mix(v[3 + j] / L, cam.u[j], ff) + arc * cam.b[j] * 0.42);
      L = hypot(...w) || 1;
      P.push([...pt, ...w.map((e) => (e / L) * h)]);
    }
    for (let i = 0; i <= N; i++) {
      const p = P[i], q = P[min(N, i + 1)], r = P[max(0, i - 1)];
      const d = [q[0] - r[0], q[1] - r[1], q[2] - r[2]];
      const n = [d[1] * p[5] - d[2] * p[4], d[2] * p[3] - d[0] * p[5], d[0] * p[4] - d[1] * p[3]];
      for (let v = 0; v < 2; v++) {
        const e = v ? -1 : 1, at = (i * 2 + v) * 8;
        verts[at] = p[0] + p[3] * e; verts[at + 1] = p[1] + p[4] * e; verts[at + 2] = p[2] + p[5] * e;
        verts[at + 3] = n[0]; verts[at + 4] = n[1]; verts[at + 5] = n[2];
        verts[at + 6] = S[i]; verts[at + 7] = v ? 0 : 1;
      }
    }
    out.parts.length = 0;
    const i0 = floor(N * clamp(from)), i1 = Math.ceil(N * clamp(to));
    if (i1 - i0 < 2) return out;
    for (let lap = 0; lap === 0 || (!run.start && lap * run.total < S[i1] && (run.end || run.total) === run.total); lap++) for (const p of run.list) {
      if (!p.tex) continue;
      const from = p.from + lap * run.total, to = p.to + lap * run.total;
      let x = i0, y = i1;
      while (x < i1 && S[x + 1] < from) x++;
      while (y > i0 && S[y - 1] > to) y--;
      if (y - x < 1 || S[x] > to || S[y] < from) continue;
      out.parts.push({ a: p.tex, from, to, first: x * 2, count: (y - x + 1) * 2 });
    }
    dirty = false;
    return out;
  }
  return {
    load, reprint, feed, printed, join, part, settle, bend, out,
    get run() { return run; },
    get dirty() { return dirty; },
    get waiting() { return run?.list.some((p) => !p.state && p.from < 14); },
  };
}
