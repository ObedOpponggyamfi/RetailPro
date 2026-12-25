'use strict';
/* Mobile money: a ledger of what the app recorded, lines read from the wallet's own messages or statement, and the matching between them. */
Object.assign(Core, {
  taxSplit(tax) { let left = tax; return TAXES.map(([n, r], i) => { const v = i === TAXES.length - 1 ? left : Math.round(tax * r / TAX_RATE); left -= v; return [`${n} ${r}%`, v]; }); },

  // ---------- the app's side ----------
  momoAdd(kind, ref_id, amount, net = 'mtn', ref = '', must = false, ts = now()) {
    ref = String(ref || '').trim(); net = NETS[net] ? net : 'mtn'; const k = normRef(ref);
    if (must && !k) fail('Enter the transaction ID from the mobile money message.');
    if (k && amount > 0) { const d = DB.q("SELECT * FROM momo_tx WHERE amount>0 AND ref<>''").find(t => normRef(t.ref) === k); if (d) fail(`That transaction ID was already used: ${Core.momoWhat(d)}, ${niceDate(d.ts)}. Ask for the new message.`); }
    const id = DB.ins('momo_tx', { ts, kind, ref_id, amount, net, ref, status: 'open', user_id: Core.user.id });
    if (k) { const s = DB.q("SELECT * FROM momo_stmt WHERE status='open' AND amount=? AND ref<>''", amount).find(x => normRef(x.ref) === k); if (s) Core.momoJoin(id, s.id); }
    return id;
  },
  momoDrop(kind, ref_id) { // the entry behind it was removed
    const t = DB.one('SELECT * FROM momo_tx WHERE kind=? AND ref_id=?', kind, ref_id); if (!t) return;
    DB.run("UPDATE momo_stmt SET status='open', tx_id=NULL WHERE tx_id=?", t.id); DB.run('DELETE FROM momo_tx WHERE id=?', t.id);
  },
  momoWhat(t) {
    if (t.kind === 'sale') return `Receipt ${t.ref_id}`;
    if (t.kind === 'refund') return `Refund on receipt ${DB.val('SELECT sale_id FROM returns WHERE id=?', t.ref_id)}`;
    if (t.kind === 'debt') return `Debt paid by ${DB.val('SELECT c.name FROM customer_payments p JOIN customers c ON c.id=p.customer_id WHERE p.id=?', t.ref_id)}`;
    if (t.kind === 'supplier') return `Paid to ${DB.val('SELECT s.name FROM supplier_ledger l JOIN suppliers s ON s.id=l.supplier_id WHERE l.id=?', t.ref_id)}`;
    return `Expense: ${DB.val('SELECT category FROM expenses WHERE id=?', t.ref_id)}`;
  },
  momoList: (a, b) => DB.q('SELECT t.*, u.name staff FROM momo_tx t LEFT JOIN users u ON u.id=t.user_id WHERE t.ts BETWEEN ? AND ? ORDER BY t.ts DESC, t.id DESC', ...Core.R(a, b)),
  momoLines: (a, b) => DB.q('SELECT * FROM momo_stmt WHERE ts BETWEEN ? AND ? ORDER BY ts DESC, id DESC', a, b + ' 23:59:59'),
  momoSummary(a, b) {
    const o = Object.entries(NETS).map(([k, name]) => ({ k, name, appIn: 0, appOut: 0, stIn: 0, stOut: 0, fee: 0, n: 0 })), by = k => o.find(x => x.k === k) || o[0];
    for (const t of Core.momoList(a, b)) { const x = by(t.net); x.n++; if (t.amount > 0) x.appIn += t.amount; else x.appOut -= t.amount; }
    for (const s of Core.momoLines(a, b)) { const x = by(s.net); x.n++; x.fee += s.fee || 0; if (s.status === 'ignored') continue; if (s.amount > 0) x.stIn += s.amount; else x.stOut -= s.amount; }
    return { nets: o.filter(x => x.n) };
  },

  // ---------- matching ----------
  momoJoin(tx_id, stmt_id) { // inside a transaction
    const t = DB.one('SELECT * FROM momo_tx WHERE id=?', tx_id), s = DB.one('SELECT * FROM momo_stmt WHERE id=?', stmt_id);
    if (!t || !s || t.status === 'matched' || s.status !== 'open') fail('One of these is already matched.');
    if (t.amount !== s.amount) fail(`The amounts differ: the app has ${money(t.amount)}, the statement has ${money(s.amount)}.`);
    DB.upd('momo_tx', tx_id, { status: 'matched', net: s.net, ref: s.ref || t.ref }); DB.upd('momo_stmt', stmt_id, { status: 'matched', tx_id });
    if (t.kind === 'sale') DB.upd('sales', t.ref_id, { momo_net: s.net, momo_ref: s.ref || t.ref });
  },
  momoLink(tx_id, stmt_id) { Core.need('momo'); DB.tx(() => { Core.momoJoin(tx_id, stmt_id); Core.log('Mobile money matched', `${Core.momoWhat(DB.one('SELECT * FROM momo_tx WHERE id=?', tx_id))}, ${money(DB.val('SELECT amount FROM momo_tx WHERE id=?', tx_id))}`); }); },
  momoUnlink(tx_id) { Core.need('momo'); DB.tx(() => { DB.run("UPDATE momo_stmt SET status='open', tx_id=NULL WHERE tx_id=?", tx_id); DB.upd('momo_tx', tx_id, { status: 'open', note: null }); Core.log('Mobile money match undone', Core.momoWhat(DB.one('SELECT * FROM momo_tx WHERE id=?', tx_id))); }); },
  momoSeen(tx_id, note) { Core.need('momo'); if (!note) fail('Say how you checked it, for example "balance checked on *170#".'); DB.tx(() => { DB.upd('momo_tx', tx_id, { status: 'seen', note }); const t = DB.one('SELECT * FROM momo_tx WHERE id=?', tx_id); Core.log('Mobile money confirmed by hand', `${Core.momoWhat(t)}, ${money(t.amount)}, ${note}`); }); },
  momoEdit(tx_id, net, ref) {
    Core.need('momo');
    DB.tx(() => {
      const t = DB.one('SELECT * FROM momo_tx WHERE id=?', tx_id), k = normRef(ref);
      if (k && t.amount > 0) { const d = DB.q("SELECT * FROM momo_tx WHERE amount>0 AND ref<>'' AND id<>?", tx_id).find(x => normRef(x.ref) === k); if (d) fail(`That transaction ID is already on ${Core.momoWhat(d)}.`); }
      DB.upd('momo_tx', tx_id, { net, ref }); if (t.kind === 'sale') DB.upd('sales', t.ref_id, { momo_net: net, momo_ref: ref });
      Core.log('Mobile money entry changed', `${Core.momoWhat(t)}: ${NETS[net]}, ${ref || 'no ID'}`);
    });
    return Core.momoAuto();
  },
  momoIgnore(stmt_id, note) { Core.need('momo'); DB.tx(() => { const s = DB.one('SELECT * FROM momo_stmt WHERE id=?', stmt_id); DB.upd('momo_stmt', stmt_id, { status: 'ignored', note }); Core.log('Statement line set aside', `${money(s.amount)}, ${s.party || 'no name'}: ${note}`); }); },
  momoReopen(stmt_id) { Core.need('momo'); DB.upd('momo_stmt', stmt_id, { status: 'open', note: null }); },
  momoAuto() { // the same transaction ID and the same amount is a certain match
    return DB.tx(() => {
      let n = 0; const m = {};
      for (const t of DB.q("SELECT * FROM momo_tx WHERE status<>'matched' AND ref<>''")) m[normRef(t.ref) + '|' + t.amount] = t.id;
      for (const s of DB.q("SELECT * FROM momo_stmt WHERE status='open' AND ref<>''")) { const k = normRef(s.ref) + '|' + s.amount; if (m[k]) { Core.momoJoin(m[k], s.id); delete m[k]; n++; } }
      return n;
    });
  },
  // same network, day and amount, closest in time: likely, so a person confirms it
  momoSuggest(tx, st) {
    const c = [], secs = x => x.length > 10 ? new Date(x.replace(' ', 'T')).getTime() / 1000 : null;
    for (const t of tx) if (t.status === 'open') for (const s of st) if (s.status === 'open' && s.net === t.net && s.amount === t.amount && s.ts.slice(0, 10) === t.ts.slice(0, 10) && !(normRef(s.ref) && normRef(t.ref))) {
      const a = secs(t.ts), b = secs(s.ts); c.push({ t, s, d: a !== null && b !== null ? Math.abs(a - b) : 1e6 });
    }
    const ut = new Set(), us = new Set(); return c.sort((x, y) => x.d - y.d || x.t.id - y.t.id || x.s.id - y.s.id).filter(x => !ut.has(x.t.id) && !us.has(x.s.id) && (ut.add(x.t.id), us.add(x.s.id)));
  },
  momoHint(t) { const k = normRef(t.ref), s = k && DB.q("SELECT * FROM momo_stmt WHERE status='open' AND ref<>''").find(x => normRef(x.ref) === k); return s ? `Statement shows ${money(s.amount)}` : ''; },
  momoWaiting: () => DB.val("SELECT COUNT(*) FROM momo_tx WHERE status='open' AND ts>=?", addDays(today(), -30)),
  momoImport(lines) {
    Core.need('momo');
    return DB.tx(() => {
      let added = 0, dup = 0; const have = new Set(), raw = new Set();
      for (const s of DB.q('SELECT net, ref, amount, raw FROM momo_stmt')) { if (s.ref) have.add(s.net + normRef(s.ref) + '|' + s.amount); else raw.add(s.raw); }
      for (const l of lines) {
        const k = l.net + normRef(l.ref) + '|' + l.amount;
        if (l.ref ? have.has(k) : raw.has(l.raw)) { dup++; continue; }
        if (l.ref) have.add(k); // two identical rows without an ID in one file are two payments
        DB.ins('momo_stmt', { ts: l.ts, net: l.net, ref: l.ref || '', amount: l.amount, party: l.party || '', fee: l.fee || 0, what: l.what || '', raw: l.raw, status: 'open', user_id: Core.user.id }); added++;
      }
      const matched = Core.momoAuto(); Core.log('Mobile money lines added', `${added} added, ${matched} matched${dup ? `, ${dup} already there` : ''}`);
      return { added, dup, matched };
    });
  }
});

