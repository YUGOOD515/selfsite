import { projects } from './projects.js';
import { messages } from './messages.js';

const codes = ['zh', 'en', 'ja', 'ko'];
const button = document.querySelector('#language');
const menu = document.querySelector('#languages');
let saved;
try { saved = localStorage.getItem('folio.lang'); } catch {}
const initial = [new URL(location.href).searchParams.get('lang'), saved].find(code => codes.includes(code)) || 'zh';
let language = initial;

export function t(text) {
  return messages[text]?.[codes.indexOf(language) - 1] ?? text;
}

// Keep the original Chinese text as the lookup key across repeated switches.
const render = [];
for (const el of document.querySelectorAll('[aria-label], [title], meta[name="description"]')) {
  for (const attr of ['aria-label', 'title', 'content']) {
    const source = el.getAttribute(attr);
    if (source) render.push(() => el.setAttribute(attr, t(source)));
  }
}
for (const el of document.querySelectorAll('#themes label, .directory, #index-title, #intro .read')) {
  for (const node of el.childNodes) {
    if (node.nodeType !== Node.TEXT_NODE) continue;
    const source = node.textContent.trim();
    render.push(() => { node.textContent = t(source); });
  }
}
for (const page of document.querySelectorAll('main section')) {
  const { name, group } = page.dataset;
  const heading = page.querySelector('h2');
  const line = page.querySelector('.copy p');
  const details = [...page.querySelectorAll('.essay p, .essay a:not([href^="mailto:"])')];
  const originals = [heading, line, ...details].map(el => el?.innerHTML);
  render.push(() => {
    const copy = projects[page.id]?.[language];
    page.dataset.name = t(name);
    page.dataset.group = copy?.[0] || group;
    if (!heading) return;
    [heading, line, ...details].forEach((el, i) => {
      if (!el) return;
      if (copy?.[i + 1]) el.innerText = copy[i + 1];
      else el.innerHTML = originals[i];
    });
  });
}

export function localize(onChange) {
  function apply(code) {
    language = code;
    document.documentElement.lang = code === 'zh' ? 'zh-CN' : code;
    for (const update of render) update();
    const selected = menu.querySelector('[value="' + code + '"]');
    selected.checked = true;
    const name = selected.parentElement.textContent;
    button.querySelector('span').textContent = name;
    button.setAttribute('aria-label', t('语言') + ' · ' + name);
  }
  apply(initial);
  menu.onchange = ({ target }) => {
    apply(target.value);
    onChange();
    try { localStorage.setItem('folio.lang', language); } catch {}
    const next = new URL(location.href);
    next.searchParams.set('lang', language);
    try { history.replaceState(history.state, '', next); } catch {}
  };
  window.addEventListener('popstate', () => {
    const code = new URL(location.href).searchParams.get('lang') || initial;
    if (codes.includes(code) && code !== language) {
      apply(code);
      onChange();
    }
  });
}
