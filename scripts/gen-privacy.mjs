// Generates public/privacy-policy.html (English + Kiswahili) from src/privacy.js.  Run: node scripts/gen-privacy.mjs
import fs from 'node:fs';
import { PRIVACY, PRIVACY_UPDATED } from '../src/privacy.js';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const block = (lang, d, label) => `
<section id="${lang}" lang="${lang}">
  <h1>${esc(d.title)} · Investment Tracker Pro</h1>
  <p class="meta">${label}: ${PRIVACY_UPDATED}</p>
  <p>${esc(d.intro)}</p>
  ${d.sections.map(s => `<h2>${esc(s.h)}</h2>
  ${(s.p || []).map(x => `<p>${esc(x)}</p>`).join('\n  ')}
  ${s.ul ? `<ul>${s.ul.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
  ${s.after ? `<p>${esc(s.after)}</p>` : ''}`).join('\n  ')}
</section>`;

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Privacy Policy · Investment Tracker Pro · Germinate Tech</title>
<style>
:root{color-scheme:light dark;--bg:#fff;--fg:#14171a;--mu:#5b6670;--ac:#5a7a00;--line:#e4e8ec}
@media(prefers-color-scheme:dark){:root{--bg:#0b0b0b;--fg:#f1f1f1;--mu:#9aa3ab;--ac:#c9f31d;--line:#262626}}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.65 system-ui,-apple-system,'Segoe UI',Roboto,sans-serif}
main{max-width:760px;margin:0 auto;padding:28px 20px 60px}
nav{display:flex;gap:10px;margin-bottom:24px}
nav a{padding:8px 16px;border:1px solid var(--line);border-radius:99px;color:var(--fg);text-decoration:none;font-weight:600;font-size:14px}
h1{font-size:26px;line-height:1.25;margin:0 0 6px}h2{font-size:18px;margin:28px 0 8px;color:var(--ac)}
.meta{color:var(--mu);font-size:14px;margin:0 0 18px}ul{padding-left:22px}li{margin:6px 0}
section+section{margin-top:56px;padding-top:36px;border-top:1px solid var(--line)}
</style>
</head>
<body><main>
<nav><a href="#en">English</a><a href="#sw">Kiswahili</a></nav>
${block('en', PRIVACY.en, 'Last updated')}
${block('sw', PRIVACY.sw, 'Imesasishwa mwisho')}
</main></body>
</html>
`;
fs.mkdirSync('public', { recursive: true });
fs.writeFileSync('public/privacy-policy.html', html);
console.log('wrote public/privacy-policy.html');