/* ---------- reading wallet messages and statement files ---------- */
const Momo = {
  split(text) {
    const t = text.replace(/\r/g, '').replace(/[ \t\u00a0]+/g, ' ');
    return t.split(/(?=\b(?:Payment (?:received|made) for|Payment for GH|Cash ?In received|Cash ?Out made|Your payment of|Transaction ID: ?\d+ confirmed|MTN Mobile Money: ?)|(?<!ID: ?)\b\d{10,20} Confirmed|(?<!confirmed[^a-z]{0,4}|confirmed from \d+\. ?|Money: ?)\bYou have (?:received|sent)\b)/i).map(x => x.trim()).filter(Boolean);
  },
  one(m, net0, day) {
    const x = m.replace(/\s+/g, ' ').trim(), M = '(?:GH[SC₵¢]|₵|¢)\\s*([\\d,]+(?:\\.\\d+)?)', get = re => x.match(new RegExp(re, 'i'))?.[1];
    if (/received airtime|data bundle/i.test(x)) return null; // a notice about airtime, no money moved in the wallet
    let amt, dir, what;
    const T = [[1, 'Cash in', 'cash ?in received for ' + M], [1, 'Cash in', 'deposit of ' + M + ' was made to your account'], [-1, 'Cash out', 'cash ?out made for ' + M], [-1, 'Airtime', 'you bought ' + M],
      [1, 'Received', '^payment received for ' + M], [1, 'Received', 'you have received ' + M], [-1, 'Sent', '^(?:your )?payment (?:made )?(?:for|of) ' + M], [-1, 'Sent', 'you have sent ' + M], [-1, 'Sent', 'confirmed\\.? ' + M + ' (?:sent|paid) to'], [-1, 'Sent', M + ' (?:sent|paid) to']];
    for (const [d, w, re] of T) { amt = get(re); if (amt) { dir = d; what = w; break; } }
    if (!amt) return null;
    const p = toP(amt); if (!(p > 0)) return null;
    const ref = get('(?:^|[^a-z])(?:financial )?transaction ?n? id:? ?([A-Z0-9]{6,})') || get('^([0-9]{10,20}) confirmed') || '';
    const fee = ['(?:fee charged|transaction fee|charge is: fee|fee was|you were charged|charges):? ?(?:GH[SC₵])? ?([\\d,.]*\\d)', '(?:tax charged|tax was|e-?levy charge is):? ?(?:GH[SC₵])? ?([\\d,.]*\\d)'].reduce((a, re) => a + toP(get(re) || 0), 0);
    const party = (get('transfer from: ?\\d+ ?- ?(.+?) on \\d{4}') || get((dir > 0 ? 'from' : ' to') + ' (.+?) ?\\.? ?current balance') || get('(?:from|to|for) \\+?\\d{9,15} ?- ?(.+?) on ') || get(dir > 0 ? 'from (.+?) ?(?:\\.(?!\\w)|current balance|\\(| on \\d|$)' : ' to (.+?) ?(?:\\.(?!\\w)|\\.? ?current balance|\\(| on \\d| has been|$)') || '').slice(0, 60);
    let ts = day; const d = x.match(/(\d{4}-\d\d-\d\d),?(?: at)? (\d\d:\d\d(?::\d\d)?)/), e = x.match(/(\d\d?)\/(\d\d?)\/(\d{4})(?: at)? (\d\d?):(\d\d) ?([AP]M)?/i);
    if (d) ts = `${d[1]} ${d[2].length === 5 ? d[2] + ':00' : d[2]}`; else if (e) { let H = +e[4]; if (e[6]) H = H % 12 + (/p/i.test(e[6]) ? 12 : 0); ts = `${e[3]}-${pad(e[2])}-${pad(e[1])} ${pad(H)}:${e[5]}:00`; }
    const net = /telecel cash|^\d{16} confirmed/i.test(x) ? 'telecel' : /at money|airteltigo/i.test(x) && !/to at money|from at money/i.test(x) ? 'at' : /^(payment (received|made|for)|cash ?(in|out)|your payment of)|mtn mobile ?money/i.test(x) ? 'mtn' : net0;
    return { ts, net, ref, amount: dir * p, party, fee, what, raw: x };
  },
  sms(text, net, day) { const bad = [], lines = []; for (const m of Momo.split(text)) { const l = Momo.one(m, net, day); if (l) lines.push(l); else if (/\d/.test(m)) bad.push(m); } return { lines, bad }; },

  day(v) {
    let m; const MON = 'jan feb mar apr may jun jul aug sep oct nov dec'.split(' '), t = (v.match(/(\d\d?):(\d\d)(?::(\d\d))? ?([AP]M)?/i) || []); let H = t[1] ? +t[1] : null; if (t[4]) H = H % 12 + (/p/i.test(t[4]) ? 12 : 0);
    const time = H === null ? '' : ` ${pad(H)}:${t[2]}:${t[3] || '00'}`;
    if ((m = v.match(/(\d{4})[-/](\d\d?)[-/](\d\d?)/))) return `${m[1]}-${pad(m[2])}-${pad(m[3])}${time}`;
    if ((m = v.match(/(\d\d?)[-/. ]([a-z]{3})[a-z]*[-/. ,]+(\d{4}|\d\d)/i)) && MON.includes(m[2].toLowerCase())) return `${m[3].length === 2 ? '20' + m[3] : m[3]}-${pad(MON.indexOf(m[2].toLowerCase()) + 1)}-${pad(m[1])}${time}`;
    if ((m = v.match(/(\d\d?)[-/.](\d\d?)[-/.](\d{4})/)) && +m[2] <= 12) return `${m[3]}-${pad(m[2])}-${pad(m[1])}${time}`; // day first, as written in Ghana
    return '';
  },
  file(text, net) { // a statement saved as CSV, whatever its headings are called
    const rows = Files.cells(text), H = { date: /date|time/, credit: /^(credit|paid in|money in|deposit|received|cr)\b/, debit: /^(debit|paid out|money out|withdraw|dr)\b/, amount: /^(amount|amt|value)|transaction amount/, ref: /trans\w*[ .]*(id|no|number|ref)|f_?id|financial|receipt/, fee: /^(fee|charge)/, levy: /levy|tax/, before: /bal\w* ?before|opening/, after: /bal\w* ?after|closing/, name: /from ?name|name|party|payer|sender|customer/, to: /to ?name/, type: /type|description|details/ };
    let at = -1, c = {};
    for (let i = 0; i < Math.min(rows.length, 30) && at < 0; i++) { const x = rows[i].map(v => v.trim().toLowerCase()), o = {}; for (const k in H) o[k] = x.findIndex(v => H[k].test(v)); if (o.date >= 0 && (o.amount >= 0 || o.credit >= 0)) { at = i; c = o; } }
    if (at < 0) fail('This file has no date and amount headings. Save the statement as CSV, or paste the messages instead.');
    const lines = []; let bad = 0; const n = v => { const s = String(v ?? '').replace(/GH[SC₵¢]|[₵¢, ]/gi, ''), neg = /^\(.*\)$|^-|-$/.test(s); const p = toP(s.replace(/[()-]/g, '')); return neg ? -p : p; };
    for (const r of rows.slice(at + 1)) {
      const g = k => c[k] >= 0 ? (r[c[k]] || '').trim() : ''; if (!r.some(v => v.trim())) continue;
      const ts = Momo.day(g('date')), type = g('type'); let a = c.credit >= 0 && n(g('credit')) ? Math.abs(n(g('credit'))) : c.debit >= 0 && n(g('debit')) ? -Math.abs(n(g('debit'))) : n(g('amount'));
      if (!ts || !a) { bad++; continue; }
      if (a > 0 && c.credit < 0) { if (g('before') && g('after')) { if (n(g('after')) < n(g('before'))) a = -a; } else if (/sent|paid to|cash ?out|debit|withdraw|payment to/i.test(type)) a = -a; }
      lines.push({ ts, net, ref: g('ref'), amount: a, party: (a < 0 && g('to')) || g('name'), fee: Math.abs(n(g('fee'))) + Math.abs(n(g('levy'))), what: /cash ?in|deposit/i.test(type) ? 'Cash in' : /cash ?out|withdraw/i.test(type) ? 'Cash out' : a > 0 ? 'Received' : 'Sent', raw: r.join('|') });
    }
    if (!lines.length) fail('No payments could be read from this file.');
    return { lines, bad: Array(bad).fill('') };
  }
};

