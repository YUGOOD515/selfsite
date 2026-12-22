import { createEngine, FOV, chain, move, size, turnX, turnY, turnZ } from './engine.js';
import { stages, WIDE, TALL, DEPTH } from './scenes.js';
import { createStrip, shots } from './strip.js';
import { PLAN, ORDER, place, stamp, wall, floor, ready } from './sheet.js';
import { content, t, bind, refresh, sync, label, apply, onLanguage, still } from './words.js';
import { onTheme, menuOpen, closeMenu } from './menu.js';
import { openZoom, zoomed } from './zoom.js';
import { readColors, rgb, color, postmark } from './paper.js';

const { sin, cos, tan, PI, abs, min, max, exp, log, hypot, sign, sqrt } = Math;
const $ = (s, e = document) => e.querySelector(s);
const clamp = (x, a = 0, b = 1) => min(b, max(a, x));
const smooth = (x) => x * x * (3 - 2 * x);
const ease3 = (t) => (1 - cos(PI * t)) / 2;
const mix = (a, b, k) => a + (b - a) * k;
const root = document.documentElement, canvas = $('#stage');

apply();
for (const el of document.querySelectorAll('[data-t]')) { const source = el.textContent.trim(); bind(el, () => t(source)); }
for (const el of document.querySelectorAll('[data-label]')) { const source = el.dataset.label; label(el, 'aria-label', () => t(source)); }
label($('meta[name=description]'), 'content', (source => () => t(source))($('meta[name=description]').content));

const engine = createEngine(canvas);
if (engine) start();
else root.classList.remove('js');

