import '@fontsource-variable/manrope';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import { icon } from './icons.js';
import { lineChart, gauge, rings, compact } from './charts.js';
import { DICT } from './i18n.js';
import { APP_CONFIG, UPDATE_MESSAGE } from './config.js';
import { PRIVACY, PRIVACY_UPDATED } from './privacy.js';


/* ───────────── contact (Germinate Tech) ───────────── */
const CONTACT_EMAIL = APP_CONFIG.DEVELOPER_EMAIL;
const CONTACT_WA = APP_CONFIG.DEVELOPER_WHATSAPP;
Object.assign(DICT.en, { contact: 'Contact Developer', contactNote: 'Questions or feedback? Tap below to reach Germinate Tech.', cEmail: 'Email', cWhats: 'WhatsApp' });
Object.assign(DICT.sw, { contact: 'Wasiliana na Developer', contactNote: 'Una swali au maoni? Bonyeza hapa chini kuwasiliana na Germinate Tech.', cEmail: 'Barua pepe', cWhats: 'WhatsApp' });
const CIC = {
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/></svg>',
  qr: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h3v3M20 14v.1M14 20h6M17 17v3"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m3.5 7.5 8.5 6 8.5-6"/></svg>',
  wa: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3.5 20.5l1.4-4.6A8.5 8.5 0 1 1 8.2 19z"/><path d="M9.2 8.6c-.3.8 0 1.9.9 3.1 1 1.3 2.2 2.1 3.2 2.3.9.1 1.5-.3 1.7-.9l-1.5-1-.9.6c-.7-.3-1.6-1.1-2-1.8l.6-.9-.9-1.6z"/></svg>',
};
const css = document.createElement('style');
css.textContent = `.contact{display:flex;align-items:center;gap:12px;padding:12px 14px;margin-top:10px;border:1px solid #262626;border-radius:20px;background:#0d0d0d;color:#fff;text-decoration:none}
.contact .ci{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;flex:none;background:#1f2a05;color:#c9f31d}
.contact.wa .ci{background:#0e2a1a;color:#25d366}
.contact .ci svg{width:20px;height:20px}
.contact div{flex:1;min-width:0}.contact b{display:block;font-size:14px}.contact small{display:block;color:#8b8b8b;font-size:12px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.contact .go2{color:#8b8b8b;width:18px;height:18px;flex:none}.contact .go2 svg{width:18px;height:18px}`;
document.head.appendChild(css);

