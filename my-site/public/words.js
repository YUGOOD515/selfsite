// Copy, languages, and the letter-by-letter change from one text to another.
import { projects } from './projects.js';
import { messages } from './messages.js';

export const codes = ['zh', 'en', 'ja', 'ko'];
export const names = { zh: '中文', en: 'English', ja: '日本語', ko: '한국어' };
export const still = matchMedia('(prefers-reduced-motion: reduce)');
let saved;
try { saved = localStorage.getItem('folio.lang'); } catch {}
export let language = [new URL(location.href).searchParams.get('lang'), saved].find((c) => codes.includes(c)) || 'zh';
export const t = (text) => messages[text]?.[codes.indexOf(language) - 1] ?? text;

// The Chinese copy lives in index.html, which also serves readers without scripts.
export const content = {};
for (const page of document.querySelectorAll('#source section')) {
  const paras = [...page.querySelectorAll('.essay p')].map((p) => p.textContent.trim().replace(/\s+/g, ' '));
  const links = [...page.querySelectorAll('.essay a, .contact a')].map((a) => ({ href: a.href, text: a.textContent.trim() }));
  const lines = (el) => (el ? el.innerHTML.replace(/\s*<br\s*\/?>\s*/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').trim() : '');
  const zh = [page.dataset.group, lines(page.querySelector('h2')), lines(page.querySelector('.copy p'))];
  const get = (k, fallback) => projects[page.id]?.[language]?.[k] ?? fallback;
  content[page.id] = {
    id: page.id,
    name: page.querySelector('h1').textContent.trim(),
    gallery: page.dataset.gallery,
    award: page.hasAttribute('data-award'),
    count: 3 + paras.length,
    group: () => get(0, zh[0]),
    title: () => get(1, zh[1]),
    line: () => get(2, zh[2]),
    paras: () => paras.map((p, i) => get(3 + i, p)),
    links: () => links.map((l, i) => ({ href: l.href, text: l.href.startsWith('mailto') || !paras.length ? l.text : get(3 + paras.length + i, l.text) })),
  };
}

const live = new Set();
const watchers = [];
export const onLanguage = (f) => watchers.push(f);
// Text that follows the language and the page: el always shows what source() says.
export function bind(el, source) {
  el._source = source;
  el._text = source();
  el.textContent = el._text;
  live.add(el);
  return el;
}
export function refresh(within = document) {
  let i = 0;
  for (const el of live) if (within.contains(el)) turn(el, el._source(), Math.min(i++ * 40, 220));
}
// Change without a transition, for text that is out of sight.
export function sync(within) {
  for (const el of live) if (within.contains(el)) { el._turn = (el._turn || 0) + 1; el._text = el._source(); el.classList.remove('turning'); el.textContent = el._text; }
}
const attributes = [];
export function label(el, attr, source) {
  attributes.push([el, attr, source]);
  el.setAttribute(attr, source());
}
export function setLanguage(code) {
  if (code === language || !codes.includes(code)) return;
  language = code;
  try { localStorage.setItem('folio.lang', code); } catch {}
  const url = new URL(location.href);
  url.searchParams.set('lang', code);
  try { history.replaceState(history.state, '', url); } catch {}
  apply();
  refresh();
  for (const f of watchers) f();
}
export function apply() {
  document.documentElement.lang = language === 'zh' ? 'zh-CN' : language;
  for (const [el, attr, source] of attributes) el.setAttribute(attr, source());
}

const PIECES = /[\p{Script=Latin}\p{Script=Hangul}\d’'%&.,@-]+|\s|./gu;
function letters(text, kind) {
  const layer = document.createElement('span'), all = [];
  layer.className = 'turn ' + kind;
  layer.setAttribute('aria-hidden', 'true');
  text.split('\n').forEach((row, n) => {
    if (n) layer.append(document.createElement('br'));
    let word;
    for (const part of row.match(PIECES) || []) {
      if (part === ' ') { layer.append(' '); word = null; continue; }
      // Closing punctuation may not start a line, so it rides with the letter before it.
      if (!word || !/^[，。、！？」”）：；]/.test(part)) { word = document.createElement('u'); layer.append(word); }
      for (const ch of part) { const s = document.createElement('s'); s.textContent = ch; word.append(s); all.push(s); }
    }
  });
  return [layer, all];
}
// Letter timing and curves are adapted from UI Library's Language menu
// (https://uilibrary.dev/lab), MIT License, Copyright (c) 2026 UI Library.
// Full notice: vendor/uilibrary-LICENSE.txt
export function turn(el, to, base = 0) {
  const from = el._text ?? el.textContent;
  if (from === to) return;
  el._text = to;
  if (still.matches || !el.checkVisibility?.({ opacityProperty: true }) || !from.trim() || from.length + to.length > 520) {
    el.classList.remove('turning');
    el.textContent = to;
    return;
  }
  const w0 = el.getBoundingClientRect().width, h0 = el.offsetHeight, inline = getComputedStyle(el).display !== 'block';
  const [a, old] = letters(from, 'old'), [b, fresh] = letters(to, 'new');
  const said = document.createElement('span');
  said.className = 'said';
  said.textContent = to;
  el.replaceChildren(said, b);
  el.classList.add('turning');
  const w1 = b.getBoundingClientRect().width, h1 = el.offsetHeight, fit = { duration: 480, easing: 'cubic-bezier(.3,.7,.2,1)' };
  a.style.width = Math.ceil(w0 + 1) + 'px';
  el.append(a);
  if (inline && w0 !== w1) el.animate([{ width: w0 + 'px' }, { width: w1 + 'px' }], fit);
  if (h0 !== h1) el.animate([{ height: h0 + 'px' }, { height: h1 + 'px' }], fit);
  const step = (n, k) => Math.min(k, 420 / n), soft = old.length + fresh.length < 90;
  old.forEach((c, i) => c.animate([{}, { opacity: 0, filter: soft ? 'blur(4px)' : 'none', transform: 'translateY(-.55em) rotate(-7deg) scale(.86)' }], { duration: 240, delay: base + i * step(old.length, 12), easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'both' }));
  fresh.forEach((c, i) => c.animate([{ opacity: 0, filter: soft ? 'blur(5px)' : 'none', transform: 'translateY(.62em) rotate(9deg) scale(.82)' }, { opacity: 1, offset: 0.55 }, { opacity: 1, filter: soft ? 'blur(0)' : 'none', transform: 'none' }], { duration: 460, delay: base + 60 + i * step(fresh.length, 17), easing: 'cubic-bezier(.2,.9,.25,1.12)', fill: 'both' }));
  const mine = (el._turn = (el._turn || 0) + 1);
  setTimeout(() => {
    if (el._turn !== mine) return;
    el.classList.remove('turning');
    el.textContent = to;
  }, base + 1050);
}
