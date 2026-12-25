'use strict';
/* Screens. Each view returns HTML; buttons carry data-a (action) and data-v (value). */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const I = {
  home: 'M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-7H9v7H4a1 1 0 0 1-1-1z', sell: 'M3 4h2l2.4 11.2a1 1 0 0 0 1 .8h8.8a1 1 0 0 0 1-.8L20 8H6M9 20h.01M17 20h.01', stock: 'M21 8l-9-5-9 5v8l9 5 9-5zM3 8l9 5 9-5M12 13v8',
  chart: 'M4 20V10M10 20V4M16 20v-7M21 20H3', more: 'M4 7h16M4 12h16M4 17h16', back: 'M15 5l-7 7 7 7', x: 'M6 6l12 12M18 6L6 18', plus: 'M12 5v14M5 12h14', scan: 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 8v8M12 8v8M16 8v8',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3', next: 'M9 5l7 7-7 7', bin: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13', edit: 'M4 20l1-4L16 5l3 3L8 19z', torch: 'M8 3h8l-2 6v12h-4V9z', count: 'M8 4h8v3H8zM8 5H5v16h14V5h-3M9 14l2 2 4-5'
};
const ic = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${I[n]}"/></svg>`;
const btn = (a, t, { v = '', c = '', icon = '', dis = '' } = {}) => `<button class="btn ${c}" data-a="${a}" data-v="${h(v)}" ${dis ? 'disabled' : ''}>${icon ? ic(icon) : ''}${h(t)}</button>`;
const item = (a, v, t, s = '', right = '') => `<button data-a="${a}" data-v="${h(v)}"><div class="g"><div class="b">${t}</div>${s ? `<div>${s}</div>` : ''}</div>${right ? `<div class="r">${right}</div>` : ''}</button>`;
const empty = (t, s, b = '') => `<div class="empty"><b>${t}</b>${s}${b}</div>`;
const chips = (a, opts, on) => `<div class="chips">${opts.map(([v, t]) => `<button class="chip ${v === on ? 'on' : ''}" data-a="${a}" data-v="${h(v)}">${h(t)}</button>`).join('')}</div>`;
const label = p => h(Core.label(p));
const units = (n, u) => `${Number(n).toLocaleString('en-GB')} ${h(u).toLowerCase()}${n === 1 || /s$/i.test(u) ? '' : 's'}`;
const expTag = d => { const n = daysTo(d); return d === NOEXP ? '' : n < 0 ? '<span class="tag red">Expired</span>' : n <= 90 ? `<span class="tag ${n <= 30 ? 'red' : ''}">${n === 0 ? 'Expires today' : `Expires in ${n} day${n === 1 ? '' : 's'}`}</span>` : ''; };
const METHODS = [['cash', 'Cash'], ['momo', 'Mobile money']], METHODS3 = [...METHODS, ['bank', 'Bank']], METHODS_IN = [...METHODS, ['card', 'Card']];
const WIDE = matchMedia('(min-width: 900px) and (min-device-height: 600px)'), mouse = () => matchMedia('(pointer: fine)').matches;
const EXP = ['Rent', 'Salaries', 'Electricity', 'Water', 'Transport', 'Phone and data', 'Mobile money fees', 'Bags and packaging', 'Licences and fees', 'Repairs', 'Taxes', 'Other'];

// the mobile money boxes, shown only when mobile money is chosen
const momoF = (when = 'method') => [['net', 'Network', 'select', { opts: Object.entries(NETS), half: 1, when, v: Core.get('last_net', 'mtn') }], ['ref', 'Transaction ID', 'text', { half: 1, when }]];
const expText = e => e === NOEXP ? 'No expiry date' : `Expires ${niceDate(e)}`;

const App = {
  stack: [{ v: 'home' }], sheets: [], cart: [], locked: true,
  get cur() { return App.stack[App.stack.length - 1]; },
  toast(t) { const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(App.tt); App.tt = setTimeout(() => e.classList.remove('on'), 3200); },
  go(v, p) { App.stack.push({ v, p }); App.render(); },
  tab(v) { App.stack = v === 'home' ? [{ v }] : [{ v: 'home' }, { v }]; App.render(); },
  back() { // also called by the Android back button
    if (App.sheets.length) { App.close(); return true; }
    if (App.locked || App.stack.length < 2) return false;
    App.stack.pop(); App.render(true); return true;
  },
  render(keep) {
    const c = App.cur, V = Views[c.v], m0 = $('main'), y = keep && m0 ? (c.y || 0) : 0, panes = keep ? $$('.till .scroll').map(e => e.scrollTop) : [];
    document.body.classList.toggle('till-on', c.v === 'sell' && WIDE.matches);
    const r = V.f(c), tabs = [['home', 'Home'], ['sell', 'Sell'], ['stock', 'Stock'], ['reports', 'Reports'], ['more', 'More']].filter(t => t[0] !== 'reports' || Core.can('reports'));
    const root = (App.stack[1] || App.stack[0]).v;
    $('#app').innerHTML = `<header>${App.stack.length > 2 || (App.stack.length === 2 && !['sell', 'stock', 'reports', 'more'].includes(c.v)) ? `<button class="ib" data-a="back" aria-label="Back">${ic('back')}</button>` : ''}<h1>${h(r.title)}</h1>${r.tools || ''}${App.stack.length === 1 ? `<button class="ib" data-a="lock" aria-label="Lock">${ic('lock')}</button>` : ''}</header>
      <main>${r.body}</main>${r.foot ? `<div class="pay">${r.foot}</div>` : ''}<nav style="grid-template-columns:repeat(${tabs.length},1fr)">${tabs.map(([v, t]) => `<button data-a="tab" data-v="${v}" class="${root === v ? 'on' : ''}" ${root === v ? 'aria-current="page"' : ''}>${ic(v === 'reports' ? 'chart' : v)}${t}</button>`).join('')}</nav>`;
    const m = $('main'); m.scrollTop = y; m.onscroll = () => { c.y = m.scrollTop; };
    $$('.till .scroll').forEach((e, i) => { e.scrollTop = panes[i] || 0; });
    const added = App.added && $(`.line[data-p="${App.added}"]`); if (added) { if (WIDE.matches) added.scrollIntoView({ block: 'nearest' }); added.classList.add('new'); } App.added = null;
    App.focusTill();
  },
  // on a computer the search box stays ready, so typing or a USB scanner goes straight in
  focusTill() { if (!App.locked && !App.sheets.length && App.cur.v === 'sell' && WIDE.matches && mouse()) $('[data-i=sellq]')?.focus({ preventScroll: true }); },
  refresh() { App.render(true); },
  // ---- sheets ----
  open(s) { document.activeElement?.blur?.(); const e = document.createElement('div'); e.className = 'sheet ' + (s.cls || ''); e.setAttribute('role', 'dialog'); s.el = e; App.sheets.push(s); $('#sheets').append(e); App.paint(s); return s; },
  paint(s) { const y = $('main', s.el)?.scrollTop || 0; s.el.innerHTML = `<header><button class="ib" data-a="close" aria-label="Close">${ic('x')}</button><h1>${h(s.title)}</h1>${s.tools || ''}</header>${s.raw ? s.raw() : `<main><div class="er"></div>${s.body()}</main>${s.foot ? `<footer>${s.foot()}</footer>` : ''}`}`; if ($('main', s.el)) $('main', s.el).scrollTop = y; s.after?.(s.el); App.when(s.el); },
  when(el) { $$('[data-when]', el).forEach(e => { const k = e.dataset.when, x = $(`[name=${k}]`, el); e.hidden = !x || (k === 'method' ? x.value !== 'momo' : !(toP(x.value) > 0)); }); },
  get sheet() { return App.sheets[App.sheets.length - 1]; },
  close() { const s = App.sheets.pop(); if (s) { s.onclose?.(); s.el.remove(); App.focusTill(); } },
  closeAll() { while (App.sheets.length) App.close(); },
  error(m) { const s = App.sheet, e = s && $('.er', s.el); if (e) { e.innerHTML = `<div class="err" role="alert">${h(m)}</div>`; $('main', s.el).scrollTop = 0; } else App.toast(m); },
  // fields: [name, label, type, {v, opts, hint, half}]
  field([n, l, t = 'text', o = {}]) {
    const at = `name="${n}"`, v = o.v ?? '';
    if (t === 'html') return l;
    if (t === 'check') return `<label class="ck"><input type="checkbox" ${at} ${v ? 'checked' : ''}><span>${h(l)}</span></label>`;
    if (t === 'combo') {
      const os = [...o.opts]; if (v && !os.includes(v)) os.unshift(v);
      return `<label class="f"><span>${h(l)}</span><select ${at} data-i="combo"><option value="">Choose</option>${os.map(x => `<option ${x === v ? 'selected' : ''}>${h(x)}</option>`).join('')}<option value="__other">Other (type it)</option></select><input name="${n}__o" aria-label="${h(l)}, other" placeholder="Type it here" autocomplete="off" hidden style="margin-top:8px"></label>`;
    }
    const inp = t === 'select' ? `<select ${at}>${o.opts.map(([a, b]) => `<option value="${h(a)}" ${String(a) === String(v) ? 'selected' : ''}>${h(b)}</option>`).join('')}</select>`
      : t === 'area' ? `<textarea ${at} rows="${o.rows || 2}" placeholder="${h(o.ph || '')}">${h(v)}</textarea>`
        : `<input ${at} value="${h(t === 'money' && v !== '' ? (v / 100).toFixed(2) : v)}" type="${{ money: 'text', int: 'text', month: 'month', date: 'date', pin: 'password', tel: 'tel' }[t] || 'text'}" ${t === 'money' ? 'inputmode="decimal"' : t === 'int' || t === 'pin' ? 'inputmode="numeric"' : ''} ${t === 'pin' ? 'maxlength="6"' : ''} autocomplete="off" ${o.list ? `list="dl_${n}"` : ''} placeholder="${h(o.ph || '')}">${o.list ? `<datalist id="dl_${n}">${o.list.map(x => `<option value="${h(x)}">`).join('')}</datalist>` : ''}`;
    return `<label class="f" ${o.when ? `data-when="${o.when}" hidden` : ''}><span>${h(l)}</span>${inp}${o.hint ? `<small>${h(o.hint)}</small>` : ''}</label>`;
  },
  fields(fs) { let o = '', two = false; for (const f of fs) { const half = f[3]?.half; if (half && !two) { o += '<div class="two">'; two = true; } if (!half && two) { o += '</div>'; two = false; } o += App.field(f); } return o + (two ? '</div>' : ''); },
  read(el, fs) {
    const o = {};
    for (const [n, l, t = 'text'] of fs) {
      if (t === 'html') continue; const i = $(`[name="${n}"]`, el); if (!i) continue; const v = i.type === 'checkbox' ? i.checked : i.value === '__other' ? $(`[name="${n}__o"]`, el).value.trim() : i.value.trim();
      if (t === 'money') { if (v !== '' && !/^\d[\d, ]*(\.\d{0,2})?$/.test(v)) fail(`${l}: enter an amount such as 12.50.`); o[n] = v === '' ? null : toP(v); }
      else if (t === 'int') { if (v !== '' && !/^\d+$/.test(v)) fail(`${l}: enter a whole number.`); o[n] = v === '' ? null : parseInt(v, 10); }
      else o[n] = v;
    }
    return o;
  },
  form(title, fs, save, { ok = 'Save', pre = '', extra = '', tools } = {}) {
    return App.open({ title, tools, body: () => pre + App.fields(typeof fs === 'function' ? fs() : fs) + (typeof extra === 'function' ? extra() : extra), foot: () => btn('submit', ok, { c: 'full' }), submit: async s => { const r = await save(App.read(s.el, typeof fs === 'function' ? fs() : fs), s); if (r !== false) { const i = App.sheets.indexOf(s); if (i >= 0) { App.sheets.splice(i, 1); s.el.remove(); } if (r) App.toast(r); if (!App.locked) App.refresh(); } } });
  },
  confirm: (t, m, ok, f, danger) => App.open({ title: t, body: () => `<p>${m}</p>`, foot: () => btn('submit', ok, { c: 'full ' + (danger ? 'danger' : '') }), submit: async s => { const r = await f(); const i = App.sheets.indexOf(s); if (i >= 0) { App.sheets.splice(i, 1); s.el.remove(); } if (r) App.toast(r); App.refresh(); } }),
  onSaved(ok) { if (ok && App.saving) { App.saving(); } App.toast(ok ? 'File saved' : 'File not saved'); App.saving = null; },
  saveCart() { try { localStorage.cart = JSON.stringify(App.cart); } catch (e) { } },
  add(p, mode) {
    const l = App.cart.find(x => x.product_id === p.id && x.mode === mode);
    if (l) l.count++; else App.cart.push({ product_id: p.id, mode, count: 1 });
    const need = App.cart.filter(x => x.product_id === p.id).reduce((a, x) => a + x.count * (x.mode === 'pack' ? p.pack_size : 1), 0);
    if (need > p.sellable) { if (l) l.count--; else App.cart.pop(); App.toast(p.stock > p.sellable && !p.sellable ? `${Core.label(p)}: all stock has expired` : `Only ${p.sellable} of ${Core.label(p)} in stock`); return false; }
    App.added = p.id; App.saveCart(); return true;
  },
  scanMode: p => p.mode || 'unit', // a carton barcode sells the carton
  unknown(code) { // offer to add it on the spot
    if (!Core.can('stock')) return App.toast('This barcode is not in your products');
    App.closeAll(); App.confirm('New barcode', `<b>${h(code)}</b> is not in your products yet.`, 'Add this product', () => { setTimeout(() => A.editProduct('', code), 0); });
  },
  scanned(code) { // from a USB or Bluetooth scanner
    const p = Core.byBarcode(code); if (!p) return App.unknown(Core.gs1(code).code);
    const v = App.cur.v; if (v === 'stocktake') return A.countItem(p.id); if (v === 'stock' || v === 'product') return App.go('product', p.id);
    if (!Core.can('sell') || !App.add(p, App.scanMode(p))) return;
    App.beep(); App.toast(`Added ${Core.label(p)}`); if (v !== 'sell') App.tab('sell'); else { App.cur.q = ''; App.render(true); }
  },
  async print(sale) {
    const W = +Core.get('paper', '80');
    if (Core.get('bt') && NB.btPrint) { App.toast('Printing'); return NB.btPrint(Core.get('bt'), Files.escpos(sale, W)); }
    if (window.WEB && mouse()) Files.printSlip(Files.slip(sale), W); else NB.printPdf(`Receipt ${sale.id}`, await Files.receipt(sale, W));
  },
  onPrinted(ok, m) { App.toast(ok ? 'Receipt printed' : `Could not print: ${m}`); }, // called by Android
  onBt() { if (App.sheet?.printer) App.sheet.printer(); },
  cartInfo() { const L = App.cart.map(l => { const p = Core.product(l.product_id); return p && p.active ? { ...l, p, price: Core.linePrice(p, l.mode) } : null; }).filter(Boolean); return { L, total: L.reduce((a, l) => a + l.price * l.count, 0) }; },

  // ---- camera ----
  FORMATS: ['EAN13', 'EAN8', 'UPCA', 'UPCE', 'Code128', 'Code39', 'ITF', 'DataMatrix', 'QRCode'],
  async decode(img) { const r = (await ZXingWASM.readBarcodes(img, { formats: App.FORMATS, maxNumberOfSymbols: 1, textMode: 'Plain' }))[0]; return r?.isValid && r.text ? r.text : ''; },
  // Phones have several back cameras and the browser often hands over the wide one, which cannot focus up close and has no light.
  // The main lens carries the lowest number ("camera2 0, facing back") and is the one with the torch.
  cam: {
    async open(s, id) {
      s.stream?.getTracks().forEach(t => t.stop()); s.track = null; s.on = false;
      const st = await navigator.mediaDevices.getUserMedia({ video: { ...(id ? { deviceId: { exact: id } } : { facingMode: 'environment' }), width: { ideal: 1920 }, height: { ideal: 1080 } } });
      if (!s.live) { st.getTracks().forEach(t => t.stop()); return; }
      s.stream = st; s.track = st.getVideoTracks()[0]; const v = $('video', s.el); v.srcObject = st; await v.play();
      for (let i = 0; i < 6 && s.live; i++) { s.caps = s.track?.getCapabilities?.() || {}; if (s.caps.torch) break; await new Promise(f => setTimeout(f, 120)); } // reported a moment after opening
      await App.cam.tune(s);
    },
    async list() { const num = d => +(d.label.match(/camera2?\s*(\d+)/i)?.[1] ?? 99); return (await navigator.mediaDevices.enumerateDevices()).filter(d => d.kind === 'videoinput' && !/front/i.test(d.label)).sort((a, b) => num(a) - num(b)); },
    async tune(s, extra = {}) {
      const c = s.caps || {}, o = {}, z = c.zoom;
      if (c.focusMode?.includes('continuous')) o.focusMode = 'continuous';
      if (z && z.max >= 1.6 && z.min <= 1.6) o.zoom = 1.6; // lets you hold the pack far enough away to focus
      if (c.torch) o.torch = !!s.on;
      Object.assign(o, extra); if (Object.keys(o).length) await s.track.applyConstraints({ advanced: [o] }).catch(e => { if (o.torch) return s.track.applyConstraints({ advanced: [{ torch: true }] }); });
    },
    async start(s) {
      await App.cam.open(s); if (!s.live) return;
      s.cams = await App.cam.list(); const cur = () => s.track?.getSettings().deviceId;
      let saved = ''; try { saved = localStorage.cam || ''; } catch (e) { }
      const known = s.cams.find(d => d.label && d.label === saved);
      if (known) { if (cur() !== known.deviceId) await App.cam.open(s, known.deviceId); return; }
      for (const d of s.cams) { if (cur() !== d.deviceId) await App.cam.open(s, d.deviceId).catch(() => { }); if (!s.live) return; if (s.caps?.torch) return App.cam.keep(s); }
      if (s.cams[0] && (!s.track || cur() !== s.cams[0].deviceId)) await App.cam.open(s, s.cams[0].deviceId);
      App.cam.keep(s);
    },
    keep(s) { try { localStorage.cam = s.cams.find(d => d.deviceId === s.track.getSettings().deviceId)?.label || ''; } catch (e) { } }
  },
  async scan(onCode, keep) {
    let last = '', lastAt = 0, n = 0;
    const s = { title: 'Scan barcode', cls: 'cam', live: true, tools: `<button class="ib" data-a="torch" aria-label="Light">${ic('torch')}</button>`,
      raw: () => `<video playsinline muted autoplay data-a="focus"></video><div class="aim"></div><p>Hold the code in the frame, about a hand's length away. Tap the picture to focus.</p><div class="camb">${btn('camPhoto', 'Take photo')}${btn('camType', 'Type code')}${btn('camSwitch', 'Switch camera')}</div>`,
      onclose: () => { s.live = false; s.stream?.getTracks().forEach(t => t.stop()); },
      hit: code => { App.beep(); if (!keep) { const i = App.sheets.indexOf(s); if (i >= 0) App.sheets.splice(i, 1); s.onclose(); s.el.remove(); } onCode(code); } };
    App.open(s);
    try {
      await load('vendor/zxing.js'); ZXingWASM.prepareZXingModule({ overrides: { locateFile: f => 'vendor/' + f } });
      s.starting = true; try { await App.cam.start(s); } finally { s.starting = false; }
      const v = $('video', s.el), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
      while (s.live) {
        const w = v.videoWidth, k = v.videoHeight;
        if (w && s.track && !s.paused) {
          const part = n++ % 3 === 2 ? 1 : .45; c.width = w; c.height = Math.round(k * part); g.drawImage(v, 0, k * (1 - part) / 2, w, k * part, 0, 0, c.width, c.height);
          const code = await App.decode(g.getImageData(0, 0, c.width, c.height));
          if (s.live && !s.paused && code && (code !== last || Date.now() - lastAt > 2000)) { last = code; lastAt = Date.now(); s.hit(code); }
        }
        await new Promise(f => setTimeout(f, 80));
      }
    } catch (e) { if (s.live) App.toast(e.name === 'NotAllowedError' ? 'Allow the camera in Android settings, or type the code' : 'Live scanning could not start. Use Take photo or Type code'); }
  },
  async photo(file) { // read a code from a still picture, at a few sizes and crops
    await load('vendor/zxing.js'); ZXingWASM.prepareZXingModule({ overrides: { locateFile: f => 'vendor/' + f } });
    const b = await createImageBitmap(file), c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true });
    for (const [part, max] of [[1, 2000], [.6, 2000], [1, 1100], [.35, 1600]]) {
      const w = b.width * part, k = b.height * part, z = Math.min(1, max / Math.max(w, k)); c.width = Math.round(w * z); c.height = Math.round(k * z);
      g.drawImage(b, (b.width - w) / 2, (b.height - k) / 2, w, k, 0, 0, c.width, c.height);
      const code = await App.decode(g.getImageData(0, 0, c.width, c.height)); if (code) return code;
    }
    return '';
  },
  beep() { try { const a = App.ac = App.ac || new AudioContext(), o = a.createOscillator(), g = a.createGain(); g.gain.value = .15; o.frequency.value = 1200; o.connect(g).connect(a.destination); o.start(); o.stop(a.currentTime + .08); } catch (e) { } },

  // ---- start ----
  start() {
    try { Core.init(); } catch (e) { $('#app').innerHTML = `<div class="wizard"><h1>The database could not be opened</h1><p>${h(e.message)}</p></div>`; return; }
    try { App.cart = JSON.parse(localStorage.cart || '[]'); } catch (e) { }
    if (!DB.val('SELECT COUNT(*) FROM users')) return App.welcome();
    App.lock();
  },
  welcome() {
    App.locked = true;
    $('#app').innerHTML = `<div class="wizard"><h1>Set up your shop</h1><p>These details appear on receipts and reports. You can change them later.</p><div class="er"></div>${App.fields(App.W)}${btn('setup', 'Create shop', { c: 'full' })}<div style="height:12px"></div>${btn('restoreFile', 'Restore from a backup', { c: 'alt full' })}</div>`;
  },
  W: [['shop', 'Shop name'], ['phone', 'Phone', 'tel', { half: 1 }], ['address', 'Location', 'text', { half: 1 }], ['name', 'Your name (owner)'], ['pin', 'Choose a PIN', 'pin', { half: 1, hint: '4 to 6 digits' }], ['pin2', 'Repeat the PIN', 'pin', { half: 1 }]],
  lock() {
    App.locked = true; Core.user = null; App.closeAll(); App.pin = ''; document.body.classList.remove('till-on');
    const us = DB.q("SELECT id, name FROM users WHERE active=1 ORDER BY CASE role WHEN 'owner' THEN 0 WHEN 'manager' THEN 1 ELSE 2 END, name");
    if (!us.some(u => u.id === App.uid)) App.uid = us[0].id;
    $('#app').innerHTML = `<div class="lock"><h1>${h(Core.get('shop'))}</h1>${chips('who', us.map(u => [String(u.id), u.name]), String(App.uid))}<div class="dots" aria-hidden="true"></div><div class="pin" role="alert"></div>
      <div class="pad">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => `<button data-a="key" data-v="${n}">${n}</button>`).join('')}<button class="t" data-a="key" data-v="del">Delete</button><button data-a="key" data-v="0">0</button><button class="t go" data-a="key" data-v="ok">Sign in</button></div><button data-a="forgot" style="margin:16px auto 0;padding:12px;color:#C6CEE0">Forgot the owner PIN?</button></div>`; App.dots();
  },
  dots(m = '') { $('.dots').innerHTML = Array.from({ length: Math.max(4, App.pin.length) }, (_, i) => `<i class="${i < App.pin.length ? 'on' : ''}"></i>`).join(''); $('.pin').textContent = m; },
  enter() {
    App.locked = false; App.stack = [{ v: 'home' }]; App.render();
    const n = `auto-${today()}.json`;
    setTimeout(() => { try { if (!JSON.parse(NB.backupList()).includes(n)) chk(NB.backupWrite(n, Core.dump())); } catch (e) { App.toast('Automatic copy failed: ' + e.message); } }, 800);
  }
};

