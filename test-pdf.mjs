import assert from 'node:assert/strict';
import { createPdf, pdfText, textWidth } from './src/pdf.js';

// Characters the built-in PDF fonts cannot draw must never reach the file.
assert.equal(pdfText('Faida \u2212 TSh\u00a01,000 \u20a6 \u65e5'), 'Faida - TSh 1,000 ? ?');
assert.equal(textWidth('000', 10), 16.68);

const doc = createPdf({ footer: 'test' });
doc.header('Investment Tracker Pro', 'Ripoti', ['Tarehe: 2026-12-30']);
doc.section('Muhtasari');
doc.keyValues([['Thamani (soko)', 'TZS 14,934,000'], ['Faida halisi', 'TZS 2,952,000', true]]);
doc.table([{ label: 'Tarehe', w: 1 }, { label: 'Jumla', w: 1, align: 'right' }], Array.from({ length: 120 }, (_, i) => [`2026-01-${String((i % 28) + 1).padStart(2, '0')}`, `TZS ${i * 1000}`]));
const bytes = doc.build(), s = Buffer.from(bytes).toString('latin1');
assert.ok(s.startsWith('%PDF-1.4'));
assert.ok(s.trimEnd().endsWith('%%EOF'));
assert.ok(doc.pageCount >= 3, 'a long table continues on new pages');
assert.equal((s.match(/\/Type \/Page /g) || []).length, doc.pageCount);
// every cross-reference offset must point at the object it names
const xref = Number(s.match(/startxref\n(\d+)/)[1]);
assert.ok(s.slice(xref).startsWith('xref'));
[...s.slice(xref).matchAll(/(\d{10}) 00000 n /g)].forEach((m, i) => assert.ok(s.slice(Number(m[1])).startsWith(`${i + 1} 0 obj`)));
if (process.argv[2]) (await import('node:fs')).writeFileSync(process.argv[2], bytes);
console.log('PDF writer tests passed.');
