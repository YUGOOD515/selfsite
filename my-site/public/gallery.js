import { catalogue } from './catalogue.js';
import { t } from './locale.js';
import { icon } from './icons.js';

const reader = document.querySelector('#reader');
const zoom = document.querySelector('#zoom');
const stack = reader.querySelector('.stack');
const groups = reader.querySelector('#groups');
const sources = zoom.querySelector('.sources');
const caption = zoom.querySelector('.caption');
const pan = zoom.querySelector('.pan');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const transitions = new WeakMap();

export function showPanel(panel, show = true) {
  if (panel.open === show && !transitions.has(panel)) return;
  const previous = transitions.get(panel);
  const start = previous?.effect.getComputedTiming().progress;
  previous?.cancel();
  if (show && !panel.open) {
    panel.showModal();
    panel.scrollTop = 0;
  }
  const end = () => {
    transitions.delete(panel);
    if (!show) panel.close();
  };
  if (motion.matches) {
    end();
    return;
  }
  const keys =
    panel === zoom
      ? [
          { opacity: 0, transform: 'scale(.965)' },
          { opacity: 1, transform: 'none' },
        ]
      : [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }];
  const duration = panel === zoom ? (show ? 280 : 425) : show ? 580 : 410;
  if (!show && panel === zoom && stack.children[index] && pan.firstElementChild) {
    const startTransform = getComputedStyle(pan).transform;
    pan.getAnimations().forEach((a) => a.cancel());
    const endTransform = frameFromCard(stack.children[index], pan.firstElementChild);
    pan.classList.remove('large');
    pan.animate([{ transform: startTransform }, { transform: endTransform }], {
      duration,
      easing: 'cubic-bezier(.38,0,.22,1)',
      fill: 'forwards',
    });
  }
  const anim = panel.animate(keys, {
    duration,
    easing: 'cubic-bezier(.64,0,.21,1)',
    direction: show ? 'normal' : 'reverse',
  });
  if (start != null) anim.currentTime = (show ? start : 1 - start) * duration;
  transitions.set(panel, anim);
  anim.onfinish = end;
}

for (const dialog of document.querySelectorAll('dialog:not(#proof)')) {
  const close = () => showPanel(dialog, false);
  dialog.querySelector('.dismiss').onclick = close;
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
}

function url(group, item, small = false) {
  const thumb = small && group.directory !== 'autoResearch';
  const file = thumb ? item.file.replace(/\.[^.]+$/, '.webp') : item.file;
  return 'assets/' + (thumb ? 'thumbs/' : '') + group.directory + '/' + encodeURIComponent(file);
}
export function cover(page) {
  const group = catalogue[page.dataset.gallery];
  return group && url(group, group.images[0], true);
}

// Only warm a gallery the visitor has paused on. The ribbon already requests
// its cover, and the full-resolution artwork stays on demand.
let warmTimer;
export function warmGallery(section) {
  clearTimeout(warmTimer);
  const group = catalogue[section.dataset.gallery];
  if (!group || group.directory === 'autoResearch' || navigator.connection?.saveData) return;
  warmTimer = setTimeout(() => {
    if (section.inert || document.hidden || document.querySelector('dialog[open]')) return;
    for (const item of group.images.slice(1)) {
      const thumbnail = new Image();
      thumbnail.fetchPriority = 'low';
      thumbnail.src = url(group, item, true);
    }
  }, 650);
}

let group,
  index,
  request = 0;
function frameFromCard(card, img) {
  const src = card.getBoundingClientRect(),
    dest = pan.getBoundingClientRect();
  const width = img.naturalWidth || src.width,
    height = img.naturalHeight || src.height;
  const ratio = Math.min(dest.width / width, dest.height / height);
  const scale = Math.min(src.width / (width * ratio), src.height / (height * ratio));
  const x = src.left + src.width / 2 - dest.left - dest.width / 2;
  const y = src.top + src.height / 2 - dest.top - dest.height / 2;
  const angle = getComputedStyle(card).getPropertyValue('--angle') || '0deg';
  return 'translate3d(' + x + 'px,' + y + 'px,0) scale(' + scale + ') rotate(' + angle + ')';
}
function select(i) {
  const token = ++request;
  const count = group.images.length;
  const direction = Math.sign(i - index);
  index = (i + count) % count;
  const card = stack.children[index];
  const item = group.images[index];
  const label = index + 1 + ' / ' + count + '　' + t(item.label);
  const opening = !zoom.open;
  const preview = card.querySelector('img').cloneNode();
  const original = new Image();
  original.alt = t(item.label);
  original.src = url(group, item);
  caption.textContent = label;
  pan.classList.remove('large');
  pan.replaceChildren(preview);
  if (opening) showPanel(zoom);
  if (!motion.matches) {
    const start = opening ? frameFromCard(card, preview) : 'translateX(' + direction * 4 + '%) scale(.97)';
    pan.getAnimations().forEach((a) => a.cancel());
    pan.animate([{ transform: start }, { transform: 'none' }], {
      duration: opening ? 535 : 360,
      easing: 'cubic-bezier(.18,.75,.18,1)',
    });
  }
  pan.style.setProperty('--natural', Math.max(innerWidth * 1.75, 960) + 'px');
  const timer = setTimeout(() => {
    if (token === request) caption.textContent = t('正在加载原图…');
  }, 400);
  original
    .decode()
    .then(() => {
      if (token !== request) return;
      caption.textContent = label;
      pan.style.setProperty('--natural', Math.max(original.naturalWidth, innerWidth * 1.75, 960) + 'px');
      pan.replaceChildren(original);
    })
    .catch(() => {
      if (token !== request) return;
      caption.textContent = preview.naturalWidth
        ? t('原图未载入，当前显示预览。')
        : t('图片未载入，请切换后重试。');
    })
    .finally(() => clearTimeout(timer));
  sources.replaceChildren();
  for (const source of item.sources || []) {
    const link = document.createElement('a');
    link.textContent = t(source.label);
    link.href = source.href;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    sources.append(link);
  }
}