const period = c => { const t = today(), m = t.slice(0, 7); c.k = c.k || 'today'; if (c.k === 'custom') return [c.a, c.b]; const lm = addDays(m + '-01', -1); return { today: [t, t], week: [addDays(t, -6), t], month: [m + '-01', t], last: [lm.slice(0, 7) + '-01', lm] }[c.k]; };
const PCH = [['today', 'Today'], ['week', '7 days'], ['month', 'This month'], ['last', 'Last month'], ['custom', 'Choose dates']];
const prow = (p, a = 'product') => { const low = p.sellable <= p.min_stock; return item(a, p.id, label(p), `${p.stock ? units(p.sellable, p.unit) + (p.stock > p.sellable ? `, <span class="red">${p.stock - p.sellable} expired</span>` : '') : '<span class="red">Out of stock</span>'}${low && p.sellable ? ' <span class="tag">Low</span>' : ''} ${p.next_expiry && daysTo(p.next_expiry) >= 0 ? expTag(p.next_expiry) : ''}`, `<span class="b">${money(p.price)}</span>${p.pack_price ? `<br><span class="muted small">${h(p.pack)} ${money(p.pack_price)}</span>` : ''}`); };
const mine = () => Core.can('*') ? '' : ` AND s.user_id=${Core.user.id}`;

const basketLines = L => L.map((l, i) => `<div class="line" data-p="${l.product_id}"><div class="row"><div class="g b">${label(l.p)}</div><div class="b">${money(l.price * l.count)}</div></div><div class="row"><div class="g">${l.p.pack_size > 1 ? `<div class="seg"><button data-a="mode" data-v="${i}|unit" class="${l.mode === 'unit' ? 'on' : ''}">${h(l.p.unit)}</button><button data-a="mode" data-v="${i}|pack" class="${l.mode === 'pack' ? 'on' : ''}">${h(l.p.pack)} of ${l.p.pack_size}</button></div>` : `<span class="muted">${money(l.price)} each</span>`}</div><div class="step"><button data-a="dec" data-v="${i}" aria-label="One less">−</button><input inputmode="numeric" data-i="count" data-v="${i}" value="${l.count}" aria-label="Quantity"><button data-a="inc" data-v="${i}" aria-label="One more">+</button></div></div></div>`).join('');
const tiles = list => `<div class="tiles">${list.map(p => `<button class="tile" data-a="addCart" data-v="${p.id}"><span>${label(p)}</span><b>${money(p.price)}</b></button>`).join('')}</div>`;