/* ───────────── helpers ───────────── */
const $ = id => document.getElementById(id);
const DB_NAME = 'investment_tracker_pro';
const APP_VERSION = APP_CONFIG.CURRENT_APP_VERSION;
const LOGO = new URL('./assets/germinate-logo.png', import.meta.url).href;
const QR_IMG = new URL('./assets/selcom-qr.png', import.meta.url).href;
const PAY_LOGOS = new URL('./assets/selcom-logos.png', import.meta.url).href;
const currencies = ['USD','TZS','EUR','GBP','JPY','CAD','AUD','CHF','CNY','KES','UGX','ZAR','NGN','AED','INR'];
const sym = {USD:'$',TZS:'TSh ',EUR:'€',GBP:'£',JPY:'¥',CAD:'C$',AUD:'A$',CHF:'CHF ',CNY:'¥',KES:'KSh ',UGX:'USh ',ZAR:'R',NGN:'₦',AED:'AED ',INR:'₹'};
const COLORS = ['#c9f31d','#ececec','#8a8a8a','#5d6b12','#4a4a4a'];
const num = v => Number(v || 0);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(16).slice(2)}`);
const esc = (s = '') => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const base = () => state.settings.baseCurrency || 'USD';
const symbol = c => sym[c] || `${c} `;
const lang = () => (state.settings.lang === 'sw' ? 'sw' : 'en');
const tr = (k, v = {}) => (DICT[lang()][k] ?? DICT.en[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => (v[x] ?? ''));
const cn = c => tr('cat_' + c), tn = x => tr('tx_' + x);
const locale = () => (lang() === 'sw' ? 'sw-TZ' : 'en-US');
function money(n, c = base(), dec) {
  const v = Number(n || 0);
  const d = dec ?? (Math.abs(v) >= 1000 ? 0 : 2);
  return `${v < 0 ? '-' : ''}${symbol(c)}${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
}
const cmp = (v, c = base()) => compact(v, symbol(c).trim());
const pct = (v, d = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}%`;
const dayLabel = (s, o) => new Date(s + 'T00:00:00').toLocaleDateString(locale(), o);
let toastTimer;
function notify(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400); }

/* ───────────── state & storage ───────────── */
let db = null;
let state = fresh();
const SecureVault = registerPlugin('SecureVault');
let vaultOn = false;
const seal = async plain => (vaultOn ? 'enc1:' + (await SecureVault.encrypt({ data: plain })).data : plain);
async function unseal(raw) {
  if (typeof raw !== 'string') return null;
  if (!raw.startsWith('enc1:')) return raw;           // older plaintext data: re-encrypted on next save
  if (!vaultOn) return null;
  try { return (await SecureVault.decrypt({ data: raw.slice(5) })).data; } catch (e) { return null; }
}
function fresh() {
  return { holdings: [], transactions: [], goals: [], history: [],
    settings: { baseCurrency: 'USD', name: '', nameSet: false, photo: '', lang: (navigator.language || '').toLowerCase().startsWith('sw') ? 'sw' : 'en', rates: {}, lastBackup: null, lastUpdatePrompt: new Date().toISOString() } };
}
/* Everything that enters the app (storage or backup file) is validated here, so a tampered file cannot inject markup or odd values. */
const CATS = ['Stocks', 'Crypto', 'Gold', 'Real Estate', 'Custom'];
const TX_TYPES = ['Buy', 'Sell', 'Dividend', 'Fee', 'Deposit', 'Withdrawal'];
const idOk = v => String(v ?? '').replace(/[^\w-]/g, '').slice(0, 64);
const curOk = v => (currencies.includes(v) ? v : 'USD');
const dateOk = v => (/^\d{4}-\d{2}-\d{2}$/.test(String(v)) ? String(v) : '');
const txt = (v, n = 80) => String(v ?? '').slice(0, n);
const fin = v => (Number.isFinite(Number(v)) ? Number(v) : 0);
const photoOk = v => (typeof v === 'string' && v.length < 400000 && v.startsWith('data:image/jpeg;base64,') && /^[A-Za-z0-9+/=]+$/.test(v.slice(23)) ? v : '');
function merge(saved) {
  const s = fresh(), ss = (saved && saved.settings) || {};
  const rates = {};
  Object.entries(ss.rates || {}).forEach(([k, v]) => { if (currencies.includes(k) && fin(v) > 0) rates[k] = fin(v); });
  const nameSet = 'nameSet' in ss ? !!ss.nameSet : (!!ss.name && ss.name !== 'John');
  return {
    holdings: (Array.isArray(saved.holdings) ? saved.holdings : []).map(h => ({ id: idOk(h.id) || uid(), name: txt(h.name), symbol: txt(h.symbol, 12), category: CATS.includes(h.category) ? h.category : 'Custom', quantity: fin(h.quantity), buyPrice: fin(h.buyPrice), currentPrice: fin(h.currentPrice), currency: curOk(h.currency), date: dateOk(h.date), notes: txt(h.notes, 300), updatedAt: txt(h.updatedAt, 40) })),
    transactions: (Array.isArray(saved.transactions) ? saved.transactions : []).map(x => ({ id: idOk(x.id) || uid(), holdingId: idOk(x.holdingId), assetName: txt(x.assetName), type: TX_TYPES.includes(x.type) ? x.type : 'Fee', date: dateOk(x.date), quantity: fin(x.quantity), price: fin(x.price), currency: curOk(x.currency), notes: txt(x.notes, 300) })),
    goals: (Array.isArray(saved.goals) ? saved.goals : []).map(g => ({ id: idOk(g.id) || uid(), name: txt(g.name), target: fin(g.target), currency: curOk(g.currency), date: dateOk(g.date) })),
    history: (Array.isArray(saved.history) ? saved.history : []).map(x => ({ d: dateOk(x.d), v: fin(x.v), c: fin(x.c) })).filter(x => x.d).sort((a, b) => a.d.localeCompare(b.d)),
    settings: { baseCurrency: curOk(ss.baseCurrency), name: nameSet ? txt(ss.name, 24) : '', nameSet, photo: photoOk(ss.photo), lang: ss.lang === 'sw' ? 'sw' : (ss.lang === 'en' ? 'en' : s.settings.lang), rates, lastBackup: ss.lastBackup ? txt(ss.lastBackup, 40) : null, lastUpdatePrompt: ss.lastUpdatePrompt && !Number.isNaN(Date.parse(ss.lastUpdatePrompt)) ? txt(ss.lastUpdatePrompt, 40) : new Date().toISOString() },
  };
}
const ui = { view: 'home', range: '1W', perfSel: null, lineSel: null, breakTab: 'asset', breakSel: null, insTab: 'all', marketSel: null, search: '', cat: 'all', txFilter: 'all', editName: false };

async function initStorage() {
  if (Capacitor.isNativePlatform()) {
    try { vaultOn = !!(await SecureVault.status()).ok; } catch (e) { vaultOn = false; }
    try {
      const sqlite = new SQLiteConnection(CapacitorSQLite);
      await sqlite.checkConnectionsConsistency();
      const exists = (await sqlite.isConnection(DB_NAME, false)).result;
      db = exists ? await sqlite.retrieveConnection(DB_NAME, false) : await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);
      await db.open();
      await db.execute('CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL)');
      const res = await db.query('SELECT payload FROM app_state WHERE id=1');
      if (res.values?.length) { const plain = await unseal(res.values[0].payload); if (plain) state = merge(JSON.parse(plain)); }
      return;
    } catch (e) { db = null; }
  }
  try { const saved = localStorage.getItem(DB_NAME); if (saved) { const plain = await unseal(saved); if (plain) state = merge(JSON.parse(plain)); } } catch (e) { /* ignore */ }
}
async function persist() {
  snapshot();
  try {
    const payload = await seal(JSON.stringify(state));
    if (db) { await db.run('INSERT OR REPLACE INTO app_state (id,payload) VALUES (1,?)', [payload]); if (Capacitor.isNativePlatform()) localStorage.removeItem(DB_NAME); }
    else localStorage.setItem(DB_NAME, payload);
  } catch (e) { notify(tr('nSaveFail')); }
}

/* ───────────── money model ───────────── */
function conv(a, c) {
  if (c === base()) return a;
  const r = num(state.settings.rates?.[c]);
  return r > 0 ? a * r : null;
}
const metrics = h => { const q = num(h.quantity), cost = q * num(h.buyPrice), value = q * num(h.currentPrice); return { cost, value, pl: value - cost, roi: cost ? ((value - cost) / cost) * 100 : 0 }; };
function totals() {
  const active = state.holdings.filter(h => num(h.quantity) > 0);
  const t = { active, value: 0, cost: 0, byCat: {}, byCur: {}, items: [], missing: [] };
  active.forEach(h => {
    const m = metrics(h), v = conv(m.value, h.currency), c = conv(m.cost, h.currency);
    if (v == null) { if (!t.missing.includes(h.currency)) t.missing.push(h.currency); return; }
    t.value += v; t.cost += c;
    t.byCat[h.category || 'Custom'] = (t.byCat[h.category || 'Custom'] || 0) + v;
    t.byCur[h.currency] = (t.byCur[h.currency] || 0) + v;
    t.items.push({ h, v });
  });
  t.pl = t.value - t.cost; t.roi = t.cost ? (t.pl / t.cost) * 100 : 0;
  return t;
}
function snapshot() {
  const t = totals();
  if (!t.active.length) return;
  const d = today(), last = state.history[state.history.length - 1];
  const row = { d, v: Math.round(t.value * 100) / 100, c: Math.round(t.cost * 100) / 100 };
  if (last && last.d === d) state.history[state.history.length - 1] = row; else state.history.push(row);
  if (state.history.length > 800) state.history.splice(0, state.history.length - 800);
}
function at(date, key = 'v') {
  let r = null;
  for (const x of state.history) { if (x.d <= date) r = x; else break; }
  return r ? r[key] : null;
}
const txTotal = x => (x.type === 'Buy' || x.type === 'Sell' || (x.type === 'Dividend' && num(x.quantity) > 0)) ? num(x.quantity) * num(x.price) : num(x.price);
const INFLOW = ['Sell', 'Dividend', 'Deposit'];
function goalCurrent(g, t) {
  if (g.currency === base()) return t.value;
  const r = num(state.settings.rates?.[g.currency]);
  if (r > 0) return t.value / r;
  return state.holdings.filter(h => h.currency === g.currency).reduce((s, h) => s + metrics(h).value, 0);
}
const goalPct = (g, t) => Math.min(100, g.target ? (goalCurrent(g, t) / g.target) * 100 : 0);
function ccyInUse() {
  return [...new Set([...state.holdings.map(h => h.currency), ...state.goals.map(g => g.currency), ...state.transactions.map(x => x.currency)])].filter(c => c && c !== base()).sort();
}
const shareList = t => Object.entries(t.byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => ({ k, v, share: t.value ? v / t.value : 0 }));

/* ───────────── series for charts ───────────── */
const RANGES = { '1W': 6, '1M': 30, '3M': 90, '1Y': 365 };
function perfSeries(range) {
  const span = RANGES[range], out = [];
  for (let i = 0; i < 7; i++) {
    const d = addDays(today(), -Math.round((span * (6 - i)) / 6));
    out.push({ d, v: at(d), label: range === '1W' ? dayLabel(d, { weekday: 'short' }) : range === '1Y' ? dayLabel(d, { month: 'short' }) : dayLabel(d, { month: 'short', day: 'numeric' }) });
  }
  return out;
}
function monthSeries() {
  const out = [];
  for (let i = 6; i >= 0; i--) { const d = addDays(today(), -i * 30); out.push({ d, v: at(d, 'v'), c: at(d, 'c'), label: dayLabel(d, { month: 'short' }) }); }
  return out;
}
function changes() {
  const t = totals(), prev = (() => { let r = null; for (const x of state.history) { if (x.d < today()) r = x; } return r; })();
  const week = at(addDays(today(), -7));
  const p = (cur, old) => (old && old > 0 ? ((cur - old) / old) * 100 : 0);
  return { today: p(t.value, prev?.v), week: p(t.value, week) };
}
function niceMax2(v) { const e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 4 ? 4 : m <= 8 ? 8 : 10) * e; }

/* ───────────── view builders ───────────── */
const arrowBtn = action => `<button class="go" data-action="${action}" aria-label="Open">${icon.arrow}</button>`;
const head = (ic, title, goAction) => `<div class="card-h"><span class="ico">${ic}</span><h3>${title}</h3>${goAction ? arrowBtn(goAction) : ''}</div>`;
const empty = msg => `<div class="empty">${msg}</div>`;
const seg = (items, cur, action) => `<div class="seg">${items.map(([k, l]) => `<button class="${k === cur ? 'on' : ''}" data-action="${action}" data-v="${k}">${l}</button>`).join('')}</div>`;
const initial = () => esc((state.settings.name || 'U').trim().charAt(0).toUpperCase() || 'U');
function avatar(cls = '', tag = 'span', attrs = '') {
  const p = state.settings.photo;
  return p ? `<${tag} class="avatar ${cls}" ${attrs}><img src="${p}" alt=""></${tag}>` : `<${tag} class="avatar ${cls}" ${attrs}>${initial()}</${tag}>`;
}

function viewHome() {
  const t = totals(), s = perfSeries(ui.range), vals = s.map(x => x.v);
  const known = vals.filter(v => v != null), max = Math.max(1, ...known);
  const top = niceMax2(max);
  const sel = ui.perfSel ?? (known.length ? vals.lastIndexOf(known[known.length - 1]) : null);
  const ticks = [0, 1, 2, 3, 4].map(i => (top / 4) * i);
  const bars = s.map((x, i) => {
    const h = x.v == null ? 3 : Math.max(5, (x.v / top) * 100);
    return `<button class="pbar ${i === sel ? 'sel' : ''} ${x.v == null ? 'nil' : ''}" data-action="perf" data-v="${i}" style="--h:${h}%" aria-label="${x.label}">${i === sel && x.v != null ? `<em>${cmp(x.v)}</em>` : ''}<i></i></button>`;
  }).join('');
  const cats = shareList(t), g = state.goals[0], lowShare = t.value ? ((t.byCat['Gold'] || 0) + (t.byCat['Real Estate'] || 0)) / t.value : 0;
  const gp = g ? goalPct(g, t) : null;
  const lab = cats.slice(0, 3).map((c, i) => `<div><small>${esc(cn(c.k))}</small><b><i style="background:${COLORS[i]}"></i>${Math.round(c.share * 100)}%</b></div>`).join('');
  const name = esc(state.settings.name || '') || tr('there');
  return `
  <header class="hello"><h1>${tr('hi', { name })}</h1><div class="hello-r"><button class="round-btn lime-ic" data-action="refresh" aria-label="Refresh">${icon.refresh}</button>${avatar('', 'button', 'data-nav="profile" aria-label="Profile"')}</div></header>
  <div class="chips">
    <button class="chip lime" data-action="tx" data-v="Deposit">${icon.deposit}${tr('deposit')}</button>
    <button class="chip" data-action="tx" data-v="Withdrawal">${icon.withdraw}${tr('withdraw')}</button>
    <button class="chip" data-nav="insights">${icon.spark}${tr('rebalance')}</button>
  </div>
  <article class="card">
    ${head(icon.bars, tr('perfTitle'), 'nav:portfolio')}
    <div class="row-between"><div class="big">${money(t.value)}</div>${seg(Object.keys(RANGES).map(k => [k, k]), ui.range, 'range')}</div>
    ${t.missing.length ? `<p class="warn">${tr('noRate', { c: t.missing.join(', ') })}</p>` : ''}
    <div class="perf">
      <div class="perf-grid">${ticks.map(v => `<span style="bottom:${(v / top) * 100}%"><b>${v ? cmp(v) : symbol(base()).trim() + '0'}</b></span>`).reverse().join('')}</div>
      <div class="perf-bars">${bars}</div>
    </div>
    <div class="perf-x">${s.map((x, i) => `<span class="${i === sel ? 'on' : ''}">${x.label}</span>`).join('')}</div>
    ${known.length ? '' : empty(tr('addToTrack'))}
  </article>
  <div class="grid2">
    <article class="card alloc">
      ${head(icon.pie, tr('alloc'))}
      ${cats.length ? gauge(cats.map((c, i) => ({ share: c.share, color: COLORS[i % COLORS.length] }))) : gauge([])}
      <div class="alloc-l">${lab || `<div><small>${tr('noAssets')}</small><b>—</b></div>`}</div>
    </article>
    <div class="stack">
      <button class="card mini" data-action="${g ? 'nav:profile' : 'goal'}"><span class="ico">${icon.target}</span><div class="big">${gp == null ? '—' : Math.round(gp) + '%'}</div><small>${g ? tr('goalProg') : tr('setGoal')}</small></button>
      <article class="card mini"><span class="ico">${icon.shield}</span><div class="big">${t.value ? Math.round(lowShare * 100) + '%' : '—'}</div><small>${tr('lowRisk')}</small></article>
    </div>
  </div>`;
}

function breakData(t) {
  if (ui.breakTab === 'currency') return Object.entries(t.byCur).map(([k, v]) => ({ k, v }));
  if (ui.breakTab === 'category') return Object.entries(t.byCat).map(([k, v]) => ({ k: cn(k), v }));
  return t.items.map(x => ({ k: x.h.symbol || x.h.name, v: x.v }));
}
function viewPortfolio() {
  const t = totals(), ch = changes(), ms = monthSeries();
  const sel = ui.lineSel ?? 6;
  const chart = lineChart([
    { values: ms.map(x => x.v), stroke: '#c9f31d', area: true, width: 2.2 },
    { values: ms.map(x => x.c), stroke: '#f2f2f2', width: 1.6 },
  ], { labels: ms.map(x => x.label), fmt: v => cmp(v), sel, id: 'ov', bubble: v => cmp(v) });
  const bd = breakData(t).sort((a, b) => b.v - a.v).slice(0, 6);
  const shares = bd.map(x => ({ k: x.k, p: t.value ? (x.v / t.value) * 100 : 0 }));
  const top = niceMax2(Math.max(10, ...shares.map(x => x.p)));
  const bsel = ui.breakSel != null && ui.breakSel < shares.length ? ui.breakSel : 0;
  const bbars = shares.map((x, i) => `<button class="vbar ${i === bsel ? 'sel' : ''}" data-action="bsel" data-v="${i}"><div class="vb-col"><i style="height:${Math.max(4, (x.p / top) * 100)}%">${i === bsel ? `<em>${x.p.toFixed(0)}%</em>` : ''}</i></div><span>${esc(String(x.k).slice(0, 6))}</span></button>`).join('');
  const txs = [...state.transactions].sort((a, b) => (b.date || '').localeCompare(a.date || '')).slice(0, 3);
  return `
  <header class="page-h"><h1>${tr('overview')}</h1><button class="round-btn lime-ic" data-action="holding" aria-label="Add">${icon.plus}</button></header>
  <article class="card">
    <div class="row-between top"><div><small class="muted">${tr('totalValue')}</small><div class="big">${money(t.value)}</div></div>
      <div class="pills"><span class="pill ${ch.today >= 0 ? 'up' : 'dn'}">${ch.today >= 0 ? '▲' : '▼'} ${pct(ch.today)}<small>${tr('today')}</small></span><span class="pill ${ch.week >= 0 ? 'up' : 'dn'}">${ch.week >= 0 ? '▲' : '▼'} ${pct(ch.week)}<small>${tr('thisWeek')}</small></span></div></div>
    <div class="legend"><span><i style="background:#c9f31d"></i>${tr('value')}</span><span><i style="background:#f2f2f2"></i>${tr('invested')}</span></div>
    <div class="chart" id="chart-ov">${chart}</div>
    ${state.history.length ? '' : empty(tr('historyHint'))}
  </article>
  <article class="card">
    <div class="card-h"><span class="ico">${icon.pie}</span><h3>${tr('breakdown')}</h3></div>
    <div class="row-between">${seg([['asset', tr('bAsset')], ['category', tr('bCategory')], ['currency', tr('bCurrency')]], ui.breakTab, 'btab')}</div>
    ${shares.length ? `<div class="vbars">${bbars}</div>` : empty(tr('nothingBreak'))}
  </article>
  <article class="card">
    ${head(icon.coins, tr('transactions'), 'nav:activity')}
    ${txs.length ? txs.map(txRow).join('') : empty(tr('noTx'))}
  </article>
  <div class="sec-h"><h2>${tr('holdings')}</h2><span class="muted">${state.holdings.length}</span></div>
  <div class="filters"><input id="search" class="input" placeholder="${tr('searchAssets')}" value="${esc(ui.search)}"><select id="cat" class="input">${['all', 'Stocks', 'Crypto', 'Gold', 'Real Estate', 'Custom'].map(c => `<option value="${c}" ${ui.cat === c ? 'selected' : ''}>${c === 'all' ? tr('all') : cn(c)}</option>`).join('')}</select></div>
  <div id="holdings">${holdingsHtml()}</div>`;
}
function holdingsHtml() {
  const q = ui.search.toLowerCase();
  const list = state.holdings.filter(h => (ui.cat === 'all' || h.category === ui.cat) && `${h.name} ${h.symbol}`.toLowerCase().includes(q));
  if (!list.length) return `<div class="card">${empty(state.holdings.length ? tr('noMatch') : tr('noHoldings'))}</div>`;
  return list.map(h => {
    const m = metrics(h);
    return `<button class="card hold" data-action="hold" data-v="${h.id}"><span class="ico">${esc((h.symbol || h.name).slice(0, 2).toUpperCase())}</span><div class="hold-m"><b>${esc(h.name)}</b><small>${esc(cn(h.category))} · ${num(h.quantity).toLocaleString()} @ ${cmp(h.currentPrice, h.currency)}</small></div><div class="hold-r"><b>${money(m.value, h.currency)}</b><small class="${m.pl >= 0 ? 'up' : 'dn'}">${pct(m.roi)}</small></div></button>`;
  }).join('');
}
const TX_IC = { Buy: 'buy', Sell: 'sell', Dividend: 'coins', Fee: 'fee', Deposit: 'deposit', Withdrawal: 'withdraw' };
function txRow(x) {
  const h = state.holdings.find(y => y.id === x.holdingId), inflow = INFLOW.includes(x.type);
  return `<button class="tx" data-action="txopen" data-v="${x.id}"><span class="ico">${icon[TX_IC[x.type]] || icon.coins}</span><div><b>${tn(x.type)}</b><small>${esc(h?.name || x.assetName || tr('cash'))} · ${esc(x.date || '')}</small></div><span class="amt ${inflow ? 'up' : ''}">${inflow ? '+' : '−'}${money(txTotal(x), x.currency)}</span></button>`;
}
function viewActivity() {
  const sell = {}, inc = {}, net = {};
  state.transactions.forEach(x => {
    if (x.type === 'Sell') sell[x.currency] = (sell[x.currency] || 0) + txTotal(x);
    if (x.type === 'Dividend') inc[x.currency] = (inc[x.currency] || 0) + txTotal(x);
    if (x.type === 'Deposit') net[x.currency] = (net[x.currency] || 0) + txTotal(x);
    if (x.type === 'Withdrawal') net[x.currency] = (net[x.currency] || 0) - txTotal(x);
  });
  const fmtG = o => { const e = Object.entries(o); return e.length ? e.map(([c, v]) => money(v, c)).join(' · ') : money(0); };
  const t = totals(), rois = t.items.map(x => metrics(x.h).roi), avg = rois.length ? rois.reduce((a, b) => a + b, 0) / rois.length : 0;
  const types = ['all', 'Buy', 'Sell', 'Dividend', 'Fee', 'Deposit', 'Withdrawal'];
  const list = [...state.transactions].filter(x => ui.txFilter === 'all' || x.type === ui.txFilter).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  return `
  <header class="page-h"><h1>${tr('activity')}</h1><button class="round-btn lime-ic" data-action="tx" data-v="Buy" aria-label="Add">${icon.plus}</button></header>
  <div class="grid2 even">
    <article class="card mini"><span class="ico">${icon.trend}</span><div class="big sm">${pct(avg)}</div><small>${tr('avgRoi')}</small></article>
    <article class="card mini"><span class="ico">${icon.coins}</span><div class="big sm">${fmtG(inc)}</div><small>${tr('dividends')}</small></article>
    <article class="card mini"><span class="ico">${icon.sell}</span><div class="big sm">${fmtG(sell)}</div><small>${tr('sales')}</small></article>
    <article class="card mini"><span class="ico">${icon.deposit}</span><div class="big sm">${fmtG(net)}</div><small>${tr('netDeposits')}</small></article>
  </div>
  <div class="chips scroll">${types.map(k => `<button class="chip sm ${ui.txFilter === k ? 'lime' : ''}" data-action="txf" data-v="${k}">${k === 'all' ? tr('all') : tn(k)}</button>`).join('')}</div>
  <article class="card">${list.length ? list.map(txRow).join('') : empty(tr('noTxAdd'))}</article>`;
}

function insightData() {
  const t = totals(), cats = shareList(t), alerts = [];
  t.missing.forEach(c => alerts.push(tr('noRate', { c })));
  if (cats[0] && cats[0].share > 0.6 && t.items.length > 1) alerts.push(tr('alConc', { c: cn(cats[0].k), p: Math.round(cats[0].share * 100) }));
  t.items.forEach(({ h }) => { const m = metrics(h); if (m.roi <= -10) alerts.push(tr('alLoss', { n: h.name, p: Math.abs(m.roi).toFixed(1) })); });
  const lb = state.settings.lastBackup;
  if (state.holdings.length && (!lb || (Date.now() - new Date(lb).getTime()) / 864e5 > 30)) alerts.push(tr('alBackup'));
  const tip = tr(['tip1', 'tip2', 'tip3', 'tip4'][Math.floor(Date.now() / 864e5) % 4]);
  let reb = tr('rebEmpty');
  if (cats.length) {
    if (cats[0].share > 0.5 && cats.length > 1) reb = tr('rebMove', { amt: money((cats[0].share - 0.5) * t.value), from: cn(cats[0].k), to: cn(cats[cats.length - 1].k) });
    else if (cats[0].share > 0.5) reb = tr('rebOne', { c: cn(cats[0].k) });
    else reb = tr('rebOk');
  }
  return { t, cats, alerts, tip, reb };
}
function viewInsights() {
  const { t, cats, alerts, tip, reb } = insightData();
  const ms = perfSeries('1W'), g = state.goals[0], rc = [COLORS[1], COLORS[0], COLORS[2]];
  const cards = [];
  cards.push({ tab: 'tips', html: `<article class="card">${head(icon.spark, tr('sugReb'), 'nav:portfolio')}${rings(cats.slice(0, 3).map((c, i) => ({ share: c.share, color: rc[i] })))}
    <div class="legend c">${cats.slice(0, 3).map((c, i) => `<span><i style="background:${rc[i]}"></i>${esc(cn(c.k))}</span>`).join('')}</div><p class="note">${reb}</p></article>` });
  const msel = ui.marketSel ?? 6;
  cards.push({ tab: 'market', html: `<article class="card">${head(icon.chart, tr('mktUpdate'), 'nav:portfolio')}<div class="chart" id="chart-mk">${lineChart([{ values: ms.map(x => x.v), stroke: '#c9f31d', area: true, width: 2 }], { labels: ms.map(x => x.label), fmt: v => cmp(v), sel: msel, smooth: false, ticks: 3, id: 'mk', h: 170, bubble: v => tr('valueLbl', { v: cmp(v) }) })}</div></article>` });
  cards.push({ tab: 'alerts', html: `<article class="card">${head(icon.bell, tr('alerts'))}${alerts.length ? alerts.map(a => `<p class="alert">${esc(a)}</p>`).join('') : empty(tr('noAlerts'))}</article>` });
  cards.push({ tab: 'tips', html: `<article class="card">${head(icon.target, g ? esc(g.name) : tr('retGoal'), 'nav:profile')}${g ? `<div class="goal-n"><b>${money(goalCurrent(g, t), g.currency)}</b><span class="muted">${tr('ofT', { t: money(g.target, g.currency) })}</span></div><div class="meter"><i style="width:${goalPct(g, t)}%"></i></div><small class="muted">${tr('reached', { p: goalPct(g, t).toFixed(1) })}${g.date ? ' · ' + tr('by', { d: esc(g.date) }) : ''}</small>` : `<p class="note">${tr('goalCreateNote')}</p><button class="btn lime" data-action="goal">${tr('createGoal')}</button>`}</article>` });
  cards.push({ tab: 'tips', html: `<article class="card">${head(icon.bulb, tr('tip'))}<p class="note">${tip}</p></article>` });
  const count = k => cards.filter(c => c.tab === k).length;
  const tabs = [['all', tr('all'), cards.length], ['market', tr('tMarket'), count('market')], ['alerts', tr('tAlerts'), count('alerts')], ['tips', tr('tTips'), count('tips')]];
  const shown = cards.filter(c => ui.insTab === 'all' || c.tab === ui.insTab);
  return `
  <header class="page-h"><h1>${tr('insights')}</h1><div class="hello-r"><button class="round-btn" data-action="searchgo" aria-label="Search">${icon.search}</button><button class="round-btn lime-ic" data-action="refresh" aria-label="Refresh">${icon.refresh}</button></div></header>
  <p class="muted sub">${tr('calcLocal')}</p>
  <div class="chips scroll">${tabs.map(([k, l, n]) => `<button class="chip sm ${ui.insTab === k ? 'white' : ''}" data-action="itab" data-v="${k}">${l} (${n})</button>`).join('')}</div>
  ${shown.map(c => c.html).join('')}`;
}

function viewProfile() {
  const t = totals(), cur = ccyInUse(), s = state.settings;
  const editing = ui.editName || !s.nameSet;
  return `
  <header class="page-h"><h1>${tr('profile')}</h1><button class="round-btn" data-nav="settings" aria-label="${tr('settings')}">${icon.gear}</button></header>
  <article class="card prof-card">
    <div class="photo-wrap">${avatar('big')}<button class="cam" data-action="photo" aria-label="${s.photo ? tr('photoChange') : tr('photoAdd')}">${icon.camera}</button></div>
    ${s.photo ? `<button class="link" data-action="photorm">${tr('photoRemove')}</button>` : `<button class="link" data-action="photo">${tr('photoAdd')}</button>`}
    ${editing
      ? `<div class="name-edit"><input class="input" id="pf-name" value="${esc(s.name || '')}" placeholder="${tr('enterName')}" maxlength="24" autocomplete="off"><div class="row-btns"><button class="btn lime" data-action="namesave">${icon.check}${tr('save')}</button>${s.nameSet ? `<button class="btn dark" data-action="namecancel">${tr('cancel')}</button>` : ''}</div></div>`
      : `<div class="name-row"><div><b>${esc(s.name)}</b><small class="muted">${tr('offlineNote')}</small></div><button class="btn dark sm" data-action="nameedit">${icon.edit}${tr('edit')}</button></div>`}
  </article>
  <article class="card">
    ${head(icon.user, tr('pref'))}
    <label class="field">${tr('mainCur')}<select class="input" id="pf-base">${currencies.map(c => `<option ${c === base() ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
  </article>
  <article class="card">
    ${head(icon.coins, tr('rates'))}
    ${cur.length ? cur.map(c => `<label class="field">${tr('rateLbl', { c, b: base() })}<input class="input" data-rate="${c}" type="number" inputmode="decimal" step="any" min="0" placeholder="e.g. 1.08" value="${state.settings.rates?.[c] ?? ''}"></label>`).join('') : `<p class="note">${tr('rateHint', { b: base() })}</p>`}
  </article>
  <article class="card">
    ${head(icon.target, tr('goals'))}
    ${state.goals.length ? state.goals.map(g => `<button class="goal" data-action="goalopen" data-v="${g.id}"><div class="row-between"><b>${esc(g.name)}</b><span class="muted">${goalPct(g, t).toFixed(0)}%</span></div><div class="meter"><i style="width:${goalPct(g, t)}%"></i></div><small class="muted">${money(goalCurrent(g, t), g.currency)} ${tr('ofT', { t: money(g.target, g.currency) })}${g.date ? ' · ' + esc(g.date) : ''}</small></button>`).join('') : empty(tr('noGoals'))}
    <button class="btn dark wide" data-action="goal">${icon.plus}${tr('createGoal')}</button>
  </article>
  <article class="card">
    ${head(icon.download, tr('backup'))}
    <p class="note">${tr('backupNote')}${s.lastBackup ? ' ' + tr('lastBackup', { d: esc(dayLabel(s.lastBackup.slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' })) }) : ''}</p>
    <div class="row-btns"><button class="btn lime" data-action="export">${icon.download}${tr('export')}</button><button class="btn dark" data-action="restore">${icon.upload}${tr('restore')}</button></div>
  </article>
  <button class="btn danger wide" data-action="erase">${icon.erase}${tr('erase')}</button>`;
}

const waLink = text => `https://wa.me/${CONTACT_WA}?text=${encodeURIComponent(text)}`;
function viewSettings() {
  const list = (keys, ic) => keys.map(k => `<li><span class="li-ic">${ic}</span><span>${tr(k)}</span></li>`).join('');
  const u = updateInfo();
  const fmt = d => esc(dayLabel(d, { month: 'short', day: 'numeric', year: 'numeric' }));
  const row = (k, v, cls = '') => `<div class="pay-row"><span>${k}</span><b class="${cls}">${v}</b></div>`;
  return `
  <header class="page-h"><div class="hello-r"><button class="round-btn" data-nav="profile" aria-label="Back">${icon.back}</button><h1>${tr('settings')}</h1></div></header>
  <article class="card">
    ${head(icon.globe, tr('language'))}
    <p class="note">${tr('langNote')}</p>
    ${seg([['en', 'English'], ['sw', 'Kiswahili']], lang(), 'lang')}
  </article>
  <article class="card">
    ${head(icon.info, tr('appInfo'))}
    <div class="about-top"><img class="app-ic" src="${new URL('./assets/app-icon.png', import.meta.url).href}" alt=""><div><b>Investment Tracker Pro</b><small class="muted">${tr('version', { v: esc(APP_VERSION) })}</small></div></div>
    <p class="note">${tr('aboutText')}</p>
    <div class="pay">
      ${row(tr('curVersion'), esc(APP_VERSION))}
      ${APP_CONFIG.LAST_UPDATE_DATE ? row(tr('lastUpdate'), fmt(APP_CONFIG.LAST_UPDATE_DATE)) : ''}
      ${row(tr('installedOn'), fmt(u.installedAt))}
      ${row(tr('nextRem'), fmt(u.nextDate))}
    </div>
  </article>
  <article class="card">
    ${head(icon.refresh, tr('checkUpdates'))}
    <p class="note">${tr('checkNote')}</p>
    <button class="btn dark wide" data-action="checkupdates" style="margin-top:0">${icon.refresh}${tr('checkUpdates')}</button>
  </article>
  <article class="card support">
    ${head(CIC.heart, tr('supportDev'))}
    <p class="note">${tr('supportText')}</p>
    <div class="pay">
      <small class="pay-h">${tr('payDetails')}</small>
      ${row(tr('provider'), esc(APP_CONFIG.PAYMENT_PROVIDER))}
      ${row(tr('accName'), esc(APP_CONFIG.PAYMENT_ACCOUNT_NAME))}
      ${row(tr('payNum'), esc(APP_CONFIG.PAYMENT_NUMBER), 'num')}
      <div class="pay-logos"><img src="${PAY_LOGOS}" alt="Selcom Pay, M-Pesa, T-Pesa, Airtel Money, Mixx by Yas, Halopesa, Mobile Banking"></div>
    </div>
    <button class="btn lime wide" data-action="copypay">${CIC.copy}${tr('copyNum')}</button>
    <button class="btn dark wide" data-action="viewqr">${CIC.qr}${tr('viewQr')}</button>
  </article>
  <article class="card">
    ${head(CIC.mail, tr('contact'))}
    <p class="note">${tr('contactNote')}</p>
    <a class="contact wa" href="${waLink(UPDATE_MESSAGE)}" target="_blank" rel="noopener"><span class="ci">${CIC.wa}</span><div><b>${tr('cWhats')}</b><small>+${CONTACT_WA.replace(/^(\d{3})(\d{3})(\d{3})(\d{3})$/, '$1 $2 $3 $4')}</small></div><span class="go2">${icon.arrow}</span></a>
    <a class="contact" href="mailto:${CONTACT_EMAIL}"><span class="ci">${CIC.mail}</span><div><b>${tr('cEmail')}</b><small>${CONTACT_EMAIL}</small></div><span class="go2">${icon.arrow}</span></a>
  </article>
  <article class="card">
    ${head(icon.book, tr('howTo'))}
    <ol class="steps">${['use1', 'use2', 'use3', 'use4', 'use5'].map(k => `<li>${tr(k)}</li>`).join('')}</ol>
  </article>
  <article class="card">
    ${head(icon.lock, tr('security'))}
    <ul class="bul">${list(['sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'sec6'], icon.check)}</ul>
    <p class="note" style="margin:14px 0 0">${vaultOn ? tr('encOn') : tr('encOff')}</p>
  </article>
  <article class="card">
    ${head(icon.shield, tr('privacy'))}
    <p class="note">${tr('privacyNote')}</p>
    <button class="btn dark wide" data-nav="privacy" style="margin-top:0">${icon.doc}${tr('privacyBtn')}</button>
  </article>
  <article class="card dev">
    ${head(icon.user, tr('developer'))}
    <div class="logo-card"><img src="${LOGO}" alt="Germinate Tech"></div>
    <b class="built">${tr('builtBy')}</b>
    <small class="muted">${tr('rights')}</small>
  </article>`;
}

function viewPrivacy() {
  const d = PRIVACY[lang()];
  return `
  <header class="page-h"><div class="hello-r"><button class="round-btn" data-nav="settings" aria-label="Back">${icon.back}</button><h1>${esc(d.title)}</h1></div></header>
  <article class="card policy">
    <p class="muted pp-date">${tr('ppUpdated')}: ${esc(dayLabel(PRIVACY_UPDATED, { month: 'long', day: 'numeric', year: 'numeric' }))}</p>
    <p class="pp-intro">${esc(d.intro)}</p>
    ${d.sections.map(sec => `<h4>${esc(sec.h)}</h4>${(sec.p || []).map(x => `<p>${esc(x)}</p>`).join('')}${sec.ul ? `<ul>${sec.ul.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}${sec.after ? `<p>${esc(sec.after)}</p>` : ''}`).join('')}
  </article>`;
}

/* ───────────── render ───────────── */
const NAV = [['home', 'home'], ['portfolio', 'bars'], ['activity', 'trend'], ['insights', 'doc'], ['profile', 'user']];
const NAMES = { home: 'Home', portfolio: 'Portfolio', activity: 'Activity', insights: 'Insights', profile: 'Profile' };
function applyI18n() {
  document.documentElement.lang = lang();
  document.querySelectorAll('[data-i18n]').forEach(e => { e.textContent = tr(e.dataset.i18n); });
  document.querySelectorAll('[data-i18n-ph]').forEach(e => { e.placeholder = tr(e.dataset.i18nPh); });
}
function render() {
  const fn = { home: viewHome, portfolio: viewPortfolio, activity: viewActivity, insights: viewInsights, profile: viewProfile, settings: viewSettings, privacy: viewPrivacy }[ui.view];
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${ui.view}`));
  $(`view-${ui.view}`).innerHTML = fn();
  const act = (ui.view === 'settings' || ui.view === 'privacy') ? 'profile' : ui.view;
  $('dock').innerHTML = NAV.map(([k, ic]) => `<button class="${k === act ? 'on' : ''}" data-nav="${k}" aria-label="${NAMES[k]}" ${k === act ? 'aria-current="page"' : ''}>${icon[ic]}</button>`).join('');
  document.querySelectorAll('[data-close]').forEach(b => { if (!b.innerHTML) b.innerHTML = icon.close; });
  applyI18n();
}
function go(view) { ui.view = view; ui.perfSel = null; if (view !== 'profile') ui.editName = false; render(); window.scrollTo(0, 0); if (view === 'home') maybeShowReminder(); }

