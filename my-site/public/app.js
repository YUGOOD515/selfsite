import { icon } from './icons.js';
import { createRibbon } from './ribbon.js';
import { read, showPanel, cover, warmGallery } from './gallery.js';
import { localize, t } from './locale.js';
import { drawIndexArt } from './print.js';

localize(refreshLanguage);
const root = document.documentElement;
const themes = document.querySelector('#themes');
const appearance = document.querySelector('.appearance');
function syncTheme() {
  const selected = themes.querySelector(`[value="${root.dataset.mode}"]`);
  selected.checked = true;
  appearance.setAttribute('aria-label', t('外观') + ' · ' + selected.parentElement.textContent);
}
syncTheme();
new MutationObserver(syncTheme).observe(root, { attributeFilter: ['data-mode'] });
const menus = [themes, document.querySelector('#languages')];
for (const menu of menus) {
  const trigger = document.querySelector('[popovertarget="' + menu.id + '"]');
  if ('showPopover' in menu) {
    const alignMenu = () => {
      const rect = trigger.getBoundingClientRect();
      menu.style.setProperty('--anchor', rect.left + rect.width / 2 + 'px');
    };
    menu.addEventListener('beforetoggle', (event) => {
      if (event.newState === 'open') alignMenu();
    });
    window.addEventListener('resize', () => {
      if (menu.matches(':popover-open')) alignMenu();
    });
    menu.addEventListener('click', (event) => {
      if (event.target.matches('input:not(:focus-visible)')) menu.hidePopover();
    });
    menu.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') menu.hidePopover();
    });
  } else {
    menu.hidden = true;
    trigger.onclick = () => {
      const choices = [...menu.querySelectorAll('input')];
      choices[(choices.findIndex((radio) => radio.checked) + 1) % choices.length].click();
    };
  }
}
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
const inDialog = () => document.querySelector('dialog[open]') || menus.some(menu => !menu.hidden && menu.matches(':popover-open'));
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
  entry.onpointerenter = entry.onfocus = () => previewIndex(i);
  dots.append(document.createElement('span'));
  entry.onclick = (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    directory.onclose = () => {
      directory.onclose = null;
      go(i, 'push');
    };
    showPanel(directory, false);
  };
  section.setAttribute('aria-label', name);
  section.querySelector('h1').lang = 'en';
  if (gallery) {
    const button = document.createElement('button');
    button.className = 'read';
    const i = document.createElement('i');
    i.append(icon('arrow-right'));
    button.append(t('查看作品'), i);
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

const art = directory.querySelector('.index-art');
function previewIndex(i) {
  const page = pages[i];
  drawIndexArt(art.querySelector('canvas'), i);
  const title = page.querySelector('h2')?.textContent;
  art.querySelector('span').textContent = page.dataset.gallery
    ? (title === page.dataset.name ? page.querySelector('.copy p').textContent : title)
    : page.dataset.group;
}
nav.onpointerleave = () => previewIndex(current);
function refreshLanguage() {
  syncTheme();
  pages.forEach((page, i) => {
    const { name, group, gallery } = page.dataset;
    page.setAttribute('aria-label', name);
    links[i].querySelector('b').textContent = name;
    links[i].querySelector('small').textContent = group;
    if (gallery) page.querySelector('.read').firstChild.textContent = t('查看作品');
  });
  visible = -1;
  go(current, null, true);
}

// Input may get many pages ahead of the screen. Only the destination owns the
// URL and keyboard focus. Titles and pagination follow the same travel as the ink.
let visible = -1;
let arrived = true;
const layers = pages.map((page) => [page.querySelector('h1'), page.querySelector('.copy')]);
const nextName = next.querySelector('span');
const paintText = (position, speed) => {
  arrived = speed === 0 && position === current;
  const nearest = Math.round(position);
  if (arrived) warmGallery(pages[nearest]);
  if (visible !== nearest) {
    if (visible >= 0) dots.children[visible].classList.remove('active');
    visible = nearest;
    dots.children[nearest].classList.add('active');
    number.textContent = pad(nearest + 1) + ' / ' + pad(pages.length);
    nextName.textContent = nearest === pages.length - 1 ? t('回到序言') : pages[nearest + 1].dataset.name;
  }
  const fade = Math.min(1, Math.abs(speed) / 5.8);
  for (let i = 0; i < pages.length; i++) {
    const offset = i - position,
      d = Math.abs(offset);
    const page = pages[i];
    if (d >= 0.6) {
      if (page.hasAttribute('data-visible')) page.removeAttribute('data-visible');
      continue;
    }
    if (!page.hasAttribute('data-visible')) page.setAttribute('data-visible', '');
    const [heading, copy] = layers[i];
    // A short overlap avoids both a blank frame and competing large titles.
    const t = Math.max(0, Math.min(1, (0.6 - d) / 0.39));
    const strength = t * t * (3 - 2 * t);
    heading.style.opacity = strength * (1 - 0.28 * fade);
    copy.style.opacity = strength * (1 - 0.87 * fade);
    heading.style.transform = d ? `translate3d(0,${offset * 7}svh,0) scale(${1 - 0.084 * d * d})` : 'none';
    copy.style.transform = d ? `translate3d(0,${offset * 3}svh,0)` : 'none';
  }
};
const seek = createRibbon(pages, cover, motion, paintText);
function go(i, historyMode = 'replace', instant = false) {
  if (i < 0 || i >= pages.length) return;
  const focused = pages[current].contains(document.activeElement);
  current = i;
  const page = pages[i];
  pages.forEach((item, j) => {
    item.inert = j !== i;
    if (j === i) links[j].setAttribute('aria-current', 'page');
    else links[j].removeAttribute('aria-current');
  });
  const hash = '#' + page.id;
  if (historyMode && hash !== location.hash) history[historyMode + 'State'](null, '', hash);
  number.setAttribute('aria-label', t('第 {n} 页').replace('{n}', i + 1) + ' · ' + page.dataset.name);
  previous.disabled = i === 0;
  document.title = (i === 0 ? t('个人作品集') : page.dataset.name) + ' / folio.';
  seek(i, instant);
  if (focused) next.focus({ preventScroll: true });
}
go(current, null, true);
root.classList.add('ready');
history.scrollRestoration = 'manual';
window.scrollTo(0, 0);
function jump(i) {
  go(i, 'push');
}
document.querySelector('.brand').onclick = (e) => {
  e.preventDefault();
  jump(0);
};
document.querySelector('.directory').onclick = () => {
  showPanel(directory);
  previewIndex(current);
};
next.onclick = () => {
  if (current < pages.length - 1) go(current + 1, 'push');
  else if (arrived && visible === current) jump(0);
};
previous.onclick = () => go(current - 1, 'push');
window.addEventListener('hashchange', () => {
  for (const panel of document.querySelectorAll('dialog[open]')) {
    if (panel.id === 'proof') panel.close();
    else showPanel(panel, false);
  }
  const i = pageFromHash();
  go(i, null);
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
