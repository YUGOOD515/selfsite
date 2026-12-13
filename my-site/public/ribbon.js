import { makePrint, palette } from './print.js';
import { showPanel } from './gallery.js';

const { cos, sin, abs, PI, min, max } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const limit = (x, lo = 0, hi = 1) => min(hi, max(lo, x));
const smooth = (x) => x * x * (3 - 2 * x);

// Fold angles in radians. The seven hinges share a single, inextensible cross section.
// Each spread has a different resting shape. Positive z rises off the table.
const cuts = [
  [0.88, 0.78, 0.86, 0.76, 0.97, 0.83],
  [0.62, 0.95, 0.56, 0.75, 0.92, 0.9],
  [0.98, 0.97, 0.67, 0.64, 0.8, 0.76],
  [0.9, 0.96, 0.48, 0.59, 0.98, 1.04],
  [0.55, 0.83, 0.6, 0.78, 0.56, 0.85],
  [0.95, 0.68, 0.72, 0.89, 0.69, 0.96],
  [0.75, 0.87, 0.57, 0.89, 0.62, 0.94],
  [0.57, 0.65, 0.7, 0.83, 0.87, 1.01],
  [1.03, 0.78, 0.65, 0.62, 0.88, 0.91],
  [0.75, 0.6, 0.55, 0.58, 0.76, 0.83],
];

function geometry(page, next, t, pointerX, pointerY, portrait) {
  const turn = sin(t * PI);
  const roll =
    -(portrait ? 0.47 : 0.32) +
    pointerX * 0.055 +
    0.065 * mix(sin(page * 1.8), sin(next * 1.8), t) +
    turn * 0.065;
  const pitch = 0.65 + pointerY * 0.085 + turn * 0.16;
  const slope = (i) => {
    const angle = mix(cuts[page][i], cuts[next][i], t);
    const wave = 0.31 * turn * cos(i * 1.04 - 5.6 * t);
    return (i % 2 ? -1 : 1) * limit(angle + wave + turn * 0.15, 0.27, 1.22);
  };
  const angles = cuts[page].map((_, i) => slope(i));
  const rx = cos(roll),
    ry = sin(roll);
  const vy = cos(pitch),
    vz = sin(pitch);
  const shear = 0.15 + pointerX * 0.085;
  const points = [];
  let x = 0,
    z = 0,
    last = 0;
  function add(u, a) {
    const ds = u - last;
    x += cos(a) * ds;
    z += sin(a) * ds;
    last = u;
    points.push({ u, x: rx * x + ry * z * vz, y: ry * x - rx * z * vz, z, a });
  }
  // Subdivide the rounded creases more finely than the broad, slightly cambered faces.
  add(0, angles[0]);
  for (let i = 0; i < 6; i++) {
    const a = angles[i],
      b = angles[i + 1] ?? a;
    const radius = 0.023;
    for (let j = 1; j <= 5; j++) {
      const d = (i ? radius : 0) + ((1 - (i ? radius : 0) - (i < 5 ? radius : 0)) * j) / 5;
      const curl = (d - 0.5) * (0.05 + 0.095 * turn) * (i % 2 ? -1 : 1);
      add(i + d, a + curl);
    }
    if (i < 5)
      for (let j = 1; j <= 5; j++) add(i + 1 - radius + (radius * 2 * j) / 5, mix(a, b, (j - 0.5) / 5));
  }
  const dx = (rx * shear - ry * vy) * 1.3,
    dy = (ry * shear + rx * vy) * 1.3;
  const xs = points.map((p) => p.x),
    ys = points.map((p) => p.y);
  const left = min(...xs),
    top = min(...ys),
    right = max(...xs) + dx,
    bottom = max(...ys) + dy;
  return { points, dx, dy, left, top, width: right - left, height: bottom - top };
}

