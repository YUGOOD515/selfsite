import { projects } from './projects.js';
import { messages } from './messages.js';

const codes = ['zh', 'en', 'ja', 'ko'];
const url = new URL(location.href);
let saved;
try { saved = localStorage.getItem('folio.lang'); } catch {}
const language = [url.searchParams.get('lang'), saved].find(code => codes.includes(code)) || 'zh';
const column = codes.indexOf(language) - 1;
export function t(text) {
  return messages[text]?.[column] ?? text;
}

export function localize() {
  const select = document.querySelector('#language');
  select.value = language;
  document.documentElement.lang = language === 'zh' ? 'zh-CN' : language;
  select.onchange = () => {
    const next = new URL(location.href);
    next.searchParams.set('lang', select.value);
    try { localStorage.setItem('folio.lang', select.value); } catch {}
    location.assign(next.href);
  };
  // Restore the correct selection when navigating back from another language.
  window.addEventListener('pageshow', () => { select.value = language; });
  if (language === 'zh') return;

  for (const el of document.querySelectorAll('[aria-label], [title], meta[name="description"]')) {
    for (const attr of ['aria-label', 'title', 'content']) {
      if (el.hasAttribute(attr)) el.setAttribute(attr, t(el.getAttribute(attr)));
    }
  }
  for (const el of document.querySelectorAll('#themes label, .directory, #index-title, #intro .read')) {
    for (const node of el.childNodes) {
      if (node.nodeType === Node.TEXT_NODE) node.textContent = t(node.textContent.trim());
    }
  }
  for (const page of document.querySelectorAll('main section')) {
    const copy = projects[page.id]?.[language];
    if (!copy) continue;
    const [group, heading, line, ...details] = copy;
    page.dataset.group = group;
    page.dataset.name = t(page.dataset.name);
    if (!heading) continue;
    const title = page.querySelector('h2');
    title.removeAttribute('lang');
    title.innerText = heading;
    if (line) page.querySelector('.copy p').innerText = line;
    page.querySelectorAll('.essay p, .essay a:not([href^="mailto:"])').forEach((el, i) => {
      if (details[i]) el.textContent = details[i];
    });
  }
}
