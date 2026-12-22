// Header: language menu with a paper skyline that stands up for the chosen language, and the theme switch.
import { codes, names, language, setLanguage, bind, label, t, still, onLanguage } from './words.js';
import { CITY } from './cities.js';

const $ = (s) => document.querySelector(s);
const button = $('#language'), menu = $('#languages'), city = menu.querySelector('.city'), hover = menu.querySelector('.hover');
const list = menu.querySelector('ul');
bind(button.querySelector('span'), () => names[language]);
label(button, 'aria-label', () => t('语言') + ' · ' + names[language]);
label(list, 'aria-label', () => t('语言'));
const items = codes.map((code, i) => {
  const li = document.createElement('li'), b = document.createElement('button');
  b.lang = code === 'zh' ? 'zh-CN' : code;
  b.append(names[code], document.createElement('i'));
  b.setAttribute('role', 'menuitemradio');
  li.setAttribute('role', 'none');
  b.onpointerenter = b.onfocus = () => { hover.style.opacity = 1; hover.style.transform = `translateY(${i * 44}px)`; };
  b.onclick = () => { setLanguage(code); skyline(code); };
  li.append(b);
  list.append(li);
  return b;
});
list.onpointerleave = () => (hover.style.opacity = 0);
const mark = () => items.forEach((b, i) => b.setAttribute('aria-checked', codes[i] === language));
mark();
onLanguage(mark);
const show = (open) => {
  if (open === menu.classList.contains('open')) return;
  menu.classList.toggle('open', open);
  button.setAttribute('aria-expanded', open);
  if (!open) return;
  const r = button.getBoundingClientRect();
  menu.style.left = Math.max(12, Math.min(innerWidth - 316, r.left + r.width / 2 - 152)) + 'px';
  menu.style.top = r.bottom + 6 + 'px';
};
export const closeMenu = () => show(false);
export const menuOpen = () => menu.classList.contains('open');
button.onclick = (e) => {
  show(!menuOpen());
  if (menuOpen() && !e.detail) items[codes.indexOf(language)].focus();
};
addEventListener('pointerdown', (e) => { if (!menu.contains(e.target) && !button.contains(e.target)) show(false); });
menu.addEventListener('keydown', (e) => {
  const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
  if (step) { e.preventDefault(); items[(items.indexOf(document.activeElement) + step + items.length) % items.length].focus(); }
  if (e.key === 'Escape') { show(false); button.focus(); }
  if (e.key === 'Tab') show(false);
  e.stopPropagation();
});
button.addEventListener('keydown', (e) => { if (e.key === 'Escape' && menuOpen()) { show(false); e.stopPropagation(); } });

let timer;
function skyline(code) {
  clearTimeout(timer);
  [...city.children].forEach((c, i) => (c.animate([{}, { transform: 'rotateX(-88deg)', opacity: 0 }], { duration: 220, delay: i * 20, easing: 'ease-in', fill: 'forwards' }).onfinish = () => c.remove()));
  city.classList.add('up');
  const layers = CITY[code]();
  layers.forEach((c, i) => {
    c.style.zIndex = i + 1;
    city.append(c);
    const z = `translateZ(${(i - 1.5) * 26}px) `;
    c.animate([{ transform: z + 'rotateX(-92deg)', opacity: 0.2 }, { transform: z + 'rotateX(16deg)', opacity: 1, offset: 0.52 }, { transform: z + 'rotateX(-6deg)', offset: 0.76 }, { transform: z + 'rotateX(0)' }], { duration: still.matches ? 1 : 980, delay: still.matches ? 0 : 140 + i * 110, easing: 'cubic-bezier(.3,.6,.3,1)', fill: 'both' });
  });
  // the round scraps a hole punch leaves
  if (!still.matches)
    for (let i = 0; i < 16; i++) {
      const d = document.createElement('span'), x = 20 + Math.random() * 270, s = 0.5 + Math.random() * 0.8;
      city.append(d);
      d.animate([{ transform: `translate(${x}px,-14px) scale(${s})`, opacity: 0 }, { opacity: 0.9, offset: 0.15 }, { transform: `translate(${x - 30 - Math.random() * 50}px,126px) scale(${s}) rotateX(${500 + i * 70}deg) rotateY(300deg)`, opacity: 0.9 }], { duration: 1700 + Math.random() * 1300, delay: 350 + Math.random() * 800, easing: 'cubic-bezier(.3,.1,.7,.9)', fill: 'both' }).onfinish = () => d.remove();
    }
  timer = setTimeout(() => {
    layers.forEach((c, i) => {
      const z = `translateZ(${(i - 1.5) * 26}px) `;
      c.animate([{ transform: z }, { transform: z + 'rotateX(-90deg)', opacity: 0 }], { duration: 420, delay: (3 - i) * 60, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'forwards' }).onfinish = () => c.remove();
    });
    setTimeout(() => city.classList.remove('up'), 380);
    if (!menu.matches(':hover, :focus-within')) show(false);
  }, 3600);
}

// Follows the system until the visitor asks for the other look, and again once both agree.
const system = matchMedia('(prefers-color-scheme: dark)'), root = document.documentElement;
const themeButton = $('#theme');
label(themeButton, 'aria-label', () => t(root.dataset.theme === 'dark' ? '切换到浅色' : '切换到深色'));
export function onTheme(change) {
  const set = (theme) => {
    root.dataset.theme = theme;
    $('meta[name=theme-color]').content = theme === 'dark' ? '#111114' : '#f6f6f7';
    themeButton.setAttribute('aria-label', t(theme === 'dark' ? '切换到浅色' : '切换到深色'));
    change();
  };
  themeButton.onclick = () => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    try { if ((next === 'dark') === system.matches) localStorage.removeItem('folio.theme'); else localStorage.setItem('folio.theme', next); } catch {}
    if (!document.startViewTransition || still.matches) return set(next);
    const r = themeButton.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, R = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(() => set(next)).ready.then(() => root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${R}px at ${x}px ${y}px)`] }, { duration: 720, easing: 'cubic-bezier(.5,0,.15,1)', pseudoElement: '::view-transition-new(root)' })).catch(() => {});
  };
  const follow = () => { let own; try { own = localStorage.getItem('folio.theme'); } catch {} set(own === 'light' || own === 'dark' ? own : system.matches ? 'dark' : 'light'); };
  system.addEventListener('change', follow);
  addEventListener('storage', (e) => { if (e.key === 'folio.theme' || e.key === null) follow(); });
}
