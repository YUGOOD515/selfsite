import { makePrint, palette, readPalette } from './print.js';
import { createProof } from './proof.js';

const { cos, sin, abs, PI, min, max } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const limit = (x, lo = 0, hi = 1) => min(hi, max(lo, x));
const smooth = (x) => x * x * (3 - 2 * x);

// SVG covers can have a viewBox but no intrinsic pixel dimensions. Give them
// a print size so createImageBitmap can send them to the press as well.
async function coverBitmap(image) {
  if (!image?.naturalWidth) return;
  try {
    if (image.src.endsWith('.svg')) {
      const resizeWidth = 1200;
      const resizeHeight = Math.round((resizeWidth * image.naturalHeight) / image.naturalWidth);
      return await createImageBitmap(image, { resizeWidth, resizeHeight });
    }
    return await createImageBitmap(image);
  } catch {
    // Older browsers can still draw the source directly on the main canvas.
    return;
  }
}

// Fold angles in radians. The seven hinges share a single, inextensible cross section.
// Each spread has a different resting shape. Positive z rises off the table.
const cuts = [
  [0.88, 0.78, 0.86, 0.76, 0.97, 0.83],
  [0.62, 0.95, 0.56, 0.75, 0.92, 0.9],
  [0.98, 0.97, 0.67, 0.64, 0.8, 0.76],
  [0.65, 0.78, 0.95, 0.83, 0.67, 0.92],
  [0.89, 0.69, 0.57, 0.82, 0.93, 0.76],
  [0.9, 0.96, 0.48, 0.59, 0.98, 1.04],
  [0.55, 0.83, 0.6, 0.78, 0.56, 0.85],
  [0.95, 0.68, 0.72, 0.89, 0.69, 0.96],
  [0.75, 0.87, 0.57, 0.89, 0.62, 0.94],
  [0.57, 0.65, 0.7, 0.83, 0.87, 1.01],
  [0.78, 0.92, 0.58, 0.77, 0.64, 0.95],
  [1.03, 0.78, 0.65, 0.62, 0.88, 0.91],
  [0.75, 0.6, 0.55, 0.58, 0.76, 0.83],
];

