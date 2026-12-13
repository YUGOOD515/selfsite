import { icon } from './icons.js';
import { createRibbon } from './ribbon.js';
import { read, showPanel, cover } from './gallery.js';

const root = document.documentElement;
const pages = [...document.querySelectorAll('main section')];
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const directory = document.querySelector('#index');
const next = document.querySelector('.next');
const previous = document.querySelector('.previous');
const number = document.querySelector('.folio');
const dots = document.querySelector('.perfs');
const nav = directory.querySelector('nav');
const pad = (i) => String(i).padStart(2, '0');
const pageFromHash = () =>
  Math.max(
    0,
    pages.findIndex((page) => '#' + page.id === location.hash)
  );
const inDialog = () => document.querySelector('dialog[open]');
let current = pageFromHash();

document.querySelectorAll('[data-icon]').forEach((node) => node.append(icon(node.dataset.icon)));
const links = pages.map((section, i) => {
  const { name, group, gallery } = section.dataset;
  const entry = document.createElement('a');
  const label = document.createElement('b'),
    desc = document.createElement('small'),
    arrow = document.createElement('i');
  entry.href = '#' + section.id;
  label.textContent = name;
  desc.textContent = group;
  arrow.append(icon('arrow-right'));
  entry.append(label, desc, arrow);
  nav.append(entry);
  dots.append(document.createElement('span'));
  entry.onclick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    go(i, 'push', true);
    showPanel(directory, false);
  };
  section.setAttribute('aria-label', name);
  section.querySelector('h1').lang = 'en';
  if (gallery) {
    const button = document.createElement('button');
    button.className = 'read';
    const i = document.createElement('i');
    i.append(icon('arrow-right'));
    button.append('查看作品', i);
    section.querySelector('.copy').append(button);
  }
  const open = section.querySelector('.read');
  if (open) {
    open.setAttribute('aria-haspopup', 'dialog');
    open.setAttribute('aria-controls', 'reader');
    open.onclick = () => read(section);
  }
  return entry;
});

const seek = createRibbon(pages, cover, motion);
function go(i, historyMode = 'replace', instant = false) {
  if (i < 0 || i >= pages.length) return;
  const focused = pages[current].contains(document.activeElement);
  current = i;
  const page = pages[i];
  pages.forEach((item, j) => {
    item.style.setProperty('--side', j < i ? -1 : 1);
    item.inert = j !== i;
    if (j === i) links[j].setAttribute('aria-current', 'page');
    else links[j].removeAttribute('aria-current');
    dots.children[j].classList.toggle('active', j === i);
  });
  const hash = '#' + page.id;
  if (historyMode && hash !== location.hash) history[historyMode + 'State'](null, '', hash);
  number.textContent = pad(i + 1) + ' / ' + pad(pages.length);
  number.setAttribute('aria-label', '第 ' + (i + 1) + ' 页，' + page.dataset.name);
  previous.disabled = i === 0;
  next.querySelector('span').textContent = i === pages.length - 1 ? '回到序言' : pages[i + 1].dataset.name;
  document.title = (i === 0 ? '个人作品集' : page.dataset.name) + ' / folio.';
  seek(i, instant);
  if (focused) page.querySelector('button,a')?.focus({ preventScroll: true });
}
go(current, null, true);
root.classList.add('ready');
// Don't animate from the expanded no-script layout when JavaScript first takes over.
getComputedStyle(pages[1]).visibility;
root.classList.add('mounted');
history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
function jump(i) {
  go(i, 'push');
}
document.querySelector('.brand').onclick = (e) => {
  e.preventDefault();
  jump(0);
};
document.querySelector('.directory').onclick = () => showPanel(directory);
next.onclick = () => (current === pages.length - 1 ? jump(0) : go(current + 1, 'push'));
previous.onclick = () => go(current - 1, 'push');
window.addEventListener('hashchange', () => {
  for (const panel of document.querySelectorAll('dialog[open]')) {
    if (panel.id === 'proof') panel.close();
    else showPanel(panel, false);
  }
  const i = pageFromHash();
  go(i, null, Math.abs(i - current) > 1);
});
window.addEventListener('keydown', (e) => {
  if (inDialog() || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  const direction = { ArrowDown: 1, ArrowRight: 1, PageDown: 1, ArrowUp: -1, ArrowLeft: -1, PageUp: -1 }[
    e.key
  ];
  if (direction) {
    e.preventDefault();
    go(current + direction);
  }
  if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault();
    jump(e.key === 'Home' ? 0 : pages.length - 1);
  }
});

// Treat trackpad inertia as part of its originating gesture. Reversal always wins.
let lastEvent = -Infinity,
  lastTurn = -Infinity,
  delta = 0,
  sign = 0,
  turned = false;
window.addEventListener(
  'wheel',
  (e) => {
    if (inDialog() || e.ctrlKey || e.metaKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const dir = Math.sign(e.deltaY),
      now = performance.now();
    const discrete = e.deltaMode !== 0 || Math.abs(e.deltaY) === 100 || Math.abs(e.deltaY) === 120;
    if (now - lastEvent > 155 || dir !== sign || (discrete && now - lastTurn > 255)) {
      delta = 0;
      turned = false;
    }
    sign = dir;
    lastEvent = now;
    delta += Math.abs(e.deltaY) * (e.deltaMode ? 30 : 1);
    if (!turned && delta >= 34) {
      turned = true;
      lastTurn = now;
      go(current + sign);
    }
  },
  { passive: true }
);
let touch;
const main = document.querySelector('main');
main.addEventListener(
  'touchstart',
  (e) => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  },
  { passive: true }
);
main.addEventListener('touchcancel', () => {
  touch = null;
});
main.addEventListener(
  'touchend',
  (e) => {
    if (!touch || inDialog() || window.visualViewport?.scale > 1) return;
    const end = e.changedTouches[0],
      dx = touch.clientX - end.clientX,
      dy = touch.clientY - end.clientY;
    const distance = Math.abs(dx) > Math.abs(dy) ? dx : dy;
    touch = null;
    if (Math.abs(distance) > 38) go(current + Math.sign(distance));
  },
  { passive: true }
);