/* ───────────── dialogs ───────────── */
function currencyOptions(sel, selected) { sel.innerHTML = currencies.map(c => `<option value="${c}" ${c === selected ? 'selected' : ''}>${c} (${symbol(c).trim()})</option>`).join(''); }
function confirmBox(title, text, yes, no) {
  return new Promise(res => {
    $('confirm-title').textContent = title; $('confirm-text').textContent = text; $('confirm-yes').textContent = yes || tr('confirm'); $('confirm-no').textContent = no || tr('cancel');
    const d = $('confirm-dialog'); let done = false;
    const end = v => { if (done) return; done = true; d.close(); res(v); };
    $('confirm-yes').onclick = () => end(true); $('confirm-no').onclick = () => end(false); d.onclose = () => end(false);
    d.showModal();
  });
}
function actionSheet(title, actions) {
  $('action-body').innerHTML = `<div class="sheet-head"><h2>${esc(title)}</h2><button class="round-btn" data-close aria-label="Close">${icon.close}</button></div>${actions.map((a, i) => `<button class="btn ${a.cls || 'dark'} wide" data-act="${i}">${a.icon || ''}${a.label}</button>`).join('')}`;
  $('action-body').querySelectorAll('[data-act]').forEach(b => { b.onclick = () => { $('action-dialog').close(); actions[b.dataset.act].run(); }; });
  $('action-body').querySelector('[data-close]').onclick = () => $('action-dialog').close();
  $('action-dialog').showModal();
}
function openHolding(h = null) {
  $('holding-form').reset(); $('holding-id').value = h?.id || ''; $('holding-title').textContent = h ? tr('editInv') : tr('addInv');
  $('asset-name').value = h?.name || ''; $('asset-symbol').value = h?.symbol || ''; $('asset-category').value = h?.category || 'Stocks';
  $('asset-quantity').value = h?.quantity ?? ''; $('asset-buy-price').value = h?.buyPrice ?? ''; $('asset-current-price').value = h?.currentPrice ?? '';
  $('asset-notes').value = h?.notes || ''; $('asset-date').value = h?.date || today(); currencyOptions($('asset-currency'), h?.currency || base());
  $('holding-dialog').showModal();
}
function syncTx() {
  const type = $('tx-type').value, trade = type === 'Buy' || type === 'Sell', cash = type === 'Deposit' || type === 'Withdrawal';
  $('tx-qty-wrap').hidden = !trade; $('tx-apply-wrap').hidden = !trade; $('tx-price-label').textContent = trade ? tr('pricePerUnit') : tr('amount');
  const opts = state.holdings.map(h => `<option value="${h.id}">${esc(h.name)} (${h.currency})</option>`);
  const keep = $('tx-asset').value;
  $('tx-asset').innerHTML = (cash ? [`<option value="">${tr('cashAcc')}</option>`] : []).concat(opts).join('');
  if ([...$('tx-asset').options].some(o => o.value === keep)) $('tx-asset').value = keep;
  $('tx-cur-wrap').hidden = !!$('tx-asset').value; $('tx-qty').required = trade;
}
function openTx(type = 'Buy') {
  const cashOnly = type === 'Deposit' || type === 'Withdrawal';
  if (!state.holdings.length && !cashOnly) { notify(tr('nAddFirst')); return; }
  $('tx-form').reset(); $('tx-type').value = type; $('tx-date').value = today(); $('tx-qty').value = '0'; $('tx-apply').checked = true;
  currencyOptions($('tx-currency'), base()); syncTx(); $('tx-dialog').showModal();
}
function openGoal() { $('goal-form').reset(); currencyOptions($('goal-currency'), base()); $('goal-dialog').showModal(); }


