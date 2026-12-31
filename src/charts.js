// Small dependency-free SVG chart helpers (offline friendly, no Chart.js needed).
const f = n => Math.round(n * 100) / 100;

export function niceMax(v) {
  if (!isFinite(v) || v <= 0) return 100;
  const e = Math.pow(10, Math.floor(Math.log10(v)));
  const m = v / e;
  const n = m <= 1 ? 1 : m <= 2 ? 2 : m <= 4 ? 4 : m <= 8 ? 8 : 10;
  return n * e;
}

export function compact(n, sym = '') {
  const a = Math.abs(n), s = n < 0 ? '-' : '';
  if (a >= 1e9) return `${s}${sym}${trim(a / 1e9)}B`;
  if (a >= 1e6) return `${s}${sym}${trim(a / 1e6)}M`;
  if (a >= 1e3) return `${s}${sym}${trim(a / 1e3)}K`;
  return `${s}${sym}${trim(a)}`;
}
const trim = x => (x >= 100 ? Math.round(x) : Math.round(x * 10) / 10).toString();

function curve(pts, smooth) {
  if (!pts.length) return '';
  if (pts.length === 1) return `M${f(pts[0].x)} ${f(pts[0].y)}`;
  if (!smooth) return pts.map((p, i) => `${i ? 'L' : 'M'}${f(p.x)} ${f(p.y)}`).join(' ');
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1x = p1.x + (p2.x - p0.x) / 6, c2x = p2.x - (p3.x - p1.x) / 6;
    const c1y = Math.min(Math.max(p1.y + (p2.y - p0.y) / 6, Math.min(p1.y, p2.y)), Math.max(p1.y, p2.y));
    const c2y = Math.min(Math.max(p2.y - (p3.y - p1.y) / 6, Math.min(p1.y, p2.y)), Math.max(p1.y, p2.y));
    d += ` C${f(c1x)} ${f(c1y)} ${f(c2x)} ${f(c2y)} ${f(p2.x)} ${f(p2.y)}`;
  }
  return d;
}

/**
 * Line / area chart.
 * series: [{values:(number|null)[], stroke, area?:bool, width?}]
 * opts: {labels, fmt, sel, smooth, ticks, id, w, h, bubble}
 */
export function lineChart(series, opts = {}) {
  const { labels = [], fmt = String, sel = null, smooth = true, ticks = 4, id = 'lc', w = 330, h = 200, bubble } = opts;
  const padL = 40, padR = 12, padT = 26, padB = 24;
  const n = Math.max(labels.length, ...series.map(s => s.values.length), 2);
  const all = series.flatMap(s => s.values).filter(v => v != null);
  const max = niceMax(Math.max(0, ...all) * 1.02);
  const x = i => padL + (i * (w - padL - padR)) / (n - 1);
  const y = v => padT + (1 - v / max) * (h - padT - padB);
  let out = `<svg class="lc" data-chart="${id}" data-n="${n}" data-pl="${padL}" data-pr="${padR}" data-w="${w}" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none" role="img">`;
  out += `<defs><linearGradient id="${id}-a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#34d399" stop-opacity=".38"/><stop offset="1" stop-color="#34d399" stop-opacity="0"/></linearGradient></defs>`;
  for (let t = 0; t <= ticks; t++) {
    const v = (max / ticks) * t, yy = y(v);
    out += `<line x1="${padL}" x2="${w - padR}" y1="${f(yy)}" y2="${f(yy)}" stroke="#26334f" stroke-dasharray="2 5"/>`;
    out += `<text x="${padL - 8}" y="${f(yy + 3)}" text-anchor="end" class="ax">${fmt(v)}</text>`;
  }
  labels.forEach((l, i) => { out += `<text x="${f(x(i))}" y="${h - 6}" text-anchor="middle" class="ax">${l}</text>`; });
  series.forEach(s => {
    const pts = s.values.map((v, i) => (v == null ? null : { x: x(i), y: y(v) })).filter(Boolean);
    if (!pts.length) return;
    const d = curve(pts, smooth);
    if (s.area && pts.length > 1) out += `<path d="${d} L${f(pts[pts.length - 1].x)} ${y(0)} L${f(pts[0].x)} ${y(0)} Z" fill="url(#${id}-a)"/>`;
    out += `<path d="${d}" fill="none" stroke="${s.stroke}" stroke-width="${s.width || 2}" stroke-linecap="round" stroke-linejoin="round"/>`;
  });
  const main = series[0];
  if (sel != null && main && main.values[sel] != null) {
    const px = x(sel), py = y(main.values[sel]);
    const text = bubble ? bubble(main.values[sel], sel) : fmt(main.values[sel]);
    const bw = text.length * 6.4 + 16, bx = Math.min(Math.max(px - bw / 2, 2), w - bw - 2);
    out += `<line x1="${f(px)}" x2="${f(px)}" y1="${f(py)}" y2="${y(0)}" stroke="#34d399" stroke-opacity=".5" stroke-dasharray="2 4"/>`;
    out += `<circle cx="${f(px)}" cy="${f(py)}" r="5.5" fill="#fff" stroke="#34d399" stroke-width="2.5"/>`;
    out += `<rect x="${f(bx)}" y="${f(Math.max(py - 32, 2))}" width="${f(bw)}" height="21" rx="10.5" fill="#34d399"/>`;
    out += `<text x="${f(bx + bw / 2)}" y="${f(Math.max(py - 32, 2) + 14.5)}" text-anchor="middle" class="bb">${text}</text>`;
  }
  return out + '</svg>';
}