export function createRibbon(sections, cover, motion) {
  const paper = document.querySelector('#paper'),
    shadow = document.querySelector('#shadow');
  const ctx = paper.getContext('2d'),
    shade = shadow.getContext('2d');
  const prints = new Map();
  const photos = new Map();
  const pending = new Set();
  const titles = sections.map((p, i) => (i ? p.dataset.name : 'folio.'));
  const bodies = sections.map((p) => [
    p.querySelector('h2')?.textContent,
    p.querySelector('.essay p')?.textContent,
  ]);
  let w,
    h,
    ratio,
    foldWidth,
    frame = 0,
    previous = 0;
  let goal = 0,
    position = 0,
    velocity = 0,
    px = 0,
    py = 0,
    tx = 0,
    ty = 0;
  let prepared = false;
  let express = null;
  const repaint = () => {
    if (!frame && prepared) frame = requestAnimationFrame(run);
  };

  let worker;
  if (typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./press.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data: { index, width, bitmap } }) => {
        pending.delete(index);
        if (width !== foldWidth || (abs(index - goal) > 2 && abs(index - position) > 1)) {
          bitmap.close();
          return;
        }
        prints.get(index)?.close?.();
        prints.set(index, bitmap);
        if (abs(index - position) < 1) repaint();
      };
      worker.onerror = () => {
        worker.terminate();
        worker = null;
        pending.clear();
        prints.clear();
        repaint();
      };
    } catch {
      /* Direct drawing remains available. */
    }
  }
  function getPrint(i) {
    if (!prints.has(i)) {
      prints.set(i, makePrint(i, titles[i], foldWidth, photos.get(i), bodies[i]));
    }
    return prints.get(i);
  }
  async function warm(i) {
    if (!sections[i] || pending.has(i) || prints.has(i)) return;
    pending.add(i);
    const source = cover(sections[i]);
    if (source && !photos.has(i)) {
      const image = new Image();
      photos.set(i, image);
      image.src = source;
    }
    const image = photos.get(i);
    if (image) await image.decode().catch(() => {});
    if (abs(goal - i) > 2 && abs(position - i) > 1) {
      pending.delete(i);
      return;
    }
    if (worker) {
      let bitmap;
      if (image?.naturalWidth) {
        try {
          bitmap = await createImageBitmap(image);
        } catch {
          /* Some browsers require rasterized SVG. */
        }
      }
      if (worker && (bitmap || !image?.naturalWidth)) {
        worker.postMessage(
          { index: i, title: titles[i], body: bodies[i], width: foldWidth, image: bitmap, colors: palette },
          bitmap ? [bitmap] : []
        );
        return;
      }
    }
    pending.delete(i);
    prints.delete(i);
    getPrint(i);
    repaint();
  }
  function preload() {
    const expected = goal;
    for (const [index, sheet] of prints) {
      if (abs(index - goal) > 2 && abs(index - position) > 1) {
        sheet.close?.();
        prints.delete(index);
      }
    }
    const queue = [expected + 1, expected - 1, expected + 2, expected - 2];
    const idle = worker ? (fn) => setTimeout(fn, 10) : (fn) => setTimeout(fn, 140);
    function next() {
      if (goal !== expected || !queue.length) return;
      warm(queue.shift());
      idle(next);
    }
    idle(next);
  }

  function resize() {
    const rect = paper.getBoundingClientRect();
    w = rect.width;
    h = rect.height;
    if (!w || !h) return;
    ratio = min(2.5, max(1.2, devicePixelRatio), Math.sqrt(5000000 / (w * h)));
    paper.width = Math.round(w * ratio);
    paper.height = Math.round(h * ratio);
    shadow.width = Math.ceil(w * 0.15);
    shadow.height = Math.ceil(h * 0.15);
    const newWidth = w * ratio > 2100 ? 600 : 400;
    if (newWidth !== foldWidth) {
      foldWidth = newWidth;
      prints.forEach((print) => print.close?.());
      prints.clear();
      preload();
    }
    warm(goal);
    repaint();
  }
  function draw() {
    if (!w || !h) return;
    const page = express?.start ?? Math.floor(position);
    const next = express?.end ?? min(page + 1, sections.length - 1);
    const t = express ? limit((position - page) / (next - page)) : position - page;
    const a = getPrint(page),
      b = t ? getPrint(next) : a;
    const portrait = w / h <= 1.1,
      short = h < 581 && !portrait;
    const { points, dx, dy, left, top, width, height } = geometry(page, next, t, px, py, portrait);
    const opening = mix(page === 0 ? 1 : 0, next === 0 ? 1 : 0, t);
    const maxW = w * (portrait ? 0.96 : short ? 0.65 : 0.736 + 0.066 * opening);
    const maxH = h * (portrait ? (h > 1.6 * w ? 0.398 : 0.46) : short ? 0.575 : 0.62 + 0.078 * opening);
    // Fix the physical scale at rest and let the strip contract during a turn.
    const scale = min(maxW / 4.72, maxH / 2.85, maxW / width, maxH / height);
    const cx = w * (portrait ? 0.5 : short ? 0.413 : 0.427 + 0.028 * opening);
    const cy = h * (portrait ? 0.473 : short ? 0.528 : 0.526 + 0.006 * opening);
    const ox = cx - (left + width / 2) * scale,
      oy = cy - (top + height / 2) * scale;
    if (position === goal) {
      const edge = (p, v) => [ox + (p.x + v * dx) * scale, oy + (p.y + v * dy) * scale];
      const corners = [points[0]];
      for (let k = 1; k < 6; k++) corners.push(points.find((p) => p.u >= k));
      corners.push(points.at(-1));
      topEdge = corners.map((p) => edge(p, 0));
      axis = [dx * scale, dy * scale];
      const outline = topEdge.concat(corners.reverse().map((p) => edge(p, 1)));
      inspect.style.clipPath =
        'polygon(' + outline.map(([x, y]) => x.toFixed(1) + 'px ' + y.toFixed(1) + 'px').join(',') + ')';
    }
    shade.setTransform(0.15, 0, 0, 0.15, 0, 0);
    shade.filter = 'blur(' + limit(0.00175 * w, 1.1, 4) + 'px)';
    shade.clearRect(0, 0, w, h);
    shade.beginPath();
    const outline = (p, v) => {
      const lift = 0.05 + 0.18 * max(0, p.z + 0.22);
      shade.lineTo(ox + (p.x + v * dx + lift * 0.45) * scale, oy + (p.y + v * dy + lift) * scale);
    };
    points.forEach((p) => outline(p, 0));
    for (let i = points.length - 1; i >= 0; i--) outline(points[i], 1);
    shade.closePath();
    shade.fillStyle = '#1a1318';
    shade.fill();

    ctx.resetTransform();
    ctx.clearRect(0, 0, paper.width, paper.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = position === goal && abs(px - tx) + abs(py - ty) < 0.004 ? 'medium' : 'low';
    const unit = ratio * scale;
    const cut = 6 * smooth(limit((t - 0.13) / 0.74));
    // Each span has a constant normal and an exact affine texture projection.
    // The moving ink boundary is tied to the fold phase, including in reverse.
    for (let j = 1; j < points.length; j++) {
      const p = points[j - 1],
        q = points[j];
      const du = q.u - p.u,
        u = p.u * foldWidth,
        dw = du * foldWidth;
      const ax = (unit * (q.x - p.x)) / dw,
        ay = (unit * (q.y - p.y)) / dw;
      const bx = (unit * dx) / a.height,
        by = (unit * dy) / a.height;
      const x = (ox + scale * p.x) * ratio,
        y = (oy + scale * p.y) * ratio;
      ctx.setTransform(ax, ay, bx, by, x, y);
      const overlap = min(dw * 0.3, 1.2 / Math.hypot(ax, ay));
      const split = limit((cut - p.u) * foldWidth, 0, dw);
      if (split > 0) ctx.drawImage(b, u, 0, split, a.height, 0, 0, split + overlap, a.height);
      if (split < dw)
        ctx.drawImage(a, u + split, 0, dw - split, a.height, split, 0, dw - split + overlap, a.height);
      const light = sin(q.a + py * 0.14) * 0.095;
      ctx.fillStyle = 'rgba(24,18,25,' + limit(0.077 - light, 0, 0.26) + ')';
      // End shading inside the feed holes so the paper edge stays transparent.
      ctx.fillRect(0, a.height * 0.055, dw + overlap, a.height * 0.89);
      ctx.fillStyle = 'rgba(36,30,40,.32)';
      ctx.fillRect(0, a.height - 1.8, dw + overlap, 2.8);
    }
    ctx.resetTransform();
  }
  function run(now) {
    frame = 0;
    const dt = min(0.04, (now - previous) / 1000);
    previous = now;
    // Analytically integrated, critically damped spring. Never queue animations.
    const k = 10.7,
      d = position - goal,
      change = velocity + k * d,
      decay = Math.exp(-k * dt);
    position = limit(goal + (d + change * dt) * decay, 0, sections.length - 1);
    velocity = (velocity - k * change * dt) * decay;
    if (abs(position - goal) < 0.001 && abs(velocity) < 0.015) {
      position = goal;
      velocity = 0;
      express = null;
    }
    px = mix(px, tx, 1 - Math.exp(-dt * 9));
    py = mix(py, ty, 1 - Math.exp(-dt * 9));
    draw();
    if (position !== goal || abs(px - tx) + abs(py - ty) > 0.003) repaint();
    else inspect.disabled = false;
  }
  function seek(i, instant = false) {
    goal = i;
    inspect.disabled = true;
    if (instant || motion.matches) {
      express = null;
      position = i;
      velocity = 0;
    } else if (abs(i - position) > 2.01 || express) {
      const start = express
        ? abs(position - express.end) < abs(position - express.start)
          ? express.end
          : express.start
        : Math.round(position);
      express = start === i ? null : { start, end: i };
      position = start;
      velocity = 0;
    }
    if (motion.matches) tx = ty = px = py = 0;
    if (prepared) {
      warm(i);
      repaint();
      preload();
    }
  }
  // Project the clicked fold onto the reading plane, then typeset it again at reading resolution.
  const inspect = document.querySelector('#inspect');
  const proof = document.querySelector('#proof'),
    sheet = proof.querySelector('canvas');
  let topEdge = [],
    axis = [],
    fold = 0;
  function present(index, opening = false) {
    const direction = Math.sign(index - fold);
    fold = (index + 6) % 6;
    const artwork = makePrint(goal, titles[goal], 1200, photos.get(goal), bodies[goal], fold);
    sheet.width = artwork.width;
    sheet.height = artwork.height;
    sheet.getContext('2d').drawImage(artwork, 0, 0);
    const label = titles[goal] + '　/　印样 0' + (fold + 1) + ' / 06';
    proof.querySelector('.bar span').textContent = label;
    sheet.setAttribute('aria-label', label);
    if (opening) showPanel(proof);
    if (motion.matches) return;
    if (opening) {
      const [x, y] = topEdge[fold],
        [xx, yy] = topEdge[fold + 1];
      const box = sheet.getBoundingClientRect();
      const matrix = [
        (xx - x) / box.width,
        (yy - y) / box.width,
        axis[0] / box.height,
        axis[1] / box.height,
        x - box.left,
        y - box.top,
      ];
      sheet.animate([{ transform: 'matrix(' + matrix.join(',') + ')' }, { transform: 'none' }], {
        duration: 660,
        easing: 'cubic-bezier(.18,.73,.19,1)',
      });
    } else {
      sheet.animate(
        [
          { transform: 'translateX(' + direction * 3 + '%)', opacity: 0.72 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 210, easing: 'ease-out' }
      );
    }
  }
  inspect.onclick = (e) => {
    if (!topEdge.length) return;
    const project = (x, y) => x * axis[1] - y * axis[0];
    const pick = project(e.clientX, e.clientY);
    const n = topEdge.findIndex(([x, y]) => project(x, y) > pick);
    present(e.detail ? limit(n - 1, 0, 5) : 2, true);
  };
  proof.querySelector('.back').onclick = () => present(fold - 1);
  proof.querySelector('.forward').onclick = () => present(fold + 1);
  proof.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      present(fold + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  const observer = new ResizeObserver(resize);
  document.fonts
    .load('780 48px "Inter Tight"')
    .catch(() => {})
    .then(() => {
      prepared = true;
      resize();
      draw();
      inspect.disabled = false;
      observer.observe(paper);
      preload();
    });
  window.addEventListener(
    'pointermove',
    (e) => {
      if (motion.matches || e.pointerType !== 'mouse' || document.querySelector('dialog[open]')) return;
      tx = limit(e.clientX / w) * 2 - 1;
      ty = limit(e.clientY / h) * 2 - 1;
      repaint();
    },
    { passive: true }
  );
  document.documentElement.addEventListener('pointerleave', () => {
    tx = ty = 0;
    repaint();
  });
  motion.addEventListener('change', () => seek(goal, true));
  return seek;
}