const Views = {
  home: { f() {
    const own = Core.can('*'), s = Core.summary(today(), today()), ps = Core.products(), low = ps.filter(p => p.sellable <= p.min_stock && (p.min_stock > 0 || p.stock > 0)), sh = Core.shelf();
    const exp = sh[0].n, my = own ? s : DB.one('SELECT COUNT(*) n, COALESCE(SUM(total),0) sales, COALESCE(SUM(cash),0) cash, COALESCE(SUM(momo),0) momo, COALESCE(SUM(card),0) card, COALESCE(SUM(credit),0) credit FROM sales s WHERE ts>=? ' + mine(), today());
    const lb = Core.get('last_backup'), bd = lb ? -daysTo(lb) : null, notes = [], mw = Core.can('momo') ? Core.momoWaiting() : 0;
    if (mw) notes.push(['', 'momoHome', '', `${mw} mobile money payment${mw > 1 ? 's' : ''} not confirmed`, 'Check them against the wallet']);
    if (exp && Core.can('stock')) notes.push(['bad', 'stockf', 'expired', `${exp} expired item${exp > 1 ? 's' : ''} still on the shelf`, 'Remove and record them']);
    if (low.length) notes.push(['', 'stockf', 'low', `${low.length} product${low.length > 1 ? 's' : ''} low or out of stock`, 'See what to reorder']);
    if (own && ps.length && (bd === null || bd >= 7)) notes.push(['', 'backup', '', bd === null ? `No backup saved outside this ${window.WEB ? 'browser' : 'phone'}` : `Last backup was ${bd} days ago`, window.WEB ? 'Clearing the browser data would erase your records' : 'A lost phone means lost records']);
    const from = addDays(today(), -6), by = own ? Object.fromEntries(DB.q('SELECT substr(ts,1,10) d, SUM(total) t FROM sales WHERE ts>=? GROUP BY d', from).map(r => [r.d, r.t])) : {}, wk = own ? Array.from({ length: 7 }, (_, i) => { const d = addDays(from, i); return [d, by[d] || 0]; }) : [], mx = Math.max(1, ...wk.map(x => x[1])), wt = wk.reduce((a, x) => a + x[1], 0);
    const top = own ? DB.q('SELECT i.product_id id, SUM(i.qty) q, SUM(i.net) t FROM sale_items i JOIN sales s ON s.id=i.sale_id WHERE s.ts>=? GROUP BY i.product_id ORDER BY t DESC LIMIT 5', today()).map(r => ({ ...r, p: Core.product(r.id) })) : [];
    return { title: Core.get('shop'), body: `<section class="takings"><div class="muted">${own ? 'Sales today' : 'Your sales today'}</div><div class="n">${money(my.sales)}</div><dl class="${my.card ? 'four' : ''}">${own ? `<div><dt>Gross profit</dt><dd>${money(s.gross)}</dd></div>` : `<div><dt>Receipts</dt><dd>${my.n}</dd></div>`}<div><dt>Cash</dt><dd>${money(my.cash)}</dd></div><div><dt>Mobile money</dt><dd>${money(my.momo)}</dd></div>${my.card ? `<div><dt>Card</dt><dd>${money(my.card)}</dd></div>` : ''}</dl>${wt ? `<div class="wk" role="img" aria-label="Sales in the last 7 days, ${money(wt)} in all">${wk.map(([d, v], i) => `<div class="${i === 6 ? 'on' : ''}"><i style="height:${Math.round(v / mx * 50)}px"></i>${i === 6 ? 'Today' : new Date(d + 'T00:00').toLocaleDateString('en-GB', { weekday: 'short' })}</div>`).join('')}</div>` : ''}</section>
      ${!ps.length && Core.can('stock') ? empty('Add your first product', 'Scan its barcode, or type its name and price.', `${btn('scanStock', 'Scan a barcode', { icon: 'scan' })}${btn('editProduct', 'Type it in', { c: 'alt' })}${own ? btn('import', 'Import from Excel', { c: 'alt' }) : ''}`) : `<div class="search" style="margin:16px 0 0"><button class="fake" data-a="sellSearch">Search a product to sell</button>${btn('homeScan', '', { icon: 'scan' }).replace('<button', '<button aria-label="Scan barcode to sell"')}</div><div class="btns">${btn('tab', 'New sale', { v: 'sell', icon: 'sell' })}${Core.can('stock') ? btn('receive', 'Receive stock', { c: 'alt', icon: 'stock' }) : ''}</div>`}
      ${notes.map(n => `<button class="notice ${n[0]}" data-a="${n[1]}" data-v="${n[2]}"><span class="g" style="flex:1"><span class="b">${n[3]}</span><br><span class="small">${n[4]}</span></span>${ic('next')}</button>`).join('')}
      ${top.length ? `<h2>Selling best today</h2><div class="list">${top.map(x => item('product', x.id, label(x.p), `${units(x.q, x.p.unit)} sold, ${units(x.p.sellable, x.p.unit)} left`, `<span class="b">${money(x.t)}</span>`)).join('')}</div>` : ''}` };
  } },

  sell: { f(c) {
    const { L, total } = App.cartInfo(), held = Core.held().length; c.q = c.q || '';
    const n = L.reduce((a, l) => a + l.count, 0), count = `${n} item${n > 1 ? 's' : ''} in the basket`;
    const tools = `${held ? `<button class="hb" data-a="held">On hold (${held})</button>` : ''}${L.length ? `<button class="ib" data-a="clearCart" aria-label="Empty the basket">${ic('bin')}</button>` : ''}`;
    const search = `<div class="search"><input type="search" data-i="sellq" value="${h(c.q)}" placeholder="Product name or barcode" aria-label="Search products" autocomplete="off">${btn('scanSell', '', { icon: 'scan' }).replace('<button', '<button aria-label="Scan barcode with the camera"')}</div>`;
    if (WIDE.matches) return { title: 'Till', tools, body: `<div class="till"><section>${search}<div id="res" class="scroll">${Views.sell.res(c, L)}</div></section>
      <section class="basket" aria-label="Basket"><div class="scroll">${L.length ? basketLines(L) : empty('The basket is empty', 'Scan a barcode, search, or tap a product.')}</div>
      <div class="kv big"><span>Total<br><span class="muted small">${n ? count : ''}</span></span><span>${money(total)}</span></div>
      <div class="btns">${btn('hold', 'Hold', { c: 'alt', dis: !L.length })}${btn('checkout', 'Take payment', { c: 'pay2', dis: !L.length })}</div>
      ${mouse() ? '<p class="muted small keys"><kbd>F2</kbd> search <kbd>F4</kbd> hold <kbd>F8</kbd> on hold <kbd>F9</kbd> pay</p>' : ''}</section></div>` };
    return { title: 'New sale', tools, body: `${search}<div id="res">${Views.sell.res(c, L)}</div>`,
      foot: L.length ? btn('checkout', `Take payment ${money(total)}`, { c: 'full' }) + `<div class="muted small" style="text-align:center;margin-top:4px">${count}</div>` : '' };
  }, res(c, L) {
    if (c.q.trim()) { const r = Core.search(c.q); return r.length ? `<div class="list">${r.map(p => prow(p, 'addCart')).join('')}</div>` : empty('No match', `No product is called “${h(c.q)}”.`, Core.can('stock') ? btn('editProduct', 'Add product', { c: 'alt' }) : ''); }
    const wide = WIDE.matches, q = Core.quick(wide ? 24 : 8), grid = q.length ? `<h2>Tap to add</h2>${tiles(q)}` : '';
    if (wide) return grid || empty('Nothing to sell yet', 'Add stock first.');
    if (L.length) return basketLines(L) + `<div class="btns">${btn('hold', 'Hold this sale', { c: 'alt' })}</div>` + grid;
    return grid || empty('The basket is empty', 'Search for a product or scan its barcode to start.');
  } },

  stock: { f(c) {
    c.f = c.f || 'all'; c.q = c.q || ''; const st = Core.can('stock');
    const cats = DB.q("SELECT DISTINCT category x FROM products WHERE active=1 AND category<>'' ORDER BY 1").map(r => r.x), S = (n, opts, v, l) => `<select data-i="${n}" aria-label="${l}">${opts.map(([a, b]) => `<option value="${h(a)}" ${a === v ? 'selected' : ''}>${h(b)}</option>`).join('')}</select>`;
    return { title: 'Stock', tools: st ? `<button class="ib" data-a="go" data-v="stocktake" aria-label="Count stock">${ic('count')}</button><button class="ib" data-a="editProduct" aria-label="Add product">${ic('plus')}</button>` : '', body: `<div class="search"><input type="search" data-i="stockq" value="${h(c.q)}" placeholder="Name, brand or barcode" aria-label="Search stock" autocomplete="off">${btn('scanStock', '', { icon: 'scan' }).replace('<button', '<button aria-label="Scan barcode"')}</div>
      ${chips('sf', [['all', 'All'], ['low', 'Low'], ['out', 'Out'], ['expiring', 'Expiring'], ['expired', 'Expired'], ['off', 'Hidden']], c.f)}${cats.length > 1 ? `<div style="margin-bottom:12px">${S('scat', [['', 'All categories'], ...cats.map(x => [x, x])], c.cat || '', 'Category')}</div>` : ''}<div id="res">${Views.stock.res(c)}</div>` };
  }, res(c) {
    if (c.f === 'off') { const r = Core.products('p.active=0'); return r.length ? `<div class="list">${r.map(p => prow(p)).join('')}</div>` : empty('Nothing is hidden', 'Products you stop selling go here.'); }
    let r = c.q.trim() ? Core.search(c.q) : Core.products(); if (c.cat) r = r.filter(p => p.category === c.cat);
    if (c.f === 'expiring' || c.f === 'expired') {
      const ids = new Set(r.map(p => p.id)), lim = addDays(today(), 91), bs = Core.liveBatches().filter(b => ids.has(b.product_id) && (c.f === 'expired' ? b.expiry < today() : b.expiry >= today() && b.expiry < lim));
      return bs.length ? `<div class="list">${bs.map(b => item('product', b.product_id, label(b), niceDate(b.expiry), `<span class="b">${units(b.qty, b.unit)}</span><br>${expTag(b.expiry)}`)).join('')}</div>` : empty(c.f === 'expired' ? 'No expired stock' : 'Nothing expires in the next 3 months', '');
    }
    if (c.f === 'low') r = r.filter(p => p.sellable <= p.min_stock && (p.min_stock > 0 || p.stock > 0)); if (c.f === 'out') r = r.filter(p => p.sellable <= 0);
    if (r.length) return `<div class="list">${r.slice(0, 300).map(p => prow(p)).join('')}</div>${r.length > 300 ? '<p class="muted" style="padding:12px 0">Showing the first 300. Search to find the rest.</p>' : ''}`;
    return c.q || c.cat || c.f !== 'all' ? empty('Nothing here', 'No product matches.', c.q && Core.can('stock') ? btn('editProduct', 'Add product', { c: 'alt' }) : '') : empty('No products yet', Core.can('stock') ? 'Scan a barcode or type the name to add one.' : '', Core.can('stock') ? btn('editProduct', 'Add product') : '');
  } },
  stocktake: { f(c) {
    c.q = c.q || ''; const r = DB.q('SELECT c.*, p.name, p.size, p.unit, u.name staff FROM counts c JOIN products p ON p.id=c.product_id LEFT JOIN users u ON u.id=c.user_id WHERE c.ts>=? ORDER BY c.id DESC', today()), done = new Set(r.map(x => x.product_id)).size, all = DB.val('SELECT COUNT(*) FROM products WHERE active=1');
    return { title: 'Count stock', body: `<p class="muted" style="margin-bottom:12px">Scan or search an item, then enter how many you find. The stock is corrected at once.</p><div class="search"><input type="search" data-i="countq" value="${h(c.q)}" placeholder="Name, brand or barcode" aria-label="Search products to count" autocomplete="off">${btn('scanCount', '', { icon: 'scan' }).replace('<button', '<button aria-label="Scan barcode to count"')}</div><div id="res">${Views.stocktake.res(c)}</div>
      <h2>Counted today</h2>${r.length ? `<p class="muted small">${done} of ${all} products</p><div class="list">${r.map(x => item('countItem', x.product_id, label(x), `${x.ts.slice(11, 16)}, ${h(x.staff)}. Expected ${x.expected}, found ${x.counted}`, x.counted === x.expected ? '<span class="tag ok">Matches</span>' : `<span class="b red">${x.counted > x.expected ? '+' : '-'}${Math.abs(x.counted - x.expected)}</span>`)).join('')}</div>` : '<p class="muted">Nothing counted yet today.</p>'}` };
  }, res(c) { return c.q.trim() ? `<div class="list">${Core.search(c.q).map(p => prow(p, 'countItem')).join('') || '<div class="muted">No product matches.</div>'}</div>` : ''; } },

  product: { f(c) {
    const p = Core.product(c.p), bs = Core.batches(p.id), own = Core.can('*'), st = Core.can('stock');
    const mv = DB.q('SELECT m.*, b.batch_no, u.name staff FROM movements m JOIN batches b ON b.id=m.batch_id LEFT JOIN users u ON u.id=m.user_id WHERE m.product_id=? ORDER BY m.id DESC LIMIT 40', p.id);
    const cost = bs.length ? bs[bs.length - 1].cost : null;
    return { title: Core.label(p), tools: st ? `<button class="ib" data-a="editProduct" data-v="${p.id}" aria-label="Edit">${ic('edit')}</button>` : '', body: `${p.active ? '' : '<div class="notice">This product is hidden from sale</div>'}<div class="kv big" style="border:0;margin:0;padding-top:0"><span>In stock</span><span>${units(p.sellable, p.unit)}</span></div>${p.stock > p.sellable ? `<div class="kv red"><span>Expired</span><b>${units(p.stock - p.sellable, p.unit)}</b></div>` : ''}
      <div class="kv"><span>Price per ${h(p.unit.toLowerCase())}</span><b>${money(p.price)}</b></div>${own && cost !== null && p.price ? `<div class="kv"><span>Cost and margin</span><span class="${cost > p.price ? 'red b' : ''}">${money(cost)}, ${Math.round((p.price - cost) / p.price * 100)}%</span></div>` : ''}${p.pack_size > 1 ? `<div class="kv"><span>${h(p.pack)} of ${p.pack_size}</span><b>${money(Core.linePrice(p, 'pack'))}</b></div>` : ''}<div class="kv"><span>Reorder at</span><b>${units(p.min_stock, p.unit)}</b></div>${p.barcode ? `<div class="kv"><span>Barcode</span><span>${h(p.barcode)}</span></div>` : ''}${p.brand || p.category ? `<div class="kv"><span class="muted">${h([p.brand, p.category].filter(Boolean).join(', '))}</span></div>` : ''}
      ${st ? `<div class="btns">${btn('receive', 'Receive stock', { v: p.id })}${bs.length ? btn('countItem', 'Count', { v: p.id, c: 'alt' }) : btn('opening', 'Opening stock', { v: p.id, c: 'alt' })}${btn('labels', 'Price labels', { v: p.id, c: 'alt' })}</div>` : ''}
      <h2>On the shelf, by delivery</h2>${bs.length ? `<div class="list">${bs.map(b => { const t = [b.expiry === NOEXP ? `Added ${niceDate(b.created)}` : `Expires ${niceDate(b.expiry)}`, own ? `Cost ${money(b.cost)} each` : '', `<span class="b">${b.qty}</span><br>${expTag(b.expiry)}`]; return st ? item('adjust', b.id, ...t) : `<div><div class="g"><div class="b">${t[0]}</div><div>${t[1]}</div></div><div class="r">${t[2]}</div></div>`; }).join('')}</div>${st ? '<p class="muted small" style="margin-top:8px">Tap one to remove damaged, expired or returned goods.</p>' : ''}` : '<p class="muted">No stock recorded.</p>'}
      ${mv.length ? `<h2>History</h2><div class="list">${mv.map(m => `<div><div class="g"><div>${MOVE[m.type]}</div><div>${niceDate(m.ts)} ${m.ts.slice(11, 16)}, ${h(m.staff)}${m.note ? '. ' + h(m.note) : ''}</div></div><div class="b ${m.qty > 0 ? 'green' : ''}">${m.qty > 0 ? '+' : ''}${m.qty}</div></div>`).join('')}</div>` : ''}` };
  } },

  more: { f() {
    const own = Core.can('*'), L = [...(Core.can('momo') ? [['momo', 'Mobile money', 'Check payments against the wallet']] : []), ['sales', 'Sales and returns', own ? 'Receipts, refunds' : 'Your receipts'], ['customers', 'Customers', 'Credit accounts and payments'], ...(Core.can('stock') ? [['stocktake', 'Count stock', 'Scan, count and correct']] : []), ...(Core.can('suppliers') ? [['purchases', 'Purchases', 'Stock received and invoices'], ['suppliers', 'Suppliers', 'Balances and payments']] : []), ...(own ? [['expenses', 'Expenses', 'Rent, salaries, transport'], ['closeday', 'Close the day', 'Check cash and mobile money'], ['staff', 'Staff', 'PINs and roles'], ['settings', 'Settings', 'Receipts, printer, VAT, discounts, import'], ['backup', 'Backup', 'Save or restore all records'], ['auditlog', 'Activity log', 'Who did what, and when']] : [])];
    return { title: 'More', body: `<div class="list" style="border-top:0">${L.map(l => item('go', l[0], l[1], l[2], ic('next'))).join('')}</div><p class="muted small" style="margin:18px 0">Signed in as ${h(Core.user.name)}, ${ROLES[Core.user.role].name.toLowerCase()}</p>${btn('lock', 'Lock', { c: 'alt full', icon: 'lock' })}` };
  } },
  sales: { f(c) {
    const [a, b] = period(c), r = DB.q(`SELECT s.*, c.name customer, u.name staff, (SELECT SUM(amount) FROM returns r WHERE r.sale_id=s.id) refunded FROM sales s LEFT JOIN customers c ON c.id=s.customer_id LEFT JOIN users u ON u.id=s.user_id WHERE ts BETWEEN ? AND ? ${mine()} ORDER BY s.id DESC LIMIT 400`, ...Core.R(a, b));
    return { title: 'Sales', body: chips('per', PCH, c.k) + (r.length ? `<div class="list">${r.map(s => item('sale', s.id, `Receipt ${s.id}`, `${niceDate(s.ts)} ${s.ts.slice(11, 16)}, ${h(s.staff)}${s.customer ? ', ' + h(s.customer) : ''}`, `<span class="b">${money(s.total)}</span>${s.credit ? '<br><span class="tag">Credit</span>' : ''}${s.refunded ? '<br><span class="tag red">Refunded</span>' : ''}`)).join('')}</div>` : empty('No sales in this period', '')) };
  } },
  sale: { f(c) {
    const s = Core.sale(c.p), kv = (a, b, k = '') => `<div class="kv ${k}"><span>${a}</span><span>${b}</span></div>`;
    return { title: `Receipt ${s.id}`, body: `<p class="muted">${niceDate(s.ts)} ${s.ts.slice(11, 16)}, served by ${h(s.staff)}</p><div class="list" style="margin-top:12px">${s.items.map(i => `<div><div class="g"><div class="b">${h(i.name)}</div><div>${i.count} ${h(i.unit)} at ${money(i.price)}${i.returned ? `. ${i.returned} returned` : ''}</div></div><div>${money(i.total)}</div></div>`).join('')}</div>
      ${s.discount ? kv('Discount', money(-s.discount)) : ''}${kv('Total', money(s.total), 'big')}${s.cash ? kv('Cash', money(s.cash)) : ''}${s.momo ? kv((NETS[s.momo_net] || 'Mobile money') + (s.momo_ref ? `<br><span class="muted small">ID ${h(s.momo_ref)}</span>` : ''), money(s.momo)) : ''}${s.card ? kv('Card' + (s.card_ref ? ` (approval ${h(s.card_ref)})` : ''), money(s.card)) : ''}${s.credit ? kv(`On credit, ${h(s.customer)}`, money(s.credit)) : ''}${s.refunded ? kv('Refunded', money(-s.refunded), 'red') : ''}${s.tax ? kv('VAT and levies included', money(s.tax), 'muted') : ''}
      <div class="btns">${btn('rShare', 'Share PDF', { v: s.id })}${btn('rText', 'Send as text', { v: s.id, c: 'alt' })}${btn('rPrint', 'Print', { v: s.id, c: 'alt' })}</div>${Core.can('return') && s.items.some(i => i.returned < i.qty) ? btn('refund', 'Return items', { v: s.id, c: 'danger full' }) : ''}` };
  } },
  customers: { f() { const r = Core.customers(); return { title: 'Customers', tools: `<button class="ib" data-a="editCustomer" aria-label="Add customer">${ic('plus')}</button>`, body: r.length ? `<div class="list" style="border-top:0">${r.map(x => item('go', 'customer|' + x.id, h(x.name), h(x.phone), x.balance ? `<span class="b amber">Owes ${money(x.balance)}</span>` : '')).join('')}</div>` : empty('No customers yet', 'Add the people who buy on credit or want their purchases on record.', btn('editCustomer', 'Add customer')) }; } },
  customer: { f(c) {
    const x = Core.customer(c.p), r = DB.q("SELECT ts, 'Sale '||id t, credit a, id sid FROM sales WHERE customer_id=? UNION ALL SELECT ts, 'Payment', -amount, NULL FROM customer_payments WHERE customer_id=? UNION ALL SELECT r.ts, 'Refund to account', -r.amount, NULL FROM returns r JOIN sales s ON s.id=r.sale_id WHERE s.customer_id=? AND r.method='credit' ORDER BY ts DESC LIMIT 200", x.id, x.id, x.id);
    return { title: x.name, tools: Core.can('credit') ? `<button class="ib" data-a="editCustomer" data-v="${x.id}" aria-label="Edit">${ic('edit')}</button>` : '', body: `<div class="kv big" style="border:0;margin:0;padding-top:0"><span>Owes</span><span>${money(x.balance)}</span></div><div class="kv"><span>Credit limit</span><span>${x.credit_limit ? money(x.credit_limit) : 'No credit allowed'}</span></div>${x.phone ? `<div class="kv"><span>Phone</span><a href="tel:${h(x.phone)}">${h(x.phone)}</a></div>` : ''}${x.balance > 0 ? `<div class="btns">${btn('payCustomer', 'Record payment', { v: x.id })}</div>` : ''}<h2>Account</h2>${r.length ? `<div class="list">${r.map(l => l.sid ? item('sale', l.sid, l.t, niceDate(l.ts), l.a ? money(l.a) : 'Paid') : `<div><div class="g"><div>${l.t}</div><div>${niceDate(l.ts)}</div></div><div class="green">${money(l.a)}</div></div>`).join('')}</div>` : '<p class="muted">No purchases yet.</p>'}` };
  } },
  suppliers: { f() { const r = Core.suppliers(); return { title: 'Suppliers', tools: `<button class="ib" data-a="editSupplier" aria-label="Add supplier">${ic('plus')}</button>`, body: r.length ? `<div class="list" style="border-top:0">${r.map(x => item('go', 'supplier|' + x.id, h(x.name), h(x.phone), x.balance ? `<span class="b amber">You owe ${money(x.balance)}</span>` : '')).join('')}</div>` : empty('No suppliers yet', 'Add the wholesalers and distributors you buy from.', btn('editSupplier', 'Add supplier')) }; } },
  supplier: { f(c) {
    const x = Core.supplier(c.p), r = DB.q('SELECT * FROM supplier_ledger WHERE supplier_id=? ORDER BY id DESC LIMIT 200', x.id), T = { purchase: 'Purchase', payment: 'Payment', return: 'Stock returned' };
    return { title: x.name, tools: `<button class="ib" data-a="editSupplier" data-v="${x.id}" aria-label="Edit">${ic('edit')}</button>`, body: `<div class="kv big" style="border:0;margin:0;padding-top:0"><span>${x.balance < 0 ? 'They owe you' : 'You owe'}</span><span>${money(Math.abs(x.balance))}</span></div>${x.phone ? `<div class="kv"><span>Phone</span><a href="tel:${h(x.phone)}">${h(x.phone)}</a></div>` : ''}<div class="btns">${x.balance > 0 ? btn('paySupplier', 'Record payment', { v: x.id }) : ''}${btn('receive', 'Receive stock', { c: 'alt' })}</div><h2>Account</h2>${r.length ? `<div class="list">${r.map(l => l.purchase_id ? item('go', 'purchase|' + l.purchase_id, T[l.type] + ' ' + l.purchase_id, niceDate(l.ts), money(l.amount)) : `<div><div class="g"><div>${T[l.type]}</div><div>${niceDate(l.ts)}</div></div><div>${money(l.amount)}</div></div>`).join('')}</div>` : '<p class="muted">Nothing recorded yet.</p>'}` };
  } },
  purchases: { f() { const r = DB.q('SELECT p.*, s.name supplier FROM purchases p JOIN suppliers s ON s.id=p.supplier_id ORDER BY p.id DESC LIMIT 200'); return { title: 'Purchases', tools: `<button class="ib" data-a="receive" aria-label="Receive stock">${ic('plus')}</button>`, body: r.length ? `<div class="list" style="border-top:0">${r.map(p => item('go', 'purchase|' + p.id, h(p.supplier), `${niceDate(p.ts)}${p.invoice ? ', invoice ' + h(p.invoice) : ''}`, `<span class="b">${money(p.total)}</span>${p.cancelled ? '<br><span class="tag red">Cancelled</span>' : ''}`)).join('')}</div>` : empty('No purchases yet', 'Record deliveries here and stock goes up at the right cost.', btn('receive', 'Receive stock')) }; } },
  purchase: { f(c) {
    const p = DB.one('SELECT p.*, s.name supplier FROM purchases p JOIN suppliers s ON s.id=p.supplier_id WHERE p.id=?', c.p), r = DB.q("SELECT b.*, p.name, p.size, p.unit, m.qty FROM batches b JOIN products p ON p.id=b.product_id JOIN movements m ON m.batch_id=b.id AND m.type='purchase' WHERE b.purchase_id=?", p.id);
    return { title: `Purchase ${p.id}`, body: `${p.cancelled ? '<div class="notice bad">Cancelled</div>' : ''}<p class="muted">${h(p.supplier)}, ${niceDate(p.ts)}${p.invoice ? ', invoice ' + h(p.invoice) : ''}</p><div class="list" style="margin-top:12px">${r.map(b => `<div><div class="g"><div class="b">${label(b)}</div><div>${units(b.qty, b.unit)}${b.expiry === NOEXP ? '' : ', expires ' + niceDate(b.expiry)}</div></div><div>${money(b.cost * b.qty)}</div></div>`).join('')}</div><div class="kv big"><span>Total</span><span>${money(p.total)}</span></div>${Core.can('*') && !p.cancelled ? `<div class="btns">${btn('cancelPurchase', 'Cancel this purchase', { v: p.id, c: 'danger' })}</div>` : ''}` };
  } },
  expenses: { f(c) {
    c.k = c.k || 'month'; const [a, b] = period(c), r = DB.q('SELECT * FROM expenses WHERE ts BETWEEN ? AND ? ORDER BY ts DESC', ...Core.R(a, b));
    return { title: 'Expenses', tools: `<button class="ib" data-a="addExpense" aria-label="Add expense">${ic('plus')}</button>`, body: chips('per', PCH, c.k) + (r.length ? `<div class="kv big" style="border:0;margin:0"><span>Total</span><span>${money(r.reduce((x, e) => x + e.amount, 0))}</span></div><div class="list">${r.map(e => item('expense', e.id, h(e.category), `${niceDate(e.ts)}, ${METHODS3.find(m => m[0] === e.method)[1].toLowerCase()}${e.note ? '. ' + h(e.note) : ''}`, money(e.amount))).join('')}</div>` : empty('No expenses in this period', '', btn('addExpense', 'Add expense'))) };
  } },
  closeday: { f() {
    const c = Core.till(today(), 'cash'), m = Core.till(today(), 'momo'), x = Core.till(today(), 'card'), d = DB.one('SELECT * FROM closings WHERE day=?', today());
    const cd = ['sales', 'debts', 'refunds'].some(k => x[k]), R = (t, k, s = 1) => c[k] || m[k] || x[k] ? [[t, s * c[k], s * m[k], s * x[k]]] : [];
    const rows = [['Sales', c.sales, m.sales, x.sales], ...R('Debts paid', 'debts'), ...R('Refunds', 'refunds', -1), ...R('Expenses', 'expenses', -1), ...R('Suppliers', 'suppliers', -1), ['Change today', c.net, m.net, x.net]];
    const row = (r, i) => `<tr class="${i === rows.length - 1 ? 's' : ''}"><td>${r[0]}</td>${r.slice(1, cd ? 4 : 3).map(v => `<td class="n">${cedis(v)}</td>`).join('')}</tr>`;
    const off = d && (d.cash !== d.exp_cash || d.momo !== d.exp_momo || (d.card || 0) !== (d.exp_card || 0));
    return { title: 'Close the day', body: `<table class="${cd ? 'tight' : ''}"><tr><th>${niceDate(today())}</th><th class="n">Cash</th><th class="n">${cd ? 'MoMo' : 'Mobile money'}</th>${cd ? '<th class="n">Card</th>' : ''}</tr>${rows.map(row).join('')}</table>${d ? `<div class="notice ${off ? 'bad' : ''}"><span>Closed at ${d.ts.slice(11, 16)}. Cash ${diff(d.cash - d.exp_cash)}, mobile money ${diff(d.momo - d.exp_momo)}${d.card || d.exp_card ? `, card ${diff(d.card - d.exp_card)}` : ''}.</span></div>` : ''}<div class="btns">${btn('closeDay', d ? 'Count again' : 'Count and close')}</div>` };
  } },
  staff: { f() { const r = DB.q('SELECT * FROM users ORDER BY active DESC, name'); return { title: 'Staff', tools: `<button class="ib" data-a="editUser" aria-label="Add staff">${ic('plus')}</button>`, body: `<div class="list" style="border-top:0">${r.map(u => item('editUser', u.id, h(u.name), ROLES[u.role].name, u.active ? '' : '<span class="tag">Off</span>')).join('')}</div><p class="muted small" style="margin-top:14px">Sales assistants can sell and record debt payments. Managers can also handle stock, suppliers, returns and mobile money checks. Only owners see profit, expenses and staff.</p>` }; } },
  settings: { f() { const bt = Core.get('bt_name'); return { title: 'Settings', body: `<div class="list" style="border-top:0">${item('shop', '', 'Shop details', h([Core.get('shop'), Core.get('phone')].filter(Boolean).join(', ')), ic('next'))}${item('momoSet', '', 'Mobile money numbers', h(Object.keys(NETS).filter(k => Core.get('no_' + k)).map(k => NETS[k]).join(', ')) || 'Shown at the till for customers to pay', ic('next'))}${item('printer', '', 'Receipt printer', `${Core.get('paper', '80')} mm paper${bt ? ', ' + h(bt) : ''}${Core.get('autoprint') === '1' ? ', prints after each sale' : ''}`, ic('next'))}${item('vatSet', '', 'VAT', Core.get('vat') === '1' ? `On, ${TAX_RATE}% included in prices` : 'Off', ic('next'))}${item('discount', '', 'Staff discount limit', `${Core.get('max_discount', '0')}% of a sale`, ic('next'))}${item('labels', '', 'Price labels', 'Print barcodes and prices', ic('next'))}${item('import', '', 'Import products', 'From Excel or Google Sheets', ic('next'))}${item('recovery', '', 'New recovery code', 'Resets a forgotten owner PIN', ic('next'))}</div><p class="muted small" style="margin-top:18px">RetailPro Ghana 1.0.0. Works without internet.</p>` }; } },
  backup: { f() { const a = JSON.parse(NB.backupList()), lb = Core.get('last_backup'); return { title: 'Backup', body: `<p>All records are stored ${window.WEB ? 'only in this browser, and clearing its data erases them' : 'on this phone'}. Save a copy to Google Drive, a computer or a memory card at least once a week.</p><div class="kv" style="margin-top:12px"><span>Last saved copy</span><b>${lb ? niceDate(lb) : 'Never'}</b></div><div class="btns">${btn('backupSave', 'Save a backup')}${btn('backupShare', 'Send to another app', { c: 'alt' })}</div><p class="muted small">The file holds customer and sales records. Keep it private.</p><h2>Restore</h2><p class="muted">Replaces everything in the app with the records in the backup.</p><div class="btns">${btn('restoreFile', 'Choose a backup file', { c: 'alt' })}</div>${a.length ? `<h2>Daily copies on this ${window.WEB ? 'device' : 'phone'}</h2><div class="list">${a.map(n => item('restoreAuto', n, niceDate(n.slice(5, 15)), 'Made at the first sign-in of the day', 'Restore')).join('')}</div>` : ''}` }; } },
  auditlog: { f(c) { c.n = c.n || 150; const r = DB.q('SELECT a.*, u.name FROM audit a LEFT JOIN users u ON u.id=a.user_id ORDER BY a.id DESC LIMIT ?', c.n); return { title: 'Activity log', body: `<div class="list" style="border-top:0">${r.map(a => `<div><div class="g"><div class="b">${h(a.action)}</div>${a.detail ? `<div>${h(a.detail)}</div>` : ''}<div class="small muted">${niceDate(a.ts)} ${a.ts.slice(11, 16)}, ${h(a.name || 'Not signed in')}</div></div></div>`).join('')}</div>${r.length === c.n ? btn('moreLog', 'Show older', { c: 'alt full' }) : ''}` }; } },
  reports: { f() { return { title: 'Reports', body: `<div class="list" style="border-top:0">${Object.entries(Core.reports).filter(([k, r]) => (!r.owner || Core.can('*')) && (!r.perm || Core.can(r.perm)) && (k !== 'vat' || Core.get('vat') === '1')).map(([k, r]) => item('go', 'report|' + k, r.name, '', ic('next'))).join('')}</div>` }; } },
  report: { f(c) {
    const d = Core.reports[c.p]; c.k = c.k || (c.p === 'vat' || c.p === 'profit' ? 'month' : 'week'); const [a, b] = d.range ? period(c) : [], r = c.r = d.f(a, b); c.title = d.name; c.sub = d.range ? (a === b ? niceDate(a) : `${niceDate(a)} to ${niceDate(b)}`) : `As at ${niceDate(today())}`;
    const t = sums(r), num = i => 'mip'.includes(r.cols[i][1]) ? 'n' : r.cols[i][1] === 'd' ? 'd' : '', mx = r.chart && Math.max(...r.chart.map(x => x[1]));
    return { title: d.name, body: `${d.range ? chips('per', PCH, c.k) : ''}<p class="muted small" style="margin-bottom:12px">${c.sub}${r.cols.some(x => x[1] === 'm') ? ', in GH₵' : ''}</p>${r.rows.length ? `${r.chart && r.chart.length > 1 ? `<div class="bars" aria-hidden="true">${r.chart.map(x => `<i style="height:${x[1] / mx * 100}%"></i>`).join('')}</div>` : ''}<div class="tbl"><table class="${r.cols.length > 5 ? 'tight' : ''}"><tr>${r.cols.map((x, i) => `<th class="${num(i)}">${x[0]}</th>`).join('')}</tr>${r.rows.map((w, k) => `<tr class="${(r.strong || []).includes(k) ? 's' : ''}">${w.map((v, i) => `<td class="${num(i)}">${h(cell(v, r.cols[i][1]))}</td>`).join('')}</tr>`).join('')}${t ? `<tr class="s">${t.map((v, i) => `<td class="${num(i)}">${i ? h(cell(v, r.cols[i][1])) : v}</td>`).join('')}</tr>` : ''}</table></div>${r.note ? `<p class="muted small" style="margin-top:10px">${r.note}</p>` : ''}<div class="btns">${btn('repPdf', 'Share PDF')}${btn('repXls', 'Share Excel', { c: 'alt' })}${c.p === 'reorder' ? btn('repOrder', 'Send as order', { c: 'alt' }) : btn('repPrint', 'Print', { c: 'alt' })}</div>` : empty('Nothing to report', d.range ? 'Try another period.' : '')}` };
  } }
};
const diff = n => n === 0 ? 'matches' : n < 0 ? `short by ${money(-n)}` : `over by ${money(n)}`;
const fname = (t, x) => `${t} ${today()}.${x}`.replace(/[^\w .-]/g, '');

