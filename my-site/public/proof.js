import { createRoll } from './roll.js';
import { t } from './locale.js';

// The dialog captures input. The projected ribbon moves from its original
// six folds onto one cylinder and returns to the same outline on close.
const { abs, exp, min, max, round, sin, PI } = Math;
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, lo = 0, hi = 1) => min(hi, max(lo, x));
const smooth = (t) => t * t * (3 - 2 * t);
const wrap = (i) => ((i % 6) + 6) % 6;
const number = (i) => String(i).padStart(2, '0');

export function createProof({ motion, repaint, title, requestPrint }) {
  const dialog = document.querySelector('#proof');
  const surface = dialog.querySelector('.proof-body');
  const label = dialog.querySelector('.proof-count');
  const chrome = document.documentElement.style;
  const prints = new Map();
  const pending = new Set();
  let roll;
  let focus = 0,
    target = 0,
    speed = 0,
    approach = 0,
    closing = false,
    drag = null;
  let page = -1,
    lastLabel = -1,
    pitch = 1;
  let hit = [];
  let lastWheel = -Infinity,
    wheelDelta = 0,
    wheelTurn = false;

  function prepare(i) {
    const fold = wrap(i);
    if (prints.has(fold) || pending.has(fold)) return;
    pending.add(fold);
    requestPrint(page, fold);
  }

  function accept(index, fold, bitmap) {
    if (!dialog.open || index !== page) {
      bitmap.close?.();
      return;
    }
    pending.delete(fold);
    prints.get(fold)?.close?.();
    prints.set(fold, bitmap);
    repaint();
  }
  function announce() {
    const fold = wrap(round(focus));
    if (lastLabel === fold) return;
    lastLabel = fold;
    prepare(fold);
    prepare(fold + 1);
    prepare(fold - 1);
    surface.setAttribute('aria-label', title(page) + ' · ' + t('第 {n} 折，共 6 折').replace('{n}', fold + 1));
    const active = document.createElement('b');
    active.textContent = number(fold + 1);
    label.replaceChildren(active, ' / 06');
    if (!motion.matches)
      label.animate(
        [
          { transform: 'scale(.86)', opacity: 0.56 },
          { transform: 'scale(1.045)', offset: 0.57 },
          { transform: 'scale(1)' },
        ],
        { duration: 370, easing: 'cubic-bezier(.2,.73,.22,1)' }
      );
  }

  function open(index, fold) {
    if (dialog.open) return;
    if (roll === undefined) roll = createRoll(document.querySelector('#paper'), repaint);
    page = index;
    closing = false;
    focus = target = fold;
    speed = 0;
    lastLabel = -1;
    approach = motion.matches ? 1 : 0;
    dialog.querySelector('.bar span').textContent = title(index) + '　/　' + t('纸带印样');
    dialog.showModal();
    announce();
    repaint();
  }
  function release() {
    const id = drag?.id;
    drag = null;
    surface.classList.remove('dragging');
    if (id != null && surface.hasPointerCapture(id)) surface.releasePointerCapture(id);
  }
  function reset() {
    if (dialog.open) return;
    roll?.clear();
    release();
    chrome.removeProperty('--scene');
    dialog.style.removeProperty('--controls');
    prints.forEach((p) => p.close?.());
    prints.clear();
    pending.clear();
    approach = 0;
    page = -1;
    repaint();
  }
  function close() {
    if (closing) return;
    release();
    closing = true;
    target = round(focus);
    const origin = wrap(target);
    focus += origin - target;
    target = origin;
    speed = 0;
    if (motion.matches) dialog.close();
    repaint();
  }
  dialog.addEventListener('close', reset);
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  dialog.querySelector('.dismiss').onclick = close;

  function move(to) {
    if (closing) return;
    release();
    target = to;
    prepare(to);
    if (motion.matches) {
      focus = to;
      speed = 0;
    }
    repaint();
  }
  dialog.querySelector('.back').onclick = () => move(target - 1);
  dialog.querySelector('.forward').onclick = () => move(target + 1);
  dialog.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault();
      move(target + (e.key === 'ArrowLeft' ? -1 : 1));
    }
  });
  surface.addEventListener(
    'wheel',
    (e) => {
      if (drag || e.ctrlKey || abs(e.deltaX) <= abs(e.deltaY)) return;
      e.preventDefault();
      const now = performance.now();
      if (now - lastWheel > 145 || wheelDelta * e.deltaX < 0) {
        wheelDelta = 0;
        wheelTurn = false;
      }
      lastWheel = now;
      wheelDelta += e.deltaX * (e.deltaMode ? 24 : 1);
      if (!wheelTurn && abs(wheelDelta) > 36) {
        move(target + Math.sign(wheelDelta));
        wheelTurn = true;
      }
    },
    { passive: false }
  );

  surface.addEventListener('pointerdown', (e) => {
    if (closing || !e.isPrimary || e.button !== 0 || drag) return;
    surface.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      last: e.clientX,
      at: e.timeStamp,
      focus,
      velocity: 0,
      moved: false,
    };
    surface.classList.add('dragging');
    speed = 0;
  });
  function pull(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = drag.x - e.clientX;
    if (!drag.moved && abs(dx) < 4) return;
    drag.moved = true;
    const dt = e.timeStamp - drag.at;
    if (dt > 0) {
      const slope = ((drag.last - e.clientX) * 1000) / (pitch * max(8, dt));
      drag.velocity = mix(drag.velocity, clamp(slope, -6, 6), 1 - exp(-dt / 42));
      drag.last = e.clientX;
      drag.at = e.timeStamp;
    }
    focus = drag.focus + dx / pitch;
    repaint();
  }
  surface.addEventListener('pointermove', pull);
  function finish(e) {
    if (!drag || drag.id !== e.pointerId) return;
    const cancel = e.type !== 'pointerup';
    if (!cancel && e.clientX !== drag.last) pull(e);
    const { moved, velocity, at, x, y } = drag;
    release();
    if (!moved && !cancel && abs(e.clientY - y) < 8) {
      const side = hit.find((f) => x >= f.left && x <= f.right && y >= f.top && y <= f.bottom);
      if (side) {
        move(side.index);
        return;
      }
    }
    speed = cancel || motion.matches ? 0 : velocity * exp(-max(0, e.timeStamp - at - 36) / 55);
    // A held pull settles on the closest panel. A short flick may advance one more.
    const impulse = clamp(speed * 0.125, -0.72, 0.72);
    const destination = round(focus + impulse);
    if (speed * (destination - focus) < 0) speed = 0;
    move(destination);
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    surface.addEventListener(event, finish);

  function advance(dt) {
    if (!dialog.open) return false;
    approach = motion.matches ? (closing ? 0 : 1) : clamp(approach + dt * (closing ? -1 / 0.62 : 1 / 0.78));
    if (closing && !approach) {
      roll?.clear();
      dialog.close();
      chrome.removeProperty('--scene');
      return false;
    }
    if (!drag) {
      // Exact spring solution retains both velocity and position when interrupted.
      const k = 10.6,
        d = focus - target,
        v = speed + k * d,
        decay = exp(-k * dt);
      const maxStep = min(5.8, max(2.35, abs(d) * 2.5, abs(speed) * 0.9)) * dt;
      focus += clamp(target + (d + v * dt) * decay - focus, -maxStep, maxStep);
      speed = clamp((speed - v * k * dt) * decay, -5.8, 5.8);
      if (motion.matches || (abs(focus - target) < 0.0007 && abs(speed) < 0.012)) {
        focus = target;
        speed = 0;
      }
    }
    announce();
    if (approach < 1 || closing || chrome.getPropertyValue('--scene') !== '0') {
      chrome.setProperty('--scene', String(1 - smooth(clamp(approach * 2.9))));
      dialog.style.setProperty('--controls', String(smooth(clamp((approach - 0.46) / 0.48))));
    }
    return closing || approach < 1 || (!drag && focus !== target);
  }
  function draw({ ctx, shade, cast, w, h, ratio, topEdge, axis, base, foldWidth }) {
    const t = smooth(approach);
    const lift = sin(t * PI);
    const unit = max(1, min(w * 0.79, h * 0.55, (h - 112) / 1.3));
    const cx = w * 0.5,
      cy = h * 0.505;
    // Arc length is measured in prints. Keep the cylinder still and move the
    // texture around it. The camera only sees as far as the two tangents.
    const lens = 1.15;
    const half = min(w * 0.494, unit * 1.52);
    const radius = (half / unit) * Math.sqrt(1 + 2 * lens);
    const horizon = Math.acos(lens / (1 + lens));
    const extent = radius * horizon;
    const skew = axis[0] * (1 - t);
    const rise = lift * unit * 0.062;
    const first = Math.floor(focus + 0.5 - extent);
    const last = Math.ceil(focus + 0.5 + extent);
    const lo = t === 1 ? first : min(first, 0);
    const hi = t === 1 ? last : max(last, 6);
    const moving = approach !== 1 || drag || speed || focus !== target;
    function project(i, u) {
      const angle = clamp((i + u - 0.5 - focus) / radius, -horizon, horizon);
      const perspective = 1 / (1 + lens * (1 - Math.cos(angle)));
      const x = cx + unit * radius * sin(angle) * perspective;
      const y = cy - unit * (0.65 * perspective + 0.19 * (1 - perspective));
      const height = 1.3 * unit * perspective;
      if (t === 1) return { x, y, height };
      // Match the original six folds throughout the approach. Wraparound
      // prints emerge from the two ends instead of appearing all at once.
      const left = topEdge[clamp(i, 0, 6)];
      const right = topEdge[clamp(i + 1, 0, 6)];
      return {
        x: mix(mix(left[0], right[0], u), x, t),
        y: mix(mix(left[1], right[1], u), y, t) - rise,
        height: mix(axis[1], height, t),
      };
    }
    pitch = unit * 0.96;
    ctx.resetTransform();
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.imageSmoothingQuality = moving ? 'low' : 'medium';
    hit = [];
    const contour = [];
    // Each thin vertical sample includes both perforations, the artwork and
    // all the type. Adjacent samples share their projected boundary.
    const gpu = roll?.begin(w, h, half, t, mix(axis[1], 1.3 * unit, t));
    const pieces = gpu ? 64 : moving ? 35 : 160;
    const vertices = gpu && new Float32Array((pieces + 1) * 10);
    for (let i = lo; i < hi; i++) {
      const k = wrap(i);
      const hiRes = gpu || !moving ? prints.get(k) : null;
      const art = hiRes || base;
      const sw = hiRes ? art.width : foldWidth;
      const start = hiRes ? 0 : k * sw;
      let p = project(i, 0);
      function sample(j, point) {
        const u = (start + (j * sw) / pieces) / art.width;
        const { x, y, height } = point;
        vertices.set([x, y, u, 0, height, x + skew, y + height, u, 1, height], j * 10);
      }
      if (gpu) sample(0, p);
      let x = Math.round(p.x * ratio);
      for (let j = 1; j <= pieces; j++) {
        const q = project(i, j / pieces);
        if (gpu) sample(j, q);
        const end = Math.round(q.x * ratio);
        if (end > x) {
          if (!(j % 5) || j === 1 || j === pieces) contour.push(p);
          const top = (p.y + q.y) * 0.5;
          const height = (p.height + q.height) * 0.5;
          const slope = (q.y - p.y + (q.height - p.height) * 0.5) * ratio;
          const span = end - x;
          if (!gpu) {
            ctx.setTransform(span, slope, skew * ratio, height * ratio, x, top * ratio - slope * 0.5);
            ctx.drawImage(
              art,
              start + ((j - 1) * sw) / pieces,
              0,
              sw / pieces,
              art.height,
              0,
              0,
              1 + (skew ? 0.8 / span : 0),
              1
            );
          }
          hit.push({ index: i, left: p.x, right: q.x, top, bottom: top + height });
        }
        x = end;
        p = q;
      }
      contour.push(p);
      if (gpu) roll.draw(art, vertices);
    }
    ctx.resetTransform();
    // Shade the continuous surface, never individual prints. Both masks are
    // clipped by the paper alpha, including the holes along the two edges.
    function across(context, factor, stops) {
      const gradient = context.createLinearGradient((cx - half) * factor, 0, (cx + half) * factor, 0);
      for (const [distance, alpha] of stops) {
        const color = 'rgba(28,18,26,' + alpha + ')';
        gradient.addColorStop((1 - distance) / 2, color);
        gradient.addColorStop((1 + distance) / 2, color);
      }
      return gradient;
    }
    const fade = [
      [0, 1],
      [0.49, 1],
      [0.63, 0.96],
      [0.76, 0.78],
      [0.88, 0.4],
      [0.96, 0.07],
      [1, 0],
    ];
    function soften(context, factor) {
      context.globalCompositeOperation = 'destination-in';
      context.globalAlpha = 1;
      context.fillStyle = across(
        context,
        factor,
        fade.map(([x, a]) => [x, mix(1, a, t)])
      );
      context.fillRect(0, 0, context.canvas.width, context.canvas.height);
      context.globalCompositeOperation = 'source-over';
    }
    if (!gpu) {
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = t;
      ctx.fillStyle = across(ctx, ratio, [
        [0, 0],
        [0.24, 0.008],
        [0.5, 0.054],
        [0.72, 0.15],
        [0.9, 0.32],
        [1, 0.42],
      ]);
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      soften(ctx, ratio);
    }
    shade.resetTransform();
    shade.clearRect(0, 0, shade.canvas.width, shade.canvas.height);
    shade.setTransform(0.15, 0, 0, 0.15, 0, 0);
    shade.filter = 'blur(' + clamp(0.008 * unit, 1.2, 6) + 'px)';
    shade.beginPath();
    const drop = unit * (0.045 + 0.055 * lift);
    for (const p of contour) shade.lineTo(p.x, p.y + drop);
    for (let j = contour.length - 1; j >= 0; j--) {
      const p = contour[j];
      shade.lineTo(p.x + skew, p.y + p.height + drop);
    }
    shade.closePath();
    shade.fillStyle = cast;
    shade.fill();
    shade.resetTransform();
    shade.filter = 'none';
    soften(shade, 0.15);
  }
  return {
    open,
    reprint() {
      if (!dialog.open) return;
      roll?.releaseTextures();
      prints.forEach((sheet) => sheet.close?.());
      prints.clear();
      pending.clear();
      for (const offset of [0, 1, -1]) prepare(round(focus) + offset);
    },
    accept,
    advance,
    draw,
    get active() {
      return dialog.open;
    },
  };
}