function choose(key) {
  group = catalogue[key];
  index = 0;
  for (const btn of groups.children) btn.setAttribute('aria-pressed', String(btn.dataset.key === key));
  const portraits = key === 'galgamePortraits';
  stack.classList.toggle('portraits', portraits);
  stack.classList.toggle('phones', group.layout === 'phones');
  const maxY = Math.max(1, ...group.images.map((item) => item.stack?.[1] || 0));
  stack.replaceChildren(
    ...group.images.map((item, i) => {
      const button = document.createElement('button'),
        image = new Image();
      button.className = 'shot-card';
      button.setAttribute('aria-label', t('放大查看') + ' · ' + t(item.label));
      button.setAttribute('aria-haspopup', 'dialog');
      if (!portraits) {
        const [x, y, deg, z] = item.stack || [8 + i * 2, 3 + i * 4, 0, i + 1];
        button.style.setProperty('--x', x / 37);
        button.style.setProperty('--y', y / maxY);
        button.style.setProperty('--angle', deg + 'deg');
        button.style.setProperty('--layer', z);
      }
      image.alt = t(item.label);
      image.decoding = 'async';
      image.classList.add('loading');
      image.src = url(group, item, true);
      const reveal = () => image.classList.remove('loading');
      image.decode().then(reveal, reveal);
      image.draggable = false;
      button.append(image);
      button.onclick = () => select(i);
      return button;
    })
  );
  if (!motion.matches) {
    [...stack.children].forEach((card, i) => {
      const z = Number(card.style.getPropertyValue('--layer')) || i + 1;
      card.animate(
        [
          { translate: '0 24px', scale: '.94', opacity: 0 },
          { translate: '0 0', scale: '1', opacity: 1 },
        ],
        { duration: 510, delay: (z - 1) * 26, fill: 'backwards', easing: 'cubic-bezier(.2,.74,.16,1)' }
      );
    });
  }
}

export function read(section) {
  const { name, gallery } = section.dataset;
  const about = !gallery;
  reader.classList.toggle('about', about);
  reader.querySelector('#reader-title').textContent = about ? t('关于我') : name;
  const text = reader.querySelector('.summary');
  text.replaceChildren();
  if (!about) {
    const h = document.createElement('h3');
    h.textContent = section.querySelector('h2').textContent;
    if (h.textContent !== name) text.append(h);
    if (['verdant', 'scent-dialogue', 'quantchain'].includes(section.id)) {
      const tag = section.querySelector('.copy p').cloneNode(true);
      tag.className = 'award';
      text.append(tag);
    }
  }
  for (const child of section.querySelector('.essay').children) text.append(child.cloneNode(true));
  reader.querySelector('.gallery').hidden = about;
  groups.replaceChildren();
  groups.hidden = section.id !== 'fogharbor';
  if (!groups.hidden) {
    for (const [key, title] of [
      ['galgameScenes', '场景档案'],
      ['galgameEndings', '结局画面'],
      ['galgamePortraits', '人物立绘'],
    ]) {
      const tab = document.createElement('button');
      tab.textContent = t(title);
      tab.dataset.key = key;
      tab.onclick = () => choose(key);
      groups.append(tab);
    }
  }
  showPanel(reader);
  if (!about) choose(gallery);
}

zoom.querySelector('.back').onclick = () => select(index - 1);
zoom.querySelector('.forward').onclick = () => select(index + 1);
for (const panel of [reader, zoom]) {
  panel.addEventListener('keydown', (e) => {
    if (reader.classList.contains('about') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    if (panel === zoom && pan.classList.contains('large')) return;
    e.preventDefault();
    const step = e.key === 'ArrowLeft' ? -1 : 1;
    if (panel === zoom) select(index + step);
    else {
      const current = [...stack.children].indexOf(document.activeElement);
      index = ((current < 0 ? index : current) + step + stack.children.length) % stack.children.length;
      stack.children[index].focus();
    }
  });
}
let start = null;
pan.addEventListener(
  'touchstart',
  (e) => {
    start = e.touches.length === 1 && !pan.classList.contains('large') ? e.touches[0] : null;
  },
  { passive: true }
);
pan.addEventListener(
  'touchend',
  (e) => {
    if (!start) return;
    const end = e.changedTouches[0],
      dx = end.clientX - start.clientX;
    if (Math.abs(dx) > Math.max(45, Math.abs(end.clientY - start.clientY) * 1.6))
      select(index - Math.sign(dx));
    start = null;
  },
  { passive: true }
);
pan.addEventListener('click', (e) => {
  const rect = pan.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width,
    y = (e.clientY - rect.top) / rect.height;
  if (pan.classList.toggle('large')) {
    pan.scrollLeft = pan.scrollWidth * x - rect.width / 2;
    pan.scrollTop = pan.scrollHeight * y - rect.height / 2;
  }
});
// A queued close event may arrive after the next image is already open.
zoom.addEventListener('close', () => {
  if (zoom.open) return;
  request++;
  pan.getAnimations().forEach((a) => a.cancel());
  pan.replaceChildren();
});
reader.addEventListener('close', () => {
  if (!reader.open) stack.replaceChildren();
});

for (const link of document.querySelectorAll('.essay a, .contact a')) {
  if (!link.querySelector('i')) {
    const span = document.createElement('i');
    span.append(icon('arrow-right'));
    link.append(span);
  }
  if (link.protocol === 'https:') {
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
  }
}