function start() {
  readColors();
  const strip = createStrip(engine);
  const now = { id: null, open: false }; // where the visitor wants to be
  let phase = 'home', scene = null, base = 'verdant', leaf = null, glide = null;
  let W, H, phone, nx, wide, view, pan = { x: 0, z: 0 }, slow = { x: 0, z: 0 };
  let time = 0, mx = 0, my = 0, tx = 0, ty = 0, hover = -1, scroll = 0, speed = 0, aim = null, shot = 0;
  const spring = (v, k = 34, c = 11.2) => ({ v, s: 0, k, c, to(goal, dt) { if (still.matches) { this.v = goal; this.s = 0; return; } this.s += ((goal - this.v) * this.k - this.s * this.c) * dt; this.v += this.s * dt; } });
  const stand = spring(0, 44, 11.4), open = spring(0, 11, 6.5), run = { a: 0, b: 0 };
  const cam = {};
  for (const k of ['x', 'y', 'z', 'l', 'pitch', 'yaw', 'sx', 'sy']) cam[k] = spring(0, 22, 9.4);

  // ---- sheet and stages
  const stampState = PLAN.map(() => ({ lift: spring(0, 120, 17), flip: -1, wait: 0 }));
  let stamps = [], marks = {}, rose, unroll = still.matches ? 1 : 0;
  const scaleOf = (id) => wide / place(id).w;
  const sheetAt = () => { const p = place(base), s = scaleOf(base); return { s, x: -p.x * s, z: -p.z * s, m: chain(size(s), move(-p.x, 0, -p.z)) }; };
  function rebase(id) {
    if (id === base) return;
    const a = place(base), s = scaleOf(base), b = place(id), q = scaleOf(id), k = q / s;
    cam.x.v = (cam.x.v / s + a.x - b.x) * q; cam.z.v = (cam.z.v / s + a.z - b.z) * q; cam.y.v *= k;
    for (const n of 'xyz') cam[n].s *= k;
    cam.l.v += log(k);
    base = id;
  }
  const cache = new Map();
  function stage(id) {
    let s = cache.get(id);
    if (!s) {
      const def = stages[id];
      s = { id, def, up: false, clock: 0, pieces: def.pieces().map((p) => ({ ...p, k: 0, v: 0, m: {} })) };
      s.queue = [...s.pieces].sort((a, b) => a.d - b.d);
    }
    cache.delete(id);
    cache.set(id, s);
    if (cache.size > (phone ? 3 : 5)) {
      for (const [key, old] of cache) {
        if (old === scene || old === leaf?.to || key === now.id || old === s) continue;
        for (const p of old.pieces) engine.free(p.tex);
        engine.free(old.wall); engine.free(old.floor);
        cache.delete(key);
        break;
      }
    }
    return s;
  }
  // One print per frame, so cutting paper never costs a frame of motion.
  function build(s, all) {
    do {
      if (!s.wall) s.wall = engine.texture(wall(s.id, wide, TALL, s.def));
      else if (!s.floor) s.floor = engine.texture(floor(wide, DEPTH, s.def));
      else if (s.queue.length) { const p = s.queue.shift(); p.tex = engine.texture(p.make()); }
      else return false;
    } while (all);
    return true;
  }

  // ---- where things are
  function layout() {
    W = innerWidth; H = innerHeight;
    const was = wide;
    phone = W < 700; nx = phone ? 0.66 : 1; wide = WIDE * nx;
    const g = parseFloat(getComputedStyle($('.top')).left);
    view = phone ? { h: now.id === 'intro' ? min(H * 0.22, W * 0.5) : min(H * 0.36, W * 0.88), y: 0, left: g } : { h: min(H * (H < 720 ? 0.44 : 0.5), W * 0.4), y: 0, left: g };
    view.y = max(phone ? 80 : 88, H * (phone ? 0.105 : 0.115)) + view.h / 2;
    view.W = W; view.H = H;
    root.style.setProperty('--under', view.y + view.h / 2 + 'px');
    engine.resize();
    if (was && was !== wide) for (const s of cache.values()) { engine.free(s.wall); engine.free(s.floor); s.wall = s.floor = null; }
  }
  const lens = 2 * tan(FOV / 2);
  function goals() {
    const a = W / H, tallish = a < 0.95, u = phone ? W * 0.205 : tallish ? W * 0.15 : max(W * 0.073, H * 0.116), q = sheetAt();
    const home = { x: pan.x * q.s + q.x, y: 0, z: pan.z * q.s + q.z, l: log((H / u / lens) * q.s), pitch: (phone ? 0.86 : 0.8) + my * 0.05, yaw: (tallish ? 0.4 : 0.47) - mx * 0.05, sx: tallish ? 0.3 : 0.48, sy: tallish ? 0.42 : 0.38 };
    if (phase === 'home' || phase === 'about' || (phase === 'hinge' && !now.id)) return home;
    const d = max(wide / (tallish ? 0.88 : 0.74) / a, tallish ? 0 : (6.55 * H) / (H - 190)) / lens;
    const book = { x: 0, y: 1.72, z: 1.2, l: log(d), pitch: 0.35 + my * 0.05, yaw: (stages[(leaf?.to || scene)?.id]?.yaw || 0) * (tallish ? 0.2 : 1) - mx * 0.12, sx: 0, sy: tallish ? 0.09 : -0.02 };
    return open.v > 0.02 || now.open ? { ...book, l: log(d * 0.95), pitch: mix(book.pitch, 0.1 + my * 0.02, clamp(open.v * 1.4)), yaw: mix(book.yaw, -mx * 0.02, clamp(open.v * 1.4)) } : book;
  }

  // ---- going places
  function path() { return now.id ? '#' + (now.id === 'intro' ? 'about' : now.id + (now.open ? '/more' : '')) : location.pathname + location.search; }
  function go(id, more = false, mode = 'push') {
    if (id === now.id && more === now.open) return;
    const moved = id !== now.id;
    now.id = id;
    now.open = more;
    if (mode) history[mode + 'State'](null, '', path());
    if (id === null) pan = { ...pan };
    if (more) { if (moved || open.v < 0.05) { shot = 0; } aim = null; speed = 0; if (open.v < 0.05) scroll = 0; }
    show(moved);
  }
  function fromHash() {
    const [id, more] = location.hash.slice(1).split('/');
    if (id === 'about' || id === 'contact') return ['intro', true];
    return ORDER.includes(id) ? [id, more === 'more'] : [null, false];
  }
  addEventListener('popstate', () => go(...fromHash(), null));
  const step = (k) => { const i = ORDER.indexOf(now.id); go(ORDER[(i + k + ORDER.length) % ORDER.length], now.open, 'replace'); };

  // ---- the page around the paper
  const intro = $('.intro'), plate = $('.plate'), info = $('.info'), all = $('#all');
  let swap, leaving = [], last = 'verdant', told = 'verdant';
  bind($('h2', plate), () => content[last].title());
  bind($('p', plate), () => content[last].line());
  const told$ = () => content[told];
  bind($('.name', info), () => (told === 'intro' ? t('关于我') : told$().name));
  bind($('.title', info), () => (phone && told === 'intro' ? told$().title().replace(/ /g, '\u00a0').replace(/\n/g, '\u00a0· ') : told$().title()));
  bind($('.line', info), () => told$().line());
  const paras = [...info.querySelectorAll('.story p')];
  paras.forEach((p, i) => bind(p, () => told$().paras()[i] || ''));
  const pictures = () => shots(told);
  bind($('.caption', info), () => { const l = pictures(); return l.length ? `${shot + 1} / ${l.length}　${t(l[shot]?.label || '')}` : ''; });
  function links() {
    $('.links', info).replaceChildren(...told$().links().map(({ href, text }) => {
      const a = document.createElement('a');
      a.href = href;
      a.append(text, icon());
      if (href.startsWith('https')) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
      return a;
    }));
    const groups = $('.groups', info);
    groups.replaceChildren(...(told === 'fogharbor' ? [['galgameScenes', '场景档案'], ['galgameEndings', '结局画面'], ['galgamePortraits', '人物立绘']] : []).map(([key, name]) => {
      const b = document.createElement('button');
      b.textContent = t(name);
      b.onclick = () => { const i = pictures().findIndex((s) => s.group === key); toShot(i, true); };
      b.dataset.group = key;
      return b;
    }));
    $('.list', info).replaceChildren(...pictures().map((s, i) => {
      const li = document.createElement('li'), b = document.createElement('button');
      b.textContent = told === 'intro' ? s.label : `${t('放大查看')} · ${t(s.label)}`;
      b.onfocus = () => b.matches(':focus-visible') && toShot(i);
      b.onclick = () => pick(i);
      li.append(b);
      return li;
    }));
    credit();
  }
  function credit() {
    const s = pictures()[shot];
    $('.credits', info).replaceChildren(...(s?.sources || []).map((x) => Object.assign(document.createElement('a'), { textContent: t(x.label), href: x.href, target: '_blank', rel: 'noopener noreferrer' })));
    for (const b of info.querySelectorAll('.groups button')) b.setAttribute('aria-pressed', b.dataset.group === s?.group);
  }
  const icon = () => { const i = $('#arrow').content.firstElementChild.cloneNode(true); return i; };
  function show(moved) {
    closeMenu();
    const at = now.id === null ? 'home' : now.open ? 'open' : 'stage';
    const was = root.dataset.at;
    root.dataset.at = at;
    if (phone) layout();
    if (at === 'stage' || at === 'open') {
      if (now.id !== 'intro' && last !== now.id) { last = now.id; refresh(plate); }
      if (at === 'open' && told !== now.id) {
        told = now.id; shot = 0;
        const parts = [...info.querySelectorAll('.under, .who, .story, .links')], change = () => { leaving.forEach((a) => a.cancel()); leaving = []; sync(info); links(); info.scrollTop = 0; info.classList.toggle('about', told === 'intro'); };
        clearTimeout(swap);
        if (was !== 'open' || still.matches) change();
        else {
          leaving.push(...parts.map((p) => p.animate([{}, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 200, easing: 'ease-in', fill: 'forwards' })));
          swap = setTimeout(() => { change(); parts.forEach((p, i) => p.animate([{ opacity: 0, transform: 'translateY(14px)' }, {}], { duration: 520, delay: 160 + i * 60, easing: 'cubic-bezier(.2,.75,.2,1)', fill: 'backwards' })); }, 210);
        }
      }
    }
    const focused = document.activeElement;
    intro.inert = at !== 'home'; plate.inert = at !== 'stage'; info.inert = at !== 'open';
    all.inert = at === 'home' || now.id === 'intro';
    all.classList.toggle('on', !all.inert);
    if (focused !== document.body && document.activeElement !== focused || focused?.closest('[inert]')) ({ home: $('nav a', intro), stage: $('.view', plate), open: $('.close', info) })[at]?.focus({ preventScroll: true });
    document.title = (at === 'home' ? t('个人作品集') : now.id === 'intro' ? t('关于我') : content[now.id].name) + ' / folio.';
    if (at !== 'home') hover = -1;
    wake();
  }
  // A plain list of links stands behind the sheet for keyboards and screen readers.
  const nav = $('nav', intro);
  for (const id of ORDER) {
    const a = document.createElement('a');
    a.href = '#' + id;
    bind(a, () => content[id].name + ' · ' + content[id].title().replace(/\n/g, ' '));
    a.onclick = (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); go(id); };
    a.onfocus = () => { if (!a.matches(':focus-visible')) return; hover = PLAN.findIndex((p) => p[0] === id); const p = place(id); pan = { x: p.x * 0.5, z: clamp((p.z + p.h / 2) * 0.4, -2.6, 1) }; wake(); };
    a.onblur = () => { hover = -1; wake(); };
    nav.append(a);
  }
  $('.about-me').onclick = () => go('intro', true);
  $('.view', plate).onclick = () => go(now.id, true);
  $('.brand').onclick = (e) => { e.preventDefault(); if (now.id === null) { pan = { x: 0, z: 0 }; wake(); } else go(null); };
  all.onclick = () => go(null);
  const close = () => (now.id === 'intro' ? go(null) : go(now.id, false));
  $('.close', info).onclick = close;
  for (const box of [plate, info]) { $('.back', box).onclick = () => step(-1); $('.forward', box).onclick = () => step(1); }

  // ---- the long strip
  const reach = () => max(0, (strip.run?.total || 0) - (W - view.left * 2) / view.h);
  const shotPanel = (i) => strip.run?.list.find((p) => p.type === 'shot' && p.i === i && !p.old);
  function toShot(i, front) { const p = shotPanel(i); if (!p) return; const room = (W - view.left * 2) / view.h; aim = clamp(front ? p.from - 0.02 : (p.from + p.to) / 2 - room / 2, 0, reach()); shot = i; refresh($('.under', info)); credit(); wake(); }
  const rectOf = (i) => { const p = shotPanel(i); return p && { x: view.left + (p.from + 0.018 - scroll) * view.h, y: view.y - view.h * 0.415, w: (p.w - 0.036) * view.h, h: view.h * 0.83 }; };
  const pick = (i) => (told === 'intro' ? go(ORDER[i]) : zoom(i)); // on the front page's strip a picture leads to its project
  function zoom(i) { shot = i; openZoom(pictures(), i, rectOf, (n) => toShot(n)); }
  function panelAt(x, y) {
    if (!strip.run || abs(y - view.y) > view.h * 0.5) return null;
    const s = (x - view.left) / view.h + scroll;
    return strip.run.list.find((p) => !p.old && s >= p.from && s < p.to);
  }

  // ---- hands
  function ground(x, y) { // where a point on screen meets the sheet
    const c = engine.cam, X = ((x / W) * 2 - 1 - c.sx) * c.a / c.f, Y = (1 - (y / H) * 2 - c.sy) / c.f;
    const d = [0, 1, 2].map((i) => c.r[i] * X + c.u[i] * Y - c.b[i]);
    if (d[1] > -0.02) return null;
    const k = -c.eye[1] / d[1], q = sheetAt();
    return { x: (c.eye[0] + d[0] * k - q.x) / q.s, z: (c.eye[2] + d[2] * k - q.z) / q.s };
  }
  const stampAt = (x, y) => { const p = phase === 'home' && unroll >= 1 && ground(x, y); return p ? PLAN.findIndex(([, c, r, w, h]) => p.x >= c - 6 && p.x < c - 6 + w && p.z >= r - 4 && p.z < r - 4 + h) : -1; };
  let hand = null;
  canvas.addEventListener('pointerdown', (e) => { if (e.button) return; hand = { x: e.clientX, y: e.clientY, l: e.clientX, m: e.clientY, far: 0, g: now.id ? null : ground(e.clientX, e.clientY), pan: { ...pan } }; canvas.setPointerCapture(e.pointerId); speed = 0; aim = null; });
  canvas.addEventListener('pointermove', (e) => {
    tx = (e.clientX / W) * 2 - 1; ty = (e.clientY / H) * 2 - 1;
    wake();
    const at = root.dataset.at;
    if (!hand) {
      if (e.pointerType === 'mouse') {
        if (at === 'home') hover = stampAt(e.clientX, e.clientY);
        canvas.style.cursor = at === 'home' ? (hover < 0 ? 'grab' : 'pointer') : at === 'stage' ? 'pointer' : panelAt(e.clientX, e.clientY)?.type === 'shot' ? (told === 'intro' ? 'pointer' : 'zoom-in') : 'grab';
      }
      return;
    }
    const dx = e.clientX - hand.l, dy = e.clientY - hand.m;
    hand.l = e.clientX; hand.m = e.clientY; hand.far += hypot(dx, dy);
    if (hand.far < 7) return;
    if (at === 'home') { const p = ground(e.clientX, e.clientY), q = ground(e.clientX - dx, e.clientY - dy); hover = -1; canvas.style.cursor = 'grabbing'; if (p && q) { pan.x = clamp(pan.x - (p.x - q.x), -2, 3.4); pan.z = clamp(pan.z - (p.z - q.z), -2.6, 0.7); } }
    if (at === 'open') { canvas.style.cursor = 'grabbing'; const s = -dx / view.h; scroll += s; speed = mix(speed, s / max(0.008, (e.timeStamp - (hand.t || e.timeStamp - 16)) / 1000), 0.5); hand.t = e.timeStamp; }
  });
  const release = (e) => {
    if (!hand) return;
    const { x, y, far } = hand, dx = e.clientX - x, dy = e.clientY - y, at = root.dataset.at;
    hand = null;
    if (e.type === 'pointercancel') return;
    if (far < 7) {
      if (at === 'home') { const i = stampAt(x, y); if (i >= 0) go(PLAN[i][0]); }
      else if (at === 'stage') go(now.id, true);
      else { const p = panelAt(x, y); if (p?.type === 'shot') pick(p.i); }
    } else if (at === 'stage') { const d = abs(dx) > abs(dy) ? dx : dy; if (abs(d) > 42) step(-sign(d)); }
    canvas.style.cursor = '';
    wake();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { if (!hand) { hover = -1; wake(); } });
  let heard = 0, sum = 0, spent = false;
  addEventListener('wheel', (e) => {
    if (zoomed() || e.ctrlKey || e.metaKey) return;
    closeMenu();
    const k = e.deltaMode ? 30 : 1, x = e.deltaX * k, y = e.deltaY * k, at = root.dataset.at;
    wake();
    if (at === 'open') { if (e.target.closest?.('.info') && info.scrollHeight > info.clientHeight + 2 && abs(y) > abs(x)) return; aim = null; speed += (abs(x) > abs(y) ? x : y) * 0.0135; return; }
    if (at === 'home') { const q = view.h * 1.5; pan.x = clamp(pan.x + (x / q) * 3, -2, 3.4); pan.z = clamp(pan.z + (y / q) * 3, -2.6, 0.7); return; }
    // One gesture turns one page, however long its inertia runs.
    const now = performance.now(), d = abs(x) > abs(y) ? x : y;
    if (now - heard > 160 || sign(d) !== sign(sum)) { sum = 0; spent = false; }
    heard = now; sum += d;
    if (!spent && abs(sum) > 34) { spent = true; step(sign(sum)); }
  }, { passive: true });
  addEventListener('keydown', (e) => {
    if (zoomed() || menuOpen() || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
    const at = root.dataset.at, d = { ArrowRight: 1, ArrowDown: 1, PageDown: 1, ArrowLeft: -1, ArrowUp: -1, PageUp: -1 }[e.key];
    if (e.key === 'Escape') { if (at === 'open') close(); else if (at === 'stage') go(null); else pan = { x: 0, z: 0 }; wake(); }
    if (!d) return;
    if (at === 'stage') { e.preventDefault(); step(d); }
    if (at === 'open') { e.preventDefault(); aim = clamp((aim ?? scroll) + d * 0.9, 0, reach()); }
    if (at === 'home') { e.preventDefault(); if (/Up|Down/.test(e.key)) pan.z = clamp(pan.z + d * 1.2, -2.6, 0.7); else pan.x = clamp(pan.x + d * 1.4, -2, 3.4); }
    wake();
  });

  // ---- what the paper does next
  const settled = (s) => abs(s.s) < 0.02;
  const folded = () => scene.pieces.every((p) => p.k < 0.16) && run.b < 0.02;
  function direct(dt) {
    const at = now.id;
    if (phase === 'home') {
      if (at === 'intro') phase = 'about';
      else if (at && unroll >= 1) { rebase(at); scene = stage(at); scene.up = false; stand.v = 0; stand.s = 0; phase = 'hinge'; }
    } else if (phase === 'about') {
      if (at !== 'intro') { if (open.v < 0.02) phase = 'home'; }
    } else if (phase === 'hinge') {
      const goal = at && at !== 'intro' ? 1 : 0;
      build(scene);
      if (goal && !scene.floor) return;
      if (goal === 0 && stand.v > 0.9 && !folded()) scene.up = false; else stand.to(goal, dt);
      if (goal && stand.v > 0.72 && at === scene.id) scene.up = true;
      if (goal && stand.v > 0.96 && abs(stand.s) < 0.4) phase = 'stage';
      if (!goal && stand.v < 0.012 && abs(stand.s) < 0.12) { phase = 'home'; stand.v = 0; scene = null; }
    } else if (phase === 'stage') {
      stand.to(1, dt);
      if (at === scene.id) { scene.up = !(now.open && open.v > 0.04) && open.v < (scene.def.late || 0.5); }
      else if (now.open && open.v > 0.6 && ORDER.includes(at)) { const way = ORDER.indexOf(at) === (ORDER.indexOf(scene.id) + ORDER.length - 1) % ORDER.length ? -1 : 1;
        strip.feed(scroll - 0.4, scroll + (W - view.left) / view.h + 0.4, true);
        glide = { t: 0, way, cut: 0, from: strip.join(at, way, scroll, (W - view.left) / view.h + 0.2) };
        scroll = glide.from; speed = 0; aim = null;
        scene.lying = false; scene = stage(at); scene.up = scene.lying = false; scene.pieces.forEach((p) => { p.k = p.v = 0; });
        phase = 'glide';
      }
      else {
        scene.up = false;
        const next = at && at !== 'intro' ? stage(at) : null;
        if (next) build(next);
        if (open.v < 0.03 && folded()) {
          if (!next) { rebase(scene.id); phase = 'hinge'; }
          else if (next.floor) { const a = ORDER.indexOf(scene.id), b = ORDER.indexOf(at), n = ORDER.length; leaf = { to: next, p: 0, way: (b - a + n) % n <= n / 2 ? 1 : -1 }; next.up = false; phase = 'turn'; }
        }
      }
      if (at === scene.id && !build(scene) && open.v < 0.02 && scene.pieces.every((p) => p.k > 0.97)) { // cut the neighbours while nothing else is going on
        const i = ORDER.indexOf(at), n = ORDER.length;
        build(stage(ORDER[(i + 1) % n])) || build(stage(ORDER[(i + n - 1) % n]));
      }
    } else if (phase === 'turn') {
      leaf.p = still.matches ? 1 : min(1, leaf.p + dt / 0.68);
      build(leaf.to);
      if (leaf.p >= 1) { scene.lying = false; scene.pieces.forEach((p) => { p.k = p.v = 0; }); scene = leaf.to; leaf = null; phase = 'stage'; }
    } else if (phase === 'glide') {
      const t = (glide.t = still.matches ? 1 : min(1, glide.t + (dt / 0.95) * (at === scene.id ? 1 : 1.7))), before = scroll;
      scroll = glide.from * (1 - (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2));
      speed = (scroll - before) / max(dt, 0.004);
      // The old print is cut loose near the end, so its tail has left the window before it is dropped.
      if (glide.way > 0) { const cut = smooth(clamp((t - 0.4) / 0.6)) * (view.left / view.h + 0.5); strip.part(cut - glide.cut); glide.cut = cut; }
      if (t >= 1) { glide = null; speed = 0; scroll = 0; strip.settle(); phase = 'stage'; }
    }
  }

  // ---- one frame
  let marks0, bgNow = null, before = 0, awake = 0, pausedAt = 0;
  const wake = () => { awake = 2; };
  const Y = -PI / 2, lay = turnX(Y);
  function frame(stamp0) {
    requestAnimationFrame(frame);
    const ms = stamp0 - before;
    before = stamp0;
    if (document.hidden) return;
    const dt = min(0.034, ms / 1000);
    if (!still.matches) time += dt;
    direct(dt);
    unroll = min(1, unroll + dt / 1.9);
    mx += (tx - mx) * (1 - exp(-dt * 3.5));
    my += (ty - my) * (1 - exp(-dt * 3.5));
    if (phase === 'hinge' && !now.id || phase === 'home') { /* sheet follows the hand */ }
    const g = goals();
    for (const k in g) cam[k].to(g[k], dt);
    open.to(now.open && (phase === 'about' || (phase === 'stage' && now.id === scene.id) || phase === 'glide' || (phase === 'stage' && open.v > 0.6 && ORDER.includes(now.id))) ? 1 : 0, dt);
    const o = clamp(open.v), st = clamp(stand.v);

    // strip travel
    if (aim !== null) { scroll += (aim - scroll) * (1 - exp(-dt * 7)); speed = (aim - scroll) * 3; if (abs(aim - scroll) < 0.002) { aim = null; speed = 0; } }
    else if (!hand && !glide) { scroll += speed * dt; speed *= exp(-dt * 4.2); const lim = reach(); if (scroll < 0 || scroll > lim) { const e = clamp(scroll, 0, lim); scroll += (e - scroll) * (1 - exp(-dt * 11)); speed *= exp(-dt * 16); } }
    if (!now.open) scroll += (0 - scroll) * (1 - exp(-dt * 6));

    // which strip is on stage, and how far it has run in
    const about = phase === 'home' || phase === 'about' || (phase === 'hinge' && st < 0.6);
    let run1 = 0;
    if (about) { if (strip.run?.id !== 'intro' && (phase !== 'hinge' || (!now.id && run.b < 0.02))) { strip.load('intro'); } run1 = 1; }
    else {
      const target = phase === 'turn' ? (leaf.p > 0.7 ? leaf.to : null) : scene;
      if (target && strip.run?.id !== target.id && phase !== 'glide' && (run.b < 0.02 || strip.run?.id === 'intro')) { strip.load(target.id); run.b = 0; }
      if (target && strip.run?.id === target.id && (target.up || now.open || open.v > 0.05 || phase === 'glide') && (target.id === now.id || phase === 'glide' || o > 0.6)) run1 = 1;
    }
    if (still.matches) run.b = run1; else run.b = clamp(run.b + (run1 ? (run.b < strip.printed() ? dt / 0.95 : 0) : -dt / 0.24));
    const room = W / view.h;
    const feeding = strip.feed(scroll - 0.6, scroll + room) || strip.feed(-1e3, 1e3);

    const q = sheetAt(), items = [], gone = smooth(clamp((o - 0.2) / 0.62)), stageFade = 1;
    const sheetFade = phase === 'home' ? 1 : phase === 'about' ? gone < 1 ? 1 : 0 : phase === 'hinge' ? 1 - smooth(clamp((st - 0.3) / 0.5)) : 0;
    engine.look({ x: cam.x.v, y: cam.y.v, z: cam.z.v, d: exp(cam.l.v), pitch: cam.pitch.v, yaw: cam.yaw.v, sx: cam.sx.v, sy: cam.sy.v });
    const d = engine.cam.d, drop = (gone * d * lens * (about ? 1.7 : 1.15)) / 1, away = move(...engine.cam.u.map((n) => -n * drop));
    // The book, or the sheet, leaves downward as one object while its strip stays.
    root.classList.toggle('adrift', phase === 'home' && hypot(pan.x, pan.z) > 0.6 && !nav.contains(document.activeElement));
    root.classList.toggle('clear', phase !== 'hinge' ? o < 0.3 : st > 0.62);
    root.classList.toggle('landed', phase === 'home' || (phase === 'about' && o < 0.3) || (phase === 'hinge' && st < 0.3));
    items.push({ kind: 4, fade: 1 - smooth(clamp(o * 2.4)), w: d * 7, h: d * 7, m: chain(away, move(cam.x.v, -0.012 * q.s, cam.z.v), lay, move(0, -d * 3.5, 0)) });

    if (about) q.m = chain(away, q.m);
    // the sheet of stamps
    let busy = unroll < 1;
    if (sheetFade > 0.004) {
      const e = 1 - (1 - unroll) ** 3, L = -6.3 + e * 12.7, rolling = unroll < 1;
      items.push({ kind: 1, a: rose, w: 12.24, h: 9.2, fade: sheetFade, flat: !rolling, ...(rolling ? { mode: 1, m: q.m, d: [-6.12, -4.12, 0, L] } : { m: chain(q.m, move(0, 0, 0.48), lay, move(0, -4.6, 0)) }) });
      PLAN.forEach(([id, c, r, w, h], i) => {
        const s = stampState[i], held = scene?.id === id && phase !== 'home' && phase !== 'about';
        s.lift.to(hover === i && phase === 'home' ? 1 : 0, dt);
        if (s.flip >= 0) {
          busy = true;
          if (s.wait > 0) s.wait -= dt;
          else {
            const was = s.flip;
            s.flip += dt / 0.62;
            if (was < 0.4 && s.flip >= 0.4) stamps[i] = engine.texture(stamp(i), stamps[i]);
            if (s.flip >= 1) s.flip = -1;
          }
        }
        if (abs(s.lift.v) > 0.003) busy = true;
        if (held) return;
        const a = { kind: 1, a: stamps[i], back: rgb.rose, w, h, fade: sheetFade };
        if (rolling) { items.push({ ...a, mode: 1, m: q.m, d: [c - 6, r - 4, 0.012, L] }); return; }
        const f = s.wait > 0 || s.flip < 0 ? 0 : s.flip < 0.4 ? -((s.flip / 0.4) ** 2) * (PI / 2) : (1 - (s.flip - 0.4) / 0.6) ** 2.4 * (PI / 2) - sin(((s.flip - 0.4) / 0.6) * PI) * 0.12;
        const v = s.lift.v, up = 0.012 + v * 0.42 + abs(sin(f)) * h * 0.5;
        a.m = chain(q.m, move(c - 6 + w / 2, up, r - 4 + h / 2), turnX(Y + v * 0.12 + f), turnY(v * 0.07), move(0, -h / 2, 0));
        a.flat = v < 0.02 && !f;
        items.push(a);
        const mark = marks[id];
        if (mark) items.push({ kind: 3, a: mark, ink: rgb.deep, w: 1.9, h: 0.98, fade: sheetFade * (f ? 0 : 1), m: chain(a.m, move(w / 2 - 0.86, h - 1.12, 0.02), turnZ(0.2)) });
      });
    }

    // the open book
    const ink = rgb.ink, stock = rgb.stock;
    if (scene && phase !== 'home' && phase !== 'about' && gone < 1) {
      const p = place(scene.id), i = PLAN.findIndex((x) => x[0] === scene.id), flatH = (p.h / p.w) * wide, y0 = 0.012 * q.s;
      const deep = mix(flatH, DEPTH, smooth(st)), tall = mix(flatH, TALL, smooth(st));
      const floorItem = (s, y, fade) => s.floor && items.push({ kind: 1, a: s.floor, w: wide, h: deep, fade, m: chain(away, move(0, y, deep), lay) });
      if (phase === 'hinge' && st < 0.999) {
        items.push({ kind: 1, a: rose, w: wide, h: deep, m: chain(move(0, y0 * 0.4, deep), lay) });
        if (st > 0.02) floorItem(scene, y0 * 0.6, 1);
        items.push({ kind: 1, a: scene.wall || rose, b: stamps[i], w: wide, h: tall, mode: 2, m: move(0, y0, 0), d: [(1 - stand.v) * (PI / 2) * 0.997, -sin(st * PI) * 0.5, 0, 0] });
      } else {
        const back = (1 - stand.v) * 1.5 - smooth(clamp(o * 1.5)) * 1.45;
        if (phase === 'turn') {
          const f = leaf.way > 0, k = ease3(leaf.p), a = f ? scene : leaf.to, b = f ? leaf.to : scene, u = f ? k : 1 - k;
          floorItem(a, 0, 1);
          items.push({ kind: 1, a: b.wall, w: wide, h: TALL, mode: 2, m: move(0, 0, -0.03), d: [-(1 - smooth(clamp(u * 1.3))) * 1.52, 0, 0, 0] });
          items.push({ kind: 1, a: a.wall, b: b.floor, w: wide, h: mix(TALL, DEPTH, smooth(u)), mode: 2, m: move(0, 0.02, 0), d: [u * (PI / 2) * 0.996, sin(k * PI) * (f ? -0.75 : 0.75), 0, 0] });
        } else {
          floorItem(scene, 0, stageFade);
          items.push({ kind: 1, a: scene.wall || rose, w: wide, h: TALL, fade: stageFade, mode: 2, m: away, d: [back, 0, 0, 0] });
        }
      }
    }
    const act = (s, base) => {
      if (s.up && !s.was) s.grow = !s.lying;
      s.was = s.up;
      if (s.up) s.lying = true;
      s.clock = s.up ? s.clock + dt : 0;
      s.pieces.forEach((p, n) => {
        const goal = s.up && p.tex && s.clock > p.d * 0.075 ? 1 : 0;
        if (still.matches) { p.k = goal; p.v = 0; }
        else { p.v += ((goal - p.k) * (goal ? 105 : 150) - p.v * (goal ? 12.5 : 23)) * dt; p.k += p.v * dt; }
        if ((p.k < 0.03 && !s.lying) || !p.tex || gone === 1 || (phase === 'hinge' && st < 0.5)) return;
        const m = p.m, keep = ['verdant', 'globe', 'scent-dialogue'].includes(s.id);
        p.live?.(m, time);
        const show = m.show ?? 1;
        if (show < 0.02) return;
        const broad = phone && p.w > 560, w = (p.w / 100) * (broad ? nx * 1 : phone && p.w > 330 && !keep ? 0.8 : 1), h0 = p.h / 100;
        const x = (p.x / 100 + (m.x || 0)) * (keep && phone ? 0.71 : nx), y0 = p.y / 100 + (m.y || 0), z = p.z * (DEPTH - 0.12) + n * 0.0015;
        // Folded pieces shorten to stay inside the page; new ones grow out of their slit.
        const k = clamp(p.k), fit = mix(min(1, (DEPTH - 0.08 - z) / max(0.01, y0 + h0)), 1, smooth(k)) * ((s.up && s.grow) || m.spin ? smooth(min(1, k * 5)) : 1), h = h0 * fit, y = y0 * fit;
        const turned = max((1 - max(0, p.k)) * PI * 0.49 + (m.tilt || 0) * k, -max(0, z - 0.05) / (y + h + 0.01));
        const parts = [base, move(x, 0.012 + n * 0.0012, z), turnX(turned), move(0, y, 0)];
        if (m.roll) parts.push(turnZ(m.roll));
        if (p.lean) parts.push(move(0, h / 2, 0), turnZ(p.lean), turnY(m.spin || 0), move(0, -h / 2, 0));
        if (m.wheel) parts.push(move(0, h / 2, 0), turnZ(m.wheel), move(0, -h / 2, 0));
        const soft = p.soft;
        items.push({ kind: soft ? 3 : 0, a: p.tex, w, h, ink: rgb[p.tint], stock, m: chain(...parts), fade: stageFade * show * (m.fade ?? 1) });
      });
    };
    if (scene) act(scene, leaf && leaf.way < 0 ? chain(away, turnX(-(1 - (1 - ease3(leaf.p))) * (PI / 2))) : away);
    if (leaf) { if (leaf.p > 0.66) leaf.to.up = leaf.to.id === now.id; act(leaf.to, away); }

    // the strip
    const onSheet = strip.run?.id === 'intro';
    let shape = strip.out;
    if (strip.run && (run.b > 0 || strip.out.parts.length)) {
      const keep = ['verdant', 'globe', 'scent-dialogue'].includes(strip.run.id);
      shape = strip.bend({ time, o: open.v < 0 ? 0 : min(1, open.v), view, scroll, slide: 0, speed, from: 0, to: smooth(run.b) * (unroll < 1 ? 0 : 1), squeeze: phone && !keep ? nx : 1, place: onSheet ? { x: q.x, z: q.z, k: q.s } : null });
      if (onSheet) shape.parts.forEach((p) => { p.fade = phase === 'hinge' ? sheetFade : 1; });
    }
    engine.look({ x: cam.x.v, y: cam.y.v, z: cam.z.v, d, pitch: cam.pitch.v, yaw: cam.yaw.v, sx: cam.sx.v, sy: cam.sy.v });
    const dark = root.dataset.theme === 'dark', still1 = phase === 'home' && !busy && Object.values(cam).every((s) => abs(s.s) < 0.0008) && abs(tx - mx) + abs(ty - my) < 0.002 && run.b === 1 && !feeding && !strip.dirty && awake <= 0;
    awake--;
    if (!still1) {
      // Before drawing: a change of resolution empties the canvas.
      if (ms < 200) engine.pace(ms);
      engine.draw(items, shape, { bg: rgb.paper, shade: dark ? [0, 0, 0] : [0.42, 0.33, 0.39], depth: dark ? 0.7 : 0.5, rose: rgb.rose, back: rgb.rose, soft: phase === 'home' ? 7 : 9 }, [cam.x.v, 0, cam.z.v, phase === 'home' || phase === 'about' ? d * 0.56 : mix(min(d * 0.56, 60), 9.4, st)]);
    }

    // caption follows the picture in the middle of the window
    if (o > 0.6 && aim === null && strip.run?.id === told) {
      const mid = scroll + ((W / 2 - view.left) / view.h) * (0.35 + 0.65 * clamp(scroll / max(0.01, reach()))) * 1;
      let best = shot, far = 1e9;
      for (const p of strip.run.list) if (p.type === 'shot' && !p.old) { const e = abs((p.from + p.to) / 2 - mid); if (e < far) { far = e; best = p.i; } }
      if (best !== shot) { shot = best; const c = $('.caption', info); c._text = c._source(); c.classList.remove('turning'); c.textContent = c._text; credit(); }
    }
  }

  onLanguage(() => {
    PLAN.forEach(([, x, y], i) => {
      if (phase === 'home' && !still.matches) Object.assign(stampState[i], { flip: 0, wait: (x * 0.7 + y) * 0.05 });
      else setTimeout(() => { stamps[i] = engine.texture(stamp(i), stamps[i]); wake(); }, 60 * i);
    });
    strip.reprint();
    links();
    document.title = document.title.replace(/^.*(?= \/ folio\.)/, now.id === null ? t("个人作品集") : now.id === "intro" ? t("关于我") : content[now.id].name);
  });
  function repaint() {
    readColors();
    if (!stamps.length) return;
    stamps = PLAN.map((_, i) => engine.texture(stamp(i), stamps[i]));
    for (const s of cache.values()) { engine.free(s.wall); engine.free(s.floor); s.wall = s.floor = null; }
    if (scene) { build(scene); build(scene); }
    strip.reprint();
    if (open.v > 0.02) strip.feed(scroll - 0.6, scroll + W / view.h, true);
    wake();
    // The snapshot for the transition is taken right after this, so draw at once.
    const t0 = before;
    awake = 3;
  }
  onTheme(repaint);

  layout();
  Promise.all([document.fonts.load('790 40px "Inter Tight"'), ready]).then(() => {
    const chip = document.createElement('canvas');
    chip.width = chip.height = 4;
    const c = chip.getContext('2d');
    c.fillStyle = color.rose;
    c.fillRect(0, 0, 4, 4);
    rose = engine.texture(chip);
    stamps = PLAN.map((_, i) => engine.texture(stamp(i)));
    marks = { verdant: engine.texture(postmark('ETH WUHAN', 'HACKATHON S1', '1st')), 'scent-dialogue': engine.texture(postmark('BRANDSTORM 2026', 'TOP 200', '200')) };
    const [id, more] = fromHash();
    if (id && id !== 'intro') { // arrive on the page itself
      now.id = id; now.open = more; base = id; unroll = 1;
      scene = stage(id); build(scene, true); stand.v = 1; phase = 'stage';
    } else if (id) { now.id = id; now.open = true; unroll = 1; }
    strip.load(scene ? id : 'intro');
    show(true);
    links();
    const g = goals();
    for (const k in g) cam[k].v = g[k];
    if (!id && !still.matches) { cam.l.v += 0.22; cam.yaw.v += 0.32; cam.pitch.v += 0.16; }
    addEventListener('resize', () => { layout(); wake(); });
    root.classList.add('ready');
    requestAnimationFrame((n) => { before = n; frame(n); });
  });
  // for checks from the console
  window.folio = { go, strip, get state() { return { phase, id: now.id, open: open.v, scroll, reach: reach(), stand: stand.v }; } };
}
