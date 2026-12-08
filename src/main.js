import '@fontsource-variable/manrope';
import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { StatusBar, Style } from '@capacitor/status-bar';
import { CapacitorSQLite, SQLiteConnection } from '@capacitor-community/sqlite';
import { icon } from './icons.js';
import { lineChart, gauge, rings, compact } from './charts.js';

/* ───────────── helpers ───────────── */
const $ = id => document.getElementById(id);
const DB_NAME = 'investment_tracker_pro';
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
function money(n, c = base(), dec) {
  const v = Number(n || 0);
  const d = dec ?? (Math.abs(v) >= 1000 ? 0 : 2);
  return `${v < 0 ? '-' : ''}${symbol(c)}${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })}`;
}
const cmp = (v, c = base()) => compact(v, symbol(c).trim());
const pct = (v, d = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}%`;
const dayLabel = (s, o) => new Date(s + 'T00:00:00').toLocaleDateString('en-US', o);
let toastTimer;
function notify(msg) { const t = $('toast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('show'), 2400); }

/* ───────────── state & storage ───────────── */
let db = null;
let state = fresh();
function fresh() { return { holdings: [], transactions: [], goals: [], history: [], settings: { baseCurrency: 'USD', name: 'John', rates: {}, lastBackup: null } }; }
function merge(saved) {
  const s = fresh();
  return { ...s, ...saved, settings: { ...s.settings, ...(saved.settings || {}), rates: { ...(saved.settings?.rates || {}) } },
    holdings: saved.holdings || [], transactions: saved.transactions || [], goals: saved.goals || [], history: saved.history || [] };
}
const ui = { view: 'home', range: '1W', perfSel: null, lineSel: null, breakTab: 'asset', breakSel: null, insTab: 'all', marketSel: null, search: '', cat: 'all', txFilter: 'all' };

async function initStorage() {
  if (Capacitor.isNativePlatform()) {
    try {
      const sqlite = new SQLiteConnection(CapacitorSQLite);
      await sqlite.checkConnectionsConsistency();
      const exists = (await sqlite.isConnection(DB_NAME, false)).result;
      db = exists ? await sqlite.retrieveConnection(DB_NAME, false) : await sqlite.createConnection(DB_NAME, false, 'no-encryption', 1, false);
      await db.open();
      await db.execute('CREATE TABLE IF NOT EXISTS app_state (id INTEGER PRIMARY KEY CHECK(id=1), payload TEXT NOT NULL)');
      const res = await db.query('SELECT payload FROM app_state WHERE id=1');
      if (res.values?.length) state = merge(JSON.parse(res.values[0].payload));
      return;
    } catch (e) { console.error('SQLite init failed, using localStorage', e); db = null; }
  }
  try { const saved = localStorage.getItem(DB_NAME); if (saved) state = merge(JSON.parse(saved)); } catch (e) { console.error(e); }
}
async function persist() {
  snapshot();
  const payload = JSON.stringify(state);
  try {
    if (db) await db.run('INSERT OR REPLACE INTO app_state (id,payload) VALUES (1,?)', [payload]);
    else localStorage.setItem(DB_NAME, payload);
  } catch (e) { console.error(e); notify('Could not save data'); }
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

/* ───────────── view builders ───────────── */
const arrowBtn = (action, extra = '') => `<button class="go" data-action="${action}" ${extra} aria-label="Open">${icon.arrow}</button>`;
const head = (ic, title, goAction) => `<div class="card-h"><span class="ico">${ic}</span><h3>${title}</h3>${goAction ? arrowBtn(goAction) : ''}</div>`;
const empty = msg => `<div class="empty">${msg}</div>`;
const seg = (items, cur, action) => `<div class="seg">${items.map(([k, l]) => `<button class="${k === cur ? 'on' : ''}" data-action="${action}" data-v="${k}">${l}</button>`).join('')}</div>`;

function viewHome() {
  const t = totals(), s = perfSeries(ui.range), vals = s.map(x => x.v);
  const known = vals.filter(v => v != null), max = Math.max(1, ...known);
  const top = (() => { const m = niceMax2(max); return m; })();
  const sel = ui.perfSel ?? (known.length ? vals.lastIndexOf(known[known.length - 1]) : null);
  const ticks = [0, 1, 2, 3, 4].map(i => (top / 4) * i);
  const bars = s.map((x, i) => {
    const h = x.v == null ? 3 : Math.max(5, (x.v / top) * 100);
    return `<button class="pbar ${i === sel ? 'sel' : ''} ${x.v == null ? 'nil' : ''}" data-action="perf" data-v="${i}" style="--h:${h}%" aria-label="${x.label}">${i === sel && x.v != null ? `<em>${cmp(x.v)}</em>` : ''}<i></i></button>`;
  }).join('');
  const cats = shareList(t), g = state.goals[0], lowShare = t.value ? ((t.byCat['Gold'] || 0) + (t.byCat['Real Estate'] || 0)) / t.value : 0;
  const gp = g ? goalPct(g, t) : null;
  const lab = cats.slice(0, 3).map((c, i) => `<div><small>${esc(c.k)}</small><b><i style="background:${COLORS[i]}"></i>${Math.round(c.share * 100)}%</b></div>`).join('');
  const name = esc(state.settings.name || 'there');
  return `
  <header class="hello"><h1>Hi, ${name}</h1><div class="hello-r"><button class="round-btn lime-ic" data-action="refresh" aria-label="Refresh">${icon.refresh}</button><button class="avatar" data-nav="profile" aria-label="Profile">${esc((state.settings.name || 'U').trim().charAt(0).toUpperCase() || 'U')}</button></div></header>
  <div class="chips">
    <button class="chip lime" data-action="tx" data-v="Deposit">${icon.deposit}Deposit</button>
    <button class="chip" data-action="tx" data-v="Withdrawal">${icon.withdraw}Withdraw</button>
    <button class="chip" data-nav="insights">${icon.spark}AI Rebalance</button>
  </div>
  <article class="card">
    ${head(icon.bars, 'Portfolio Performance', 'nav:portfolio')}
    <div class="row-between"><div class="big">${money(t.value)}</div>${seg(Object.keys(RANGES).map(k => [k, k]), ui.range, 'range')}</div>
    ${t.missing.length ? `<p class="warn">No exchange rate for ${t.missing.join(', ')} — add it in Profile to include those holdings.</p>` : ''}
    <div class="perf">
      <div class="perf-grid">${ticks.map(v => `<span style="bottom:${(v / top) * 100}%"><b>${v ? cmp(v) : symbol(base()).trim() + '0'}</b></span>`).reverse().join('')}</div>
      <div class="perf-bars">${bars}</div>
    </div>
    <div class="perf-x">${s.map((x, i) => `<span class="${i === sel ? 'on' : ''}">${x.label}</span>`).join('')}</div>
    ${known.length ? '' : empty('Add an investment to start tracking performance.')}
  </article>
  <div class="grid2">
    <article class="card alloc">
      ${head(icon.pie, 'Asset Allocation')}
      ${cats.length ? gauge(cats.map((c, i) => ({ share: c.share, color: COLORS[i % COLORS.length] }))) : gauge([])}
      <div class="alloc-l">${lab || '<div><small>No assets</small><b>—</b></div>'}</div>
    </article>
    <div class="stack">
      <button class="card mini" data-action="${g ? 'nav:profile' : 'goal'}"><span class="ico">${icon.target}</span><div class="big">${gp == null ? '—' : Math.round(gp) + '%'}</div><small>${g ? 'Goal Progress' : 'Set a goal'}</small></button>
      <article class="card mini"><span class="ico">${icon.shield}</span><div class="big">${t.value ? Math.round(lowShare * 100) + '%' : '—'}</div><small>Low Risk</small></article>
    </div>
  </div>`;
}
function niceMax2(v) { const e = Math.pow(10, Math.floor(Math.log10(v))), m = v / e; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 4 ? 4 : m <= 8 ? 8 : 10) * e; }

function breakData(t) {
  if (ui.breakTab === 'currency') return Object.entries(t.byCur).map(([k, v]) => ({ k, v }));
  if (ui.breakTab === 'category') return Object.entries(t.byCat).map(([k, v]) => ({ k, v }));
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
  const txs = [...state.transactions].sort((a, b) => (b.date || '').localeCompare(a.date || '') || 0).slice(0, 3);
  return `
  <header class="page-h"><h1>Portfolio Overview</h1><button class="round-btn lime-ic" data-action="holding" aria-label="Add investment">${icon.plus}</button></header>
  <article class="card">
    <div class="row-between top"><div><small class="muted">Total Value</small><div class="big">${money(t.value)}</div></div>
      <div class="pills"><span class="pill ${ch.today >= 0 ? 'up' : 'dn'}">${ch.today >= 0 ? '▲' : '▼'} ${pct(ch.today)}<small>Today</small></span><span class="pill ${ch.week >= 0 ? 'up' : 'dn'}">${ch.week >= 0 ? '▲' : '▼'} ${pct(ch.week)}<small>This Week</small></span></div></div>
    <div class="legend"><span><i style="background:#c9f31d"></i>Value</span><span><i style="background:#f2f2f2"></i>Invested</span></div>
    <div class="chart" id="chart-ov">${chart}</div>
    ${state.history.length ? '' : empty('Your value history builds up as you add and update investments.')}
  </article>
  <article class="card">
    <div class="card-h"><span class="ico">${icon.pie}</span><h3>Breakdown</h3></div>
    <div class="row-between">${seg([['asset', 'Asset'], ['category', 'Category'], ['currency', 'Currency']], ui.breakTab, 'btab')}</div>
    ${shares.length ? `<div class="vbars">${bbars}</div>` : empty('Nothing to break down yet.')}
  </article>
  <article class="card">
    ${head(icon.coins, 'Transactions', 'nav:activity')}
    ${txs.length ? txs.map(txRow).join('') : empty('No transactions yet.')}
  </article>
  <div class="sec-h"><h2>Holdings</h2><span class="muted">${state.holdings.length}</span></div>
  <div class="filters"><input id="search" class="input" placeholder="Search assets" value="${esc(ui.search)}"><select id="cat" class="input">${['all', 'Stocks', 'Crypto', 'Gold', 'Real Estate', 'Custom'].map(c => `<option value="${c}" ${ui.cat === c ? 'selected' : ''}>${c === 'all' ? 'All' : c}</option>`).join('')}</select></div>
  <div id="holdings">${holdingsHtml()}</div>`;
}
function holdingsHtml() {
  const q = ui.search.toLowerCase();
  const list = state.holdings.filter(h => (ui.cat === 'all' || h.category === ui.cat) && `${h.name} ${h.symbol}`.toLowerCase().includes(q));
  if (!list.length) return `<div class="card">${empty(state.holdings.length ? 'No matching investments.' : 'No holdings yet. Tap + to add your first investment.')}</div>`;
  return list.map(h => {
    const m = metrics(h);
    return `<button class="card hold" data-action="hold" data-v="${h.id}"><span class="ico">${esc((h.symbol || h.name).slice(0, 2).toUpperCase())}</span><div class="hold-m"><b>${esc(h.name)}</b><small>${esc(h.category)} · ${num(h.quantity).toLocaleString()} @ ${cmp(h.currentPrice, h.currency)}</small></div><div class="hold-r"><b>${money(m.value, h.currency)}</b><small class="${m.pl >= 0 ? 'up' : 'dn'}">${pct(m.roi)}</small></div></button>`;
  }).join('');
}
const TX_IC = { Buy: 'buy', Sell: 'sell', Dividend: 'coins', Fee: 'fee', Deposit: 'deposit', Withdrawal: 'withdraw' };
function txRow(x) {
  const h = state.holdings.find(y => y.id === x.holdingId), inflow = INFLOW.includes(x.type);
  return `<button class="tx" data-action="txopen" data-v="${x.id}"><span class="ico">${icon[TX_IC[x.type]] || icon.coins}</span><div><b>${x.type === 'Withdrawal' ? 'Withdraw' : x.type}</b><small>${esc(h?.name || x.assetName || 'Cash')} · ${esc(x.date || '')}</small></div><span class="amt ${inflow ? 'up' : ''}">${inflow ? '+' : '−'}${money(txTotal(x), x.currency)}</span></button>`;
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
  <header class="page-h"><h1>Activity</h1><button class="round-btn lime-ic" data-action="tx" data-v="Buy" aria-label="Add transaction">${icon.plus}</button></header>
  <div class="grid2 even">
    <article class="card mini"><span class="ico">${icon.trend}</span><div class="big sm">${pct(avg)}</div><small>Average ROI</small></article>
    <article class="card mini"><span class="ico">${icon.coins}</span><div class="big sm">${fmtG(inc)}</div><small>Dividends</small></article>
    <article class="card mini"><span class="ico">${icon.sell}</span><div class="big sm">${fmtG(sell)}</div><small>Sales</small></article>
    <article class="card mini"><span class="ico">${icon.deposit}</span><div class="big sm">${fmtG(net)}</div><small>Net deposits</small></article>
  </div>
  <div class="chips scroll">${types.map(k => `<button class="chip sm ${ui.txFilter === k ? 'lime' : ''}" data-action="txf" data-v="${k}">${k === 'all' ? 'All' : k === 'Withdrawal' ? 'Withdraw' : k}</button>`).join('')}</div>
  <article class="card">${list.length ? list.map(txRow).join('') : empty('No transactions yet. Tap + to record one.')}</article>`;
}