/* ───────────── password-protected backups (PBKDF2 + AES-256-GCM) ───────────── */
const b64 = u8 => { let t = ''; for (let i = 0; i < u8.length; i += 0x8000) t += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(t); };
const unb64 = t => Uint8Array.from(atob(t), c => c.charCodeAt(0));
async function deriveKey(pw, salt, iter, usage) {
  const km = await crypto.subtle.importKey('raw', new TextEncoder().encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, km, { name: 'AES-GCM', length: 256 }, false, [usage]);
}
async function encryptBackup(json, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12)), iter = 250000;
  const key = await deriveKey(pw, salt, iter, 'encrypt');
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(json)));
  return JSON.stringify({ app: 'Investment Tracker Pro', enc: 1, kdf: 'PBKDF2-SHA256', iter, salt: b64(salt), iv: b64(iv), data: b64(ct) });
}
async function decryptBackup(o, pw) {
  const key = await deriveKey(pw, unb64(o.salt), Math.min(Math.max(Number(o.iter) || 250000, 10000), 1000000), 'decrypt');
  return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(o.iv) }, key, unb64(o.data)));
}
function askPassword({ title, text, yes, skip }) {
  return new Promise(res => {
    const d = document.createElement('dialog'); d.className = 'sheet';
    d.innerHTML = `<form class="sheet-body" method="dialog"><h2>${esc(title)}</h2><p class="muted" style="margin:6px 0 14px">${esc(text)}</p><input class="input" id="pw-in" type="password" autocomplete="off" placeholder="${esc(tr('pwPh'))}"><button type="button" class="btn lime wide" data-r="ok">${esc(yes)}</button>${skip ? `<button type="button" class="btn dark wide" data-r="skip">${esc(skip)}</button>` : ''}<button type="button" class="btn dark wide" data-r="cancel">${esc(tr('cancel'))}</button></form>`;
    document.body.appendChild(d);
    let done = false;
    const end = v => { if (done) return; done = true; try { d.close(); } catch (e) { /* closed */ } d.remove(); res(v); };
    d.addEventListener('click', e => {
      const r = e.target.closest('[data-r]')?.dataset.r; if (!r) return;
      if (r === 'ok') { const v = d.querySelector('#pw-in').value; if (v.length < 6) { notify(tr('pwShort')); return; } end({ pw: v }); }
      else end(r === 'skip' ? 'skip' : null);
    });
    d.addEventListener('close', () => end(null));
    d.showModal(); setTimeout(() => d.querySelector('#pw-in')?.focus(), 120);
  });
}