const A = {
  back: () => App.back(), close: () => App.close(), tab: v => App.tab(v), lock: () => App.lock(),
  go: v => { const [n, p] = v.split('|'); App.go(n, p === undefined ? undefined : /^\d+$/.test(p) ? +p : p); },
  submit: () => App.sheet.submit(App.sheet),
  who(v) { App.uid = +v; App.lock(); },
  async key(v) { if (App.busy) return; if (v === 'del') App.pin = App.pin.slice(0, -1); else if (v !== 'ok') { if (App.pin.length < 6) App.pin += v; } else { App.busy = true; try { await Core.login(App.uid, App.pin); App.enter(); } catch (e) { App.pin = ''; App.dots(e.message); } finally { App.busy = false; } return; } App.dots(); },
  async setup() {
    const o = App.read($('.wizard'), App.W);
    try {
      if (!o.shop) fail('Enter the shop name.'); if (o.pin !== o.pin2) fail('The two PINs are different.');
      const id = await Core.saveUser(0, { name: o.name, role: 'owner', pin: o.pin, active: true });
      ['shop', 'phone', 'address'].forEach(k => Core.set(k, o[k])); Core.set('footer', 'Thank you. Please come again.');
      await Core.login(id, o.pin); await A.code(() => App.enter());
    } catch (e) { $('.wizard .er').innerHTML = `<div class="err" role="alert">${h(e.message)}</div>`; $('.wizard').scrollTop = 0; }
  },
  async code(done) {
    const c = Core.rnd(4) + '-' + Core.rnd(4) + '-' + Core.rnd(4), salt = Core.rnd(16); Core.set('rec_salt', salt); Core.set('rec_hash', await Core.hash(c, salt)); Core.log('New recovery code');
    App.open({ title: 'Recovery code', body: () => `<p>Write this down and keep it somewhere safe, away from the phone. It is the only way to reset a forgotten owner PIN.</p><div class="code">${c}</div>`, foot: () => btn('submit', 'I have written it down', { c: 'full' }), submit: () => App.close(), onclose: () => done && done() });
  },
  recovery: () => App.confirm('New recovery code', 'The old code will stop working.', 'Make a new code', async () => { setTimeout(() => A.code(), 0); }),
  forgot: () => App.form('Reset owner PIN', [['code', 'Recovery code', 'text', { ph: 'XXXX-XXXX-XXXX' }], ['pin', 'New PIN', 'pin', { hint: '4 to 6 digits' }]], async o => {
    if (Date.now() < Core.until) fail('Too many wrong tries. Wait a minute.');
    if (await Core.hash(o.code.toUpperCase().replace(/[^A-Z0-9]/g, '').replace(/(.{4})(?=.)/g, '$1-'), Core.get('rec_salt')) !== Core.get('rec_hash')) { if (++Core.tries >= 5) { Core.tries = 0; Core.until = Date.now() + 60000; } fail('That recovery code is not right.'); }
    const u = DB.one("SELECT * FROM users WHERE role='owner' AND active=1 ORDER BY id LIMIT 1"); Core.user = u;
    try { await Core.saveUser(u.id, { ...u, pin: o.pin, active: true }); } finally { Core.user = null; }
    App.uid = u.id; setTimeout(() => App.lock(), 0); return `PIN changed for ${u.name}`;
  }, { ok: 'Reset PIN' }),

  // selling
  sellSearch() { App.tab('sell'); $('[data-i=sellq]').focus(); }, homeScan() { App.tab('sell'); return A.scanSell(); },
  addCart(v) { const p = Core.product(+v); if (App.add(p, 'unit')) { const searched = !!App.cur.q; App.cur.q = ''; App.render(!searched); } },
  hold() { A.fix(); if (!App.cart.length) return; Core.hold(App.cart); App.cart = []; App.saveCart(); App.render(); App.toast('Sale put on hold'); },
  held() {
    const name = x => { const p = Core.product(x.lines[0].product_id); return `${p ? Core.label(p) : 'Removed product'}${x.lines.length > 1 ? ` and ${x.lines.length - 1} more` : ''}`; };
    App.open({ title: 'Sales on hold', body: () => Core.held().length ? `<div class="list">${Core.held().reverse().map(x => `<div class="wrap"><div class="g" style="flex-basis:100%"><div class="b">${h(name(x))}</div><div>Held ${x.ts.slice(0, 10) === today() ? '' : niceDate(x.ts) + ', '}${x.ts.slice(11, 16)} by ${h(x.by)}</div></div>${btn('resume', 'Resume', { v: x.id })}${btn('dropHeld', 'Delete', { v: x.id, c: 'danger' })}</div>`).join('')}</div>` : empty('Nothing on hold', '') });
  },
  resume(v) { A.fix(); if (App.cart.length) Core.hold(App.cart); App.cart = Core.unhold(+v); App.saveCart(); App.closeAll(); App.tab('sell'); },
  dropHeld: v => App.confirm('Delete this held sale?', 'Nothing has been sold, so stock does not change.', 'Delete', () => { Core.unhold(+v, true); const s = App.sheets[App.sheets.length - 2]; if (s) App.paint(s); App.refresh(); }, true),
  clearCart: () => App.confirm('Empty the basket?', 'All items will be taken off this sale.', 'Empty basket', () => { App.cart = []; App.saveCart(); }, true),
  fix() { const { L } = App.cartInfo(); App.cart = L.map(({ product_id, mode, count }) => ({ product_id, mode, count })); },
  setCount(i, n, mode) { A.fix(); const l = App.cart[i], old = { ...l }; if (!l) return; if (mode) l.mode = mode; l.count = n; if (n < 1) App.cart.splice(i, 1); else { const p = Core.product(l.product_id), need = App.cart.filter(x => x.product_id === p.id).reduce((a, x) => a + x.count * (x.mode === 'pack' ? p.pack_size : 1), 0); if (need > p.sellable) { Object.assign(l, old); App.toast(`Only ${units(p.sellable, p.unit)} in stock`); } else if (mode) { const d = App.cart.findIndex((x, k) => k !== i && x.product_id === l.product_id && x.mode === mode); if (d >= 0) { App.cart[d].count += l.count; App.cart.splice(i, 1); } } } App.saveCart(); App.refresh(); },
  inc: v => A.setCount(+v, App.cartInfo().L[v].count + 1), dec: v => A.setCount(+v, App.cartInfo().L[v].count - 1), mode: v => { const [i, m] = v.split('|'); if (App.cartInfo().L[i].mode !== m) A.setCount(+i, 1, m); },
  scanSell: () => App.scan(code => { const p = Core.byBarcode(code); if (!p) return App.unknown(Core.gs1(code).code); if (App.add(p, App.scanMode(p))) { App.toast(`Added ${Core.label(p)}`); if (App.cur.v === 'sell') App.render(); } }, true),
  checkout() {
    A.fix(); const { L, total } = App.cartInfo(); if (!L.length) return App.refresh(); const cs = Core.customers();
    const fs = [['s', '<div id="due"></div>', 'html'], ['cash', 'Cash received', 'money'], ['q', '<div class="chips" id="quick"></div>', 'html'], ['momo', 'Mobile money', 'money', { half: 1 }], ['card', 'Card', 'money', { half: 1 }],
      ...momoF('momo').map(f => f[0] === 'ref' ? [f[0], f[1], f[2], { ...f[3], hint: Core.get('need_ref') === '1' ? 'Needed, from the message' : 'From the message' }] : f), ['mn', '<div id="momonum"></div>', 'html'],
      ['h2', '<h2>Optional</h2>', 'html'], ['customer_id', 'Customer', 'select', { opts: [['', 'Walk-in'], ...cs.map(c => [c.id, c.name + (c.balance ? `, owes ${money(c.balance)}` : '')])] }], ['discount', 'Discount', 'money', { half: 1 }], ['card_ref', 'Card approval code', 'text', { half: 1, hint: 'Never the card number' }]];
    const s = App.form('Take payment', fs, o => {
      const id = Core.sell({ lines: App.cart, discount: o.discount || 0, cash: o.cash || 0, momo: o.momo || 0, card: o.card || 0, customer_id: +o.customer_id || null, momo_net: o.net, momo_ref: o.ref, card_ref: o.card ? o.card_ref : '' });
      if (o.momo) Core.set('last_net', o.net);
      App.cart = []; App.saveCart();
      const sale = Core.sale(id); App.stack = [{ v: 'home' }, { v: 'sell' }];
      setTimeout(() => {
        App.open({ done: true, title: 'Sale complete', body: () => `<div class="empty" style="color:var(--ink)">${sale.change ? `Give change<div style="font-size:44px;font-weight:600">${money(sale.change)}</div>` : `<div style="font-size:44px;font-weight:600">${money(sale.total)}</div>`}<span class="muted">Receipt ${id}${sale.credit ? `, ${money(sale.credit)} on credit` : ''}</span></div><div class="btns">${btn('rShare', 'Share PDF', { v: id, c: 'alt' })}${btn('rText', 'Send as text', { v: id, c: 'alt' })}${btn('rPrint', 'Print', { v: id, c: 'alt' })}</div>`, foot: () => btn('close', 'Next sale', { c: 'full' }) });
        document.activeElement?.blur();
        if (Core.get('autoprint') === '1') App.print(sale).catch(e => App.toast(e.message));
      }, 0);
    }, { ok: 'Complete sale' });
    s.pay = true; s.total = total;
    const g = n => toP($(`[name=${n}]`, s.el).value);
    s.due = () => {
      const t = total - g('discount'), paid = g('cash') + g('momo') + g('card'), d = paid - t, rest = t - g('momo') - g('card');
      $('#due', s.el).innerHTML = `<div class="kv big" style="border:0;margin:0;padding-top:0"><span>To pay</span><span>${money(t)}</span></div>${paid || d >= 0 ? `<div class="kv b ${d < 0 ? 'amber' : 'green'}"><span>${d < 0 ? 'Still unpaid (credit)' : 'Change'}</span><span>${money(Math.abs(d))}</span></div>` : ''}`;
      const chip = (v, t) => `<button class="chip" data-a="exact" data-v="${v}">${t}</button>`;
      $('#quick', s.el).innerHTML = chip('cash', 'Exact cash') + Core.tenders(rest).map(v => chip(v, money(v).replace('.00', ''))).join('') + chip('momo', 'All mobile money') + chip('card', 'All card');
      const no = Core.get('no_' + $('[name=net]', s.el).value); $('#momonum', s.el).innerHTML = g('momo') && no ? `<div class="notice" style="margin:0 0 14px"><span>Customer pays to <b>${h(no)}</b></span></div>` : ''; App.when(s.el);
    };
    s.el.addEventListener('input', s.due); s.el.addEventListener('change', s.due); s.due();
    if (mouse()) $('[name=cash]', s.el).focus();
  },
  exact(v) {
    const s = App.sheet, g = n => $(`[name=${n}]`, s.el), t = s.total - toP(g('discount').value), put = (n, p) => { g(n).value = p > 0 ? (p / 100).toFixed(2) : ''; };
    if (v === 'momo' || v === 'card') { put('cash', 0); put('momo', 0); put('card', 0); put(v, t); }
    else put('cash', v === 'cash' ? t - toP(g('momo').value) - toP(g('card').value) : +v);
    s.due();
  },
  async rShare(v) { chk(NB.shareFile(`Receipt ${v}.pdf`, await Files.receipt(Core.sale(+v)))); }, rText: v => NB.shareText(Files.receiptText(Core.sale(+v))), rPrint: v => App.print(Core.sale(+v)),
  sale: v => App.go('sale', +v),
  refund(v) {
    const s = Core.sale(+v), it = s.items.filter(i => i.returned < i.qty);
    App.form('Return items', [...it.flatMap(i => [['q' + i.id, `${i.name}: how many ${DB.val('SELECT unit FROM products WHERE id=?', i.product_id).toLowerCase()}s?`, 'int', { hint: `Up to ${i.qty - i.returned}` }], ['r' + i.id, 'Good enough to sell again', 'check']]), ['method', 'Refund by', 'select', { v: s.card ? 'card' : s.momo && !s.cash ? 'momo' : 'cash', opts: [...(s.card ? METHODS_IN : METHODS), ...(s.customer_id ? [['credit', 'Take off what the customer owes']] : [])] }], ...momoF(), ['reason', 'Reason']], o => {
      if (!o.reason) fail('Enter the reason.');
      return `Refund ${money(Core.refund(s.id, it.map(i => ({ sale_item_id: i.id, qty: o['q' + i.id] || 0, restock: o['r' + i.id] })), o.method, o.reason, o.net, o.ref))}`;
    }, { ok: 'Refund' });
  },

  // stock
  sf(v) { App.cur.f = v; App.render(); }, stockf(v) { App.stack = [{ v: 'home' }, { v: 'stock', f: v }]; App.render(); }, product: v => App.go('product', +v),
  scanStock: () => App.scan(c => { const p = Core.byBarcode(c); if (p) App.go('product', p.id); else if (Core.can('stock')) A.editProduct('', Core.gs1(c).code); else App.toast('This barcode is not in your products'); }),
  scanCount: () => App.scan(c => { const p = Core.byBarcode(c); if (p) A.countItem(p.id); else App.unknown(Core.gs1(c).code); }),
  countItem(v) {
    const p = Core.product(+v), two = p.pack_size > 1; if (!Core.batches(p.id, true).length) return A.opening(p.id);
    App.form('Count', [...(two ? [['packs', `Full ${p.pack.toLowerCase()}s of ${p.pack_size}`, 'int', { half: 1 }]] : []), ['n', two ? `Loose ${p.unit.toLowerCase()}s` : `How many ${p.unit.toLowerCase()}s?`, 'int', { half: two }], ['note', 'Note']], o => {
      if (o.n === null && (o.packs ?? null) === null) fail('Enter what you found, 0 if none.');
      const d = Core.countStock(p.id, (o.packs || 0) * p.pack_size + (o.n || 0), o.note); App.cur.q = ''; return d ? `${Core.label(p)}: ${d > 0 ? d + ' more' : -d + ' fewer'} than expected` : 'The count matches';
    }, { ok: 'Save count', pre: `<p style="margin-bottom:16px"><b>${label(p)}</b></p>` });
  },
  UNITS: ['Piece', 'Tin', 'Bottle', 'Sachet', 'Packet', 'Bar', 'Roll', 'Pair', 'Bag', 'Box', 'Tube', 'Kilogram', 'Yard', 'Olonka'], PACKS: ['Carton', 'Box', 'Pack', 'Dozen', 'Crate', 'Bag', 'Bundle'],
  CATS: ['Provisions', 'Drinks and water', 'Snacks and biscuits', 'Rice, grains and flour', 'Oil and spices', 'Tinned foods', 'Milk and baby food', 'Bread and frozen foods', 'Toiletries', 'Cosmetics', 'Cleaning', 'Household', 'Stationery', 'Phone accessories', 'Clothing and shoes', 'Hardware'],
  editProduct(v, code) {
    const par = App.sheet?.picked ? App.sheet : null, typed = !v && App.cur.q && !/^\d+$/.test(App.cur.q) ? App.cur.q : '', p = v ? Core.product(+v) : { name: typed, unit: 'Piece', pack: 'Carton', pack_size: 1, min_stock: 5, price: '', vat: 1, barcode: code || (/^\d{8,}$/.test(App.cur.q || '') ? App.cur.q : '') };
    const used = c => DB.q(`SELECT DISTINCT ${c} x FROM products WHERE ${c}<>''`).map(r => r.x), mix = (a, c) => [...new Set([...a, ...used(c)])];
    const fs = [['name', 'Product name', 'text', { v: p.name, ph: 'Tomato paste' }], ['size', 'Size or type', 'text', { v: p.size, half: 1, ph: '400g' }], ['brand', 'Brand', 'text', { v: p.brand, half: 1, list: used('brand') }], ['category', 'Category', 'combo', { v: p.category, opts: mix(A.CATS, 'category') }],
      ['barcode', 'Barcode', 'text', { v: p.barcode }], ['bs', `<div class="btns" style="margin:-4px 0 14px">${btn('scanField', 'Scan', { c: 'alt', icon: 'scan', v: 'barcode' })}${btn('ownCode', 'Make one', { c: 'alt' })}</div>`, 'html'],
      ['price', 'Selling price', 'money', { v: p.price ?? '', half: 1 }], ['unit', 'Sold by the', 'combo', { v: p.unit, half: 1, opts: mix(A.UNITS, 'unit') }], ['min_stock', 'Tell me when stock falls to', 'int', { v: p.min_stock }],
      ...(Core.get('vat') === '1' ? [['vat', 'VAT applies to this product', 'check', { v: p.vat }]] : []),
      ['h', '<h2>Cartons and wholesale (optional)</h2>', 'html'], ['pack', 'Comes in a', 'combo', { v: p.pack, half: 1, opts: mix(A.PACKS, 'pack') }], ['pack_size', 'Units in it', 'int', { v: p.pack_size, half: 1, hint: '1 if sold singly' }], ['pack_price', 'Price for the whole one', 'money', { v: p.pack_price ?? '', half: 1, hint: 'Blank: unit price × units' }], ['pack_barcode', 'Its own barcode', 'text', { v: p.pack_barcode, half: 1 }], ['bs2', `<div style="margin:-4px 0 14px">${btn('scanField', 'Scan carton barcode', { c: 'alt', icon: 'scan', v: 'pack_barcode' })}</div>`, 'html'],
      ...(v ? [['active', 'Available for sale', 'check', { v: p.active }]] : par ? [] : [['h2', '<h2>Stock you have now (optional)</h2>', 'html'], ['o_mode', 'Counted in', 'select', { half: 1, opts: [['unit', 'Single units'], ['pack', 'Cartons or packs']] }], ['o_count', 'Quantity', 'int', { half: 1 }], ['o_cost', 'Total you paid for it', 'money', { half: 1 }], ['o_expiry', 'Expiry month', 'month', { half: 1, hint: 'If it has one' }]])];
    App.form(v ? 'Edit product' : 'Add product', fs, o => {
      const op = { mode: o.o_mode, count: o.o_count, cost: o.o_cost ?? null, expiry: o.o_expiry }; Object.keys(o).forEach(k => k.startsWith('o_') && delete o[k]);
      o.pack_size = o.pack_size || 1; o.min_stock = o.min_stock || 0; o.unit = o.unit || 'Piece'; o.pack = o.pack || 'Carton'; if ('vat' in o) o.vat = o.vat ? 1 : 0; if (v) o.active = o.active ? 1 : 0;
      if (!op.count && (op.cost || op.expiry)) fail('Enter the quantity you have now, or clear the cost and expiry.');
      const id = DB.tx(() => { const id = Core.saveProduct(+v || 0, o); if (op.count) Core.opening(A.toLine({ id, pack_size: o.pack_size }, op)); return id; });
      if (par) par.picked(id); else if (!v && !['stock', 'sell', 'stocktake'].includes(App.cur.v)) App.stack.push({ v: 'product', p: id }); if (!v) App.cur.q = '';
      return v ? 'Product saved' : `${Core.label(o)} added${op.count ? ' with stock' : ''}`;
    });
  },
  ownCode() { const e = $('[name=barcode]', App.sheet.el); if (e.value) return App.toast('This product already has a barcode'); e.value = Core.newBarcode(); App.toast('Print labels for it from the product page'); },
  labels(v) {
    const p = v ? Core.product(+v) : null, cats = DB.q("SELECT DISTINCT category x FROM products WHERE active=1 AND category<>'' ORDER BY 1").map(r => r.x);
    if (p && !p.barcode && !Core.can('stock')) return;
    App.form('Price labels', [...(p ? [] : [['cat', 'Which products', 'select', { opts: [['', 'All products'], ...cats.map(x => [x, x])] }]]), ['n', p ? 'How many labels' : 'Labels for each product', 'int', { v: p ? 24 : 1, half: 1 }], ['size', 'Paper', 'select', { half: 1, opts: [['a4', 'A4 sheet, 24 labels'], ['roll', 'Label roll, 50 × 30 mm']] }]], async o => {
      if (!(o.n >= 1 && o.n <= 500)) fail('Enter 1 to 500 labels.'); const ps = p ? [p] : Core.products().filter(x => !o.cat || x.category === o.cat); if (!ps.length) fail('No products to label.'); if (ps.length * o.n > 2000) fail('That is over 2,000 labels. Choose one category at a time.');
      DB.tx(() => ps.forEach(x => { if (!x.barcode) { x.barcode = Core.newBarcode(); DB.upd('products', x.id, { barcode: x.barcode }); } }));
      chk(NB.shareFile(fname(p ? `Labels ${Core.label(p)}` : `Labels ${o.cat || 'all products'}`, 'pdf'), await Files.labels(ps.map(x => ({ p: x, code: x.barcode, n: o.n })), o.size))); return false;
    }, { ok: 'Make labels', pre: `<p class="muted" style="margin-bottom:16px">${p ? label(p) + '. ' : ''}A product with no barcode gets one for use in your shop. Print at actual size, not “fit to page”.</p>` });
  },
  scanField: v => App.scan(c => { $(`[name=${v}]`, App.sheet.el).value = Core.gs1(c).code; }),
  stockFields: p => [['mode', 'Counted in', 'select', { opts: p.pack_size > 1 ? [['pack', `${p.pack} of ${p.pack_size}`], ['unit', p.unit]] : [['unit', p.unit]], half: 1 }], ['count', 'Quantity', 'int', { half: 1 }], ['cost', 'Total paid for this line', 'money'], ['expiry', 'Expiry month', 'month', { hint: 'Leave blank for goods that do not expire' }]],
  toLine(p, o) { if (!o.count) fail('Enter the quantity.'); if (o.cost === null) fail('Enter the total paid.'); return { product_id: p.id, qty: o.count * (o.mode === 'pack' ? p.pack_size : 1), cost: o.cost, expiry: o.expiry ? monthEnd(o.expiry) : '' }; },
  opening(v) { const p = Core.product(+v), fs = A.stockFields(p); App.form('Opening stock', fs, o => { Core.opening(A.toLine(p, o)); return 'Stock added'; }, { pre: `<p class="muted" style="margin-bottom:16px">For ${label(p)} already on your shelves. Use Receive stock for new deliveries.</p>` }); },
  adjust(v) {
    const b = DB.one('SELECT b.*, p.name, p.size, p.unit, (SELECT SUM(qty) FROM movements WHERE batch_id=b.id) qty, u.supplier_id FROM batches b JOIN products p ON p.id=b.product_id LEFT JOIN purchases u ON u.id=b.purchase_id WHERE b.id=?', +v), x = b.expiry < today();
    App.form('Adjust stock', [['type', 'What happened', 'select', { v: x ? 'expired' : 'damage', opts: [['damage', 'Damaged or lost: remove'], ['expired', 'Expired: remove'], ...(b.supplier_id ? [['supplier_return', 'Returned to supplier: remove']] : [])] }], ['qty', `Quantity (${b.unit.toLowerCase()}s)`, 'int', { v: x ? b.qty : '' }], ['note', 'Note']], o => { if (o.qty === null) fail('Enter the quantity.'); Core.adjust(b.id, o.type, o.qty, o.note); return 'Stock updated'; }, { pre: `<p style="margin-bottom:16px"><b>${label(b)}</b><br>${expText(b.expiry)}, ${b.qty} in stock</p>` });
  },
  receive(v) {
    if (!Core.suppliers().length) { App.toast('Add the supplier first'); return A.editSupplier('', () => A.receive(v)); }
    const s = { title: 'Receive stock', lines: [], o: {}, body: () => App.fields(s.fs()) + `<h2>Products</h2>${s.lines.length ? `<div class="list">${s.lines.map((l, i) => { const p = Core.product(l.product_id); return `<div><div class="g"><div class="b">${label(p)}</div><div>${units(l.qty, p.unit)}${l.expiry ? ', expires ' + niceDate(l.expiry) : ''}</div></div><div>${money(l.cost)}</div><button class="ib" data-a="dropLine" data-v="${i}" aria-label="Remove">${ic('bin')}</button></div>`; }).join('')}</div><div class="kv big"><span>Invoice total</span><span>${money(s.total())}</span></div>` : ''}<div class="btns">${btn('pickLine', 'Add product', { c: 'alt', icon: 'plus' })}</div>${s.lines.length ? App.fields(s.pay()) : ''}`,
      total: () => s.lines.reduce((a, l) => a + l.cost, 0), fs: () => [['supplier_id', 'Supplier', 'select', { v: s.o.supplier_id, opts: [['', 'Choose'], ...Core.suppliers().map(x => [x.id, x.name])] }], ['invoice', 'Invoice number', 'text', { v: s.o.invoice }]], pay: () => [['paid', 'Paid now', 'money', { v: s.o.paid ?? '', half: 1, hint: 'Leave blank if on credit' }], ['method', 'Paid by', 'select', { opts: METHODS3, v: s.o.method, half: 1 }], ...momoF()],
      keep: () => { s.o = App.read(s.el, [...s.fs(), ...s.pay()]); }, picked: id => A.line(s, id), foot: () => btn('submit', 'Save delivery', { c: 'full' }),
      submit: () => { s.keep(); Core.receive({ supplier_id: +s.o.supplier_id, invoice: s.o.invoice, paid: s.o.paid || 0, method: s.o.method || 'cash', net: s.o.net, ref: s.o.ref, lines: s.lines }); App.close(); App.toast('Delivery saved, stock updated'); App.refresh(); } };
    App.open(s); if (v) A.line(s, +v);
  },
  dropLine(v) { const s = App.sheet; s.keep(); s.lines.splice(+v, 1); App.paint(s); },
  pickLine() {
    const par = App.sheet; par.keep();
    const s = { title: 'Choose product', picked: id => { App.sheets.splice(App.sheets.indexOf(s), 1); s.el.remove(); par.picked(id); }, body: () => `<div class="search"><input type="search" data-i="pickq" placeholder="Product name" aria-label="Product name" autocomplete="off">${btn('scanPick', '', { icon: 'scan' }).replace('<button', '<button aria-label="Scan barcode"')}</div><div id="pick">${s.res('')}</div>${btn('editProduct', 'Add a new product', { c: 'alt full', icon: 'plus' })}`, res: q => `<div class="list" style="margin-bottom:16px">${Core.search(q).map(p => item('picked', p.id, label(p), units(p.stock, p.unit))).join('')}</div>` };
    App.open(s);
  },
  picked: v => App.sheet.picked(+v),
  scanPick: () => App.scan(c => { const p = Core.byBarcode(c), g = Core.gs1(c); if (!p) return A.editProduct('', g.code); App.gs = { ...g, mode: p.mode }; App.sheet.picked(p.id); }),
  line(par, id) {
    const p = Core.product(id), g = App.gs || {}; App.gs = null; const fs = [...A.stockFields(p), ['h', '<h2>Selling price</h2>', 'html'], ['price', `Per ${p.unit.toLowerCase()}`, 'money', { v: p.price, half: 1 }], ...(p.pack_size > 1 ? [['pack_price', `Per ${p.pack.toLowerCase()}`, 'money', { v: p.pack_price ?? '', half: 1 }]] : []), ['m', '<div id="mg"></div>', 'html']];
    fs.forEach(f => { if (f[0] === 'expiry' && g.expiry) f[3].v = g.expiry; if (f[0] === 'mode' && g.mode) f[3].v = g.mode; });
    const s = App.form(Core.label(p), fs, o => { par.lines.push({ ...A.toLine(p, o), price: o.price, pack_price: o.pack_price ?? null }); App.paint(par); }, { ok: 'Add to delivery' });
    s.el.addEventListener('input', () => { try { const o = App.read(s.el, fs), q = o.count * (o.mode === 'pack' ? p.pack_size : 1), c = o.cost / q; $('#mg', s.el).innerHTML = q && o.cost && o.price ? `<p class="${o.price < c ? 'red b' : 'muted'}">Cost ${money(c)} each. ${o.price < c ? 'You would sell at a loss.' : `Margin ${Math.round((o.price - c) / o.price * 100)}%.`}</p>` : ''; } catch (e) { } });
  },
  cancelPurchase: v => App.confirm('Cancel this purchase?', 'The stock and the supplier balance will be reversed. Any payment recorded with it is reversed too.', 'Cancel purchase', () => { Core.cancelPurchase(+v); return 'Purchase cancelled'; }, true),

  // people
  editCustomer(v) { const c = v ? Core.customer(+v) : {}; App.form(v ? 'Edit customer' : 'Add customer', [['name', 'Name', 'text', { v: c.name }], ['phone', 'Phone', 'tel', { v: c.phone }], ...(Core.can('*') ? [['credit_limit', 'Credit limit', 'money', { v: c.credit_limit || '', hint: 'The most this customer may owe. Blank means no credit.' }]] : []), ['note', 'Note', 'area', { v: c.note }]], o => { if ('credit_limit' in o) o.credit_limit = o.credit_limit || 0; Core.saveCustomer(+v || 0, o); return 'Customer saved'; }); },
  payCustomer(v) { const c = Core.customer(+v); App.form('Debt payment', [['amount', 'Amount', 'money', { v: c.balance }], ['method', 'Paid by', 'select', { opts: METHODS_IN }], ...momoF()], o => { Core.payCustomer(c.id, o.amount, o.method, o.net, o.ref); return 'Payment recorded'; }, { ok: 'Record payment' }); },
  editSupplier(v, next) { const c = v ? Core.supplier(+v) : {}; App.form(v ? 'Edit supplier' : 'Add supplier', [['name', 'Name', 'text', { v: c.name }], ['phone', 'Phone', 'tel', { v: c.phone }], ['note', 'Note', 'area', { v: c.note }]], o => { Core.saveSupplier(+v || 0, o); if (typeof next === 'function') setTimeout(next, 0); return 'Supplier saved'; }); },
  paySupplier(v) { const c = Core.supplier(+v); App.form('Pay supplier', [['amount', 'Amount', 'money', { v: c.balance }], ['method', 'Paid by', 'select', { opts: METHODS3 }], ...momoF()], o => { Core.paySupplier(c.id, o.amount, o.method, null, o.net, o.ref); return 'Payment recorded'; }, { ok: 'Record payment' }); },
  editUser(v) { const u = v ? DB.one('SELECT * FROM users WHERE id=?', +v) : { role: 'cashier', active: 1 }; App.form(v ? 'Edit staff' : 'Add staff', [['name', 'Name', 'text', { v: u.name }], ['role', 'Role', 'select', { v: u.role, opts: Object.entries(ROLES).map(([k, r]) => [k, r.name]) }], ['pin', v ? 'New PIN' : 'PIN', 'pin', { hint: v ? 'Leave blank to keep the current PIN' : '4 to 6 digits' }], ['active', 'Can sign in', 'check', { v: u.active }]], async o => { await Core.saveUser(+v || 0, o); return 'Staff saved'; }); },

  // money
  addExpense: () => App.form('Add expense', [['category', 'What for', 'select', { opts: EXP.map(x => [x, x]) }], ['amount', 'Amount', 'money'], ['method', 'Paid by', 'select', { opts: METHODS3 }], ...momoF(), ['day', 'Date', 'date', { v: today() }], ['note', 'Note']], o => { Core.expense(o); return 'Expense saved'; }),
  expense(v) { const e = DB.one('SELECT * FROM expenses WHERE id=?', +v); App.confirm('Remove this expense?', `${h(e.category)}, ${money(e.amount)}, ${niceDate(e.ts)}. The removal stays in the activity log.`, 'Remove expense', () => { Core.removeExpense(e.id); return 'Expense removed'; }, true); },
  momoToday() { const r = Core.momoLines(today(), today()).filter(s => s.status !== 'ignored'); return r.length ? Math.max(0, r.reduce((a, s) => a + s.amount, 0)) : null; },
  momoHome() { App.stack.push({ v: 'momo', k: DB.val("SELECT COUNT(*) FROM momo_tx WHERE status='open' AND ts<? AND ts>=?", today(), addDays(today(), -30)) ? 'custom' : 'today', a: addDays(today(), -30), b: today() }); App.render(); },
  closeDay() {
    const x = Core.till(today(), 'card'), cd = ['sales', 'debts', 'refunds'].some(k => x[k]);
    App.form('Count the money', [['opening', 'Cash in the drawer this morning', 'money'], ['cash', 'Cash in the drawer now', 'money'], ['momo', 'Mobile money received today', 'money', { hint: 'From the wallet, after refunds and payments' + (A.momoToday() === null ? '' : '. Filled in from today\'s messages'), v: A.momoToday() ?? '' }], ...(cd ? [['card', 'Card total for today', 'money', { hint: "From the card machine's end-of-day slip, after refunds" }]] : []), ['note', 'Note']], o => {
      if (o.cash === null || o.momo === null || (cd && o.card === null)) fail('Enter every count, 0 if none.');
      const d = Core.closeDay({ ...o, opening: o.opening || 0, card: o.card || 0 }); return `Cash ${diff(d.cash)}, mobile money ${diff(d.momo)}${d.card === undefined ? '' : `, card ${diff(d.card)}`}`;
    }, { ok: 'Close the day' });
  },

  // reports
  per(v) { const c = App.cur; if (v !== 'custom') { c.k = v; return App.render(); } const [a, b] = period(c); App.form('Choose dates', [['a', 'From', 'date', { v: a }], ['b', 'To', 'date', { v: b }]], o => { if (!o.a || !o.b || o.a > o.b) fail('The first date must come before the second.'); Object.assign(c, o, { k: 'custom' }); }, { ok: 'Show' }); },
  async repPdf() { const c = App.cur; chk(NB.shareFile(fname(c.title, 'pdf'), await Files.report(c.r, c.title, c.sub))); }, repXls() { const c = App.cur; chk(NB.shareFile(fname(c.title, 'xlsx'), Files.xlsx(c.r, c.title, c.sub))); }, async repPrint() { const c = App.cur; NB.printPdf(c.title, await Files.report(c.r, c.title, c.sub)); },
  repOrder: () => NB.shareText(`Order from ${Core.get('shop')}, ${niceDate(today())}\n\n${App.cur.r.rows.map(r => `${r[0]}: ${r[3]} ${r[4]}`).join('\n')}\n\n${Core.get('phone')}`),

  // settings
  printer() {
    let list = []; const load = () => { if (!NB.btList) return; const r = JSON.parse(NB.btList()); list = r.list || []; A.btNote = r.error || (r.need ? 'Allow Nearby devices when Android asks. If it does not ask, turn it on for RetailPro in the phone settings.' : ''); };
    load(); const cur = Core.get('bt');
    const fs = () => [...(NB.btList ? [['bt', 'Printer', 'select', { v: cur, opts: [['', 'Android print service'], ...list.map(d => [d.addr, `${d.name} (Bluetooth)`]), ...(cur && !list.some(d => d.addr === cur) ? [[cur, Core.get('bt_name')]] : [])] }]] : []), ['paper', 'Paper width', 'select', { v: Core.get('paper', '80'), opts: [['80', '80 mm'], ['58', '58 mm']] }], ['auto', 'Print a receipt after each sale', 'check', { v: Core.get('autoprint') === '1' }]];
    const s = App.form('Receipt printer', fs, o => { DB.tx(() => { Core.set('paper', o.paper); Core.set('autoprint', o.auto ? '1' : '0'); if ('bt' in o) { Core.set('bt', o.bt); Core.set('bt_name', o.bt ? (list.find(d => d.addr === o.bt)?.name || Core.get('bt_name')) : ''); } }); return 'Printer settings saved'; }, { extra: () => `${A.btNote ? `<p class="red">${h(A.btNote)}</p>` : ''}<div class="btns">${btn('testPrint', 'Print a test receipt', { c: 'alt' })}</div><p class="muted small">${NB.btList ? 'For a Bluetooth receipt printer, pair it first in the phone\'s Bluetooth settings, then open this page again. The usual pairing code is 0000 or 1234.' : window.WEB && mouse() ? 'Set the printer up on this computer first, then choose it in the print window.' : 'Set the printer up on this device first.'}</p>` });
    s.printer = () => { load(); App.paint(s); };
  },
  testPrint() {
    const paper = $('[name=paper]', App.sheet.el).value, keep = Core.get('paper', '80'), kb = Core.get('bt'), e = $('[name=bt]', App.sheet.el); Core.set('paper', paper); if (e) Core.set('bt', e.value);
    const t = { id: 'TEST', ts: now(), staff: Core.user.name, items: [{ name: 'Test print, nothing sold', count: 1, unit: 'Item', price: 100, total: 100 }], subtotal: 100, discount: 0, total: 100, tendered: 100, momo: 0, card: 0, change: 0, credit: 0, refunded: 0 };
    return App.print(t).finally(() => { Core.set('paper', keep); Core.set('bt', kb); });
  },
  shop: () => App.form('Shop details', [['shop', 'Shop name', 'text', { v: Core.get('shop') }], ['phone', 'Phone', 'tel', { v: Core.get('phone') }], ['address', 'Location', 'text', { v: Core.get('address') }], ['footer', 'Message at the end of receipts', 'text', { v: Core.get('footer') }]], o => { if (!o.shop) fail('Enter the shop name.'); DB.tx(() => { Object.entries(o).forEach(([k, v]) => Core.set(k, v)); Core.log('Shop details changed'); }); return 'Details saved'; }),
  discount: () => App.form('Staff discount limit', [['p', 'Percent of a sale', 'int', { v: Core.get('max_discount', '0'), hint: 'The most that managers and assistants can give. Owners have no limit.' }]], o => { if (o.p === null || o.p > 100) fail('Enter 0 to 100.'); Core.set('max_discount', o.p); Core.log('Discount limit', o.p + '%'); return 'Limit saved'; }),
  vatSet: () => App.form('VAT', [['vat', 'This shop is registered for VAT', 'check', { v: Core.get('vat') === '1' }], ['tin', 'TIN shown on receipts', 'text', { v: Core.get('tin') }]], o => { DB.tx(() => { Core.set('vat', o.vat ? '1' : '0'); Core.set('tin', o.tin); Core.log('VAT setting', o.vat ? 'On' : 'Off'); }); return 'VAT setting saved'; }, { extra: `<p class="muted small">Your prices stay the same: the app works out the ${TAX_RATE}% already inside them (VAT 15%, NHIL 2.5%, GETFund 2.5%, in force from January 2026). Mark exempt goods on each product. These receipts are not GRA E-VAT invoices, and the app is not connected to GRA.</p>` }),
  momoSet: () => App.form('Mobile money numbers', [...Object.entries(NETS).map(([k, n]) => ['no_' + k, n, 'text', { v: Core.get('no_' + k), ph: 'Number or merchant ID, and name' }]), ['need', 'Always ask for the transaction ID', 'check', { v: Core.get('need_ref') === '1' }]], o => { DB.tx(() => { Object.keys(NETS).forEach(k => Core.set('no_' + k, o['no_' + k])); Core.set('need_ref', o.need ? '1' : '0'); Core.log('Mobile money settings changed'); }); return 'Saved'; }, { extra: '<p class="muted small">With the transaction ID, a payment matches the wallet by itself, and the same message cannot be used twice.</p>' }),
  import: () => App.open({ title: 'Import products', body: () => `<p>1. Get the template and open it in Excel or Google Sheets.</p><p style="margin-top:8px">2. Enter one product per row. Only the name and unit price are needed. Quantity and unit cost add the stock you have now.</p><p style="margin-top:8px">3. Save it as CSV, then choose the file here.</p><p style="margin-top:8px">Format the barcode columns as text, or Excel will shorten long numbers.</p><div class="btns">${btn('template', 'Get the template', { c: 'alt' })}${btn('importFile', 'Choose CSV file')}</div>` }),
  template: () => chk(NB.shareFile('RetailPro products template.csv', b64text(Files.TEMPLATE))),
  importFile: () => pick(t => { const n = Core.importProducts(Files.csv(t)); App.closeAll(); App.toast(`${n.added} added${n.have ? `, ${n.have} already in stock` : ''}`); App.refresh(); }),
  backupSave() { App.saving = () => { Core.set('last_backup', today()); Core.log('Backup saved'); App.refresh(); }; NB.saveFile(`RetailPro backup ${today()}.json`, b64text(Core.dump())); },
  backupShare() { chk(NB.shareFile(`RetailPro backup ${today()}.json`, b64text(Core.dump()))); Core.set('last_backup', today()); Core.log('Backup shared'); App.refresh(); },
  backup: () => App.go('backup'), moreLog() { App.cur.n += 300; App.refresh(); },
  restoreFile: () => pick(t => A.doRestore(t)), restoreAuto: v => A.doRestore(NB.backupRead(v)),
  doRestore(t) {
    let o; try { o = JSON.parse(t); } catch (e) { } if (!o || o.app !== 'RetailPro') return App.toast('This is not a RetailPro backup file');
    App.open({ title: 'Restore this backup?', body: () => `<p>${h(o.shop)}, made ${niceDate(o.made)} ${h(String(o.made).slice(11, 16))}.</p><p style="margin-top:10px">Everything now in the app will be replaced, including PINs.</p>`, foot: () => btn('submit', 'Restore', { c: 'full danger' }), submit: () => { if (Core.user) chk(NB.backupWrite(`auto-${today()}-before-restore.json`, Core.dump())); Core.restore(t); App.cart = []; App.saveCart(); App.closeAll(); App.lock(); App.toast('Backup restored. Sign in'); } });
  },
  async torch() {
    const s = App.sheet; if (s.starting || !s.track) return App.toast('The camera is still starting');
    if (!s.caps?.torch) return App.toast('This camera has no light. Tap Switch camera, or Take photo with flash');
    s.on = !s.on; try { await App.cam.tune(s); $('[data-a=torch]', s.el).classList.toggle('lit', s.on); } catch (e) { s.on = false; App.toast('The light did not turn on. Tap Take photo to use the flash'); }
  },
  async focus() { const s = App.sheet; if (!s.track || !s.caps?.focusMode?.includes('single-shot')) return; await App.cam.tune(s, { focusMode: 'single-shot', pointsOfInterest: [{ x: .5, y: .5 }] }).catch(() => { }); setTimeout(() => { if (s.live && s.track) App.cam.tune(s).catch(() => { }); }, 2500); },
  async camSwitch() {
    const s = App.sheet; if (s.starting || !s.cams || s.cams.length < 2) return App.toast(s.starting ? 'The camera is still starting' : 'This phone offers one back camera');
    s.starting = true; const i = s.cams.findIndex(d => d.deviceId === s.track?.getSettings().deviceId), j = (i + 1) % s.cams.length;
    try { await App.cam.open(s, s.cams[j].deviceId); App.cam.keep(s); $('[data-a=torch]', s.el).classList.remove('lit'); App.toast(`Camera ${j + 1} of ${s.cams.length}${s.caps?.torch ? '' : ', no light'}`); } finally { s.starting = false; }
  },
  camType: () => { const s = App.sheet; s.paused = true; App.form('Type code', [['code', 'Number under the barcode', 'text']], o => { if (!o.code) fail('Enter the number.'); s.paused = false; setTimeout(() => s.hit(o.code), 0); }, { ok: 'Use this code' }).onclose = () => { s.paused = false; }; },
  camPhoto() {
    const s = App.sheet, i = document.createElement('input'), id = s.track?.getSettings().deviceId; i.type = 'file'; i.accept = 'image/*'; i.capture = 'environment';
    s.paused = true; s.stream?.getTracks().forEach(t => t.stop()); s.track = null; // free the camera for the phone's camera app
    const resume = async m => { if (m) App.toast(m); s.paused = false; if (s.live) await App.cam.open(s, id).catch(() => { }); };
    i.oncancel = () => resume();
    i.onchange = async () => { if (!i.files[0]) return resume(); App.toast('Reading the photo'); let c = ''; try { c = await App.photo(i.files[0]); } catch (e) { } if (c) { s.hit(c); if (s.live) resume(); } else resume('No code found. Fill the photo with the barcode and keep it sharp'); };
    i.click();
  }
};
function pick(f) { const i = document.createElement('input'); i.type = 'file'; i.onchange = async () => { if (!i.files[0]) return; try { f(await i.files[0].text()); } catch (e) { App.error(e.message); } }; i.click(); }