const pol = (cx, cy, r, deg) => { const a = (deg * Math.PI) / 180; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
// deg: 180 = left, 270 = top, 360 = right
export function arcPath(cx, cy, r, a0, a1) {
  const [x0, y0] = pol(cx, cy, r, a0), [x1, y1] = pol(cx, cy, r, a1);
  return `M${f(x0)} ${f(y0)} A${r} ${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${f(x1)} ${f(y1)}`;
}

/** Semicircle gauge with coloured segments. segs: [{share(0..1), color}] */
export function gauge(segs) {
  const cx = 100, cy = 98, r = 86;
  let out = `<svg viewBox="0 0 200 106" class="gauge" aria-hidden="true"><defs><radialGradient id="g-in" cx="50%" cy="100%" r="100%"><stop offset="0" stop-color="#26334f"/><stop offset=".65" stop-color="#121b2e"/><stop offset="1" stop-color="#0c1322"/></radialGradient></defs>`;
  out += `<path d="M${cx - r + 10} ${cy} A${r - 10} ${r - 10} 0 0 1 ${cx + r - 10} ${cy} Z" fill="url(#g-in)"/>`;
  out += `<path d="${arcPath(cx, cy, r, 180, 360)}" stroke="#212d47" stroke-width="7" fill="none" stroke-linecap="round"/>`;
  let a = 180;
  const total = segs.reduce((s, x) => s + x.share, 0);
  segs.forEach(s => {
    if (total <= 0 || s.share <= 0) return;
    const span = (s.share / total) * 180, gap = segs.length > 1 ? 3 : 0;
    const a1 = a + Math.max(span - gap, 1.5);
    out += `<path d="${arcPath(cx, cy, r, a, a1)}" stroke="${s.color}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    a += span;
  });
  return out + '</svg>';
}

/** Concentric arcs (suggested rebalance). items: [{share(0..1), color, label}] */
export function rings(items) {
  const cx = 130, cy = 126, radii = [104, 78, 52];
  let out = `<svg viewBox="0 -20 260 160" class="rings" aria-hidden="true">`;
  items.slice(0, 3).forEach((it, i) => {
    const r = radii[i], end = 180 + Math.max(0.5, Math.min(1, it.share)) * 180;
    out += `<path d="${arcPath(cx, cy, r, 180, 360)}" stroke="#1c2740" stroke-width="13" fill="none" stroke-linecap="round"/>`;
    if (it.share > 0) out += `<path d="${arcPath(cx, cy, r, 180, end)}" stroke="${it.color}" stroke-width="13" fill="none" stroke-linecap="round"/>`;
    const [ex, ey] = pol(cx, cy, r, end);
    out += `<circle cx="${f(ex)}" cy="${f(ey)}" r="4.2" fill="#0c1322" stroke="${it.color}" stroke-width="2"/>`;
    const [lx, ly] = pol(cx, cy, r + 21, Math.min(end, 352));
    const t = `${Math.round(it.share * 100)}%`;
    const tx = Math.min(Math.max(lx, 20), 240);
    out += `<rect x="${f(tx - 18)}" y="${f(ly - 8)}" width="36" height="17" rx="8.5" fill="#0c1322" stroke="#26334f"/><text x="${f(tx)}" y="${f(ly + 4)}" text-anchor="middle" class="rl">${t}</text>`;
  });
  return out + '</svg>';
}