function geometry(shape, phase, turn, pointerX, pointerY, portrait) {
  const roll = -(portrait ? 0.47 : 0.32) + pointerX * 0.055 + 0.065 * shape[6] + turn * 0.026;
  const pitch = 0.65 + pointerY * 0.085 + turn * 0.018;
  const slope = (i) => {
    const wave = turn * cos(i * 1.17 - phase);
    return (i % 2 ? -1 : 1) * limit(shape[i] + wave * 0.055 - turn * 0.044, 0.25, 1.15);
  };
  const angles = cuts[0].map((_, i) => slope(i));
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
      const curl = (d - 0.5) * 0.05 * (i % 2 ? -1 : 1);
      const swell = 0.092 * turn * sin((i + d) * 1.67 - phase);
      add(i + d, limit(a + curl + swell, -1.22, 1.22));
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

export function createRibbon(sections, cover, motion, paintText) {
  const paper = document.querySelector('#paper'),
    shadow = document.querySelector('#shadow');
  const ctx = paper.getContext('2d'),
    shade = shadow.getContext('2d');
  const prints = new Map();
  const previews = new Map();
  const previewWidth = 150;
  const photos = new Map();
  const pending = new Set();
  const drafts = new Set();
  const titles = [], bodies = [];
  function readCopy() {
    sections.forEach((p, i) => {
      titles[i] = i ? p.dataset.name : 'folio.';
      bodies[i] = [p.querySelector('h2')?.textContent, p.querySelector('.essay p')?.textContent];
    });
  }
  readCopy();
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
  let revision = 0;
  // Six hinge angles, camera roll, and the larger framing used on the cover.
  const poses = cuts.map((angles, i) => [...angles, sin(i * 1.8), i === 0 ? 1 : 0]);
  const shape = poses[0].slice();
  let phase = 0,
    turn = 0,
    settling = false;
  const repaint = () => {
    if (!frame && prepared) frame = requestAnimationFrame(run);
  };

  let worker;
  if (typeof OffscreenCanvas !== 'undefined' && typeof Worker !== 'undefined') {
    try {
      worker = new Worker(new URL('./press.js', import.meta.url), { type: 'module' });
      worker.onmessage = ({ data: { index, width, bitmap, fold, preview, draft, revision: printed } }) => {
        if (printed !== revision) {
          bitmap.close();
          preview?.close();
          return;
        }
        if (fold != null) {
          proof.accept(index, fold, bitmap);
          return;
        }
        if (draft) {
          drafts.delete(index);
          if (pending.has(index) && !previews.has(index)) previews.set(index, bitmap);
          else bitmap.close();
          if (position !== goal) repaint();
          return;
        }
        pending.delete(index);
        if (preview || width === previewWidth) {
          previews.get(index)?.close?.();
          previews.set(index, preview || bitmap);
        }
        if (width === foldWidth && abs(index - goal) <= 1) {
          prints.get(index)?.close?.();
          prints.set(index, bitmap);
        } else if (width !== previewWidth) bitmap.close();
        if (abs(index - goal) <= 1 && !prints.has(index)) warm(index);
        if (position !== goal || index === goal) repaint();
      };
      worker.onerror = () => {
        worker?.terminate();
        worker = null;
        pending.clear();
        preload();
        repaint();
      };
    } catch {
      /* Direct drawing remains available. */
    }
  }
  function getPrint(i) {
    const fast = abs(velocity) > 2.65;
    const low = previews.get(i),
      full = prints.get(i);
    if (low && (fast || !full)) return low;
    if (full) return full;
    // Never rasterize a missing spread inside an animation frame when a
    // worker is available. A short initial wait avoids blocking input.
    if (worker) {
      warm(i);
      return null;
    }
    const width = position === goal ? foldWidth : previewWidth;
    const print = makePrint(i, titles[i], width, photos.get(i), bodies[i]);
    (width === foldWidth ? prints : previews).set(i, print);
    return print;
  }
  function needsPrint(i) {
    return sections[i] && !pending.has(i) && !prints.has(i) && (!previews.has(i) || abs(goal - i) <= 1);
  }
  // A slow cover download must not stop a multi-page turn. Keep the print
  // layout and its captions while the photograph is still in transit.
  function preparePass(i) {
    if (i === goal || !sections[i] || prints.has(i) || previews.has(i) || drafts.has(i)) return;
    warm(i);
    if (!photos.has(i) || photos.get(i).complete) return;
    drafts.add(i);
    worker.postMessage({
      index: i,
      title: titles[i],
      body: bodies[i],
      width: previewWidth,
      colors: palette,
      revision,
      draft: true,
    });
  }
  async function warm(i) {
    if (!needsPrint(i)) return;
    const requested = revision;
    pending.add(i);
    const source = cover(sections[i]);
    if (source && !photos.has(i)) {
      const image = new Image();
      photos.set(i, image);
      image.decoding = 'async';
      if (source.endsWith('.svg')) {
        image.src = source.replace('assets/', 'assets/thumbs/').replace(/\.svg$/, '.webp');
        // Older local asset bundles only contain the original SVG.
        await image.decode().catch(() => {
          image.src = source;
        });
      } else image.src = source;
    }
    const image = photos.get(i);
    if (image) await image.decode().catch(() => {});
    if (requested !== revision) return;
    const width = abs(goal - i) <= 1 ? foldWidth : previewWidth;
    if (worker) {
      const bitmap = await coverBitmap(image);
      if (requested !== revision) {
        bitmap?.close();
        return;
      }
      if (worker && (bitmap || !image?.naturalWidth)) {
        worker.postMessage(
          {
            index: i,
            title: titles[i],
            body: bodies[i],
            width,
            previewWidth,
            revision,
            image: bitmap,
            colors: palette,
          },
          bitmap ? [bitmap] : []
        );
        return;
      }
      bitmap?.close();
    }
    pending.delete(i);
    const print = makePrint(i, titles[i], width, image, bodies[i]);
    (width === foldWidth ? prints : previews).set(i, print);
    repaint();
  }
  let preloadTimer;
  function preload() {
    clearTimeout(preloadTimer);
    for (const [index, sheet] of prints) {
      if (abs(index - goal) > 1 && abs(index - position) > 1) {
        sheet.close?.();
        prints.delete(index);
      }
    }
    // Prepare the actual path first, then cache small versions of the rest.
    const queue = new Set();
    const direction = Math.sign(goal - position);
    if (direction) for (let i = Math.round(position); i !== goal; i += direction) queue.add(i);
    for (let j = 1; j < sections.length; j++) queue.add(goal + j).add(goal - j);
    function next() {
      for (const i of queue) {
        queue.delete(i);
        if (!needsPrint(i)) continue;
        warm(i);
        preloadTimer = setTimeout(next, worker ? 35 : 110);
        break;
      }
    }
    preloadTimer = setTimeout(next, worker ? 0 : 90);
  }

  function resize() {
    const rect = paper.getBoundingClientRect();
    if (w === rect.width && h === rect.height) return;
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
    }
    warm(goal);
    preload();
    repaint();
  }
  function draw() {
    if (!w || !h) return;
    const page = Math.floor(position);
    const next = min(page + 1, sections.length - 1);
    const t = position - page;
    const a = getPrint(page);
    if (!a) return;
    const b = t ? getPrint(next) : a;
    if (!b) return;
    const portrait = w / h <= 1.1,
      short = h < 581 && !portrait;
    const { points, dx, dy, left, top, width, height } = geometry(shape, phase, turn, px, py, portrait);
    const opening = shape[7];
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
      inspect.disabled = false;
    }
    if (proof.active && topEdge.length) {
      proof.draw({ ctx, shade, cast: palette.cast, w, h, ratio, topEdge, axis, base: a, foldWidth: a.width / 6 });
      return;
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
    shade.fillStyle = palette.cast;
    shade.fill();

    ctx.resetTransform();
    ctx.clearRect(0, 0, paper.width, paper.height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = position === goal && abs(px - tx) + abs(py - ty) < 0.004 ? 'medium' : 'low';
    const unit = ratio * scale;
    // Use folds as the unit, regardless of texture resolution. Easing the feed
    // at each integer would brake and restart the print at every page boundary.
    const feed = 6 * t;
    for (let j = 1; j < points.length; j++) {
      const p = points[j - 1],
        q = points[j];
      const dw = q.u - p.u;
      const ax = (unit * (q.x - p.x)) / dw,
        ay = (unit * (q.y - p.y)) / dw;
      const bx = unit * dx,
        by = unit * dy;
      const x = (ox + scale * p.x) * ratio,
        y = (oy + scale * p.y) * ratio;
      ctx.setTransform(ax, ay, bx, by, x, y);
      const overlap = min(dw * 0.3, 1.2 / Math.hypot(ax, ay));
      const src = p.u + feed;
      const split = limit(6 - src, 0, dw);
      if (split > 1e-6)
        ctx.drawImage(a, (src * a.width) / 6, 0, (split * a.width) / 6, a.height, 0, 0, split + overlap, 1);
      if (dw - split > 1e-6)
        ctx.drawImage(
          b,
          (max(0, src - 6) * b.width) / 6,
          0,
          ((dw - split) * b.width) / 6,
          b.height,
          split,
          0,
          dw - split + overlap,
          1
        );
      const light = sin(q.a + py * 0.14) * 0.095;
      ctx.fillStyle = 'rgba(24,18,25,' + limit(0.077 - light, 0, 0.26) + ')';
      // End shading inside the feed holes so the paper edge stays transparent.
      ctx.fillRect(0, 0.055, dw + overlap, 0.89);
      ctx.fillStyle = 'rgba(36,30,40,.32)';
      ctx.fillRect(0, 1 - 1.8 / (foldWidth * 1.3), dw + overlap, 2.8 / (foldWidth * 1.3));
    }
    ctx.resetTransform();
  }
  function run(now) {
    frame = 0;
    const dt = min(0.04, (now - previous) / 1000);
    previous = now;
    // A continuous coordinate spans all ten spreads. Changing the destination
    // preserves the sub-page position and momentum, even on rapid reversals.
    const distance = goal - position;
    const pace = min(5.8, 1.78 + 2.4 * max(0, abs(distance) - 1));
    const target = limit(8.4 * distance, -pace, pace);
    const nextVelocity = mix(velocity, target, 1 - Math.exp(-dt * 15));
    const step = nextVelocity * dt;
    const candidate =
      step * distance >= 0 && abs(step) >= abs(distance)
        ? goal
        : limit(position + step, 0, sections.length - 1);
    // Test the two actual sources of the next frame, even when coasting
    // past an integer after a reversal. The worker wakes us when ready.
    if (worker && distance) {
      if (abs(distance) > 1) preparePass(Math.round(position) + Math.sign(distance));
      const left = getPrint(Math.floor(candidate));
      const right = getPrint(Math.ceil(candidate));
      if (!left || !right) return;
    }
    velocity = nextVelocity;
    position = candidate;
    if (abs(position - goal) < 0.00035) {
      position = goal;
      velocity = 0;
    }
    if (distance) paintText(position, velocity);
    const speed = abs(velocity);
    const strength = limit(speed / 1.8) * (1 - 0.81 * smooth(limit((speed - 1.65) / 3.6)));
    turn = mix(turn, strength, 1 - Math.exp(-dt * 14));
    phase += dt * limit(velocity * 4.8, -8, 8);
    const page = Math.floor(position);
    const next = min(page + 1, sections.length - 1);
    const blend = smooth(position - page);
    const damping = 1 - Math.exp(-dt * (18 - 12 * limit(speed / 5.8)));
    settling = turn > 0.001;
    for (let i = 0; i < shape.length; i++) {
      const rest = mix(poses[page][i], poses[next][i], blend);
      shape[i] = mix(shape[i], rest, damping);
      if (abs(shape[i] - rest) > 0.00045) settling = true;
    }
    if (!settling && position === goal) {
      Object.assign(shape, poses[goal]);
      turn = 0;
    }
    px = mix(px, tx, 1 - Math.exp(-dt * 9));
    py = mix(py, ty, 1 - Math.exp(-dt * 9));
    const moving = proof.advance(dt);
    draw();
    if (moving || settling || position !== goal || abs(px - tx) + abs(py - ty) > 0.003) repaint();
  }
  function seek(i, instant = false) {
    goal = i;
    inspect.disabled = true;
    if (instant || motion.matches) {
      position = i;
      velocity = turn = phase = 0;
      settling = false;
      Object.assign(shape, poses[i]);
      paintText(position, 0);
    }
    if (motion.matches) tx = ty = px = py = 0;
    if (prepared) {
      warm(i);
      repaint();
      preload();
    }
  }
  const inspect = document.querySelector('#inspect');
  let topEdge = [],
    axis = [];
  const proof = createProof({
    motion,
    repaint,
    title: (i) => titles[i],
    requestPrint: async (index, fold) => {
      const requested = revision;
      const image = fold === 2 ? photos.get(index) : null;
      if (image) await image.decode().catch(() => {});
      const bitmap = worker && (await coverBitmap(image));
      if (requested !== revision) {
        bitmap?.close();
        return;
      }
      if (worker && (bitmap || !image?.naturalWidth)) {
        worker.postMessage(
          {
            index,
            title: titles[index],
            width: 1200,
            revision,
            fold,
            image: bitmap,
            body: bodies[index],
            colors: palette,
          },
          bitmap ? [bitmap] : []
        );
      } else {
        bitmap?.close();
        proof.accept(index, fold, makePrint(index, titles[index], 1200, image, bodies[index], fold));
      }
    },
  });
  // A system appearance change can arrive mid-turn or with a print enlarged.
  // Keep the current coordinates, drop only the textures and reject stale replies.
  new MutationObserver(() => {
    readCopy();
    if (!prepared) {
      readPalette();
      return;
    }
    revision++;
    readPalette();
    for (const cache of [prints, previews]) {
      cache.forEach((sheet) => sheet.close?.());
      cache.clear();
    }
    pending.clear();
    drafts.clear();
    warm(Math.round(position));
    warm(goal);
    proof.reprint();
    preload();
    repaint();
  }).observe(document.documentElement, { attributeFilter: ['data-theme', 'lang'] });
  inspect.onclick = (e) => {
    if (!topEdge.length || proof.active) return;
    const project = (x, y) => x * axis[1] - y * axis[0];
    const pick = project(e.clientX, e.clientY);
    const n = topEdge.findIndex(([x, y]) => project(x, y) > pick);
    proof.open(goal, e.detail ? limit(n < 0 ? 5 : n - 1, 0, 5) : 2);
  };
  const observer = new ResizeObserver(resize);
  document.fonts
    .load('780 48px "Inter Tight"')
    .catch(() => {})
    .then(() => {
      prepared = true;
      resize();
      draw();
      inspect.disabled = position !== goal || !topEdge.length;
      observer.observe(paper);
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
