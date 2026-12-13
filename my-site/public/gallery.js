import { catalogue } from './catalogue.js';
import { icon } from './icons.js';

const reader = document.querySelector('#reader');
const zoom = document.querySelector('#zoom');
const picture = reader.querySelector('.picture');
const caption = reader.querySelector('.caption');
const thumbs = reader.querySelector('.thumbs');
const groups = reader.querySelector('#groups');
const sources = reader.querySelector('.sources');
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
    panel.id === 'proof'
      ? [{ opacity: 0 }, { opacity: 1 }]
      : panel === zoom
        ? [
            { opacity: 0, transform: 'scale(.965)' },
            { opacity: 1, transform: 'none' },
          ]
        : [{ clipPath: 'inset(0 0 100% 0)' }, { clipPath: 'inset(0 0 0% 0)' }];
  const duration = panel === zoom ? 280 : show ? 580 : 410;
  const anim = panel.animate(keys, {
    duration,
    easing: 'cubic-bezier(.64,0,.21,1)',
    direction: show ? 'normal' : 'reverse',
  });
  if (start != null) anim.currentTime = (show ? start : 1 - start) * duration;
  transitions.set(panel, anim);
  anim.onfinish = end;
}

for (const dialog of document.querySelectorAll('dialog')) {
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

let group,
  index,
  request = 0;
function select(i) {
  const token = ++request;
  const count = group.images.length;
  index = (i + count) % count;
  const item = group.images[index];
  const preview = new Image();
  preview.alt = item.label;
  preview.src = url(group, item, true);
  const original = new Image();
  original.alt = '';
  original.className = 'original';
  original.src = url(group, item);
  const description = index + 1 + ' / ' + count + '　' + item.label;
  caption.textContent = description;
  picture.disabled = false;
  picture.replaceChildren(preview, original);
  const timer = setTimeout(() => {
    if (request === token) caption.textContent = '正在加载原图…';
  }, 400);
  original
    .decode()
    .then(() => {
      if (request !== token) return;
      caption.textContent = description;
      original.classList.add('ready-image');
      preview.alt = '';
      original.alt = item.label;
    })
    .catch(() => {
      if (request !== token) return;
      original.remove();
      caption.textContent = preview.naturalWidth
        ? '原图未载入，点击图片查看预览。'
        : '图片未载入，请切换图片后重试。';
    })
    .finally(() => clearTimeout(timer));
  [...thumbs.children].forEach((button, j) => button.setAttribute('aria-pressed', String(index === j)));
  const active = thumbs.children[index];
  thumbs.scrollTo({
    left:
      active.offsetLeft - thumbs.firstElementChild.offsetLeft - (thumbs.clientWidth - active.clientWidth) / 2,
    behavior: motion.matches ? 'instant' : 'smooth',
  });
  sources.replaceChildren();
  for (const source of item.sources || []) {
    const link = document.createElement('a');
    link.textContent = source.label;
    link.href = source.href;
    link.rel = 'noopener noreferrer';
    link.target = '_blank';
    sources.append(link);
  }
}

function choose(key) {
  group = catalogue[key];
  for (const btn of groups.children) btn.setAttribute('aria-pressed', String(btn.dataset.key === key));
  thumbs.replaceChildren(
    ...group.images.map((item, i) => {
      const button = document.createElement('button'),
        img = new Image();
      button.setAttribute('aria-label', item.label);
      img.alt = '';
      img.src = url(group, item, true);
      button.append(img);
      button.onclick = () => select(i);
      return button;
    })
  );
  select(0);
}

export function read(section) {
  const { name, gallery } = section.dataset;
  const about = !gallery;
  reader.classList.toggle('about', about);
  reader.querySelector('#reader-title').textContent = about ? '关于我' : name;
  const text = reader.querySelector('.text');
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
      tab.textContent = title;
      tab.dataset.key = key;
      tab.onclick = () => choose(key);
      groups.append(tab);
    }
  }
  showPanel(reader);
  if (!about) choose(gallery);
}

reader.querySelector('.back').onclick = () => select(index - 1);
reader.querySelector('.forward').onclick = () => select(index + 1);
reader.addEventListener('keydown', (e) => {
  if (reader.classList.contains('about') || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
  e.preventDefault();
  select(index + (e.key === 'ArrowLeft' ? -1 : 1));
});
let start;
picture.addEventListener(
  'touchstart',
  (e) => {
    start = e.touches[0];
  },
  { passive: true }
);
picture.addEventListener(
  'touchend',
  (e) => {
    if (!start) return;
    const end = e.changedTouches[0],
      dx = end.clientX - start.clientX;
    if (absSwipe(dx, end.clientY - start.clientY)) select(index - Math.sign(dx));
    start = null;
  },
  { passive: true }
);
function absSwipe(dx, dy) {
  return Math.abs(dx) > Math.max(45, Math.abs(dy) * 1.6);
}
picture.onclick = () => {
  const img = [...picture.children].findLast((el) => el.naturalWidth);
  if (!img) {
    select(index);
    return;
  }
  const copy = img.cloneNode();
  copy.className = '';
  copy.alt = group.images[index].label;
  zoom.querySelector('.bar span').textContent = copy.alt;
  pan.classList.remove('large');
  pan.style.setProperty('--natural', Math.max(img.naturalWidth, innerWidth * 1.75, 960) + 'px');
  pan.replaceChildren(copy);
  showPanel(zoom);
  copy.onclick = (e) => {
    const rect = pan.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width,
      y = (e.clientY - rect.top) / rect.height;
    if (pan.classList.toggle('large')) {
      pan.scrollLeft = pan.scrollWidth * x - rect.width / 2;
      pan.scrollTop = pan.scrollHeight * y - rect.height / 2;
    }
  };
};
zoom.addEventListener('close', () => pan.replaceChildren());
reader.addEventListener('close', () => {
  request++;
  picture.replaceChildren();
  thumbs.replaceChildren();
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