document.addEventListener('click', async e => {
  const b = e.target.closest('[data-a]'); if (!b || b.disabled) return;
  const sub = b.dataset.a === 'submit' || b.dataset.a === 'setup'; if (sub) { if (App.busy) return; App.busy = true; }
  try { await A[b.dataset.a](b.dataset.v); } catch (x) { App.error(x.message); } finally { if (sub) App.busy = false; }
});
document.addEventListener('input', e => {
  const k = e.target.dataset.i, v = e.target.value; if (!k) return;
  if (k === 'pickq') { $('#pick').innerHTML = App.sheet.res(v); return; }
  if (k === 'countq') { App.cur.q = v; $('#res').innerHTML = Views.stocktake.res(App.cur); return; }
  if (k === 'sellq' || k === 'stockq') { App.cur.q = v; App.cur.n = 0; const w = Views[App.cur.v]; $('#res').innerHTML = w.res(App.cur, k === 'sellq' && !v ? App.cartInfo().L : []); }
});
document.addEventListener('change', e => {
  const k = e.target.dataset.i, c = App.cur;
  if (e.target.name === 'method') App.when(App.sheet.el);
  if (k === 'combo') { const x = $(`[name="${e.target.name}__o"]`, App.sheet.el); x.hidden = e.target.value !== '__other'; if (!x.hidden) x.focus(); return; }
  if (k === 'scat') { c.cat = e.target.value; return App.render(); } if (e.target.dataset.i === 'count') { const n = parseInt(e.target.value, 10); if (n >= 0) A.setCount(+e.target.dataset.v, n); else App.refresh(); } });