function insightData() {
  const t = totals(), cats = shareList(t), alerts = [];
  t.missing.forEach(c => alerts.push(`No exchange rate for ${c}. Add one in Profile so those holdings count in your total.`));
  if (cats[0] && cats[0].share > 0.6 && t.items.length > 1) alerts.push(`${cats[0].k} makes up ${Math.round(cats[0].share * 100)}% of your portfolio. Spreading across more asset classes lowers concentration risk.`);
  t.items.forEach(({ h }) => { const m = metrics(h); if (m.roi <= -10) alerts.push(`${h.name} is ${Math.abs(m.roi).toFixed(1)}% below your average cost.`); });
  const lb = state.settings.lastBackup;
  if (state.holdings.length && (!lb || (Date.now() - new Date(lb).getTime()) / 864e5 > 30)) alerts.push('You have no recent backup. Export one from Profile to keep your data safe.');
  const tips = ['Update current prices regularly so your totals stay accurate.', 'Record each purchase as a transaction to keep your average cost correct.', 'Set a goal with a target date to see how far you have come.', 'Export a backup after big changes. Your data only lives on this phone.'];
  const tip = tips[Math.floor(Date.now() / 864e5) % tips.length];
  let reb = 'Add investments to get a rebalance suggestion.';
  if (cats.length) {
    if (cats[0].share > 0.5 && cats.length > 1) { const move = (cats[0].share - 0.5) * t.value, to = cats[cats.length - 1].k; reb = `Move about ${money(move)} from ${cats[0].k} into ${to} to bring ${cats[0].k} down to 50%.`; }
    else if (cats[0].share > 0.5) reb = `All of your portfolio is in ${cats[0].k}. Add a second asset class to spread risk.`;
    else reb = 'Your mix is balanced. No changes needed right now.';
  }
  return { t, cats, alerts, tip, reb };
}
function viewInsights() {
  const { t, cats, alerts, tip, reb } = insightData();
  const ms = perfSeries('1W'), g = state.goals[0];
  const cards = [];
  cards.push({ tab: 'tips', html: `<article class="card">${head(icon.spark, 'Suggested Rebalance', 'nav:portfolio')}${cats.length ? rings(cats.slice(0, 3).map((c, i) => ({ share: c.share, color: [COLORS[1], COLORS[0], COLORS[2]][i] }))) : rings([])}
    <div class="legend c">${cats.slice(0, 3).map((c, i) => `<span><i style="background:${[COLORS[1], COLORS[0], COLORS[2]][i]}"></i>${esc(c.k)}</span>`).join('')}</div><p class="note">${reb}</p></article>` });
  const msel = ui.marketSel ?? 6;
  cards.push({ tab: 'market', html: `<article class="card">${head(icon.chart, 'Market Update', 'nav:portfolio')}<div class="chart" id="chart-mk">${lineChart([{ values: ms.map(x => x.v), stroke: '#c9f31d', area: true, width: 2 }], { labels: ms.map(x => x.label), fmt: v => cmp(v), sel: msel, smooth: false, ticks: 3, id: 'mk', h: 170, bubble: v => `Value: ${cmp(v)}` })}</div></article>` });
  cards.push({ tab: 'alerts', html: `<article class="card">${head(icon.bell, 'Alerts')}${alerts.length ? alerts.map(a => `<p class="alert">${esc(a)}</p>`).join('') : empty('No alerts. Your portfolio looks steady.')}</article>` });
  cards.push({ tab: 'tips', html: `<article class="card">${head(icon.target, g ? esc(g.name) : 'Retirement Goal', 'nav:profile')}${g ? `<div class="goal-n"><b>${money(goalCurrent(g, t), g.currency)}</b><span class="muted">of ${money(g.target, g.currency)}</span></div><div class="meter"><i style="width:${goalPct(g, t)}%"></i></div><small class="muted">${goalPct(g, t).toFixed(1)}% reached${g.date ? ' · by ' + esc(g.date) : ''}</small>` : `<p class="note">Create a goal to see your progress here.</p><button class="btn lime" data-action="goal">Create goal</button>`}</article>` });
  cards.push({ tab: 'tips', html: `<article class="card">${head(icon.bulb, 'Tip')}<p class="note">${tip}</p></article>` });
  const count = k => cards.filter(c => c.tab === k).length;
  const tabs = [['all', 'All', cards.length], ['market', 'Market', count('market')], ['alerts', 'Alerts', count('alerts')], ['tips', 'Tips', count('tips')]];
  const shown = cards.filter(c => ui.insTab === 'all' || c.tab === ui.insTab);
  return `
  <header class="page-h"><h1>AI Insights</h1><div class="hello-r"><button class="round-btn" data-action="searchgo" aria-label="Search">${icon.search}</button><button class="round-btn lime-ic" data-action="refresh" aria-label="Refresh">${icon.refresh}</button></div></header>
  <p class="muted sub">Calculated on this device from your own data.</p>
  <div class="chips scroll">${tabs.map(([k, l, n]) => `<button class="chip sm ${ui.insTab === k ? 'white' : ''}" data-action="itab" data-v="${k}">${l} (${n})</button>`).join('')}</div>
  ${shown.map(c => c.html).join('')}`;
}

