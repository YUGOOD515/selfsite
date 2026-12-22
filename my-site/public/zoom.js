// Full-size pictures. A picture leaves the strip from where it is, and goes back there.
import { t, still } from './words.js';
const zoom = document.querySelector('#zoom'), pan = zoom.querySelector('.pan'), caption = zoom.querySelector('.caption'), sources = zoom.querySelector('.sources');
let list = [], index = 0, request = 0, home = () => null, moved = () => {};
export const zoomed = () => zoom.open;
const ease = 'cubic-bezier(.2,.75,.2,1)';
function toward(rect, ratio) {
  const to = pan.getBoundingClientRect(), h = Math.min(to.height, to.width / ratio);
  return `translate(${rect.x + rect.w / 2 - to.left - to.width / 2}px,${rect.y + rect.h / 2 - to.top - to.height / 2}px) scale(${rect.h / h})`;
}
export function openZoom(shots, i, rectOf, onMove) {
  list = shots; home = rectOf; moved = onMove;
  zoom.showModal();
  zoom.classList.add('shown');
  select(i, 0);
}
export function closeZoom() {
  if (!zoom.open) return;
  request++;
  pan.classList.remove('large');
  zoom.classList.remove('shown');
  const rect = home(index), end = () => { zoom.close(); pan.replaceChildren(); };
  if (still.matches) return end();
  const img = pan.firstElementChild;
  if (img && rect) img.animate([{}, { transform: toward(rect, list[index].ratio) }], { duration: 420, easing: ease, fill: 'forwards' });
  setTimeout(end, 400);
}
function select(i, way) {
  const token = ++request;
  index = (i + list.length) % list.length;
  const shot = list[index], preview = new Image(), full = new Image(), said = t(shot.label);
  const line = `${index + 1} / ${list.length}　${said}`;
  if (way) moved(index);
  preview.src = shot.small;
  preview.alt = full.alt = said;
  for (const im of [preview, full]) { im.draggable = false; im.style.aspectRatio = shot.ratio; }
  full.src = shot.full;
  caption.textContent = line;
  pan.classList.remove('large');
  pan.replaceChildren(preview);
  if (!still.matches) {
    const rect = !way && home(index);
    preview.animate([{ transform: rect ? toward(rect, shot.ratio) : `translateX(${way * 5}%) scale(.97)`, opacity: rect ? 1 : 0 }, { transform: 'none', opacity: 1 }], { duration: rect ? 560 : 380, easing: ease });
  }
  pan.style.setProperty('--natural', Math.max(innerWidth * 1.75, 960) + 'px');
  const slow = setTimeout(() => token === request && (caption.textContent = t('正在加载原图…')), 500);
  Promise.all([full.decode(), new Promise((r) => setTimeout(r, still.matches ? 0 : 580))])
    .then(() => {
      if (token !== request) return;
      caption.textContent = line;
      pan.style.setProperty('--natural', Math.max(full.naturalWidth, innerWidth * 1.75, 960) + 'px');
      pan.replaceChildren(full);
    })
    .catch(() => token === request && (caption.textContent = t(preview.naturalWidth ? '原图未载入，当前显示预览。' : '图片未载入，请切换后重试。')))
    .finally(() => clearTimeout(slow));
  sources.replaceChildren(...(shot.sources || []).map((s) => Object.assign(document.createElement('a'), { textContent: t(s.label), href: s.href, target: '_blank', rel: 'noopener noreferrer' })));
}
zoom.querySelector('.back').onclick = () => select(index - 1, -1);
zoom.querySelector('.forward').onclick = () => select(index + 1, 1);
zoom.querySelector('.dismiss').onclick = closeZoom;
zoom.addEventListener('cancel', (e) => { e.preventDefault(); closeZoom(); });
zoom.addEventListener('keydown', (e) => {
  e.stopPropagation();
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
  if (!step || pan.classList.contains('large')) return;
  e.preventDefault();
  select(index + step, step);
});
pan.addEventListener('click', (e) => {
  const r = pan.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  if (pan.classList.toggle('large')) { pan.scrollLeft = pan.scrollWidth * x - r.width / 2; pan.scrollTop = pan.scrollHeight * y - r.height / 2; }
});
let touch = null;
pan.addEventListener('touchstart', (e) => { touch = e.touches.length === 1 && !pan.classList.contains('large') ? e.touches[0] : null; }, { passive: true });
pan.addEventListener('touchend', (e) => {
  if (!touch) return;
  const end = e.changedTouches[0], dx = end.clientX - touch.clientX;
  if (Math.abs(dx) > Math.max(45, Math.abs(end.clientY - touch.clientY) * 1.6)) select(index - Math.sign(dx), -Math.sign(dx));
  touch = null;
}, { passive: true });
