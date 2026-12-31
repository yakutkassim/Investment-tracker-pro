/**
 * Tiny offline PDF writer (no dependencies, nothing is sent anywhere).
 * Draws text, lines, rectangles and simple tables on A4 pages with the built-in Helvetica fonts.
 * Text is limited to Latin characters (WinAnsi); anything else is replaced with "?".
 */
const W = 595, H = 842, M = 40, BOTTOM = 56;
// Helvetica advance widths for characters 32..126 (1/1000 of the font size).
const HW = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];

export const pdfText = s => String(s ?? '')
  .replace(/[\u2212\u2013\u2014]/g, '-').replace(/[\u2018\u2019]/g, "'").replace(/[\u201C\u201D]/g, '"').replace(/\u2026/g, '...')
  .replace(/\s+/g, ' ').replace(/[^\x20-\x7E\xA1-\xFF]/g, '?');
export function textWidth(s, size, bold = false) {
  let w = 0;
  for (const ch of pdfText(s)) { const c = ch.charCodeAt(0); w += c >= 32 && c <= 126 ? HW[c - 32] : 556; }
  return (w * size * (bold ? 1.06 : 1)) / 1000;
}
function fit(s, size, max, bold) {
  let t = pdfText(s);
  if (textWidth(t, size, bold) <= max) return t;
  while (t.length > 1 && textWidth(t + '...', size, bold) > max) t = t.slice(0, -1);
  return t + '...';
}
const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(v => (v / 255).toFixed(3)).join(' '); };
const lit = s => s.replace(/[\\()]/g, m => '\\' + m);

export function createPdf({ footer = '' } = {}) {
  const pages = [];
  let ops = null, y = 0;
  const newPage = () => { ops = []; pages.push(ops); y = H - M; };
  const need = h => { if (y - h < BOTTOM) newPage(); };
  const text = (s, x, yy, { size = 10, bold = false, color = '#111111', align = 'left', max = 0 } = {}) => {
    const t = max ? fit(s, size, max, bold) : pdfText(s);
    const px = align === 'right' ? x - textWidth(t, size, bold) : x;
    ops.push(`BT /${bold ? 'F2' : 'F1'} ${size} Tf ${rgb(color)} rg ${px.toFixed(2)} ${yy.toFixed(2)} Td (${lit(t)}) Tj ET`);
  };
  const rect = (x, yy, w, h, color) => ops.push(`${rgb(color)} rg ${x.toFixed(2)} ${yy.toFixed(2)} ${w.toFixed(2)} ${h.toFixed(2)} re f`);
  const line = (x1, y1, x2, y2, color = '#dddddd', w = 0.6) => ops.push(`${rgb(color)} RG ${w} w ${x1.toFixed(2)} ${y1.toFixed(2)} m ${x2.toFixed(2)} ${y2.toFixed(2)} l S`);
  newPage();

  return {
    /** Dark title band at the top of the first page. */
    header(title, sub, rightLines = []) {
      rect(0, H - 96, W, 96, '#0b1220'); rect(0, H - 100, W, 4, '#34d399');
      text(title, M, H - 46, { size: 20, bold: true, color: '#ffffff' });
      text(sub, M, H - 68, { size: 11, color: '#34d399' });
      rightLines.forEach((l, i) => text(l, W - M, H - 40 - i * 14, { size: 9, color: '#d0d0d0', align: 'right', max: 230 }));
      y = H - 126;
    },
    section(title) {
      need(60); y -= 6;
      text(title, M, y, { size: 13, bold: true });
      rect(M, y - 7, 28, 2.5, '#10b981'); y -= 24;
    },
    note(s, color = '#8a6400') {
      // simple word wrap
      const words = pdfText(s).split(' '); let cur = '';
      const flush = () => { if (!cur) return; need(14); text(cur, M, y, { size: 9, color }); y -= 13; cur = ''; };
      words.forEach(w => { if (textWidth(cur ? cur + ' ' + w : w, 9) > W - 2 * M) flush(); cur = cur ? cur + ' ' + w : w; });
      flush(); y -= 4;
    },
    /** Label on the left, value on the right. rows: [label, value, emphasise?] */
    keyValues(rows) {
      rows.forEach(([k, v, strong], i) => {
        need(20);
        if (strong) rect(M, y - 6, W - 2 * M, 19, '#e3f8ef');
        text(k, M + 8, y, { size: 10, color: '#444444', bold: !!strong, max: 250 });
        text(v, W - M - 8, y, { size: strong ? 11 : 10, align: 'right', max: 240 });
        if (!strong && i < rows.length - 1) line(M, y - 6, W - M, y - 6);
        y -= 19;
      });
      y -= 8;
    },
    /** cols: [{ label, w (share of width), align }]; rows: array of string arrays. */
    table(cols, rows, { size = 8.5, empty = '' } = {}) {
      const full = W - 2 * M, sum = cols.reduce((a, c) => a + c.w, 0);
      let x = M; const pos = cols.map(c => { const w = (c.w / sum) * full, p = { x, w, align: c.align || 'left' }; x += w; return p; });
      const cell = (s, p, yy, o) => text(s, p.align === 'right' ? p.x + p.w - 5 : p.x + 5, yy, { size, align: p.align, max: p.w - 10, ...o });
      const head = () => { rect(M, y - 6, full, 18, '#0b1220'); cols.forEach((c, i) => cell(c.label, pos[i], y, { color: '#ffffff', bold: pos[i].align !== 'right' })); y -= 18; };
      need(40); head();
      if (!rows.length) { text(empty, M + 5, y - 2, { size, color: '#777777' }); y -= 18; }
      rows.forEach((r, n) => {
        if (y - 16 < BOTTOM) { newPage(); head(); }
        if (n % 2) rect(M, y - 5, full, 16, '#f5f5f5');
        r.forEach((v, i) => cell(v, pos[i], y, {}));
        y -= 16;
      });
      y -= 12;
    },
    /** Returns the finished file as a Uint8Array. */
    build() {
      const total = pages.length, objs = [];
      const add = body => { objs.push(body); return objs.length; };
      const catalog = add(''), tree = add('');
      const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
      const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
      const kids = pages.map((p, i) => {
        const foot = [`0.8 0.8 0.8 RG 0.6 w ${M} 40 m ${W - M} 40 l S`,
          `BT /F1 8 Tf 0.45 0.45 0.45 rg ${M} 27 Td (${lit(fit(footer, 8, 380))}) Tj ET`,
          `BT /F1 8 Tf 0.45 0.45 0.45 rg ${(W - M - textWidth(`${i + 1} / ${total}`, 8)).toFixed(2)} 27 Td (${i + 1} / ${total}) Tj ET`];
        const stream = p.concat(foot).join('\n');
        const content = add(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
        return add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${W} ${H}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${content} 0 R >>`);
      });
      objs[catalog - 1] = `<< /Type /Catalog /Pages ${tree} 0 R >>`;
      objs[tree - 1] = `<< /Type /Pages /Kids [${kids.map(k => `${k} 0 R`).join(' ')}] /Count ${total} >>`;
      let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n'; const offs = [];
      objs.forEach((b, i) => { offs.push(out.length); out += `${i + 1} 0 obj\n${b}\nendobj\n`; });
      const xref = out.length;
      out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offs.map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${objs.length + 1} /Root ${catalog} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
      const bytes = new Uint8Array(out.length);
      for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
      return bytes;
    },
    get pageCount() { return pages.length; },
  };
}