/* ───────────── monthly update reminder (localStorage) ───────────── */
const UPD_KEY = 'itp_update_v1';
let memUpd = null, reminderShown = false;
const updRead = () => { try { const r = localStorage.getItem(UPD_KEY); return r ? JSON.parse(r) : memUpd; } catch (e) { return memUpd; } };
const updWrite = o => { memUpd = o; try { localStorage.setItem(UPD_KEY, JSON.stringify(o)); } catch (e) { /* storage unavailable: kept in memory for this session */ } };
const daysBetween = (a, b) => Math.floor((Date.parse(b + 'T00:00:00') - Date.parse(a + 'T00:00:00')) / 864e5);
function updateInfo() {
  const v = APP_CONFIG.CURRENT_APP_VERSION;
  let st = updRead();
  if (!st || st.version !== v || !dateOk(st.installedAt)) { st = { version: v, installedAt: today(), snoozeUntil: '' }; updWrite(st); } // new version: the 30 days start again
  const installedAt = dateOk(APP_CONFIG.TEST_INSTALL_DATE) || st.installedAt;
  const snooze = dateOk(st.snoozeUntil);
  const due = daysBetween(installedAt, today()) >= APP_CONFIG.REMINDER_DAYS && (!snooze || today() >= snooze);
  return { installedAt, nextDate: addDays(installedAt, APP_CONFIG.REMINDER_DAYS), due, state: st };
}
function snoozeReminder() { const u = updateInfo(); updWrite({ ...u.state, snoozeUntil: addDays(today(), APP_CONFIG.REMIND_LATER_DAYS) }); }