Object.assign(Views, MomoViews); Object.assign(A, MomoActs);
let burst = '', burstAt = 0, before = ''; // a USB or Bluetooth scanner types very fast and finishes with Enter
document.addEventListener('keydown', e => {
  if (App.locked) return;
  const field = /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName), at = Date.now(), fast = at - burstAt < 60, sheet = App.sheet;
  if (e.key.length === 1) { if (!fast) before = field ? e.target.value : ''; burst = fast ? burst + e.key : e.key; burstAt = at; }
  const undo = () => { e.target.value = before; sheet?.due?.(); }; // take a scan back out of an amount or quantity box
  const scan = e.key === 'Enter' && fast && burst.length >= 6 ? burst : '';
  if (e.key === 'Enter') burst = '';
  if (e.key === 'Escape' && sheet) { e.preventDefault(); return App.close(); }
  if (/^F(2|4|8|9)$/.test(e.key)) {
    e.preventDefault();
    if (sheet) { if (e.key === 'F9' && sheet.pay) $('[data-a=submit]', sheet.el).click(); return; }
    if (!Core.can('sell')) return;
    if (e.key === 'F2') { if (App.cur.v !== 'sell') App.tab('sell'); return $('[data-i=sellq]').focus(); }
    if (App.cur.v !== 'sell') return;
    try { if (e.key === 'F4') A.hold(); else if (e.key === 'F8') A.held(); else A.checkout(); } catch (x) { App.error(x.message); }
    return;
  }
  if (scan && sheet) { e.preventDefault(); if (sheet.pay && field) undo(); if (sheet.done) { App.close(); App.scanned(scan); } return; } // never let a scan press a button
  if (scan && (!field || e.target.dataset.i === 'count')) { e.preventDefault(); if (field) undo(); return App.scanned(scan); }
  if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
  if (sheet?.pay && mouse()) { e.preventDefault(); return $('[data-a=submit]', sheet.el).click(); } // on a computer Enter completes the sale
  if (e.target.dataset.i !== 'sellq') return e.target.blur();
  const q = e.target.value.trim(); if (!q) return;
  const code = Core.byBarcode(q) ? q : /^\d{6,}$/.test(scan) ? scan : ''; // a scan may land after half-typed text
  if (code) { e.target.value = ''; App.cur.q = ''; App.scanned(code); if (!Core.byBarcode(code)) App.render(true); return; }
  if (WIDE.matches && mouse()) { const p = Core.search(q).find(x => x.sellable > 0); if (p) A.addCart(p.id); } else e.target.blur();
});
WIDE.addEventListener('change', () => { if (!App.locked) App.render(true); });
document.addEventListener('visibilitychange', () => { if (document.hidden) App.away = Date.now(); else if (!App.locked && App.away && Date.now() - App.away > 300000) App.lock(); });
window.App = App;
App.start();