/* ---------- screens ---------- */
const netOpts = () => Object.entries(NETS);
const signed = n => money(n);
const lineSub = s => `${niceDate(s.ts)}${s.ts.length > 10 ? ' ' + s.ts.slice(11, 16) : ''}, ${NETS[s.net]}${s.ref ? ', ID ' + h(s.ref) : ''}`;
const MomoViews = {
  momo: { f(c) {
    const [a, b] = period(c), m = Core.momoSummary(a, b), tx = Core.momoList(a, b), st = Core.momoLines(a, b), pairs = Core.momoSuggest(tx, st), pt = new Set(pairs.map(p => p.t.id)), ps = new Set(pairs.map(p => p.s.id));
    const miss = tx.filter(t => t.status === 'open' && !pt.has(t.id)), extra = st.filter(s => s.status === 'open' && !ps.has(s.id)), done = tx.filter(t => t.status !== 'open').length, D = m.nets.reduce((x, n) => x + n.stIn - n.stOut - n.appIn + n.appOut, 0);
    const sum = m.nets.length ? `<table><tr><th>In less out</th><th class="n">App</th><th class="n">Statement</th><th class="n">Difference</th></tr>${m.nets.map(n => `<tr><td>${n.name}</td><td class="n">${cedis(n.appIn - n.appOut)}</td><td class="n">${st.some(s => s.net === n.k) ? cedis(n.stIn - n.stOut) : '<span class="muted">none</span>'}</td><td class="n b ${n.stIn - n.stOut - n.appIn + n.appOut ? 'red' : 'green'}">${cedis(n.stIn - n.stOut - n.appIn + n.appOut)}</td></tr>`).join('')}</table>${tx.length && !miss.length && !pairs.length && !extra.length ? `<div class="notice good"><span class="b">Everything matches${D ? '' : ' to the pesewa'}</span></div>` : ''}` : '';
    const act = `<div class="btns">${btn('momoPaste', 'Paste messages')}${btn('momoFile', 'Import statement', { c: 'alt' })}</div>`;
    return { title: 'Mobile money', tools: `<button class="hb" data-a="go" data-v="momoall">All payments</button>`, body: chips('per', PCH, c.k) + sum + act +
      (!tx.length && !st.length ? empty('No mobile money in this period', 'Payments you take by mobile money appear here, ready to check against the wallet.') : '') +
      (pairs.length ? `<h2>Likely matches (${pairs.length})</h2><p class="muted small">Same network, day and amount. Check the name or time, then accept.</p><div class="list">${pairs.map(p => item('momoPair', p.t.id + '|' + p.s.id, `${h(Core.momoWhat(p.t))}, ${p.t.ts.slice(11, 16)}`, `${h(p.s.party || p.s.what || 'Statement line')}${p.s.ts.length > 10 ? ', ' + p.s.ts.slice(11, 16) : ''}${p.s.ref ? ', ID ' + h(p.s.ref) : ''}`, `<span class="b">${signed(p.t.amount)}</span>`)).join('')}</div>${pairs.length > 1 ? `<div class="btns">${btn('momoAll', `Accept all ${pairs.length}`, { c: 'alt' })}</div>` : ''}` : '') +
      (miss.length ? `<h2 class="red">Not found in the wallet (${miss.length})</h2><p class="muted small">Recorded in the app with no message to prove it. The message may not be pasted yet, or the customer showed a fake one.</p><div class="list">${miss.map(t => item('momoTx', t.id, h(Core.momoWhat(t)), `${niceDate(t.ts)} ${t.ts.slice(11, 16)}, ${NETS[t.net]}${t.ref ? ', ID ' + h(t.ref) : ', no ID'}, ${h(t.staff)}${Core.momoHint(t) ? `<br><span class="red b">${Core.momoHint(t)}</span>` : ''}`, `<span class="b">${signed(t.amount)}</span>`)).join('')}</div>` : '') +
      (extra.length ? `<h2>In the wallet, not in the app (${extra.length})</h2><p class="muted small">A sale nobody rang up, or money that is not the shop's.</p><div class="list">${extra.map(s => item('momoLine', s.id, h(s.party || 'No name'), lineSub(s), `<span class="b">${signed(s.amount)}</span>${/cash|airtime/i.test(s.what) ? `<br><span class="tag">${h(s.what)}</span>` : ''}`)).join('')}</div>` : '') +
      (done ? `<div class="kv" style="margin-top:18px"><span>Checked and matched</span><b class="green">${done} payment${done > 1 ? 's' : ''}</b></div>` : '') };
  } },
  momoall: { f(c) {
    c.k = c.k || 'week'; const [a, b] = period(c), r = Core.momoList(a, b), off = Core.momoLines(a, b).filter(s => s.status === 'ignored'), S = { open: '<span class="tag red">Not confirmed</span>', matched: '<span class="tag ok">On statement</span>', seen: '<span class="tag">Checked by hand</span>' };
    return { title: 'All payments', body: chips('per', PCH, c.k) + (r.length ? `<div class="list">${r.map(t => item('momoTx', t.id, h(Core.momoWhat(t)), `${niceDate(t.ts)} ${t.ts.slice(11, 16)}, ${NETS[t.net]}${t.ref ? ', ID ' + h(t.ref) : ''}`, `<span class="b">${signed(t.amount)}</span><br>${S[t.status]}`)).join('')}</div>` : empty('No mobile money in this period', '')) +
      (off.length ? `<h2>Set aside, not shop payments</h2><div class="list">${off.map(s => item('momoLine', s.id, h(s.party || 'No name'), `${lineSub(s)}. ${h(s.note)}`, signed(s.amount))).join('')}</div>` : '') };
  } }
};
const kvs = (a, b) => `<div class="kv"><span class="muted">${a}</span><span class="r">${b}</span></div>`;
const MomoActs = {
  momoPaste: () => App.form('Paste messages', [['text', 'Messages from the wallet', 'area', { rows: 8, ph: 'Payment received for GHS 20.00 from ...' }], ['day', 'Date of these messages', 'date', { v: App.cur.k === 'custom' ? App.cur.a : today(), half: 1, hint: 'MTN messages carry no date' }], ['net', 'Network', 'select', { opts: netOpts(), half: 1, hint: 'Used when the message does not say' }]], o => {
    if (!o.text) fail('Paste the messages first.'); if (!o.day) fail('Choose the date.');
    const r = Momo.sms(o.text, o.net, o.day); if (!r.lines.length) fail('No payment was found in this text. Copy the whole message, from its first word to the transaction ID.');
    MomoActs.preview(r); return false;
  }, { ok: 'Read messages', pre: '<p style="margin-bottom:16px">On the phone that holds the wallet, copy the mobile money messages, send them here, and paste them all together. Nothing is sent anywhere.</p>' }),
  momoFile: () => App.form('Import statement', [['net', 'Which wallet', 'select', { opts: netOpts() }]], o => { pick(t => MomoActs.preview(Momo.file(t, o.net))); return false; }, { ok: 'Choose CSV file', pre: '<p style="margin-bottom:16px">Use a statement saved as CSV, with a date and an amount column. Transaction ID, name and fee are read when they are there. If the network sent a PDF, paste the messages instead.</p>' }),
  preview(r) {
    const i = r.lines.filter(l => l.amount > 0).reduce((a, l) => a + l.amount, 0), o = r.lines.filter(l => l.amount < 0).reduce((a, l) => a - l.amount, 0);
    App.open({ title: `${r.lines.length} payment${r.lines.length > 1 ? 's' : ''} read`, body: () => `${kvs('Money in', money(i))}${kvs('Money out', money(o))}${r.bad.length ? `<div class="notice bad"><span>${r.bad.length} part${r.bad.length > 1 ? 's' : ''} could not be read as a payment and will be left out.${r.bad[0] ? ` First: “${h(r.bad[0].slice(0, 90))}”` : ''}</span></div>` : ''}<div class="list" style="margin-top:12px">${r.lines.slice(0, 200).map(l => `<div><div class="g"><div class="b">${h(l.party || 'No name')}</div><div>${lineSub(l)}${l.fee ? `, fee ${money(l.fee)}` : ''}</div></div><div class="b">${signed(l.amount)}</div></div>`).join('')}</div>`,
      foot: () => btn('submit', 'Add and match', { c: 'full' }), submit: () => { const n = Core.momoImport(r.lines), ds = r.lines.map(l => l.ts.slice(0, 10)).sort(); App.closeAll(); const c = App.cur; if (c.v === 'momo') { const [a, b] = period(c); if (ds[0] < a || ds[ds.length - 1] > b) Object.assign(c, { k: 'custom', a: ds[0], b: ds[ds.length - 1] }); } App.refresh(); App.toast(`${n.added} added, ${n.matched} matched${n.dup ? `, ${n.dup} already there` : ''}`); } });
  },
  momoPair(v) { const [t, s] = v.split('|').map(Number), T = DB.one('SELECT * FROM momo_tx WHERE id=?', t), S = DB.one('SELECT * FROM momo_stmt WHERE id=?', s); App.confirm('Same payment?', `<b>In the app</b><br>${h(Core.momoWhat(T))}, ${signed(T.amount)}, ${niceDate(T.ts)} ${T.ts.slice(11, 16)}<br><br><b>In the wallet</b><br>${h(S.party || 'No name')}, ${signed(S.amount)}, ${lineSub(S)}`, 'Yes, match them', () => { Core.momoLink(t, s); return 'Matched'; }); },
  momoAll() { const [a, b] = period(App.cur), p = Core.momoSuggest(Core.momoList(a, b), Core.momoLines(a, b)); App.confirm('Accept all likely matches?', `${p.length} payments will be marked as matched. You can undo any of them from All payments.`, 'Accept all', () => { DB.tx(() => p.forEach(x => Core.momoLink(x.t.id, x.s.id))); return `${p.length} matched`; }); },
  momoTx(v) {
    const t = DB.one('SELECT t.*, u.name staff FROM momo_tx t LEFT JOIN users u ON u.id=t.user_id WHERE t.id=?', +v), s = DB.one('SELECT * FROM momo_stmt WHERE tx_id=?', t.id);
    App.open({ title: Core.momoWhat(t), body: () => `<div class="kv big" style="border:0;margin:0;padding-top:0"><span>${t.amount > 0 ? 'Money in' : 'Money out'}</span><span>${money(Math.abs(t.amount))}</span></div>${kvs('Time', `${niceDate(t.ts)} ${t.ts.slice(11, 16)}`)}${kvs('Network', NETS[t.net])}${kvs('Transaction ID', h(t.ref || 'Not recorded'))}${kvs('Recorded by', h(t.staff))}${s ? kvs('On statement', h(s.party || 'No name')) + kvs('Statement time', s.ts.length > 10 ? `${niceDate(s.ts)} ${s.ts.slice(11, 16)}` : niceDate(s.ts)) : ''}${t.note ? kvs('Checked by hand', h(t.note)) : ''}
      ${t.kind === 'sale' ? `<div class="btns">${btn('momoOpen', 'Open the receipt', { v: t.ref_id, c: 'alt' })}</div>` : ''}${t.status === 'open' ? `<div class="btns">${btn('momoFind', 'Find it on the statement', { v: t.id })}${btn('momoSeenF', 'I checked it another way', { v: t.id, c: 'alt' })}</div>${btn('momoEditF', 'Correct network or ID', { v: t.id, c: 'alt full' })}` : btn('momoUndo', 'Undo this match', { v: t.id, c: 'danger full' })}` });
  },
  momoOpen(v) { App.closeAll(); App.go('sale', +v); },
  momoUndo(v) { Core.momoUnlink(+v); App.closeAll(); App.refresh(); App.toast('Match undone'); },
  momoSeenF: v => App.form('Confirm by hand', [['note', 'How did you check it?', 'text', { ph: 'Balance checked on *170#' }]], o => { Core.momoSeen(+v, o.note); setTimeout(() => { App.closeAll(); App.refresh(); }, 0); return 'Confirmed'; }, { ok: 'Confirm payment' }),
  momoEditF(v) { const t = DB.one('SELECT * FROM momo_tx WHERE id=?', +v); App.form('Correct network or ID', [['net', 'Network', 'select', { v: t.net, opts: netOpts() }], ['ref', 'Transaction ID', 'text', { v: t.ref }]], o => { const n = Core.momoEdit(t.id, o.net, o.ref); setTimeout(() => { App.closeAll(); App.refresh(); }, 0); return n ? 'Saved and matched' : 'Saved'; }); },
  momoFind(v) {
    const t = DB.one('SELECT * FROM momo_tx WHERE id=?', +v), r = DB.q("SELECT * FROM momo_stmt WHERE status='open' AND amount=? ORDER BY ABS(julianday(substr(ts,1,10))-julianday(?)) LIMIT 40", t.amount, t.ts.slice(0, 10));
    App.open({ title: `Lines of ${signed(t.amount)}`, body: () => r.length ? `<div class="list" style="border-top:0">${r.map(s => item('momoPair', t.id + '|' + s.id, h(s.party || 'No name'), lineSub(s), signed(s.amount))).join('')}</div>` : empty('No free line of this amount', 'Paste the messages for that day, or check the amount on the receipt.') });
  },
  momoLine(v) {
    const s = DB.one('SELECT * FROM momo_stmt WHERE id=?', +v), r = DB.q("SELECT * FROM momo_tx WHERE status<>'matched' AND amount=? ORDER BY ABS(julianday(substr(ts,1,10))-julianday(?)) LIMIT 20", s.amount, s.ts.slice(0, 10));
    App.open({ title: s.party || 'Statement line', body: () => `<div class="kv big" style="border:0;margin:0;padding-top:0"><span>${s.amount > 0 ? 'Money in' : 'Money out'}</span><span>${money(Math.abs(s.amount))}</span></div>${kvs('Date', s.ts.length > 10 ? `${niceDate(s.ts)} ${s.ts.slice(11, 16)}` : niceDate(s.ts))}${kvs('Network', NETS[s.net])}${kvs('Transaction ID', h(s.ref || 'None'))}${s.fee ? kvs('Fee', money(s.fee)) : ''}${s.note ? kvs('Set aside', h(s.note)) : ''}
      ${s.status === 'ignored' ? btn('momoBack', 'Put it back', { v: s.id, c: 'alt full' }) : `${r.length ? `<h2>App payments of this amount</h2><div class="list">${r.map(t => item('momoPair', t.id + '|' + s.id, h(Core.momoWhat(t)), `${niceDate(t.ts)} ${t.ts.slice(11, 16)}, ${NETS[t.net]}`, signed(t.amount))).join('')}</div>` : '<p class="muted" style="margin:14px 0">No unmatched payment of this amount in the app. If goods were sold, ring up the sale now and use this transaction ID.</p>'}<div class="btns">${btn('momoAside', 'Not a shop payment', { v: s.id, c: 'alt' })}</div>`}` });
  },
  momoBack(v) { Core.momoReopen(+v); App.closeAll(); App.refresh(); },
  momoAside(v) { const s = DB.one('SELECT * FROM momo_stmt WHERE id=?', +v), O = ['Cash in or out by the owner', 'Airtime or data', 'Personal money', 'Reversal', 'Other']; App.form('Not a shop payment', [['note', 'What was it?', 'select', { v: /cash/i.test(s.what) ? O[0] : /airtime/i.test(s.what) ? O[1] : O[2], opts: O.map(x => [x, x]) }]], o => { Core.momoIgnore(s.id, o.note); setTimeout(() => { App.closeAll(); App.refresh(); }, 0); return 'Set aside'; }, { ok: 'Set aside' }); }
};