function modalCard(html, onClose) {
  const d = document.createElement('dialog'); d.className = 'mcard';
  d.innerHTML = `<div class="mcard-body"><button type="button" class="round-btn mcard-x" data-mclose aria-label="${esc(tr('close'))}">${icon.close}</button>${html}</div>`;
  document.body.appendChild(d);
  let done = false;
  const end = () => { if (done) return; done = true; try { d.close(); } catch (e) { /* already closed */ } d.remove(); if (onClose) onClose(); };
  d.addEventListener('click', e => {
    if (e.target === d || e.target.closest('[data-mclose]')) end();
    else if (e.target.closest('[data-mlater]')) setTimeout(end, 250);   // let the WhatsApp link open first
  });
  d.addEventListener('close', end);
  d.showModal();
  return d;
}
function maybeShowReminder() {
  if (reminderShown || document.getElementById('loader')) return;
  let u; try { u = updateInfo(); } catch (e) { return; }
  if (!u.due) return;
  reminderShown = true;   // once per app session: switching tabs never shows it again
  modalCard(`
    <div class="rem-ic">${icon.bell}</div>
    <h2 class="rem-t">${tr('remTitle')}</h2>
    <p class="rem-p">${tr('remText')}</p>
    <p class="rem-n">${tr('remNote')}</p>
    <a class="btn lime wide" data-mlater href="${waLink(UPDATE_MESSAGE)}" target="_blank" rel="noopener">${CIC.wa}${tr('remNow')}</a>
    <button type="button" class="btn dark wide" data-mclose>${tr('remLater')}</button>`, snoozeReminder);
}
async function copyText(text) {
  try { if (navigator.clipboard && window.isSecureContext) { await navigator.clipboard.writeText(text); return true; } } catch (e) { /* use fallback */ }
  try {
    const ta = document.createElement('textarea'); ta.value = text; ta.setAttribute('readonly', '');
    ta.style.cssText = 'position:fixed;top:0;left:0;opacity:0'; document.body.appendChild(ta);
    ta.select(); ta.setSelectionRange(0, text.length); const ok = document.execCommand('copy'); ta.remove(); return ok;
  } catch (e) { return false; }
}

