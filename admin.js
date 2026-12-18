(() => {
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const rs = n => '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const num = n => Number(n || 0).toLocaleString('en-IN');
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dstr = ts => new Date(ts).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const dtstr = ts => new Date(ts).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const view = $('#view');
const LS = SF.LS;
const TYPES = {
  opening: ['Opening stock', 'in'], production: ['Kitchen production', 'in'], purchase: ['Supplier purchase', 'in'], return: ['Customer return', 'in'], 'transfer-in': ['Transfer in', 'in'], 'adjust-in': ['Stock count (+)', 'in'], 'other-in': ['Other receipt', 'in'],
  sale: ['Order sale', 'out'], damaged: ['Damaged / expired', 'out'], sample: ['Sample / marketing', 'out'], b2b: ['B2B / bulk sale', 'out'], internal: ['Internal use', 'out'], 'to-kitchen': ['Return to kitchen', 'out'], 'transfer-out': ['Transfer out', 'out'], 'adjust-out': ['Stock count (−)', 'out'], 'other-out': ['Other issue', 'out']
};
const tlabel = t => (TYPES[t] || [t])[0];
const whName = id => (SF.settings.warehouses.find(w => w.id === id) || { name: id }).name;
const orders = () => LS.get('orders', []);
const ORDER_ST = ['Placed', 'Packed', 'Shipped', 'Delivered', 'Cancelled'];
const ordStatus = o => o.adminSet ? o.status : ['Placed', 'Packed', 'Shipped', 'Delivered'][Math.min(3, Math.floor((Date.now() - o.date) / 120000))];
const catName = id => (SF.catalog.cats.find(c => c.id === id) || { name: id }).name;
const skuInfo = sku => { const [pid, k] = sku.split(':'); const p = SF.product(pid); const s = p && p.sizes.find(x => x.k === k); return { p, s, name: p ? p.name : '(deleted product)', size: s ? s.label : k }; };
const stockPill = (q, low) => q <= 0 ? '<span class="pill bad">Out of stock</span>' : q <= low ? `<span class="pill warn">Low · ${q}</span>` : `<span class="pill ok">${q} in stock</span>`;

// ---------- toast / modal ----------
let tt;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; t.style.animation = 'none'; void t.offsetWidth; t.style.animation = ''; clearTimeout(tt); tt = setTimeout(() => t.hidden = true, 2600); }
function modal(html) { const m = $('#modal'); m.innerHTML = `<div class="box">${html}</div>`; m.hidden = false; const f = $('input,select,textarea,button', m); f && f.focus(); }
function closeModal() { $('#modal').hidden = true; $('#modal').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' || e.target.closest('[data-close]')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden) closeModal(); if ((e.key === 'Enter' || e.key === ' ') && e.target.id === 'imgdrop') { e.preventDefault(); $('#f_file').click(); } });

// ---------- gate (demo only) ----------
const pinOk = () => sessionStorage.getItem('sf_admin') === '1';
function gate() {
  if (pinOk()) { $('#gate').hidden = true; $('#shell').hidden = false; route(); return; }
  $('#gate').hidden = false; $('#shell').hidden = true; $('#pin').focus();
}
$('#gateForm').addEventListener('submit', e => {
  e.preventDefault();
  if ($('#pin').value === (LS.get('adminpin', '2580'))) { sessionStorage.setItem('sf_admin', '1'); $('#pin').value = ''; gate(); }
  else { $('#pinErr').hidden = false; $('#pin').select(); }
});
$('#lock').onclick = () => { sessionStorage.removeItem('sf_admin'); gate(); };
const side = $('#side'), scrim = $('#scrim');
$('#menuBtn').onclick = () => { side.classList.add('open'); scrim.hidden = false; };
scrim.onclick = () => { side.classList.remove('open'); scrim.hidden = true; };

// ---------- shared pieces ----------
function skuOptions(sel, wh) {
  return SF.catalog.cats.map(c => {
    const ps = SF.catalog.products.filter(p => p.cat === c.id); if (!ps.length) return '';
    return `<optgroup label="${esc(c.name)}">${ps.map(p => p.sizes.map(s => { const sku = SF.sku(p.id, s.k), q = SF.stock(sku, wh); return `<option value="${sku}"${sku === sel ? ' selected' : ''}>${esc(p.name)} · ${esc(s.label)} (${q})</option>`; }).join('')).join('')}</optgroup>`;
  }).join('');
}
const whOptions = sel => SF.settings.warehouses.map(w => `<option value="${w.id}"${w.id === sel ? ' selected' : ''}>${esc(w.name)}</option>`).join('');
function lineIn(sku) {
  return `<div class="line"><div class="fld"><label>Product &amp; size</label><select class="in" name="sku"><option value="">Choose…</option>${skuOptions(sku)}</select></div>
  <div class="fld"><label>Qty</label><input class="in" name="qty" type="number" min="1" step="1" inputmode="numeric"></div>
  <div class="fld"><label>Unit cost ₹</label><input class="in" name="cost" type="number" min="0" step="0.01" inputmode="decimal" placeholder="optional"></div>
  <div class="fld"><label>Batch no.</label><input class="in" name="batch" placeholder="optional"></div>
  <div class="fld"><label>Made on</label><input class="in" name="mfg" type="date"></div>
  <div class="fld"><label>Best before</label><input class="in" name="exp" type="date"></div>
  <button type="button" class="icon" data-rmline aria-label="Remove line"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
}
function lineOut(sku, wh) {
  return `<div class="line out"><div class="fld"><label>Product &amp; size</label><select class="in" name="sku"><option value="">Choose…</option>${skuOptions(sku, wh)}</select><span class="avail"></span></div>
  <div class="fld"><label>Qty</label><input class="in" name="qty" type="number" min="1" step="1" inputmode="numeric"></div>
  <div class="fld"><label>Batch no.</label><input class="in" name="batch" placeholder="optional"></div>
  <button type="button" class="icon" data-rmline aria-label="Remove line"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>`;
}
function readLines(form, dir) {
  const out = [], errs = [];
  $$('.line', form).forEach((l, i) => {
    const sku = $('[name=sku]', l).value, qtyEl = $('[name=qty]', l), qty = +qtyEl.value;
    qtyEl.classList.remove('bad'); $('[name=sku]', l).classList.remove('bad');
    if (!sku && !qty) return;
    if (!sku) { $('[name=sku]', l).classList.add('bad'); errs.push(`Line ${i + 1}: choose a product`); return; }
    if (!(qty > 0) || qty % 1) { qtyEl.classList.add('bad'); errs.push(`Line ${i + 1}: quantity must be a whole number above 0`); return; }
    const o = { sku, qty };
    ['cost', 'batch', 'mfg', 'exp'].forEach(k => { const el = $(`[name=${k}]`, l); if (el && el.value) o[k] = k === 'cost' ? +el.value : el.value.trim(); });
    out.push(o);
  });
  if (!out.length && !errs.length) errs.push('Add at least one line');
  return { lines: out, errs };
}
function docNo(prefix) { const n = new Set(SF.ledger.filter(m => m.doc && m.doc.startsWith(prefix)).map(m => m.doc)).size; return prefix + String(1001 + n); }
function csv(rows, name) {
  const s = rows.map(r => r.map(v => { v = String(v ?? ''); return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(',')).join('\n');
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['\ufeff' + s], { type: 'text/csv' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function badges() {
  const low = SF.skus().filter(x => SF.stock(x.sku) <= SF.lowOf(x.p) && !x.p.hidden).length;
  const pend = orders().filter(o => ['Placed', 'Packed'].includes(ordStatus(o))).length;
  $('#lowBadge').hidden = !low; $('#lowBadge').textContent = low;
  $('#ordBadge').hidden = !pend; $('#ordBadge').textContent = pend;
}

// ---------- views ----------
const V = {};
V.dashboard = () => {
  const skus = SF.skus().filter(x => !x.p.hidden);
  let units = 0, value = 0, low = [], out = 0;
  skus.forEach(x => { const q = SF.stock(x.sku); if (q > 0) { units += q; value += q * x.s.price; } if (q <= 0) out++; else if (q <= SF.lowOf(x.p)) low.push({ ...x, q }); });
  const os = orders(), pend = os.filter(o => ['Placed', 'Packed'].includes(ordStatus(o)));
  const day = 864e5, start = new Date(); start.setHours(0, 0, 0, 0); const t0 = start.getTime() - 13 * day;
  const days = [...Array(14)].map((_, i) => ({ t: t0 + i * day, a: 0, b: 0 }));
  SF.ledger.forEach(m => { if (m.ts < t0 || m.type === 'opening') return; const d = days[Math.floor((m.ts - t0) / day)]; if (d) m.dir === 'in' ? d.a += m.qty : d.b += m.qty; });
  const mx = Math.max(1, ...days.map(d => Math.max(d.a, d.b)));
  const wk = days.slice(7), wIn = wk.reduce((n, d) => n + d.a, 0), wOut = wk.reduce((n, d) => n + d.b, 0);
  const soon = Date.now() + 30 * day, expiring = SF.ledger.filter(m => m.dir === 'in' && m.exp && new Date(m.exp).getTime() < soon && SF.stock(m.sku) > 0).sort((a, b) => a.exp.localeCompare(b.exp)).slice(0, 8);
  const sales7 = os.filter(o => o.date > Date.now() - 7 * day && ordStatus(o) !== 'Cancelled').reduce((n, o) => n + o.total, 0);
  return `<div class="kpis">
    <a class="kpi" href="#/products"><span>Live products</span><b>${SF.catalog.products.filter(p => !p.hidden).length}</b><small class="muted">${skus.length} sizes (SKUs)</small></a>
    <a class="kpi" href="#/inventory"><span>Units in stock</span><b>${num(units)}</b><small class="muted">worth ${rs(value)} at selling price</small></a>
    <a class="kpi ${low.length ? 'warn' : ''}" href="#/inventory?f=low"><span>Low stock</span><b>${low.length}</b><small class="muted">at or below threshold</small></a>
    <a class="kpi ${out ? 'bad' : ''}" href="#/inventory?f=out"><span>Out of stock</span><b>${out}</b><small class="muted">shown as sold out in store</small></a>
    <a class="kpi" href="#/orders"><span>Orders to dispatch</span><b>${pend.length}</b><small class="muted">placed or packed</small></a>
    <a class="kpi" href="#/ledger"><span>Last 7 days</span><b><span class="in-pos">+${num(wIn)}</span> / <span class="out-neg">−${num(wOut)}</span></b><small class="muted">units in / out</small></a>
    <a class="kpi" href="#/orders"><span>Sales, 7 days</span><b>${rs(sales7)}</b><small class="muted">${os.length} order${os.length === 1 ? '' : 's'} in total</small></a>
  </div>
  <div class="grid2">
    <section class="card"><div class="row between"><h2>Stock movement, 14 days</h2><div class="legend"><span><i style="background:#1F7A4A"></i>In</span><span><i style="background:var(--red)"></i>Out</span></div></div>
      <div class="bars" role="img" aria-label="Units in and out per day for the last 14 days">${days.map((d, i) => `<div class="d" title="${dstr(d.t)}: +${d.a} / −${d.b}"><div class="st"><i class="a" style="height:${d.a / mx * 100}%;animation-delay:${i * 30}ms"></i><i class="b" style="height:${d.b / mx * 100}%;animation-delay:${i * 30 + 15}ms"></i></div><small>${new Date(d.t).getDate()}</small></div>`).join('')}</div>
      <p class="small muted">Opening stock is left out of this chart.</p></section>
    <section class="card"><div class="row between"><h2>Low stock</h2><a class="small" href="#/inventory?f=low">View all</a></div>
      ${low.length ? `<div class="tbl-wrap"><table style="min-width:0"><tbody>${low.sort((a, b) => a.q - b.q).slice(0, 7).map(x => `<tr><td><div class="pname"><img class="thumb" src="${esc(x.p.img)}" alt=""><div><b>${esc(x.p.name)}</b><span class="small muted">${esc(x.s.label)}</span></div></div></td><td>${stockPill(x.q, SF.lowOf(x.p))}</td><td class="num"><a class="btn sm ghost" href="#/inflow?sku=${encodeURIComponent(x.sku)}">Receive</a></td></tr>`).join('')}</tbody></table></div>` : '<p class="empty">Nothing is running low.</p>'}</section>
    <section class="card"><div class="row between"><h2>Batches expiring within 30 days</h2></div>
      ${expiring.length ? `<div class="tbl-wrap"><table style="min-width:0"><tbody>${expiring.map(m => { const s = skuInfo(m.sku), past = new Date(m.exp) < new Date(); return `<tr><td><b>${esc(s.name)}</b> <span class="muted small">· ${esc(s.size)}</span><br><span class="small muted">Batch ${esc(m.batch || '—')} · ${esc(whName(m.wh))}</span></td><td><span class="pill ${past ? 'bad' : 'warn'}">${past ? 'Expired' : 'Best before'} ${dstr(m.exp)}</span></td><td class="num"><a class="btn sm ghost" href="#/outflow?sku=${encodeURIComponent(m.sku)}&reason=damaged">Write off</a></td></tr>`; }).join('')}</tbody></table></div>` : '<p class="empty">No batches near their best-before date. Add best-before dates when you receive stock to track this.</p>'}</section>
    <section class="card"><div class="row between"><h2>Recent movements</h2><a class="small" href="#/ledger">Full ledger</a></div>
      <div class="tbl-wrap"><table style="min-width:0"><tbody>${SF.ledger.slice(-8).reverse().map(m => { const s = skuInfo(m.sku); return `<tr><td class="small muted">${dtstr(m.ts)}</td><td><b>${esc(s.name)}</b> <span class="small muted">· ${esc(s.size)}</span><br><span class="small muted">${esc(tlabel(m.type))}${m.ref ? ' · ' + esc(m.ref) : ''}</span></td><td class="num ${m.dir === 'in' ? 'in-pos' : 'out-neg'}">${m.dir === 'in' ? '+' : '−'}${m.qty}</td></tr>`; }).join('')}</tbody></table></div></section>
  </div>`;
};

V.products = q => {
  const s = (q.get('q') || '').toLowerCase(), cat = q.get('cat') || '', st = q.get('st') || 'all';
  let list = SF.catalog.products.filter(p => (!cat || p.cat === cat) && (!s || (p.name + ' ' + p.sub + ' ' + p.tags.join(' ')).toLowerCase().includes(s)));
  if (st === 'live') list = list.filter(p => !p.hidden); if (st === 'hidden') list = list.filter(p => p.hidden);
  const link = (k, v) => { const u = new URLSearchParams(q); v ? u.set(k, v) : u.delete(k); return '#/products?' + u; };
  return `<div class="toolbar"><input class="in" type="search" placeholder="Search products…" value="${esc(q.get('q') || '')}" data-qs="q">
    <select class="in" data-qs="cat"><option value="">All categories</option>${SF.catalog.cats.map(c => `<option value="${c.id}"${c.id === cat ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    <div class="seg">${[['all', 'All'], ['live', 'Live'], ['hidden', 'Hidden']].map(([k, v]) => `<a href="${link('st', k === 'all' ? '' : k)}" class="${st === k ? 'on' : ''}">${v}</a>`).join('')}</div></div>
  <p class="small muted">${list.length} products. Prices are per size and include taxes. Switch a product off to hide it from the store without deleting it.</p>
  <div class="tbl-wrap"><table><thead><tr><th>Product</th><th>Category</th><th>Sizes &amp; prices</th><th class="num">Stock</th><th>Live</th><th></th></tr></thead><tbody>
  ${list.map(p => { const tot = p.sizes.reduce((n, z) => n + SF.stock(SF.sku(p.id, z.k)), 0); return `<tr>
    <td><a href="#/products/${p.id}" class="pname" style="text-decoration:none;color:inherit"><img class="thumb" src="${esc(p.img)}" alt=""><div><b>${esc(p.name)}</b><span class="small muted">${esc(p.sub || '')}</span></div></a></td>
    <td class="small">${esc(catName(p.cat))}</td>
    <td class="small">${p.sizes.map(z => `<span style="white-space:nowrap">${esc(z.label)} <b>${rs(z.price)}</b></span>`).join(' · ')}</td>
    <td class="num">${stockPill(tot, SF.lowOf(p) * p.sizes.length)}</td>
    <td><label class="switch" title="Show in store"><input type="checkbox" data-live="${p.id}"${p.hidden ? '' : ' checked'} aria-label="${esc(p.name)} visible in store"><span></span></label></td>
    <td class="num" style="white-space:nowrap"><a class="btn sm ghost" href="#/products/${p.id}">Edit</a> <button class="btn sm ghost" data-dup="${p.id}" title="Duplicate">⧉</button> <button class="btn sm danger" data-del="${p.id}" aria-label="Delete ${esc(p.name)}">Delete</button></td></tr>`; }).join('') || '<tr><td colspan="6" class="empty">No products match.</td></tr>'}
  </tbody></table></div>`;
};

let draftImg = null;
V.productEdit = id => {
  const isNew = id === 'new';
  const p = isNew ? { id: '', cat: SF.catalog.cats[0].id, name: '', sub: '', tags: ['Veg'], img: '', best: false, hidden: false, low: null, desc: '', ingredients: '', enjoy: '', storage: '', oil: '', shelf: '', r: 0, n: 0, sizes: [{ k: '', label: '250g', price: '', cost: null }] } : SF.product(id);
  if (!p) return '<p class="empty">Product not found. <a href="#/products">Back to products</a></p>';
  draftImg = null;
  const f = (k, label, ph = '', type = 'text') => `<div class="fld"><label for="f_${k}">${label}</label><input class="in" id="f_${k}" name="${k}" type="${type}" value="${esc(Array.isArray(p[k]) ? p[k].join(', ') : (p[k] ?? ''))}" placeholder="${esc(ph)}"></div>`;
  const ta = (k, label, ph = '') => `<div class="fld" style="grid-column:1/-1"><label for="f_${k}">${label}</label><textarea class="in" id="f_${k}" name="${k}" placeholder="${esc(ph)}">${esc(p[k] ?? '')}</textarea></div>`;
  return `<p class="small"><a href="#/products">‹ All products</a></p>
  <form class="grid2" data-form="product" data-id="${isNew ? 'new' : p.id}" novalidate style="align-items:start">
  <section class="card"><h2>${isNew ? 'New product' : 'Edit product'}</h2>
    <div class="row" style="align-items:flex-start;gap:16px"><label class="imgdrop" id="imgdrop" style="${p.img ? `background-image:url('${esc(p.img)}')` : ''}" tabindex="0">${p.img ? '' : 'Add photo'}<input type="file" accept="image/*" id="f_file" hidden></label>
      <div class="fld" style="flex:1;min-width:200px"><label for="f_img">Photo URL</label><input class="in" id="f_img" name="img" value="${esc(p.img && !p.img.startsWith('data:') ? p.img : '')}" placeholder="https://… or tap the box to upload"><p class="small muted">Uploads are resized to 600px and kept in this browser.</p></div></div>
    <div class="form-grid">${f('name', 'Product name *', 'e.g. Gongura Pickle')}${f('sub', 'Subtitle', 'e.g. Andhra style')}
      <div class="fld"><label for="f_cat">Category</label><select class="in" id="f_cat" name="cat">${SF.catalog.cats.map(c => `<option value="${c.id}"${c.id === p.cat ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
      ${f('tags', 'Tags (comma separated)', 'Veg, Spicy')}
      <div class="fld"><label for="f_low">Low-stock alert at</label><input class="in" id="f_low" name="low" type="number" min="0" value="${p.low ?? ''}" placeholder="default ${SF.settings.lowDefault}"></div>
      <div class="fld"><span>Show in store</span><label class="switch"><input type="checkbox" name="live"${p.hidden ? '' : ' checked'} aria-label="Show in store"><span></span></label></div>
      <div class="fld"><span>Bestseller on home page</span><label class="switch"><input type="checkbox" name="best"${p.best ? ' checked' : ''} aria-label="Bestseller"><span></span></label></div></div>
  </section>
  <section class="card"><div class="row between"><h2>Sizes &amp; prices</h2><button type="button" class="btn sm ghost" data-addsize>+ Add size</button></div>
    <p class="small muted">Selling price includes taxes. Cost is optional and only used for stock value reports.${isNew ? ' Opening stock is added to the default warehouse.' : ' Change stock from Inflow / Outflow so every change is recorded.'}</p>
    <div class="tbl-wrap"><table class="sizes-tbl" style="min-width:520px"><thead><tr><th>Size</th><th>Price ₹ *</th><th>Cost ₹</th><th>${isNew ? 'Opening stock' : 'In stock'}</th><th></th></tr></thead><tbody id="sizeRows">
    ${p.sizes.map(z => sizeRow(z, isNew ? null : SF.stock(SF.sku(p.id, z.k)))).join('')}</tbody></table></div>
  </section>
  <section class="card" style="grid-column:1/-1"><h2>Product page details</h2>
    <div class="form-grid">${ta('desc', 'Description', 'Short, appetising description shown under the title')}${ta('ingredients', 'Ingredients')}${ta('enjoy', 'How to enjoy it')}
    ${f('shelf', 'Shelf life', 'e.g. 3 months')}${f('storage', 'Storage', 'e.g. Refrigerate, use a dry spoon')}${f('oil', 'Oil used', 'e.g. Sunflower oil')}</div></section>
  <div class="row" style="grid-column:1/-1;justify-content:flex-end"><a class="btn ghost" href="#/products">Cancel</a><button class="btn">${isNew ? 'Create product' : 'Save changes'}</button></div>
  </form>`;
};
const sizeRow = (z, stock) => `<tr data-k="${esc(z.k)}"><td><input class="in" name="slabel" value="${esc(z.label)}" placeholder="250g" style="min-width:90px" aria-label="Size"></td>
  <td><input class="in" name="sprice" type="number" min="0" step="0.01" inputmode="decimal" value="${z.price}" style="min-width:90px" aria-label="Price"></td>
  <td><input class="in" name="scost" type="number" min="0" step="0.01" inputmode="decimal" value="${z.cost ?? ''}" placeholder="—" style="min-width:80px" aria-label="Cost"></td>
  <td>${stock === null ? '<input class="in" name="sopen" type="number" min="0" step="1" inputmode="numeric" placeholder="0" style="min-width:80px" aria-label="Opening stock">' : `<b>${stock}</b>`}</td>
  <td><button type="button" class="icon" data-rmsize aria-label="Remove size"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></td></tr>`;

V.inventory = q => {
  const s = (q.get('q') || '').toLowerCase(), cat = q.get('cat') || '', f = q.get('f') || 'all', wh = q.get('wh') || '';
  const whs = SF.settings.warehouses;
  let rows = SF.skus().filter(x => (!cat || x.p.cat === cat) && (!s || (x.p.name + ' ' + x.s.label).toLowerCase().includes(s))).map(x => ({ ...x, q: SF.stock(x.sku, wh || undefined), low: SF.lowOf(x.p) }));
  if (f === 'low') rows = rows.filter(r => r.q > 0 && r.q <= r.low); if (f === 'out') rows = rows.filter(r => r.q <= 0); if (f === 'ok') rows = rows.filter(r => r.q > r.low);
  rows.sort((a, b) => a.q - b.q);
  const link = (k, v) => { const u = new URLSearchParams(q); v ? u.set(k, v) : u.delete(k); return '#/inventory?' + u; };
  return `<div class="toolbar"><input class="in" type="search" placeholder="Search product or size…" value="${esc(q.get('q') || '')}" data-qs="q">
    <select class="in" data-qs="cat"><option value="">All categories</option>${SF.catalog.cats.map(c => `<option value="${c.id}"${c.id === cat ? ' selected' : ''}>${esc(c.name)}</option>`).join('')}</select>
    ${whs.length > 1 ? `<select class="in" data-qs="wh"><option value="">All warehouses</option>${whOptions(wh)}</select>` : ''}
    <div class="seg">${[['all', 'All'], ['low', 'Low'], ['out', 'Out'], ['ok', 'Healthy']].map(([k, v]) => `<a href="${link('f', k === 'all' ? '' : k)}" class="${f === k ? 'on' : ''}">${v}</a>`).join('')}</div>
    <button class="btn sm ghost" data-export="inventory">Export CSV</button></div>
  <div class="tbl-wrap"><table><thead><tr><th>Product</th><th>Size</th><th class="num">Price</th>${!wh && whs.length > 1 ? whs.map(w => `<th class="num">${esc(w.name)}</th>`).join('') : ''}<th class="num">On hand</th><th>Status</th><th></th></tr></thead><tbody>
  ${rows.map(r => `<tr${r.p.hidden ? ' style="opacity:.6"' : ''}><td><div class="pname"><img class="thumb" src="${esc(r.p.img)}" alt="" loading="lazy"><div><b>${esc(r.p.name)}</b><span class="small muted">${esc(catName(r.p.cat))}${r.p.hidden ? ' · hidden' : ''}</span></div></div></td>
    <td>${esc(r.s.label)}</td><td class="num">${rs(r.s.price)}</td>
    ${!wh && whs.length > 1 ? whs.map(w => `<td class="num">${SF.stock(r.sku, w.id)}</td>`).join('') : ''}
    <td class="num"><b>${r.q}</b></td><td>${stockPill(r.q, r.low)}</td>
    <td class="num" style="white-space:nowrap"><a class="btn sm ghost" href="#/inflow?sku=${encodeURIComponent(r.sku)}" title="Receive stock">+ In</a> <a class="btn sm ghost" href="#/outflow?sku=${encodeURIComponent(r.sku)}" title="Issue stock">− Out</a> <button class="btn sm ghost" data-count="${r.sku}">Count</button> <a class="btn sm ghost" href="#/ledger?sku=${encodeURIComponent(r.sku)}" title="History">⋯</a></td></tr>`).join('') || '<tr><td colspan="9" class="empty">No stock lines match.</td></tr>'}
  </tbody></table></div>`;
};

function moveForm(kind, q) {
  const sku = q.get('sku') || '', wh = SF.settings.defaultWh;
  if (kind === 'in') return `<form class="card" data-form="inflow" novalidate><div class="row between"><h2>Receive stock</h2><span class="pill dark">${docNo('GRN-')}</span></div>
    <div class="form-grid"><div class="fld"><label for="m_date">Date</label><input class="in" id="m_date" name="date" type="date" value="${today()}" max="${today()}"></div>
    <div class="fld"><label for="m_wh">Into warehouse</label><select class="in" id="m_wh" name="wh">${whOptions(wh)}</select></div>
    <div class="fld"><label for="m_type">Source</label><select class="in" id="m_type" name="type"><option value="production">Kitchen production</option><option value="purchase">Supplier purchase</option><option value="return">Customer return</option><option value="other-in">Other receipt</option></select></div>
    <div class="fld"><label for="m_party">Kitchen / supplier</label><input class="in" id="m_party" name="party" placeholder="e.g. Village kitchen team"></div>
    <div class="fld"><label for="m_ref">Invoice / reference</label><input class="in" id="m_ref" name="ref" placeholder="optional"></div></div>
    <div class="lines" id="lines">${lineIn(sku)}${sku ? '' : lineIn('')}</div>
    <div class="row between"><button type="button" class="btn sm ghost" data-addline="in">+ Add line</button><span class="small muted" id="sum"></span></div>
    <div class="fld"><label for="m_note">Note</label><input class="in" id="m_note" name="note" placeholder="optional"></div>
    <p class="err" id="formErr" hidden></p>
    <div class="row" style="justify-content:flex-end"><button class="btn green">Save receipt</button></div></form>`;
  const reason = q.get('reason') || 'damaged';
  return `<form class="card" data-form="outflow" novalidate><div class="row between"><h2>Issue stock</h2><span class="pill dark">${docNo('OUT-')}</span></div>
    <div class="form-grid"><div class="fld"><label for="m_date">Date</label><input class="in" id="m_date" name="date" type="date" value="${today()}" max="${today()}"></div>
    <div class="fld"><label for="m_wh">From warehouse</label><select class="in" id="m_wh" name="wh">${whOptions(wh)}</select></div>
    <div class="fld"><label for="m_type">Reason</label><select class="in" id="m_type" name="type">${['damaged', 'sample', 'b2b', 'internal', 'to-kitchen', 'other-out'].map(t => `<option value="${t}"${t === reason ? ' selected' : ''}>${tlabel(t)}</option>`).join('')}</select></div>
    <div class="fld"><label for="m_party">Issued to</label><input class="in" id="m_party" name="party" placeholder="e.g. customer, event, store"></div>
    <div class="fld"><label for="m_ref">Reference</label><input class="in" id="m_ref" name="ref" placeholder="optional"></div></div>
    <div class="lines" id="lines">${lineOut(sku, wh)}${sku ? '' : lineOut('', wh)}</div>
    <div class="row between"><button type="button" class="btn sm ghost" data-addline="out">+ Add line</button><span class="small muted" id="sum"></span></div>
    <div class="fld"><label for="m_note">Note</label><input class="in" id="m_note" name="note" placeholder="optional"></div>
    <p class="err" id="formErr" hidden></p>
    <div class="row" style="justify-content:flex-end"><button class="btn">Save issue</button></div></form>`;
}
function docTable(dir, types) {
  const docs = {};
  SF.ledger.filter(m => m.dir === dir && (!types || types.includes(m.type)) && m.type !== 'opening').forEach(m => { (docs[m.doc] = docs[m.doc] || { doc: m.doc, ts: m.ts, type: m.type, wh: m.wh, party: m.party, ref: m.ref, lines: [] }).lines.push(m); });
  const list = Object.values(docs).sort((a, b) => b.ts - a.ts).slice(0, 40);
  return `<section class="card"><h2>${dir === 'in' ? 'Recent receipts' : 'Recent issues & sales'}</h2>
  ${list.length ? `<div class="tbl-wrap"><table><thead><tr><th>Date</th><th>Document</th><th>Type</th><th>${dir === 'in' ? 'From' : 'To'}</th><th>Warehouse</th><th class="num">Lines</th><th class="num">Units</th>${dir === 'in' ? '<th class="num">Cost</th>' : '<th class="num">Value</th>'}</tr></thead><tbody>
  ${list.map(d => { const u = d.lines.reduce((n, m) => n + m.qty, 0), val = d.lines.reduce((n, m) => n + m.qty * (dir === 'in' ? (m.cost || 0) : ((skuInfo(m.sku).s || {}).price || 0)), 0);
    return `<tr style="cursor:pointer" data-doc="${esc(d.doc)}"><td class="small">${dstr(d.ts)}</td><td><b>${esc(d.doc)}</b></td><td class="small">${esc(tlabel(d.type))}</td><td class="small">${esc(d.party || '—')}</td><td class="small">${esc(whName(d.wh))}</td><td class="num">${d.lines.length}</td><td class="num ${dir === 'in' ? 'in-pos' : 'out-neg'}">${dir === 'in' ? '+' : '−'}${u}</td><td class="num">${val ? rs(val) : '—'}</td></tr>`; }).join('')}</tbody></table></div>` : `<p class="empty">Nothing recorded yet.</p>`}</section>`;
}
V.inflow = q => moveForm('in', q) + docTable('in');
V.outflow = q => moveForm('out', q) + docTable('out');

V.transfer = q => {
  const whs = SF.settings.warehouses;
  if (whs.length < 2) return `<section class="card"><h2>Transfers between warehouses</h2><p>You have one warehouse. Add another in <a href="#/settings">Settings</a> (for example a kitchen store or a second city) to move stock between them.</p></section>`;
  return `<form class="card" data-form="transfer" novalidate><div class="row between"><h2>Move stock between warehouses</h2><span class="pill dark">${docNo('TRF-')}</span></div>
    <div class="form-grid"><div class="fld"><label for="m_date">Date</label><input class="in" id="m_date" name="date" type="date" value="${today()}" max="${today()}"></div>
    <div class="fld"><label for="m_wh">From</label><select class="in" id="m_wh" name="wh">${whOptions(whs[0].id)}</select></div>
    <div class="fld"><label for="m_to">To</label><select class="in" id="m_to" name="to">${whOptions(whs[1].id)}</select></div>
    <div class="fld"><label for="m_ref">Reference</label><input class="in" id="m_ref" name="ref" placeholder="e.g. vehicle / courier"></div></div>
    <div class="lines" id="lines">${lineOut(q.get('sku') || '', whs[0].id)}</div>
    <div class="row between"><button type="button" class="btn sm ghost" data-addline="out">+ Add line</button><span class="small muted" id="sum"></span></div>
    <p class="err" id="formErr" hidden></p>
    <div class="row" style="justify-content:flex-end"><button class="btn dark">Save transfer</button></div></form>` + docTable('out', ['transfer-out']);
};

V.orders = q => {
  const st = q.get('st') || 'open';
  let os = orders().map(o => ({ ...o, st: ordStatus(o) }));
  if (st === 'open') os = os.filter(o => ['Placed', 'Packed'].includes(o.st)); else if (st !== 'all') os = os.filter(o => o.st === st);
  const link = v => '#/orders?st=' + v;
  const lineTxt = l => { const p = SF.product(l.id); if (!p) return 'Removed product × ' + l.q; const z = (l.k && p.sizes.find(s => s.k === l.k)) || p.sizes[l.s] || { label: '?' }; return `${esc(p.name)} (${esc(z.label)}) × ${l.q}`; };
  return `<div class="toolbar"><div class="seg">${[['open', 'To dispatch'], ['Shipped', 'Shipped'], ['Delivered', 'Delivered'], ['Cancelled', 'Cancelled'], ['all', 'All']].map(([k, v]) => `<a href="${link(k)}" class="${st === k ? 'on' : ''}">${v}</a>`).join('')}</div></div>
  <p class="small muted">Orders placed on the store take stock out of the default warehouse straight away. Cancelling an order puts its stock back.</p>
  ${os.length ? `<div class="tbl-wrap"><table><thead><tr><th>Order</th><th>Customer</th><th>Items</th><th class="num">Total</th><th>Status</th></tr></thead><tbody>
  ${os.map(o => `<tr><td><b>#${o.no}</b><br><span class="small muted">${dtstr(o.date)} · ${esc(o.pay || '')}</span></td>
    <td class="small"><b>${esc(o.addr.name)}</b><br>${esc(o.addr.phone)}<br><span class="muted">${esc(o.addr.line)}, ${esc(o.addr.city)} ${esc(o.addr.pincode)}${o.addr.where === 'abroad' ? ' (abroad)' : ''}</span></td>
    <td class="small">${o.lines.map(lineTxt).join('<br>')}</td><td class="num"><b>${rs(o.total)}</b></td>
    <td><select class="in" data-ost="${o.no}" style="min-width:130px" aria-label="Status of order ${o.no}"${o.st === 'Cancelled' ? ' disabled' : ''}>${ORDER_ST.map(s => `<option${s === o.st ? ' selected' : ''}>${s}</option>`).join('')}</select></td></tr>`).join('')}
  </tbody></table></div>` : '<section class="card"><p class="empty">No orders here. Place a test order on the store and it shows up here.</p></section>'}`;
};

V.ledger = q => {
  const sku = q.get('sku') || '', type = q.get('type') || '', wh = q.get('wh') || '', from = q.get('from') || '', to = q.get('to') || '', s = (q.get('q') || '').toLowerCase();
  let rows = SF.ledger.filter(m => (!sku || m.sku === sku) && (!type || m.type === type) && (!wh || m.wh === wh) && (!from || m.ts >= new Date(from).getTime()) && (!to || m.ts < new Date(to).getTime() + 864e5));
  if (s) rows = rows.filter(m => { const i = skuInfo(m.sku); return (i.name + ' ' + i.size + ' ' + (m.doc || '') + ' ' + (m.party || '') + ' ' + (m.ref || '') + ' ' + (m.batch || '')).toLowerCase().includes(s); });
  let bal = 0; const withBal = sku ? rows.map(m => (bal += m.dir === 'in' ? m.qty : -m.qty, { ...m, bal })) : rows;
  const shown = withBal.slice().reverse().slice(0, 400);
  const si = sku && skuInfo(sku);
  return `${si ? `<div class="row between card" style="flex-direction:row"><div><p class="small muted">Showing history for</p><h2>${esc(si.name)} · ${esc(si.size)}</h2></div><div class="row"><span class="pill ${SF.stock(sku) > 0 ? 'ok' : 'bad'}">${SF.stock(sku)} on hand</span><a class="btn sm ghost" href="#/ledger">Show all</a></div></div>` : ''}
  <div class="toolbar"><input class="in" type="search" placeholder="Search product, document, batch…" value="${esc(q.get('q') || '')}" data-qs="q">
    <select class="in" data-qs="type"><option value="">All types</option>${Object.entries(TYPES).map(([k, [l, d]]) => `<option value="${k}"${k === type ? ' selected' : ''}>${d === 'in' ? '↓' : '↑'} ${l}</option>`).join('')}</select>
    ${SF.settings.warehouses.length > 1 ? `<select class="in" data-qs="wh"><option value="">All warehouses</option>${whOptions(wh)}</select>` : ''}
    <label class="small row" style="gap:6px">From <input class="in" type="date" value="${from}" data-qs="from" style="flex:0 1 160px"></label><label class="small row" style="gap:6px">To <input class="in" type="date" value="${to}" data-qs="to" style="flex:0 1 160px"></label>
    <button class="btn sm ghost" data-export="ledger">Export CSV</button></div>
  <p class="small muted">${rows.length} movements · <span class="in-pos">+${num(rows.filter(m => m.dir === 'in').reduce((n, m) => n + m.qty, 0))}</span> in · <span class="out-neg">−${num(rows.filter(m => m.dir === 'out').reduce((n, m) => n + m.qty, 0))}</span> out${rows.length > 400 ? ' · showing latest 400' : ''}</p>
  <div class="tbl-wrap"><table><thead><tr><th>When</th><th>Document</th><th>Type</th>${sku ? '' : '<th>Product</th>'}<th>Warehouse</th><th class="num">In</th><th class="num">Out</th>${sku ? '<th class="num">Balance</th>' : ''}<th>Party / ref / batch</th></tr></thead><tbody>
  ${shown.map(m => { const i = skuInfo(m.sku); return `<tr><td class="small">${dtstr(m.ts)}</td><td><b class="small">${esc(m.doc || '')}</b></td><td class="small">${esc(tlabel(m.type))}</td>${sku ? '' : `<td><a href="#/ledger?sku=${encodeURIComponent(m.sku)}" style="color:inherit"><b>${esc(i.name)}</b></a> <span class="small muted">· ${esc(i.size)}</span></td>`}
    <td class="small">${esc(whName(m.wh))}</td><td class="num in-pos">${m.dir === 'in' ? '+' + m.qty : ''}</td><td class="num out-neg">${m.dir === 'out' ? '−' + m.qty : ''}</td>${sku ? `<td class="num"><b>${m.bal}</b></td>` : ''}
    <td class="small muted">${[m.party, m.ref, m.batch && 'Batch ' + m.batch, m.exp && 'BB ' + m.exp, m.note].filter(Boolean).map(esc).join(' · ') || '—'}</td></tr>`; }).join('') || '<tr><td colspan="9" class="empty">No movements match.</td></tr>'}
  </tbody></table></div>`;
};

V.settings = () => {
  const s = SF.settings;
  return `<div class="grid2" style="align-items:start">
  <section class="card"><h2>Warehouses</h2><p class="small muted">Stock is tracked per warehouse. Orders take stock from the default one.</p>
    ${s.warehouses.map(w => { const units = SF.skus().reduce((n, x) => n + SF.stock(x.sku, w.id), 0); return `<div class="row"><input class="in" value="${esc(w.name)}" data-whname="${w.id}" style="flex:1" aria-label="Warehouse name"><span class="pill">${units} units</span>${w.id === s.defaultWh ? '<span class="pill ok">Default</span>' : `<button class="btn sm ghost" data-whdef="${w.id}">Make default</button>`}${s.warehouses.length > 1 && !units && w.id !== s.defaultWh ? `<button class="btn sm danger" data-whdel="${w.id}">Remove</button>` : ''}</div>`; }).join('')}
    <form class="row" data-form="addwh"><input class="in" name="name" placeholder="New warehouse, e.g. Kitchen store – Munagala" style="flex:1" aria-label="New warehouse name"><button class="btn sm">Add</button></form></section>
  <section class="card"><h2>Categories</h2>
    ${s && SF.catalog.cats.map(c => `<div class="row"><input class="in" value="${esc(c.name)}" data-catname="${c.id}" style="flex:1" aria-label="Category name"><span class="pill">${SF.catalog.products.filter(p => p.cat === c.id).length} products</span></div>`).join('')}
    <form class="row" data-form="addcat"><input class="in" name="name" placeholder="New category" style="flex:1" aria-label="New category name"><button class="btn sm">Add</button></form></section>
  <section class="card"><h2>Stock alerts</h2><div class="fld"><label for="s_low">Default low-stock level (units per size)</label><input class="in" id="s_low" type="number" min="0" value="${s.lowDefault}" data-setlow style="max-width:160px"></div><p class="small muted">Products can override this on their edit page. The store shows “Only N left” at this level.</p></section>
  <section class="card"><h2>Admin PIN</h2><form class="row" data-form="pin"><input class="in" name="pin" type="password" inputmode="numeric" minlength="4" maxlength="8" placeholder="New 4–8 digit PIN" style="flex:1" aria-label="New PIN"><button class="btn sm">Change</button></form><p class="small muted">This only gates the demo screen in this browser. Real admin security needs a server login.</p></section>
  <section class="card" style="grid-column:1/-1"><h2>Data</h2><p class="small muted">Everything is stored in this browser only. Export a backup before clearing browser data, or to move it to another device.</p>
    <div class="row"><button class="btn sm ghost" data-backup>Export backup (JSON)</button><label class="btn sm ghost" style="cursor:pointer">Import backup<input type="file" accept="application/json" data-restore hidden></label><button class="btn sm danger" data-reset>Reset to demo data</button></div></section></div>`;
};

// ---------- router ----------
const TITLES = { dashboard: 'Dashboard', products: 'Products & prices', inventory: 'Inventory', inflow: 'Inflow · receive stock', outflow: 'Outflow · issue stock', transfer: 'Transfers', orders: 'Orders', ledger: 'Stock ledger', settings: 'Settings' };
function route() {
  if (!pinOk()) return gate();
  const h = location.hash.slice(2) || 'dashboard', [path, qs] = h.split('?'), [r, sub] = path.split('/'), q = new URLSearchParams(qs || '');
  const html = r === 'products' && sub ? V.productEdit(sub) : (V[r] || V.dashboard)(q);
  view.innerHTML = html;
  $('#title').textContent = r === 'products' && sub ? (sub === 'new' ? 'New product' : 'Edit product') : TITLES[r] || 'Dashboard';
  document.title = $('#title').textContent + ' · Sitara Foods admin';
  $$('#nav a').forEach(a => a.classList.toggle('on', a.dataset.r === (TITLES[r] ? r : 'dashboard')));
  side.classList.remove('open'); scrim.hidden = true;
  badges(); updateSum(); $$('.line [name=sku]').forEach(availFor);
  if (!keepScroll) window.scrollTo(0, 0); keepScroll = false;
}
let keepScroll = false;
const rerender = () => { keepScroll = true; const y = scrollY; route(); scrollTo(0, y); };
addEventListener('hashchange', route);
addEventListener('storage', e => { if (e.key && e.key.startsWith('sf_')) { SF.reload(); if (!document.activeElement || !document.activeElement.closest('form')) rerender(); } });

// ---------- interactions ----------
function setQs(k, v) { const [path, qs] = location.hash.slice(1).split('?'); const u = new URLSearchParams(qs || ''); v ? u.set(k, v) : u.delete(k); location.hash = path + (u.toString() ? '?' + u : ''); }
let qsT;
document.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.qs !== undefined && t.type === 'search') { clearTimeout(qsT); qsT = setTimeout(() => { setQs(t.dataset.qs, t.value.trim()); requestAnimationFrame(() => { const i = $(`[data-qs="${t.dataset.qs}"]`); if (i) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); } }); }, 250); }
  if (t.closest('.line')) { updateSum(); if (t.name === 'qty') availFor($('[name=sku]', t.closest('.line'))); }
  if (t.classList.contains('bad')) t.classList.remove('bad');
});
document.addEventListener('change', e => {
  const t = e.target, d = t.dataset;
  if (d.qs !== undefined && t.type !== 'search') setQs(d.qs, t.value);
  if (d.live) { const p = SF.product(d.live); p.hidden = !t.checked; SF.saveCatalog(); toast(`${p.name} ${p.hidden ? 'hidden from' : 'shown in'} the store`); badges(); }
  if (t.name === 'sku' && t.closest('.line')) { availFor(t); updateSum(); }
  if (t.id === 'm_wh' && $('[data-form=outflow],[data-form=transfer]')) $$('.line [name=sku]').forEach(s => { const v = s.value; s.innerHTML = '<option value="">Choose…</option>' + skuOptions(v, t.value); availFor(s); });
  if (d.ost) setOrderStatus(+d.ost, t.value, t);
  if (d.whname) { const w = SF.settings.warehouses.find(x => x.id === d.whname); w.name = t.value.trim() || w.name; SF.saveSettings(); toast('Warehouse renamed'); }
  if (d.catname) { const c = SF.catalog.cats.find(x => x.id === d.catname); c.name = t.value.trim() || c.name; SF.saveCatalog(); toast('Category renamed'); }
  if (d.setlow !== undefined) { SF.settings.lowDefault = Math.max(0, +t.value || 0); SF.saveSettings(); toast('Low-stock level saved'); badges(); }
  if (t.id === 'f_file' && t.files[0]) loadImage(t.files[0]);
  if (d.restore !== undefined && t.files[0]) restore(t.files[0]);
});
function availFor(sel) {
  const l = sel.closest('.line'), a = $('.avail', l); if (!a) return;
  const wh = ($('#m_wh') || {}).value, q = sel.value ? SF.stock(sel.value, wh) : null, want = +($('[name=qty]', l).value || 0);
  a.textContent = q === null ? '' : `${q} available in ${whName(wh)}`;
  a.style.color = q !== null && want > q ? 'var(--bad)' : '';
}
function updateSum() {
  const el = $('#sum'); if (!el) return;
  let u = 0, v = 0; $$('.line').forEach(l => { const q = +($('[name=qty]', l).value || 0), c = $('[name=cost]', l), sku = $('[name=sku]', l).value; u += q; v += q * (c ? +(c.value || 0) : ((sku && (skuInfo(sku).s || {}).price) || 0)); });
  el.textContent = u ? `${u} units · ${$('[name=cost]') ? 'cost' : 'value'} ${rs(v)}` : '';
}
function setOrderStatus(no, st, sel) {
  const os = orders(), o = os.find(x => x.no === no); if (!o) return;
  if (st === 'Cancelled') {
    if (!confirm(`Cancel order #${no}? Its ${o.count} items go back into stock.`)) { sel.value = ordStatus(o); return; }
    SF.record(o.lines.map(l => { const p = SF.product(l.id); const z = p && ((l.k && p.sizes.find(s => s.k === l.k)) || p.sizes[l.s]); return z && { dir: 'in', type: 'return', sku: SF.sku(p.id, z.k), qty: l.q, ref: 'Order #' + no, note: 'Order cancelled' }; }).filter(Boolean), { doc: 'CXL-' + no });
  }
  o.status = st; o.adminSet = true; LS.set('orders', os); toast(`Order #${no} marked ${st}`); rerender();
}
function loadImage(file) {
  const r = new FileReader();
  r.onload = () => { const img = new Image(); img.onload = () => { const s = Math.min(1, 600 / Math.max(img.width, img.height)), c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); draftImg = c.toDataURL('image/jpeg', .82); const d = $('#imgdrop'); d.style.backgroundImage = `url('${draftImg}')`; d.firstChild && d.firstChild.nodeType === 3 && (d.firstChild.textContent = ''); $('#f_img').value = ''; toast('Photo ready, save to keep it'); }; img.src = r.result; };
  r.readAsDataURL(file);
}
function restore(file) {
  const r = new FileReader();
  r.onload = () => { try { const d = JSON.parse(r.result); if (!d.catalog || !d.ledger) throw 0; if (!confirm('Replace all admin data in this browser with this backup?')) return; ['catalog', 'ledger', 'settings', 'orders'].forEach(k => d[k] !== undefined && LS.set(k, d[k])); SF.reload(); toast('Backup restored'); rerender(); } catch (e) { alert('That file is not a Sitara Foods backup.'); } };
  r.readAsText(file);
}
document.addEventListener('click', e => {
  const t = e.target.closest('[data-addline],[data-rmline],[data-addsize],[data-rmsize],[data-del],[data-dup],[data-count],[data-export],[data-doc],[data-whdef],[data-whdel],[data-backup],[data-reset],#imgdrop');
  if (!t) return; const d = t.dataset;
  if (t.id === 'imgdrop') { if (e.target.id !== 'f_file') { e.preventDefault(); $('#f_file').click(); } return; }
  if (d.addline) { const wh = ($('#m_wh') || {}).value; $('#lines').insertAdjacentHTML('beforeend', d.addline === 'in' ? lineIn('') : lineOut('', wh)); $('#lines .line:last-child select').focus(); }
  else if ('rmline' in d) { if ($$('.line').length > 1) t.closest('.line').remove(); else $$('input,select', t.closest('.line')).forEach(i => i.value = ''); updateSum(); }
  else if ('addsize' in d) { $('#sizeRows').insertAdjacentHTML('beforeend', sizeRow({ k: '', label: '', price: '', cost: null }, null)); $('#sizeRows tr:last-child input').focus(); }
  else if ('rmsize' in d) { const tr = t.closest('tr'), id = $('form[data-form=product]').dataset.id, k = tr.dataset.k; const q = k && id !== 'new' ? SF.stock(SF.sku(id, k)) : 0; if ($$('#sizeRows tr').length === 1) return toast('A product needs at least one size'); if (q > 0 && !confirm(`This size still has ${q} in stock. Remove it from sale anyway? Its history stays in the ledger.`)) return; tr.remove(); }
  else if (d.del) { const p = SF.product(d.del), q = p.sizes.reduce((n, z) => n + SF.stock(SF.sku(p.id, z.k)), 0); if (!confirm(`Delete “${p.name}”?${q ? `\n\n${q} units are still in stock. Consider switching it off (hide) instead.` : ''}\n\nIts stock history stays in the ledger. This can't be undone.`)) return; SF.catalog.products = SF.catalog.products.filter(x => x.id !== p.id); SF.saveCatalog(); toast('Product deleted'); rerender(); }
  else if (d.dup) { const p = SF.product(d.dup), c = JSON.parse(JSON.stringify(p)); c.id = uniqueId(p.name + '-copy'); c.name = p.name + ' (copy)'; c.hidden = true; c.n = 0; c.r = 0; c.best = false; SF.catalog.products.splice(SF.catalog.products.indexOf(p) + 1, 0, c); SF.saveCatalog(); toast('Duplicated as hidden draft'); location.hash = '#/products/' + c.id; }
  else if (d.count) countModal(d.count);
  else if (d.export === 'inventory') csv([['Product', 'Size', 'Category', 'Price', ...SF.settings.warehouses.map(w => w.name), 'Total', 'Low level']].concat(SF.skus().map(x => [x.p.name, x.s.label, catName(x.p.cat), x.s.price, ...SF.settings.warehouses.map(w => SF.stock(x.sku, w.id)), SF.stock(x.sku), SF.lowOf(x.p)])), `sitara-inventory-${today()}.csv`);
  else if (d.export === 'ledger') csv([['Date', 'Document', 'Type', 'Direction', 'Product', 'Size', 'Warehouse', 'Qty', 'Unit cost', 'Batch', 'Made on', 'Best before', 'Party', 'Reference', 'Note']].concat(SF.ledger.map(m => { const i = skuInfo(m.sku); return [new Date(m.ts).toISOString(), m.doc, tlabel(m.type), m.dir, i.name, i.size, whName(m.wh), m.qty, m.cost ?? '', m.batch ?? '', m.mfg ?? '', m.exp ?? '', m.party ?? '', m.ref ?? '', m.note ?? '']; })), `sitara-ledger-${today()}.csv`);
  else if (d.doc) docModal(d.doc);
  else if (d.whdef) { SF.settings.defaultWh = d.whdef; SF.saveSettings(); toast('Default warehouse changed'); rerender(); }
  else if (d.whdel) { SF.settings.warehouses = SF.settings.warehouses.filter(w => w.id !== d.whdel); SF.saveSettings(); rerender(); }
  else if ('backup' in d) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'sitara-admin', at: new Date().toISOString(), catalog: SF.catalog, ledger: SF.ledger, settings: SF.settings, orders: orders() }, null, 1)], { type: 'application/json' })); a.download = `sitara-backup-${today()}.json`; a.click(); }
  else if ('reset' in d) { if (!confirm('Reset products, prices, stock, warehouses and orders in this browser back to the demo data? Export a backup first if you need it.')) return; ['catalog', 'ledger', 'settings', 'orders', 'cart'].forEach(k => localStorage.removeItem('sf_' + k)); location.reload(); }
});
const uniqueId = name => { let b = SF.slug(name), id = b, i = 2; while (SF.product(id)) id = b + '-' + i++; return id; };
function countModal(sku) {
  const i = skuInfo(sku), wh = SF.settings.defaultWh, q = SF.stock(sku, wh);
  modal(`<h2>Stock count</h2><p><b>${esc(i.name)}</b> · ${esc(i.size)}</p>
  <form data-form="count" data-sku="${sku}" class="form-grid" novalidate><div class="fld"><label for="c_wh">Warehouse</label><select class="in" id="c_wh" name="wh">${whOptions(wh)}</select></div>
  <div class="fld"><label for="c_q">Counted on shelf</label><input class="in" id="c_q" name="q" type="number" min="0" step="1" inputmode="numeric" value="${q}"></div>
  <p class="small muted" style="grid-column:1/-1" id="c_diff">System says ${q}. Saving records the difference as a stock-count adjustment.</p>
  <div class="row" style="grid-column:1/-1;justify-content:flex-end"><button type="button" class="btn ghost" data-close>Cancel</button><button class="btn">Save count</button></div></form>`);
  const upd = () => { const w = $('#c_wh').value, sys = SF.stock(sku, w), c = +$('#c_q').value || 0, df = c - sys; $('#c_diff').innerHTML = `System says ${sys}. ${df ? `Difference: <b class="${df > 0 ? 'in-pos' : 'out-neg'}">${df > 0 ? '+' : ''}${df}</b>, recorded as a stock-count adjustment.` : 'No difference.'}`; };
  $('#c_q').addEventListener('input', upd); $('#c_wh').addEventListener('change', upd); $('#c_q').select();
}
function docModal(doc) {
  const ms = SF.ledger.filter(m => m.doc === doc); if (!ms.length) return; const m0 = ms[0];
  modal(`<div class="row between"><h2>${esc(doc)}</h2><button class="icon" data-close aria-label="Close"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <p class="small muted">${dtstr(m0.ts)} · ${esc(tlabel(m0.type))} · ${esc(whName(m0.wh))}${m0.party ? ' · ' + esc(m0.party) : ''}${m0.ref ? ' · Ref ' + esc(m0.ref) : ''}</p>
  <div class="tbl-wrap"><table style="min-width:0"><tbody>${ms.map(m => { const i = skuInfo(m.sku); return `<tr><td><b>${esc(i.name)}</b> <span class="small muted">· ${esc(i.size)}</span>${m.batch || m.exp ? `<br><span class="small muted">${[m.batch && 'Batch ' + m.batch, m.mfg && 'Made ' + m.mfg, m.exp && 'Best before ' + m.exp].filter(Boolean).map(esc).join(' · ')}</span>` : ''}</td><td class="num ${m.dir === 'in' ? 'in-pos' : 'out-neg'}">${m.dir === 'in' ? '+' : '−'}${m.qty}</td><td class="num small">${m.cost ? rs(m.cost) + ' ea' : ''}</td></tr>`; }).join('')}</tbody></table></div>
  ${m0.note ? `<p class="small">Note: ${esc(m0.note)}</p>` : ''}`);
}