function viewProfile() {
  const t = totals(), cur = ccyInUse();
  return `
  <header class="page-h"><h1>Profile</h1></header>
  <article class="card prof"><span class="avatar big">${esc((state.settings.name || 'U').trim().charAt(0).toUpperCase() || 'U')}</span><div><b>${esc(state.settings.name || 'Investor')}</b><small class="muted">Offline · data stays on this device</small></div></article>
  <article class="card">
    ${head(icon.user, 'Preferences')}
    <label class="field">Display name<input class="input" id="pf-name" value="${esc(state.settings.name || '')}" maxlength="24"></label>
    <label class="field">Main currency<select class="input" id="pf-base">${currencies.map(c => `<option ${c === base() ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
  </article>
  <article class="card">
    ${head(icon.coins, 'Exchange rates')}
    ${cur.length ? cur.map(c => `<label class="field">1 ${c} = ? ${base()}<input class="input" data-rate="${c}" type="number" inputmode="decimal" step="any" min="0" placeholder="e.g. 1.08" value="${state.settings.rates?.[c] ?? ''}"></label>`).join('') : `<p class="note">Rates appear here when you hold assets in a currency other than ${base()}.</p>`}
  </article>
  <article class="card">
    ${head(icon.target, 'Goals')}
    ${state.goals.length ? state.goals.map(g => `<button class="goal" data-action="goalopen" data-v="${g.id}"><div class="row-between"><b>${esc(g.name)}</b><span class="muted">${goalPct(g, t).toFixed(0)}%</span></div><div class="meter"><i style="width:${goalPct(g, t)}%"></i></div><small class="muted">${money(goalCurrent(g, t), g.currency)} of ${money(g.target, g.currency)}${g.date ? ' · ' + esc(g.date) : ''}</small></button>`).join('') : empty('No goals yet.')}
    <button class="btn dark wide" data-action="goal">${icon.plus}Create goal</button>
  </article>
  <article class="card">
    ${head(icon.download, 'Backup & restore')}
    <p class="note">Export a JSON copy of your holdings, transactions, goals and settings. Restoring replaces current data.${state.settings.lastBackup ? ` Last backup: ${esc(dayLabel(state.settings.lastBackup.slice(0, 10), { month: 'short', day: 'numeric', year: 'numeric' }))}.` : ''}</p>
    <div class="row-btns"><button class="btn lime" data-action="export">${icon.download}Export</button><button class="btn dark" data-action="restore">${icon.upload}Restore</button></div>
  </article>
  <button class="btn danger wide" data-action="erase">${icon.erase}Erase all data</button>`;
}

/* ───────────── render ───────────── */
const NAV = [['home', 'home'], ['portfolio', 'bars'], ['activity', 'trend'], ['insights', 'doc'], ['profile', 'user']];
const NAMES = { home: 'Home', portfolio: 'Portfolio', activity: 'Activity', insights: 'Insights', profile: 'Profile' };
function render() {
  const fn = { home: viewHome, portfolio: viewPortfolio, activity: viewActivity, insights: viewInsights, profile: viewProfile }[ui.view];
  document.querySelectorAll('.view').forEach(v => v.classList.toggle('active', v.id === `view-${ui.view}`));
  $(`view-${ui.view}`).innerHTML = fn();
  $('dock').innerHTML = NAV.map(([k, ic]) => `<button class="${k === ui.view ? 'on' : ''}" data-nav="${k}" aria-label="${NAMES[k]}" ${k === ui.view ? 'aria-current="page"' : ''}>${icon[ic]}</button>`).join('');
  document.querySelectorAll('[data-close]').forEach(b => { if (!b.innerHTML) b.innerHTML = icon.close; });
}
function go(view) { ui.view = view; ui.perfSel = null; render(); window.scrollTo(0, 0); }

/* ───────────── dialogs ───────────── */
function currencyOptions(sel, selected) { sel.innerHTML = currencies.map(c => `<option value="${c}" ${c === selected ? 'selected' : ''}>${c} (${symbol(c).trim()})</option>`).join(''); }
function confirmBox(title, text, yes = 'Confirm') {
  return new Promise(res => {
    $('confirm-title').textContent = title; $('confirm-text').textContent = text; $('confirm-yes').textContent = yes;
    const d = $('confirm-dialog'); let done = false;
    const end = v => { if (done) return; done = true; d.close(); res(v); };
    $('confirm-yes').onclick = () => end(true); $('confirm-no').onclick = () => end(false); d.onclose = () => end(false);
    d.showModal();
  });
}
function actionSheet(title, actions) {
  $('action-body').innerHTML = `<div class="sheet-head"><h2>${esc(title)}</h2><button class="round-btn" data-close aria-label="Close">${icon.close}</button></div>${actions.map((a, i) => `<button class="btn ${a.cls || 'dark'} wide" data-act="${i}">${a.icon || ''}${a.label}</button>`).join('')}`;
  $('action-body').querySelectorAll('[data-act]').forEach(b => b.onclick = () => { $('action-dialog').close(); actions[b.dataset.act].run(); });
  $('action-body').querySelector('[data-close]').onclick = () => $('action-dialog').close();
  $('action-dialog').showModal();
}
function openHolding(h = null) {
  $('holding-form').reset(); $('holding-id').value = h?.id || ''; $('holding-title').textContent = h ? 'Edit investment' : 'Add investment';
  $('asset-name').value = h?.name || ''; $('asset-symbol').value = h?.symbol || ''; $('asset-category').value = h?.category || 'Stocks';
  $('asset-quantity').value = h?.quantity ?? ''; $('asset-buy-price').value = h?.buyPrice ?? ''; $('asset-current-price').value = h?.currentPrice ?? '';
  $('asset-notes').value = h?.notes || ''; $('asset-date').value = h?.date || today(); currencyOptions($('asset-currency'), h?.currency || base());
  $('holding-dialog').showModal();
}
function syncTx() {
  const type = $('tx-type').value, trade = type === 'Buy' || type === 'Sell', cash = type === 'Deposit' || type === 'Withdrawal';
  $('tx-qty-wrap').hidden = !trade; $('tx-apply-wrap').hidden = !trade; $('tx-price-label').textContent = trade ? 'Price per unit' : 'Amount';
  const opts = state.holdings.map(h => `<option value="${h.id}">${esc(h.name)} (${h.currency})</option>`);
  const keep = $('tx-asset').value;
  $('tx-asset').innerHTML = (cash ? [`<option value="">Cash / account</option>`] : []).concat(opts).join('');
  if ([...$('tx-asset').options].some(o => o.value === keep)) $('tx-asset').value = keep;
  const noAsset = !$('tx-asset').value;
  $('tx-cur-wrap').hidden = !noAsset; $('tx-qty').required = trade;
}
function openTx(type = 'Buy') {
  const cashOnly = type === 'Deposit' || type === 'Withdrawal';
  if (!state.holdings.length && !cashOnly) { notify('Add an investment first'); return; }
  $('tx-form').reset(); $('tx-type').value = type; $('tx-date').value = today(); $('tx-qty').value = '0'; $('tx-apply').checked = true;
  currencyOptions($('tx-currency'), base()); syncTx(); $('tx-dialog').showModal();
}
function openGoal() { $('goal-form').reset(); currencyOptions($('goal-currency'), base()); $('goal-dialog').showModal(); }

/* ───────────── actions ───────────── */
async function removeHolding(id) {
  if (!await confirmBox('Delete investment?', 'This also removes its transactions.', 'Delete')) return;
  state.holdings = state.holdings.filter(h => h.id !== id); state.transactions = state.transactions.filter(t => t.holdingId !== id);
  await persist(); render(); notify('Investment deleted');
}
async function exportBackup() {
  const json = JSON.stringify({ app: 'Investment Tracker Pro', schemaVersion: 2, exportedAt: new Date().toISOString(), ...state }, null, 2);
  const filename = `investment-tracker-backup-${today()}.json`;
  try {
    if (Capacitor.isNativePlatform()) {
      const saved = await Filesystem.writeFile({ path: filename, data: json, directory: Directory.Cache, encoding: 'utf8' });
      await Share.share({ title: 'Investment Tracker Pro backup', text: 'Keep this backup file safe.', url: saved.uri, dialogTitle: 'Save or share backup' });
    } else {
      const url = URL.createObjectURL(new Blob([json], { type: 'application/json' })), a = document.createElement('a');
      a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    state.settings.lastBackup = new Date().toISOString(); await persist(); render(); notify('Backup ready');
  } catch (e) { console.error(e); if (!String(e?.message || e).toLowerCase().includes('cancel')) notify('Backup failed. Try again.'); }
}
async function restoreBackup(file) {
  try {
    const data = JSON.parse(await file.text());
    if (data.app !== 'Investment Tracker Pro' || !Array.isArray(data.holdings) || !Array.isArray(data.transactions) || !Array.isArray(data.goals)) throw new Error('Invalid backup');
    if (!await confirmBox('Restore backup?', 'Your current data will be replaced.', 'Restore')) return;
    state = merge(data); await persist(); render(); notify('Backup restored');
  } catch (e) { console.error(e); notify('Invalid backup file'); }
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
    case 'refresh': await persist(); render(); notify('Updated'); break;
    case 'searchgo': go('portfolio'); setTimeout(() => $('search')?.focus(), 50); break;
    case 'holding': openHolding(); break;
    case 'tx': openTx(v); break;
    case 'goal': openGoal(); break;
    case 'hold': { const h = state.holdings.find(x => x.id === v); if (!h) break;
      actionSheet(h.name, [
        { label: 'Edit investment', icon: icon.edit, run: () => openHolding(h) },
        { label: 'Add transaction', icon: icon.plus, run: () => openTx('Buy') },
        { label: 'Delete', icon: icon.trash, cls: 'danger', run: () => removeHolding(h.id) }]); break; }
    case 'txopen': { const x = state.transactions.find(y => y.id === v); if (!x) break;
      actionSheet(`${x.type} · ${money(txTotal(x), x.currency)}`, [{ label: 'Delete transaction', icon: icon.trash, cls: 'danger', run: async () => {
        if (await confirmBox('Delete transaction?', 'The holding is not changed by deleting this record.', 'Delete')) { state.transactions = state.transactions.filter(y => y.id !== v); await persist(); render(); notify('Transaction deleted'); } } }]); break; }
    case 'goalopen': actionSheet('Goal', [{ label: 'Delete goal', icon: icon.trash, cls: 'danger', run: async () => { state.goals = state.goals.filter(g => g.id !== v); await persist(); render(); notify('Goal deleted'); } }]); break;
    case 'export': exportBackup(); break;
    case 'restore': $('restore-file').click(); break;
    case 'erase': if (await confirmBox('Erase all data?', 'This removes every holding, transaction and goal on this device.', 'Erase')) { const n = state.settings.name; state = fresh(); state.settings.name = n; await persist(); render(); notify('All data erased'); } break;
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
  else if (t.id === 'pf-name') { state.settings.name = t.value.trim() || 'John'; await persist(); render(); notify('Saved'); }
  else if (t.id === 'pf-base') { state.settings.baseCurrency = t.value; state.history = []; await persist(); render(); notify(`Main currency: ${t.value}. Value history restarted.`); }
  else if (t.dataset.rate) { const r = num(t.value); if (r > 0) state.settings.rates[t.dataset.rate] = r; else delete state.settings.rates[t.dataset.rate]; state.history = state.history.slice(0, -1); await persist(); render(); notify('Rate saved'); }
  else if (t.id === 'tx-type' || t.id === 'tx-asset') syncTx();
});
$('restore-file').onchange = e => { if (e.target.files[0]) restoreBackup(e.target.files[0]); e.target.value = ''; };
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', () => b.closest('dialog')?.close()));

$('holding-form').onsubmit = async e => {
  e.preventDefault();
  const id = $('holding-id').value;
  const h = { id: id || uid(), name: $('asset-name').value.trim(), symbol: $('asset-symbol').value.trim().toUpperCase(), category: $('asset-category').value, quantity: num($('asset-quantity').value), buyPrice: num($('asset-buy-price').value), currentPrice: num($('asset-current-price').value), currency: $('asset-currency').value, date: $('asset-date').value, notes: $('asset-notes').value.trim(), updatedAt: new Date().toISOString() };
  if (!h.name || h.quantity <= 0) { notify('Enter a name and a quantity above zero'); return; }
  const i = state.holdings.findIndex(x => x.id === id);
  if (i >= 0) state.holdings[i] = h; else state.holdings.push(h);
  await persist(); $('holding-dialog').close(); render(); notify(id ? 'Investment updated' : 'Investment added');
};
$('tx-form').onsubmit = async e => {
  e.preventDefault();
  const type = $('tx-type').value, q = num($('tx-qty').value), price = num($('tx-price').value), hid = $('tx-asset').value;
  const h = state.holdings.find(x => x.id === hid), trade = type === 'Buy' || type === 'Sell';
  if (price < 0 || q < 0 || (trade && q <= 0)) { notify('Enter valid amounts'); return; }
  if (trade && !h) { notify('Choose an investment'); return; }
  if (trade && $('tx-apply').checked) {
    const q0 = num(h.quantity);
    if (type === 'Sell') { if (q > q0 + 1e-9) { notify(`You only hold ${q0.toLocaleString()} units`); return; } h.quantity = Math.max(0, q0 - q); }
    else { h.buyPrice = (q0 * num(h.buyPrice) + q * price) / (q0 + q); h.quantity = q0 + q; }
    h.updatedAt = new Date().toISOString();
  }
  state.transactions.push({ id: uid(), holdingId: h?.id || '', assetName: h?.name || '', type, date: $('tx-date').value || today(), quantity: trade ? q : 0, price, currency: h ? h.currency : $('tx-currency').value, notes: $('tx-notes').value.trim() });
  await persist(); $('tx-dialog').close(); render(); notify('Transaction saved');
};
$('goal-form').onsubmit = async e => {
  e.preventDefault();
  const g = { id: uid(), name: $('goal-name').value.trim(), target: num($('goal-target').value), currency: $('goal-currency').value, date: $('goal-date').value };
  if (!g.name || g.target <= 0) { notify('Enter a goal name and target'); return; }
  state.goals.push(g); await persist(); $('goal-dialog').close(); render(); notify('Goal created');
};

/* ───────────── start ───────────── */
async function start() {
  if (Capacitor.isNativePlatform()) {
    try { await StatusBar.setStyle({ style: Style.Dark }); await StatusBar.setBackgroundColor({ color: '#000000' }); } catch (e) { /* not critical */ }
  }
  await initStorage();
  await persist();
  render();
}
start().catch(e => { console.error(e); notify('App could not start'); });
