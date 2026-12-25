'use strict';
/* Barcode labels and text for Bluetooth receipt printers */
const Bars = {
  L: ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'],
  P: ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'],
  C: '212222222122222221121223121322131222122213122312132212221213221312231212112232122132122231113222123122123221223211221132221231213212223112312131311222321122321221312212322112322211212123212321232121111323131123131321112313132113132311211313231113231311112133112331132131113123113321133121313121211331231131213113213311213131311123311321331121312113312311332111314111221411431111111224111422121124121421141122141221112214112412122114122411142112142211241211221114413111241112134111111242121142121241114212124112124211411212421112421211212141214121412121111143111341131141114113114311411113411311113141114131311141411131211412211214211232',
  check: d => (10 - [...d].reduce((a, x, i) => a + x * (i % 2 ? 3 : 1), 0) % 10) % 10,
  ean13(c) { const R = d => [...Bars.L[d]].map(x => 1 - x).join(''), G = d => [...R(d)].reverse().join(''); let s = '101'; for (let i = 1; i < 7; i++) s += Bars.P[c[0]][i - 1] === 'L' ? Bars.L[c[i]] : G(c[i]); s += '01010'; for (let i = 7; i < 13; i++) s += R(c[i]); return s + '101'; },
  code128(t) { const v = [104, ...[...t].map(ch => ch.charCodeAt(0) - 32)]; v.push(v.reduce((a, x, i) => a + x * (i || 1), 0) % 103); const w = v.map(x => Bars.C.substr(x * 6, 6)).join('') + '2331112'; return [...w].map((n, i) => (i % 2 ? '0' : '1').repeat(+n)).join(''); },
  // quiet space is added by the caller
  of(code) { const c = /^\d{12}$/.test(code) ? '0' + code : code; if (/^\d{13}$/.test(c) && Bars.check(c.slice(0, 12)) === +c[12]) return Bars.ean13(c); if (/^[\x20-\x7e]{1,24}$/.test(code)) return Bars.code128(code); return ''; }
};
Object.assign(Files, {
  async labels(list, size) { // list of {p, code, n}; size 'a4' = 24 labels a page, 'roll' = 50 x 30 mm
    const roll = size === 'roll', W = roll ? 50 : 70, H = roll ? 30 : 37, d = await Files.doc({ unit: 'mm', format: roll ? [50, 30] : 'a4', orientation: roll ? 'landscape' : 'portrait' }); let k = 0;
    for (const { p, code, n } of list) for (let i = 0; i < n; i++, k++) {
      const per = roll ? 1 : 24; if (k && k % per === 0) d.addPage(); const c = k % per, x = roll ? 0 : c % 3 * W, y = roll ? 0 : Math.floor(c / 3) * H + .5, bits = Bars.of(code);
      d.setTextColor(0).setFont('Body', 'normal').setFontSize(8); const name = d.splitTextToSize(Core.label(p), W - 8); d.text(name.length > 2 ? [name[0], name[1].replace(/.{2}$/, '…')] : name, x + W / 2, y + 5, { align: 'center' });
      const top = y + (name.length > 1 ? 15.5 : 12.5); d.setFont('Body', 'bold').setFontSize(roll ? 14 : 16).text('GH₵' + cedis(p.price), x + W / 2, top, { align: 'center' });
      if (bits) { const m = Math.min((W - 14) / bits.length, .4), bw = m * bits.length, bx = x + (W - bw) / 2, by = top + 1.8, bh = y + H - 5 - by; d.setFillColor(0); for (const r of bits.matchAll(/1+/g)) d.rect(bx + r.index * m, by, r[0].length * m, bh, 'F'); d.setFont('Body', 'normal').setFontSize(7).text(code, x + W / 2, y + H - 2.2, { align: 'center' }); }
    }
    return b64(d.output('arraybuffer'));
  },
  escpos(s, W) { // plain text and simple commands that every ESC/POS printer understands
    const C = W < 70 ? 32 : 48, out = [], A = t => String(t ?? '').replace(/GH₵|₵/g, 'GHS ').replace(/[ɛƐ]/g, 'e').replace(/[ɔƆ]/g, 'o').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[–—]/g, '-').replace(/[‘’]/g, "'").replace(/[^\x20-\x7e]/g, '?');
    const cmd = (...b) => out.push(...b), put = t => { for (const ch of t) out.push(ch.charCodeAt(0)); out.push(10); };
    const wrap = (t, w) => { const r = []; let l = ''; for (let x of A(t).split(/\s+/).filter(Boolean)) { while (x.length > w) { if (l) { r.push(l); l = ''; } r.push(x.slice(0, w)); x = x.slice(w); } if ((l + ' ' + x).trim().length > w) { r.push(l); l = x; } else l = (l + ' ' + x).trim(); } if (l) r.push(l); return r; };
    const mid = t => t && wrap(t, C).forEach(put), pair = (a, b) => { b = A(b); const w = wrap(a, Math.max(8, C - b.length - 1)); w.slice(0, -1).forEach(put); const l = w[w.length - 1] || ''; put(b ? l + ' '.repeat(Math.max(1, C - l.length - b.length)) + b : l); };
    cmd(27, 64, 27, 97, 1, 27, 33, 24); wrap(Core.get('shop'), C).forEach(put); cmd(27, 33, 0); mid(Core.get('address')); mid(Core.get('phone')); if (s.tax) mid(Core.get('tin') && 'TIN ' + Core.get('tin'));
    cmd(27, 97, 0); put('-'.repeat(C)); pair(`Receipt ${s.id}`, `${niceDate(s.ts)} ${s.ts.slice(11, 16)}`); pair(`Served by ${s.staff || ''}`, ''); if (s.customer) pair(`Customer: ${s.customer}`, ''); put('-'.repeat(C));
    s.items.forEach(i => { wrap(i.name, C).forEach(put); pair(` ${i.count} ${i.unit} x ${cedis(i.price)}`, cedis(i.total)); }); put('-'.repeat(C));
    Files.receiptTail(s).forEach(([a, b]) => { const t = /^TOTAL/.test(a); if (t) cmd(27, 33, 24); pair(a.replace('GH₵', 'GHS'), b); if (t) cmd(27, 33, 0); });
    cmd(10, 27, 97, 1); mid(Core.get('footer')); cmd(10, 10, 10, 29, 86, 66, 0); return b64(new Uint8Array(out));
  }
});