/* ───────────── actions ───────────── */
async function removeHolding(id) {
  if (!await confirmBox(tr('cDelInv'), tr('cDelInvT'), tr('delete'))) return;
  state.holdings = state.holdings.filter(h => h.id !== id); state.transactions = state.transactions.filter(x => x.holdingId !== id);
  await persist(); render(); notify(tr('nDeleted'));
}
async function exportBackup() {
  const raw = JSON.stringify({ app: 'Investment Tracker Pro', schemaVersion: 3, exportedAt: new Date().toISOString(), ...state }, null, 2);
  const ans = await askPassword({ title: tr('pwExportT'), text: tr('pwExportX'), yes: tr('pwEncrypt'), skip: tr('pwNone') });
  if (!ans) return;
  let json = raw, filename = `investment-tracker-backup-${today()}.json`;
  try {
    if (ans !== 'skip') { json = await encryptBackup(raw, ans.pw); filename = `investment-tracker-backup-${today()}.enc.json`; }
    if (Capacitor.isNativePlatform()) {
      const saved = await Filesystem.writeFile({ path: filename, data: json, directory: Directory.Cache, encoding: 'utf8' });
      await Share.share({ title: 'Investment Tracker Pro', url: saved.uri, dialogTitle: tr('backup') });
    } else {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' })), a = document.createElement('a');
      a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    state.settings.lastBackup = new Date().toISOString(); await persist(); render(); notify(tr('nBackup'));
  } catch (e) { if (!String(e?.message || e).toLowerCase().includes('cancel')) notify(tr('nBackupFail')); }
}
async function restoreBackup(file) {
  try {
    let data = JSON.parse(await file.text());
    if (data && data.enc === 1) {
      const ans = await askPassword({ title: tr('pwRestoreT'), text: tr('pwRestoreX'), yes: tr('pwUnlock') });
      if (!ans) return;
      try { data = JSON.parse(await decryptBackup(data, ans.pw)); } catch (e) { notify(tr('nPwWrong')); return; }
    }
    if (!data || data.app !== 'Investment Tracker Pro' || !Array.isArray(data.holdings) || !Array.isArray(data.transactions) || !Array.isArray(data.goals)) throw new Error('Invalid backup');
    if (!await confirmBox(tr('cRestore'), tr('cRestoreT'), tr('restore'))) return;
    state = merge(data); await persist(); render(); notify(tr('nRestored'));
  } catch (e) { notify(tr('nBadBackup')); }
}
async function setPhoto(file) {
  let url;
  try {
    url = URL.createObjectURL(file);
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
    const m = Math.min(img.width, img.height);
    c.getContext('2d').drawImage(img, (img.width - m) / 2, (img.height - m) / 2, m, m, 0, 0, S, S);
    state.settings.photo = c.toDataURL('image/jpeg', 0.85);
    await persist(); render(); notify(tr('nPhoto'));
  } catch (e) { notify(tr('nPhotoFail')); } finally { if (url) URL.revokeObjectURL(url); }
}

document.addEventListener('click', async e => {
  const nav = e.target.closest('[data-nav]');
  if (nav) return go(nav.dataset.nav);
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const a = el.dataset.action, v = el.dataset.v;
  if (a.startsWith('nav:')) return go(a.slice(4));
  switch (a) {
    case 'range': ui.range = v; ui.perfSel = null; render(); break;
    case 'perf': ui.perfSel = Number(v); render(); break;
    case 'btab': ui.breakTab = v; ui.breakSel = null; render(); break;
    case 'bsel': ui.breakSel = Number(v); render(); break;
    case 'itab': ui.insTab = v; render(); break;
    case 'txf': ui.txFilter = v; render(); break;
    case 'lang': state.settings.lang = v; await persist(); render(); break;
    case 'refresh': await persist(); render(); notify(tr('nUpdated')); break;
    case 'searchgo': go('portfolio'); setTimeout(() => $('search')?.focus(), 50); break;
    case 'holding': openHolding(); break;
    case 'tx': openTx(v); break;
    case 'goal': openGoal(); break;
    case 'photo': $('photo-file').click(); break;
    case 'photorm': state.settings.photo = ''; await persist(); render(); notify(tr('nPhotoRm')); break;
    case 'nameedit': ui.editName = true; render(); setTimeout(() => $('pf-name')?.focus(), 50); break;
    case 'namecancel': ui.editName = false; render(); break;
    case 'namesave': {
      const name = ($('pf-name')?.value || '').trim();
      if (!name) { notify(tr('nName')); break; }
      state.settings.name = name; state.settings.nameSet = true; ui.editName = false;
      await persist(); render(); notify(tr('nNameSaved')); break;
    }
    case 'hold': { const h = state.holdings.find(x => x.id === v); if (!h) break;
      actionSheet(h.name, [
        { label: tr('editInvAct'), icon: icon.edit, run: () => openHolding(h) },
        { label: tr('addTxAct'), icon: icon.plus, run: () => openTx('Buy') },
        { label: tr('delete'), icon: icon.trash, cls: 'danger', run: () => removeHolding(h.id) }]); break; }
    case 'txopen': { const x = state.transactions.find(y => y.id === v); if (!x) break;
      actionSheet(`${tn(x.type)} · ${money(txTotal(x), x.currency)}`, [{ label: tr('delTxAct'), icon: icon.trash, cls: 'danger', run: async () => {
        if (await confirmBox(tr('cDelTx'), tr('cDelTxT'), tr('delete'))) { state.transactions = state.transactions.filter(y => y.id !== v); await persist(); render(); notify(tr('nTxDel')); } } }]); break; }
    case 'goalopen': actionSheet(tr('goal'), [{ label: tr('delGoalAct'), icon: icon.trash, cls: 'danger', run: async () => { state.goals = state.goals.filter(g => g.id !== v); await persist(); render(); notify(tr('nGoalDel')); } }]); break;
    case 'copypay': { const n = APP_CONFIG.PAYMENT_NUMBER.replace(/\s+/g, ''); notify((await copyText(n)) ? tr('copied') : tr('copyFail', { n: APP_CONFIG.PAYMENT_NUMBER })); break; }
    case 'viewqr': modalCard(`<h2 class="rem-t" style="margin-top:4px">${tr('qrTitle')}</h2><img class="qr-img" src="${QR_IMG}" alt="Selcom Pay QR code"><p class="rem-n">${tr('qrHint')}</p><button type="button" class="btn dark wide" data-mclose>${tr('close')}</button>`); break;
    case 'checkupdates': modalCard(`<div class="rem-ic">${icon.refresh}</div><h2 class="rem-t">${tr('checkTitle')}</h2><p class="rem-p">${tr('checkMsg', { v: esc(APP_VERSION) })}</p><a class="btn lime wide" data-mlater href="${waLink(UPDATE_MESSAGE)}" target="_blank" rel="noopener">${CIC.wa}${tr('contactWa')}</a><button type="button" class="btn dark wide" data-mclose>${tr('close')}</button>`); break;
    case 'export': exportBackup(); break;
    case 'restore': $('restore-file').click(); break;
    case 'erase': if (await confirmBox(tr('cErase'), tr('cEraseT'), tr('erase'))) { const keep = { ...state.settings }; state = fresh(); state.settings = { ...state.settings, name: keep.name, nameSet: keep.nameSet, photo: keep.photo, lang: keep.lang }; await persist(); render(); notify(tr('nErased')); } break;
  }
});

/* chart tap-to-select (value bubble) */
document.addEventListener('click', e => {
  const svg = e.target.closest('svg.lc'); if (!svg) return;
  const r = svg.getBoundingClientRect(), n = Number(svg.dataset.n), w = Number(svg.dataset.w), pl = Number(svg.dataset.pl), pr = Number(svg.dataset.pr);
  const x = ((e.clientX - r.left) / r.width) * w, i = Math.round(((x - pl) / (w - pl - pr)) * (n - 1));
  const idx = Math.min(n - 1, Math.max(0, i));
  if (svg.dataset.chart === 'ov') ui.lineSel = idx; else ui.marketSel = idx;
  render();
});
document.addEventListener('input', e => {
  if (e.target.id === 'search') { ui.search = e.target.value; $('holdings').innerHTML = holdingsHtml(); }
});
document.addEventListener('change', async e => {
  const t = e.target;
  if (t.id === 'cat') { ui.cat = t.value; $('holdings').innerHTML = holdingsHtml(); }
  else if (t.id === 'pf-base') { state.settings.baseCurrency = t.value; state.history = []; await persist(); render(); notify(tr('nBase', { c: t.value })); }
  else if (t.dataset.rate) { const r = num(t.value); if (r > 0) state.settings.rates[t.dataset.rate] = r; else delete state.settings.rates[t.dataset.rate]; state.history = state.history.slice(0, -1); await persist(); render(); notify(tr('nRate')); }
  else if (t.id === 'tx-type' || t.id === 'tx-asset') syncTx();
});
$('restore-file').onchange = e => { if (e.target.files[0]) restoreBackup(e.target.files[0]); e.target.value = ''; };
$('photo-file').onchange = e => { if (e.target.files[0]) setPhoto(e.target.files[0]); e.target.value = ''; };
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog')?.close()));

$('holding-form').onsubmit = async e => {
  e.preventDefault();
  const id = $('holding-id').value;
  const h = { id: id || uid(), name: $('asset-name').value.trim(), symbol: $('asset-symbol').value.trim().toUpperCase(), category: $('asset-category').value, quantity: num($('asset-quantity').value), buyPrice: num($('asset-buy-price').value), currentPrice: num($('asset-current-price').value), currency: $('asset-currency').value, date: $('asset-date').value, notes: $('asset-notes').value.trim(), updatedAt: new Date().toISOString() };
  if (!h.name || h.quantity <= 0) { notify(tr('nNameQty')); return; }
  const i = state.holdings.findIndex(x => x.id === id);
  if (i >= 0) state.holdings[i] = h; else state.holdings.push(h);
  await persist(); $('holding-dialog').close(); render(); notify(id ? tr('nInvUpd') : tr('nInvAdd'));
};
$('tx-form').onsubmit = async e => {
  e.preventDefault();
  const type = $('tx-type').value, q = num($('tx-qty').value), price = num($('tx-price').value), hid = $('tx-asset').value;
  const h = state.holdings.find(x => x.id === hid), trade = type === 'Buy' || type === 'Sell';
  if (price < 0 || q < 0 || (trade && q <= 0)) { notify(tr('nValid')); return; }
  if (trade && !h) { notify(tr('nChoose')); return; }
  if (trade && $('tx-apply').checked) {
    const q0 = num(h.quantity);
    if (type === 'Sell') { if (q > q0 + 1e-9) { notify(tr('nOnly', { q: q0.toLocaleString() })); return; } h.quantity = Math.max(0, q0 - q); }
    else { h.buyPrice = (q0 * num(h.buyPrice) + q * price) / (q0 + q); h.quantity = q0 + q; }
    h.updatedAt = new Date().toISOString();
  }
  state.transactions.push({ id: uid(), holdingId: h?.id || '', assetName: h?.name || '', type, date: $('tx-date').value || today(), quantity: trade ? q : 0, price, currency: h ? h.currency : $('tx-currency').value, notes: $('tx-notes').value.trim() });
  await persist(); $('tx-dialog').close(); render(); notify(tr('nTxSaved'));
};
$('goal-form').onsubmit = async e => {
  e.preventDefault();
  const g = { id: uid(), name: $('goal-name').value.trim(), target: num($('goal-target').value), currency: $('goal-currency').value, date: $('goal-date').value };
  if (!g.name || g.target <= 0) { notify(tr('nGoalIn')); return; }
  state.goals.push(g); await persist(); $('goal-dialog').close(); render(); notify(tr('nGoalMade'));
};

/* ───────────── copy / selection protection ───────────── */
const inField = e => !!((e.target.nodeType === 1 ? e.target : e.target.parentElement)?.closest('input,textarea'));
document.addEventListener('contextmenu', e => { if (!inField(e)) e.preventDefault(); });
document.addEventListener('selectstart', e => { if (!inField(e)) e.preventDefault(); });
['copy', 'cut'].forEach(ev => document.addEventListener(ev, e => { if (!inField(e)) e.preventDefault(); }));
document.addEventListener('dragstart', e => e.preventDefault());

/* ───────────── on-screen keyboard handling ───────────── */
const kbStyle = document.createElement('style');
kbStyle.textContent = `dialog.sheet{margin-bottom:var(--kb,0px)!important}
.sheet-body{max-height:calc(90dvh - var(--kb,0px))!important}
html.kb .sheet-body{border-radius:28px!important;border-bottom:1px solid #262626!important;margin-bottom:8px}
html.kb .dock{display:none!important}
.app{padding-bottom:calc(110px + env(safe-area-inset-bottom) + var(--kb,0px))!important}`;
document.head.appendChild(kbStyle);
const TEXT_FIELD = 'input:not([type=checkbox]):not([type=date]):not([type=file]):not([type=hidden]):not([type=radio]),textarea';
let baseH = window.innerHeight;
function setKb(px) { document.documentElement.style.setProperty('--kb', px + 'px'); document.documentElement.classList.toggle('kb', px > 0); }
function applyKb() {
  const f = document.activeElement;
  if (!(f && f.matches && f.matches(TEXT_FIELD))) { setKb(0); baseH = Math.max(baseH, window.innerHeight); return; }
  const vv = window.visualViewport;
  let kb;
  if (window.innerHeight < baseH - 80) kb = 0;                                   // WebView already resized for the keyboard
  else if (vv && vv.height < baseH - 80) kb = Math.round(baseH - vv.height - vv.offsetTop); // visual viewport shrank
  else kb = Math.round(baseH * 0.42);                                              // keyboard overlays the page: reserve room
  setKb(kb);
  setTimeout(() => f.scrollIntoView({ block: 'center', behavior: 'smooth' }), 120);
}
document.addEventListener('focusin', e => { if (e.target.matches?.(TEXT_FIELD)) { setTimeout(applyKb, 120); setTimeout(applyKb, 450); } });
document.addEventListener('focusout', () => setTimeout(applyKb, 150));
window.visualViewport?.addEventListener('resize', () => setTimeout(applyKb, 50));

/* ───────────── start ───────────── */
const T0 = performance.now();
async function hideLoader() {
  const l = $('loader'); if (!l) return;
  const wait = Math.max(0, 1100 - (performance.now() - T0));
  await new Promise(r => setTimeout(r, wait));
  l.classList.add('hide');
  await new Promise(r => setTimeout(r, 480));
  l.remove();
}
async function start() {
  if (Capacitor.isNativePlatform()) {
    try { await StatusBar.setStyle({ style: Style.Dark }); await StatusBar.setBackgroundColor({ color: '#000000' }); } catch (e) { /* not critical */ }
  }
  await initStorage();
  await persist();
  render();
  await hideLoader();
  maybeShowReminder();
}
start().catch(() => { notify(tr('nStart')); $('loader')?.remove(); });
