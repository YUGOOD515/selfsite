// One camera move, one horizontal position in folds. The dialog only captures input:
// the live ribbon underneath is also the object that comes forward and returns.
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
  const pink = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim();
  const prints = new Map();
  const pending = new Set();
  let focus = 0,
    target = 0,
    speed = 0,
    approach = 0,
    closing = false,
    drag = null;
  let page = -1,
    lastLabel = -1,
    pitch = 1,
    unit = 1,
    origin = 0;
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
    surface.setAttribute('aria-label', title(page) + '，第 ' + (fold + 1) + ' 折，共 6 折');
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
    page = index;
    closing = false;
    focus = target = origin = fold;
    speed = 0;
    lastLabel = -1;
    approach = motion.matches ? 1 : 0;
    dialog.querySelector('.bar span').textContent = title(index) + '　/　纸带印样';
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
    origin = wrap(target);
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
  function draw({ ctx, shade, w, h, ratio, topEdge, axis, base, foldWidth }) {
    // A common row of hinges keeps both the paper and its perforations continuous.
    // The active face is exactly flat (1 : 1.3). Wings turn away from the reader.
    const t = smooth(approach);
    const lift = sin(t * PI);
    unit = min(w * 0.79, h * 0.539, (h - 112) / 1.3);
    unit = max(1, unit);
    const reach = clamp(((w * 0.94) / unit - 1) / 2, 0.1, 0.98);
    pitch = unit * (0.5 + 0.5 * reach * Math.tanh(0.96 / reach));
    const moving = abs(focus - round(focus));
    const surge = motion.matches ? 0 : sin(PI * moving) ** 2;
    const scale = unit * (1 - 0.018 * surge);
    const center = h * 0.495;
    const dx = axis[0] * (1 - t),
      dy = mix(axis[1], scale * 1.3, t);
    const baseIndex = Math.round((focus - origin) / 6) * 6;
    function hinge(i) {
      const distance = i - 0.5 - focus,
        r = max(0, abs(distance) - 0.5);
      const far = Math.tanh((r * 0.96) / reach);
      const x = r ? Math.sign(distance) * (0.5 + reach * far) : distance;
      const y = far * (0.018 + 0.112 * sin((r - 0.5) * PI)) * min(1, reach * 2) * clamp(2.55 - r);
      const wave = surge * (0.054 * sin((i - 0.5) * 1.48 - focus * 4.62) - 0.008);
      const src = topEdge[clamp(i - baseIndex, 0, 6)];
      return {
        x: mix(src[0], w * 0.5 + x * scale, t),
        y: mix(src[1], center + scale * (y + wave - 0.65), t) - lift * unit * 0.084,
      };
    }
    const lo = min(baseIndex, Math.floor(focus) - 3),
      hi = max(baseIndex + 6, Math.ceil(focus) + 4);
    const nodes = [];
    for (let i = lo; i <= hi; i++) nodes.push(hinge(i));
    shade.setTransform(0.15, 0, 0, 0.15, 0, 0);
    shade.clearRect(0, 0, w, h);
    shade.filter = 'blur(' + clamp(0.005 * unit, 1.1, 5) + 'px)';
    shade.beginPath();
    const drop = unit * (0.042 + 0.055 * lift + 0.016 * surge);
    for (const p of nodes) shade.lineTo(p.x, p.y + drop);
    for (let i = nodes.length - 1; i >= 0; i--) shade.lineTo(nodes[i].x + dx, nodes[i].y + dy + drop);
    shade.closePath();
    shade.fillStyle = '#231621';
    shade.fill();

    ctx.resetTransform();
    ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.imageSmoothingQuality = approach === 1 && !moving ? 'medium' : 'low';
    hit = [];
    for (let i = lo; i < hi; i++) {
      const p = nodes[i - lo],
        q = nodes[i - lo + 1];
      const span = q.x - p.x;
      const k = wrap(i);
      if (span < 1.5) continue;
      const offset = abs(i - focus);
      const depth = smooth(clamp(offset));
      const hiRes = prints.get(k);
      const art = hiRes || base;
      const sw = hiRes ? art.width : foldWidth,
        sh = art.height,
        start = hiRes ? 0 : k * sw;
      hit.push({ index: i, left: p.x, right: q.x, top: min(p.y, q.y), bottom: max(p.y, q.y) + dy });
      // Project the perforated stock. On the reading plane, fit the ink with a
      // single scale, including mid-drag. A folding wing never squeezes the text.
      ctx.setTransform(
        (span * ratio) / sw,
        ((q.y - p.y) * ratio) / sw,
        (dx * ratio) / sh,
        (dy * ratio) / sh,
        p.x * ratio,
        p.y * ratio
      );
      const overlap = min(sw * 0.04, sw / (span * ratio));
      const flat = smooth(clamp((t - 0.38) / 0.62));
      // Subdivide the perforated margins along a travelling parabolic bend.
      // Both ends meet the next hinge exactly. The type is painted separately.
      const bend = sh * t * surge * 0.018 * sin(i * 1.48 - focus * 4.62) * clamp(span / scale);
      const pieces = abs(bend) > 0.45 ? 10 : 1;
      for (let j = 0; j < pieces; j++) {
        const u = j / pieces,
          v = (j + 1) / pieces;
        const y = 4 * bend * u * (1 - u),
          endY = 4 * bend * v * (1 - v);
        ctx.save();
        ctx.transform(1, ((endY - y) * pieces) / sw, 0, 1, sw * u, y);
        for (const edge of [0, 0.94]) {
          ctx.drawImage(
            art,
            start + sw * u,
            edge * sh,
            sw / pieces,
            0.06 * sh,
            0,
            edge * sh,
            sw / pieces + overlap,
            0.06 * sh
          );
        }
        ctx.restore();
      }
      ctx.beginPath();
      ctx.moveTo(0, 0.057 * sh);
      ctx.quadraticCurveTo(sw / 2, 0.057 * sh + 2 * bend, sw + overlap, 0.057 * sh);
      ctx.lineTo(sw + overlap, 0.943 * sh);
      ctx.quadraticCurveTo(sw / 2, 0.943 * sh + 2 * bend, 0, 0.943 * sh);
      ctx.closePath();
      ctx.fillStyle = k === 1 || k === 4 ? pink : '#fff';
      ctx.fill();
      ctx.save();
      const fit = max(0, min(span, (dy - abs(p.y - q.y) * 1.15) / 1.3)) * (1 - (abs(bend) / sh) * 1.52);
      const midX = (p.x + q.x + dx) * 0.5,
        midY = (p.y + q.y + dy) * 0.5 + ((bend * dy) / sh) * 0.4;
      const border = 0.064;
      const vx = mix(span, fit, flat),
        vy = (q.y - p.y) * (1 - flat);
      const ux = dx * (1 - flat),
        uy = mix(dy, fit * 1.3, flat);
      ctx.globalAlpha = mix(1, smooth(clamp((fit / scale - 0.16) / 0.24)), flat);
      ctx.setTransform(
        (ratio * vx) / sw,
        (ratio * vy) / sw,
        (ratio * ux) / sh,
        (ratio * uy) / sh,
        ratio * (midX - (vx + ux) / 2),
        ratio * (midY - (vy + uy) / 2)
      );
      ctx.drawImage(
        art,
        start,
        sh * border,
        sw,
        sh * (1 - 2 * border),
        0,
        sh * border,
        sw,
        sh * (1 - 2 * border)
      );
      ctx.restore();
      const edge = i < focus ? sw : 0;
      const shadeAmount = depth * t;
      if (shadeAmount > 0.001 || t < 1) {
        const g = ctx.createLinearGradient(edge, 0, sw - edge, 0);
        const dark = 0.25 * shadeAmount + (1 - t) * (i % 2 ? 0.15 : 0.035);
        g.addColorStop(0, 'rgba(30,19,29,' + dark * 1.35 + ')');
        g.addColorStop(0.12, 'rgba(30,19,29,' + dark * 0.73 + ')');
        g.addColorStop(0.68, 'rgba(30,19,29,' + dark * 0.27 + ')');
        g.addColorStop(1, 'rgba(30,19,29,' + dark * 0.56 + ')');
        ctx.fillStyle = g;
        ctx.fill();
      }
      ctx.fillStyle = 'rgba(25,12,22,.23)';
      if (pieces === 1) ctx.fillRect(0, sh - 1.5, sw, 2);
    }
    ctx.resetTransform();
  }
  return {
    open,
    accept,
    advance,
    draw,
    get active() {
      return dialog.open;
    },
  };
}