document.addEventListener('submit', e => {
  const f = e.target, k = f.dataset.form; if (!k) return; e.preventDefault();
  const err = msg => { const el = $('#formErr', f); if (el) { el.textContent = msg; el.hidden = !msg; } else if (msg) toast(msg); };
  const ts = () => { const d = f.date && f.date.value; const now = new Date(); if (!d || d === today()) return Date.now(); const t = new Date(d + 'T' + now.toTimeString().slice(0, 8)); return t.getTime(); };
  if (k === 'inflow' || k === 'outflow' || k === 'transfer') {
    const { lines, errs } = readLines(f); if (errs.length) return err(errs[0]);
    const wh = f.wh.value;
    if (k !== 'inflow') {
      const need = {}; lines.forEach(l => need[l.sku] = (need[l.sku] || 0) + l.qty);
      const short = Object.entries(need).find(([s, q]) => q > SF.stock(s, wh));
      if (short) { const i = skuInfo(short[0]); return err(`Not enough ${i.name} (${i.size}) in ${whName(wh)}: ${SF.stock(short[0], wh)} available, ${short[1]} requested.`); }
    }
    if (k === 'transfer' && f.to.value === wh) return err('Choose two different warehouses.');
    const base = { party: f.party ? f.party.value.trim() : '', ref: f.ref.value.trim(), note: f.note ? f.note.value.trim() : '' };
    let doc;
    if (k === 'inflow') doc = SF.record(lines.map(l => ({ ...base, ...l, dir: 'in', type: f.type.value, wh })), { ts: ts(), doc: docNo('GRN-') });
    else if (k === 'outflow') doc = SF.record(lines.map(l => ({ ...base, ...l, dir: 'out', type: f.type.value, wh })), { ts: ts(), doc: docNo('OUT-') });
    else { doc = docNo('TRF-'); const t0 = ts(); SF.record(lines.map(l => ({ ...base, ...l, dir: 'out', type: 'transfer-out', wh, party: whName(f.to.value) })), { ts: t0, doc }); SF.record(lines.map(l => ({ ...base, ...l, dir: 'in', type: 'transfer-in', wh: f.to.value, party: whName(wh) })), { ts: t0, doc }); }
    toast(`${doc} saved · ${lines.reduce((n, l) => n + l.qty, 0)} units ${k === 'inflow' ? 'received' : k === 'outflow' ? 'issued' : 'moved'}`);
    location.hash = '#/' + (k === 'transfer' ? 'transfer' : k); rerender();
  }
  if (k === 'count') {
    const sku = f.dataset.sku, wh = f.wh.value, c = +f.q.value, sys = SF.stock(sku, wh);
    if (!(c >= 0) || c % 1) return toast('Enter a whole number');
    if (c !== sys) SF.record([{ dir: c > sys ? 'in' : 'out', type: c > sys ? 'adjust-in' : 'adjust-out', sku, wh, qty: Math.abs(c - sys), note: `Counted ${c}, system ${sys}` }], { doc: docNo('CNT-') });
    closeModal(); toast(c === sys ? 'Count matches, nothing changed' : `Adjusted by ${c > sys ? '+' : '−'}${Math.abs(c - sys)}`); rerender();
  }
  if (k === 'product') {
    const id = f.dataset.id, isNew = id === 'new', name = f.name.value.trim();
    $$('.in', f).forEach(i => i.classList.remove('bad'));
    if (!name) { f.name.classList.add('bad'); f.name.focus(); return toast('Add a product name'); }
    const rows = $$('#sizeRows tr'), sizes = [], labels = new Set(); let bad = false;
    rows.forEach(tr => {
      const L = $('[name=slabel]', tr), Pr = $('[name=sprice]', tr), label = L.value.trim(), price = +Pr.value;
      if (!label) { L.classList.add('bad'); bad = true; } if (!(price > 0)) { Pr.classList.add('bad'); bad = true; }
      if (labels.has(label.toLowerCase())) { L.classList.add('bad'); bad = true; } labels.add(label.toLowerCase());
      const cost = $('[name=scost]', tr).value, open = $('[name=sopen]', tr);
      sizes.push({ k: tr.dataset.k || '', label, price, cost: cost === '' ? null : +cost, open: open ? +(open.value || 0) : 0 });
    });
    if (bad) return toast('Check the highlighted sizes: each needs a unique name and a price above 0');
    const p = isNew ? { id: uniqueId(name), r: 0, n: 0 } : SF.product(id);
    const used = new Set(p.sizes ? p.sizes.map(z => z.k) : []);
    sizes.forEach(z => { if (!z.k) { let k = SF.slug(z.label), i = 2; while (used.has(k)) k = SF.slug(z.label) + '-' + i++; z.k = k; used.add(k); } });
    Object.assign(p, { name, sub: f.sub.value.trim(), cat: f.cat.value, tags: f.tags.value.split(',').map(s => s.trim()).filter(Boolean), low: f.low.value === '' ? null : Math.max(0, +f.low.value), hidden: !f.live.checked, best: f.best.checked,
      img: draftImg || f.img.value.trim() || (p.img && p.img.startsWith('data:') ? p.img : '') || 'images/gifts.jpg',
      desc: f.desc.value.trim(), ingredients: f.ingredients.value.trim(), enjoy: f.enjoy.value.trim(), shelf: f.shelf.value.trim(), storage: f.storage.value.trim(), oil: f.oil.value.trim(),
      sizes: sizes.map(({ open, ...z }) => z) });
    if (isNew) SF.catalog.products.push(p);
    if (!SF.saveCatalog()) return;
    const opening = sizes.filter(z => z.open > 0);
    if (opening.length) SF.record(opening.map(z => ({ dir: 'in', type: 'other-in', sku: SF.sku(p.id, z.k), qty: z.open, cost: z.cost ?? undefined, note: 'Opening stock for new product' })), { doc: docNo('GRN-') });
    toast(isNew ? `${name} created${p.hidden ? ' (hidden)' : ' and live in the store'}` : 'Changes saved');
    location.hash = '#/products';
  }
  if (k === 'addwh') { const n = f.name.value.trim(); if (!n) return; let id = SF.slug(n), i = 2; while (SF.settings.warehouses.some(w => w.id === id)) id = SF.slug(n) + '-' + i++; SF.settings.warehouses.push({ id, name: n }); SF.saveSettings(); toast('Warehouse added'); rerender(); }
  if (k === 'addcat') { const n = f.name.value.trim(); if (!n) return; let id = SF.slug(n), i = 2; while (SF.catalog.cats.some(c => c.id === id)) id = SF.slug(n) + '-' + i++; SF.catalog.cats.push({ id, name: n, img: 'images/gifts.jpg', blurb: '' }); SF.saveCatalog(); toast('Category added'); rerender(); }
  if (k === 'pin') { const v = f.pin.value.trim(); if (!/^\d{4,8}$/.test(v)) return toast('Use 4 to 8 digits'); LS.set('adminpin', v); f.reset(); toast('PIN changed'); }
});

gate();
})();
