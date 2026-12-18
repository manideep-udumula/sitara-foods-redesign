(() => {
const $ = (s, el = document) => el.querySelector(s);
const view = $('#view');
if (window.SF) SF.applyToStorefront();
const byId = Object.fromEntries(P.map(p => [p.id, p]));
const skuOf = (id, s) => { const p = byId[id]; return p && p.sizes[s] ? id + ':' + (p.sizes[s][2] || s) : ''; };
const avail = (id, s) => window.SF ? Math.max(0, SF.stock(skuOf(id, s))) : 99;
const lowAt = id => window.SF ? SF.lowOf(byId[id]) : 0;
const firstIn = id => { const p = byId[id]; const i = p.sizes.findIndex((_, k) => avail(id, k) > 0); return i; };
const catById = Object.fromEntries(CATS.map(c => [c.id, c]));
const rs = n => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const GIFT_AT = 799, COUPON = 'SITARA5';

// ---------- state (kept in this browser only) ----------
const store = {
  get(k, d) { try { const v = localStorage.getItem('sf_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('sf_' + k, JSON.stringify(v)); } catch (e) {} }
};
let cart = store.get('cart', []).map(l => { const p = byId[l.id]; if (!p) return null; if (l.k) { const i = p.sizes.findIndex(z => z[2] === l.k); if (i < 0) return null; l.s = i; } else if (p.sizes[l.s]) l.k = p.sizes[l.s][2]; else return null; return l; }).filter(Boolean);
let coupon = store.get('coupon', '');
let user = store.get('user', null);           // {name, phone, email}
let addrs = store.get('addrs', []);           // [{id,label,name,phone,line,pincode,city,where,def}]
let orders = store.get('orders', []);         // newest first
let wish = store.get('wish', []);             // product ids
const persist = () => { store.set('user', user); store.set('addrs', addrs); store.set('orders', orders); store.set('wish', wish); };
const initials = n => (n || '?').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('').toUpperCase();
const heartSvg = on => `<svg viewBox="0 0 24 24" aria-hidden="true" style="width:20px;height:20px;${on ? 'fill:var(--red);stroke:var(--red)' : ''}"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/></svg>`;
const save = () => { store.set('cart', cart); store.set('coupon', coupon); badges(); };
const unit = l => byId[l.id].sizes[l.s][1];
const count = () => cart.reduce((a, l) => a + l.q, 0);
const subtotal = () => cart.reduce((a, l) => a + unit(l) * l.q, 0);
let flyFrom = null, sheetOpener = null, justOrdered = false;
const SM = () => window.SFMotion || {};
function add(id, s, q = 1, quiet) {
  SM().fly && SM().fly(flyFrom);
  lastSize[id] = s;
  const p = byId[id], have = qtyOf(id, s), max = avail(id, s);
  if (have >= max) { toast(max ? `Only ${max} of ${esc(p.name)} (${esc(p.sizes[s][0])}) in stock, all in your cart` : `${esc(p.name)} (${esc(p.sizes[s][0])}) is sold out`); return false; }
  const add = Math.min(q, max - have);
  const l = cart.find(x => x.id === id && x.s === s);
  if (l) l.q += add; else cart.push({ id, s, q: add, k: p.sizes[s][2] });
  save();
  if (add < q) toast(`Only ${max} in stock, so ${add} added`, '#/cart', 'View cart');
  else if (!quiet) toast(`Added ${esc(p.name)} (${esc(p.sizes[s][0])})`, '#/cart', 'View cart');
  return true;
}
const qtyOf = (id, s) => { const l = cart.find(x => x.id === id && x.s === s); return l ? l.q : 0; };
function setQty(id, s, q) {
  const i = cart.findIndex(x => x.id === id && x.s === s);
  const max = avail(id, s);
  if (q > max) { toast(max ? `Only ${max} in stock` : 'Sold out'); q = max; }
  if (q <= 0) { if (i > -1) cart.splice(i, 1); }
  else if (i > -1) cart[i].q = q; else cart.push({ id, s, q, k: byId[id].sizes[s][2] });
  save();
}
const totalOf = id => cart.filter(l => l.id === id).reduce((n, l) => n + l.q, 0);
const linesOf = id => cart.filter(l => l.id === id);
const lastSize = {};
const stepper = (id, s, q, cls) => `<div class="${cls}" role="group" aria-label="Quantity in cart"><button data-dq="${id}:${s}:-1" aria-label="${q === 1 ? 'Remove from cart' : 'Decrease quantity'}">${q === 1 ? '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>' : '−'}</button><span aria-live="polite">${q}</span><button data-dq="${id}:${s}:1" aria-label="Increase quantity"${q >= avail(id, s) ? ' disabled title="No more in stock"' : ''}>+</button></div>`;
function badges() {
  const ta = $('#tabAcct'); if (ta) ta.textContent = user ? user.name.split(' ')[0].slice(0, 10) : 'Account';
  const n = count();
  ['#cartBadge', '#tabBadge'].forEach(s => { const b = $(s); b.hidden = !n; b.textContent = n; });
}

// ---------- UI helpers ----------
let toastT;
function toast(msg, href, label) {
  const t = $('#toast');
  t.innerHTML = `<span>${msg}</span>${href ? `<a href="${href}">${label}</a>` : ''}`;
  t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3200);
}
const stars = r => r ? `★ ${r.toFixed(1)}` : 'New';
const tagCls = p => p.cat === 'nonveg' ? 'tag nv' : 'tag';
function card(p) {
  const s0 = p.sizes[0], fi = firstIn(p.id), soldOut = fi < 0, single = p.sizes.length === 1, a0 = avail(p.id, 0);
  return `<div class="card"><button class="heart" data-wish="${p.id}" aria-pressed="${wish.includes(p.id)}" aria-label="${wish.includes(p.id) ? 'Remove from' : 'Save to'} wishlist">${heartSvg(wish.includes(p.id))}</button><a href="#/p/${p.id}"${soldOut ? ' class="is-out"' : ''}><img src="${p.img}" alt="${esc(p.name)}" loading="lazy">${soldOut ? '<span class="outtag">Sold out</span>' : ''}
  <div class="body"><p class="${tagCls(p)}">${esc(p.tags.slice(0, 2).join(' · '))}</p><p class="name">${esc(p.name)}</p>
  <p class="rate">${p.n ? `${stars(p.r)} · ${p.n} reviews` : 'New'}</p>
  <p class="price">${p.sizes.length > 1 ? '<span>From </span>' : ''}${rs(s0[1])} <span>· ${esc(s0[0])}</span></p></div></a>
  ${(() => { const t = totalOf(p.id), multi = p.sizes.length > 1;
    const ctl = t ? `<div class="cstep" role="group" aria-label="${esc(p.name)} in cart"><button data-cs="${p.id}:-1" aria-label="${t === 1 ? 'Remove from cart' : 'Decrease quantity'}">${t === 1 ? '<svg viewBox="0 0 24 24" aria-hidden="true" style="width:18px;height:18px"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg>' : '−'}</button><span aria-live="polite">${t}</span><button data-cs="${p.id}:1" aria-label="Add one more">+</button></div>`
      : soldOut ? `<button class="btn sm soldout" disabled>Sold out</button>`
      : `<button class="btn dark sm" data-add="${p.id}" aria-label="Add ${esc(p.name)} to cart">${multi ? 'Add' : 'Add ' + esc(s0[0])}</button>`;
    const note = soldOut ? '' : single && a0 <= lowAt(p.id) ? `<p class="cust lowst">Only ${a0} left</p>` : multi ? `<p class="cust">Customisable${t && linesOf(p.id).length > 1 ? ` · ${linesOf(p.id).length} sizes` : ''}</p>` : '';
    return ctl + note; })()}</div>`;
}
const footer = () => `<footer>
  <div class="field"><p style="font-weight:600;color:#fff">Get offers by email</p>
  <form class="two" data-form="news" style="gap:8px"><label for="nl" hidden>Email</label><input id="nl" class="in" type="email" placeholder="Your email" required style="flex:3"><button class="btn" style="background:var(--tur);color:var(--ink);flex:1;height:46px">Join</button></form></div>
  <div class="links"><a href="#/page/about">About us</a><a href="#/page/faq">FAQs</a><a href="#/page/shipping">Shipping &amp; returns</a><a href="#/page/track">Track order</a><a href="#/page/bulk">Bulk orders</a><a href="#/page/contact">Contact</a></div>
  <p style="line-height:1.6">wecare@sitarafoods.com · +91 79818 82581<br>Hyderabad, Telangana<br>FSSAI Lic. No. [LICENCE NO.]</p></footer>`;

// ---------- views ----------
const V = {};
V.home = () => `
<section class="sec hero"><div class="hero-img"><img class="keep-style" src="images/hero.jpg" alt="Avakaya pickle, putharekulu and kura karam podi"></div>
<p class="eyebrow">Made in small batches · Hyderabad</p><h1 style="font-size:36px">Pack the taste of home.</h1>
<p class="lead">Homemade Andhra pickles, podis, sweets and snacks. No preservatives, no added colours.</p>
<div class="two"><a class="btn" href="#/c/veg">Shop pickles</a><a class="btn ghost" href="#/c/combos">Combos &amp; gifts</a></div></section>
<div class="stats"><div><b>★ 4.9</b><span>average rating</span></div><div><b>2 lakh+</b><span>happy families</span></div><div><b>106+</b><span>countries shipped</span></div><div><b>Free</b><span>shipping in India</span></div></div>
<section class="sec"><div class="row"><h2 class="h2">Shop by category</h2><a href="#/categories" class="small">All</a></div>
<div class="cats">${CATS.map(c => `<a href="#/c/${c.id}"><img src="${c.img}" alt="">${esc(c.name)}</a>`).join('')}</div></section>
<section class="sec"><div class="row"><h2 class="h2">Bestsellers</h2><a href="#/c/veg" class="small">See all</a></div>
<div class="grid">${P.filter(p => p.best).map(card).join('')}</div></section>
<section class="band"><p class="eyebrow">Living abroad?</p><h2 style="font-size:26px">We ship home food to 106+ countries.</h2>
<ul><li>✓ Packed for long journeys</li><li>✓ Delivery in 4–9 business days</li><li>✓ Flying out? Order 7 days before you travel</li></ul>
<a class="btn light" href="#/page/abroad">How shipping abroad works</a></section>
<section class="sec"><div class="row"><h2 class="h2">Instant mixes, ready in minutes</h2><a href="#/c/mixes" class="small">See all</a></div></section>
<div class="rail">${P.filter(p => p.cat === 'mixes').map(card).join('')}</div>
<section class="story"><p class="eyebrow">Our kitchens</p><h2 style="font-size:24px">Made by women in village kitchens</h2>
<p style="font-size:15px;line-height:1.55;color:var(--body)">Every jar is made in small batches by rural women's teams, with ingredients bought from local farmers at fair prices.</p>
<a href="#/page/about" style="font-weight:600;font-size:14px">Read our story →</a></section>
<section class="sec"><div class="row"><h2 class="h2">What families say</h2><span class="small muted">Swipe →</span></div></section>
<div class="rail">${REVIEWS.map(r => `<div class="quote"><p class="stars" aria-label="5 stars">★★★★★</p><p style="font-size:14px;line-height:1.5">“${esc(r.q)}”</p><p style="font-size:13px;font-weight:600">${esc(r.who)} <span class="muted" style="font-weight:400">· ${esc(r.where)}</span></p></div>`).join('')}</div>
<section class="dashed"><h2 style="font-size:20px">Bulk, wholesale or events?</h2><p style="font-size:14px;line-height:1.5;color:#5A4A3F">Weddings, corporate gifting and stores. Tell us what you need and we'll get back with a quote.</p><a class="btn dark" href="#/page/bulk">Request a bulk quote</a></section>
${footer()}`;

V.categories = () => `<section class="sec"><h1 style="font-size:30px">Shop</h1></section>
<div style="padding:0 16px;display:flex;flex-direction:column;gap:10px">${CATS.map(c => `<a href="#/c/${c.id}" class="box" style="flex-direction:row;align-items:center;text-decoration:none;color:inherit;gap:14px">
<img src="${c.img}" alt="" style="width:64px;height:64px;border-radius:32px;object-fit:cover"><div style="flex:1"><p style="font-weight:700;font-size:16px">${esc(c.name)}</p><p class="small muted" style="margin-top:2px">${esc(c.blurb)}</p></div><span aria-hidden="true" class="muted">›</span></a>`).join('')}</div>${footer()}`;

V.cat = (id, q) => {
  const c = catById[id]; if (!c) return V.notfound();
  const sort = q.get('sort') || 'pop', f = q.get('f') || 'all';
  let list = P.filter(p => p.cat === id);
  const filters = [['all', 'All']];
  if (list.some(p => p.sizes[0][1] < 200)) filters.push(['u200', 'Under ₹200']);
  if (list.some(p => p.sizes[0][0] === T)) filters.push(['trial', 'Trial packs']);
  if (list.some(p => p.n >= 250)) filters.push(['top', 'Most reviewed']);
  if (f === 'u200') list = list.filter(p => p.sizes[0][1] < 200);
  if (f === 'trial') list = list.filter(p => p.sizes[0][0] === T);
  if (f === 'top') list = list.filter(p => p.n >= 250);
  const s = { pop: (a, b) => b.n - a.n, low: (a, b) => a.sizes[0][1] - b.sizes[0][1], high: (a, b) => b.sizes[0][1] - a.sizes[0][1], rate: (a, b) => b.r - a.r }[sort] || (() => 0);
  list = list.slice().sort(s);
  const link = (k, v) => { const p = new URLSearchParams(q); p.set(k, v); return `#/c/${id}?${p}`; };
  return `<p class="crumb"><a href="#/">Home</a> › <a href="#/categories">Shop</a> › ${esc(c.name)}</p>
  <section class="sec" style="padding-top:8px"><h1 style="font-size:30px">${esc(c.name)}</h1><p class="muted" style="font-size:14px;margin-top:-6px">${esc(c.blurb)}</p></section>
  <div class="toolbar" style="margin-top:12px">${CATS.map(x => `<a class="chip${x.id === id ? ' on' : ''}" href="#/c/${x.id}">${esc(x.name)}</a>`).join('')}</div>
  <div style="padding:14px 16px 0;display:flex;align-items:center;justify-content:space-between;gap:8px">
  <p class="small muted">${list.length} product${list.length === 1 ? '' : 's'}</p>
  <label class="small" style="display:flex;align-items:center;gap:6px">Sort <select class="chip" data-sort="${id}">${[['pop', 'Popular'], ['rate', 'Top rated'], ['low', 'Price: low to high'], ['high', 'Price: high to low']].map(([k, v]) => `<option value="${k}"${k === sort ? ' selected' : ''}>${v}</option>`).join('')}</select></label></div>
  ${filters.length > 1 ? `<div class="toolbar" style="margin-top:10px">${filters.map(([k, v]) => `<a class="chip${k === f ? ' on' : ''}" href="${link('f', k)}">${v}</a>`).join('')}</div>` : ''}
  <section class="sec" style="padding-top:14px">${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : `<div class="empty"><p>No products match this filter.</p><a class="btn ghost sm" href="#/c/${id}">Clear filter</a></div>`}</section>${footer()}`;
};

let sel = {};
V.product = id => {
  const p = byId[id]; if (!p) return V.notfound();
  const c = catById[p.cat];
  if (!sel[id]) { const c0 = p.sizes.findIndex((_, i) => qtyOf(id, i)), d = Math.min(1, p.sizes.length - 1); sel[id] = { s: c0 > -1 ? c0 : avail(id, d) > 0 ? d : Math.max(0, firstIn(id)) }; }
  const st = sel[id], size = p.sizes[st.s];
  const pillCls = t => /Non-veg|Hot|Spicy/.test(t) ? 'pill r' : /^Veg$/.test(t) ? 'pill g' : 'pill';
  const rel = P.filter(x => x.cat === p.cat && x.id !== id).slice(0, 6);
  const facts = [['Shelf life', p.shelf || '[ADD]'], ['Storage', p.storage || 'Use a dry spoon'], ['Oil', p.oil || '[ADD]'], ['Preservatives', 'None added']];
  return `<p class="crumb"><a href="#/">Home</a> › <a href="#/c/${p.cat}">${esc(c.name)}</a></p>
  <div class="pimg"><img src="${p.img.replace('-324x324', '').replace(/-324x\d+/, '')}" alt="${esc(p.name)}" onerror="this.onerror=null;this.src='${p.img}'"></div>
  <section class="sec" style="padding-top:16px;gap:10px">
  <div class="pills">${p.tags.map(t => `<span class="${pillCls(t)}">${esc(t)}</span>`).join('')}</div>
  <div style="display:flex;align-items:flex-start;gap:8px"><h1 style="font-size:30px;flex:1">${esc(p.name)}</h1><button class="icon" data-wish="${id}" aria-pressed="${wish.includes(id)}" aria-label="${wish.includes(id) ? 'Remove from' : 'Save to'} wishlist" style="border:1.5px solid var(--line);background:#fff">${heartSvg(wish.includes(id))}</button></div><p class="muted" style="font-size:15px;margin-top:-4px">${esc(p.sub)}</p>
  ${p.n ? `<a href="#reviews" style="font-size:14px;color:var(--ink);text-decoration:none"><span class="stars">★★★★★</span> <b>${p.r.toFixed(1)}</b> <span class="muted" style="text-decoration:underline">${p.n} reviews</span></a>` : '<p class="small muted">New product</p>'}
  ${p.desc ? `<p style="font-size:15px;line-height:1.55;color:var(--body)">${esc(p.desc)}</p>` : ''}</section>
  <section class="sec" style="gap:10px"><p style="font-size:14px;font-weight:600">${p.sizes.length > 1 ? 'Choose size' : 'Pack'}</p>
  <div class="sizes">${p.sizes.map((z, i) => `<button class="size${avail(id, i) ? '' : ' none'}" data-size="${id}:${i}" aria-pressed="${i === st.s}"><b>${esc(z[0])}</b><span>${rs(z[1])}${qtyOf(id, i) ? ` · <em class="inc">${qtyOf(id, i)} in cart</em>` : !avail(id, i) ? ' · <em class="out">Sold out</em>' : avail(id, i) <= lowAt(id) ? ` · <em class="inc">Only ${avail(id, i)} left</em>` : ''}</span></button>`).join('')}</div></section>
  <section class="sec"><form class="box" data-form="pin"><label for="pin" style="font-size:14px;font-weight:600">Check delivery</label>
  <div class="two" style="gap:8px"><input id="pin" class="in" inputmode="numeric" maxlength="6" placeholder="6-digit pincode" style="flex:3"><button class="btn dark" style="flex:1;height:46px">Check</button></div>
  <p class="small" id="pinOut" style="color:var(--green);font-weight:500">Free shipping in India · 3–7 business days</p>
  <p class="small muted">Shipping abroad? Delivery in 4–9 business days. <a href="#/page/abroad">Details</a></p></form></section>
  <section class="sec"><div class="facts">${facts.map(([a, b]) => `<div><p>${a}</p><p>${esc(b)}</p></div>`).join('')}</div></section>
  <section class="sec" style="gap:0">
  ${p.ingredients ? `<details open><summary>Ingredients</summary><p>${esc(p.ingredients)}</p></details>` : `<details><summary>Ingredients</summary><p>[Add the ingredient list for this product]</p></details>`}
  ${p.enjoy ? `<details><summary>How to enjoy it</summary><p>${esc(p.enjoy)}</p></details>` : ''}
  <details><summary>Our story</summary><p>Made fresh in small batches by women's teams in village kitchens.</p></details>
  <details><summary>Shipping &amp; returns</summary><p>Free shipping across India, delivered in 3–7 business days. International rates depend on the country. <a href="#/page/shipping">Full policy</a></p></details></section>
  <section class="sec" id="reviews"><h2 class="h2" style="font-size:22px">Reviews</h2>
  ${p.n ? `<div style="display:flex;align-items:center;gap:14px"><p style="font-family:Fraunces,serif;font-size:40px;font-weight:700">${p.r.toFixed(1)}</p><div><p class="stars">★★★★★</p><p class="small muted">${p.n} ratings</p></div></div>
  <div class="quote"><p style="font-size:14px">[Show 2–3 real reviews for this product here]</p></div>` : '<p class="small muted">No reviews yet. Be the first to review.</p>'}</section>
  ${rel.length ? `<section class="sec"><div class="row"><h2 class="h2" style="font-size:22px">More ${esc(c.name.toLowerCase())}</h2><a class="small" href="#/c/${p.cat}">See all</a></div></section><div class="rail">${rel.map(card).join('')}</div>` : ''}
  <div style="height:24px"></div>
  ${(() => { const q = qtyOf(id, st.s); return q
    ? `<div class="buybar">${stepper(id, st.s, q, 'bstep')}<a class="btn" href="#/cart">View cart · ${rs(subtotal())}</a></div>`
    : `<div class="buybar"><div><b>${rs(size[1])}</b><span class="small muted">${esc(size[0])}</span></div>${avail(id, st.s) ? `<button class="btn" data-buy="${id}">Add to cart</button>` : `<button class="btn soldout" disabled>Sold out${firstIn(id) > -1 ? ' · try another size' : ''}</button>`}</div>`; })()}`;
};

V.cart = () => {
  if (!cart.length) return `<div class="empty"><svg viewBox="0 0 24 24" style="width:48px;height:48px;color:var(--muted)" aria-hidden="true"><path d="M5 7h14l-1.5 12h-11z"/><path d="M9 7a3 3 0 0 1 6 0"/></svg>
  <h1 style="font-size:24px">Your cart is empty</h1><p class="muted">Start with our bestsellers.</p><a class="btn" href="#/c/veg">Shop pickles</a></div>
  <section class="sec"><h2 class="h2" style="font-size:20px">Bestsellers</h2><div class="grid">${P.filter(p => p.best).map(card).join('')}</div></section>`;
  const sub = subtotal(), disc = coupon === COUPON ? Math.round(sub * 0.05) : 0, left = GIFT_AT - sub;
  return `<section class="sec"><h1 style="font-size:28px">Your cart <span class="muted" style="font-size:16px;font-family:Inter">(${count()} item${count() === 1 ? '' : 's'})</span></h1>
  <div class="box" style="gap:8px"><p style="font-size:14px;font-weight:600">${left > 0 ? `Add ${rs(left)} more for a free 100g Karam Podi` : '🎁 Free 100g Karam Podi added to your order'}</p>
  <div class="prog"><i style="width:${Math.min(100, sub / GIFT_AT * 100)}%"></i></div></div>
  <div>${cart.map((l, i) => { const p = byId[l.id]; return `<div class="line"><a href="#/p/${p.id}"><img src="${p.img}" alt=""></a><div class="mid">
  <a class="name" href="#/p/${p.id}">${esc(p.name)}</a><p class="small muted">${esc(p.sizes[l.s][0])} · ${rs(unit(l))}</p>
  <div style="display:flex;align-items:center;justify-content:space-between;margin-top:4px"><div class="step sm"><button data-cq="${i}:-1" aria-label="Decrease">−</button><span>${l.q}</span><button data-cq="${i}:1" aria-label="Increase">+</button></div>
  <b>${rs(unit(l) * l.q)}</b></div><button class="link" data-rm="${i}" style="align-self:flex-start">Remove</button></div></div>`; }).join('')}</div>
  <form class="box" data-form="coupon"><label for="cp" style="font-size:14px;font-weight:600">Coupon code</label>
  <div class="two" style="gap:8px"><input id="cp" class="in" placeholder="Try ${COUPON}" value="${esc(coupon)}" style="flex:3;text-transform:uppercase"><button class="btn dark" style="flex:1;height:46px">${coupon ? 'Change' : 'Apply'}</button></div>
  ${coupon ? `<p class="small" style="color:${disc ? 'var(--green)' : '#B3261E'};font-weight:500">${disc ? `${COUPON} applied: 5% off your first order` : 'This code isn\u2019t valid'}</p>` : ''}</form>
  <div class="box sum"><div class="row"><span>Subtotal</span><span>${rs(sub)}</span></div>
  ${disc ? `<div class="row" style="color:var(--green)"><span>Discount (${COUPON})</span><span>−${rs(disc)}</span></div>` : ''}
  <div class="row"><span>Shipping (India)</span><span style="color:var(--green);font-weight:600">Free</span></div>
  <div class="row total"><span>Total</span><span>${rs(sub - disc)}</span></div><p class="small muted">Incl. of all taxes. International shipping is calculated at checkout.</p></div>
  <a class="btn block" href="#/checkout" style="height:54px;font-size:16px">Checkout · ${rs(sub - disc)}</a>
  <a href="#/categories" class="small" style="text-align:center">Continue shopping</a></section>`;
};

V.checkout = () => {
  if (!cart.length) { location.hash = '#/cart'; return ''; }
  const sub = subtotal(), disc = coupon === COUPON ? Math.round(sub * 0.05) : 0;
  const def = addrs.find(x => x.def) || addrs[0];
  const f = (id, label, attrs = '', val = '') => `<div class="field" data-f="${id}"><label for="${id}">${label}</label><input id="${id}" name="${id}" class="in" value="${esc(val)}" ${attrs}><p class="err" hidden></p></div>`;
  return `<p class="crumb"><a href="#/cart">‹ Back to cart</a></p>
  <form class="sec" data-form="checkout" novalidate><h1 style="font-size:28px">Checkout</h1>
  <p class="small" style="background:var(--sand);padding:10px 12px;border-radius:10px">Demo checkout: what you type stays in this browser and is not sent anywhere.</p>
  ${user ? `<div class="box" style="flex-direction:row;align-items:center"><span class="avatar sm">${esc(initials(user.name))}</span><div style="flex:1"><p style="font-weight:600">${esc(user.name)}</p><p class="small muted">${esc(user.phone)}${user.email ? ' · ' + esc(user.email) : ''}</p></div><a class="small" href="#/account/edit">Edit</a></div>`
    : `<a class="box" href="#/account/login?next=checkout" style="flex-direction:row;align-items:center;text-decoration:none;color:inherit"><div style="flex:1"><p style="font-weight:600">Log in for faster checkout</p><p class="small muted">Use saved addresses and see your orders</p></div><span class="btn sm dark">Log in</span></a><p class="small muted" style="text-align:center">or continue as a guest</p>`}
  <h2 style="font-size:18px">Delivery address</h2>
  ${addrs.length ? `<div style="display:flex;flex-direction:column;gap:8px" role="radiogroup" aria-label="Saved addresses">${addrs.map(x => `<label class="radio" style="align-items:flex-start"><input type="radio" name="addrPick" value="${x.id}"${x === def ? ' checked' : ''} style="margin-top:2px"><span style="flex:1"><b>${esc(x.label)}</b>${x.def ? ' <span class="pill" style="padding:2px 8px">Default</span>' : ''}<br><span class="small muted">${esc(x.name)} · ${esc(x.phone)}<br>${esc(x.line)}, ${esc(x.city)} ${esc(x.pincode)}${x.where === 'abroad' ? ' (abroad)' : ''}</span></span></label>`).join('')}
    <label class="radio"><input type="radio" name="addrPick" value="new"> + Deliver to a new address</label></div>` : '<input type="hidden" name="addrPick" value="new">'}
  <div id="newAddr" ${addrs.length ? 'hidden' : ''} style="display:flex;flex-direction:column;gap:14px">
  <div class="two" role="radiogroup"><label class="radio"><input type="radio" name="where" value="in" checked> India</label><label class="radio"><input type="radio" name="where" value="abroad"> Abroad</label></div>
  ${f('name', 'Full name', 'autocomplete="name"', user ? user.name : '')}
  ${f('phone', 'Mobile number', 'type="tel" inputmode="tel" autocomplete="tel" placeholder="10-digit mobile"', user ? user.phone : '')}
  ${f('addr', 'House, street, area', 'autocomplete="street-address"')}
  <div class="two" style="gap:10px">${f('pincode', 'Pincode', 'inputmode="numeric" maxlength="10" autocomplete="postal-code"')}${f('city', 'City', 'autocomplete="address-level2"')}</div>
  ${user ? `<label class="radio" style="border:0;background:none;padding:0"><input type="checkbox" name="saveAddr" checked> Save this address to my account</label>` : ''}</div>
  ${user ? '' : f('email', 'Email (for order updates)', 'type="email" autocomplete="email"')}
  <h2 style="font-size:18px;margin-top:6px">Payment</h2>
  <div style="display:flex;flex-direction:column;gap:8px">
  <label class="radio"><input type="radio" name="pay" value="UPI" checked> UPI (GPay, PhonePe, Paytm)</label>
  <label class="radio"><input type="radio" name="pay" value="Card / Net banking"> Card / Net banking (Razorpay)</label>
  <label class="radio"><input type="radio" name="pay" value="International card"> International card (Stripe)</label></div>
  <div class="box sum"><div class="row"><span>${count()} item${count() === 1 ? '' : 's'}</span><span>${rs(sub)}</span></div>${disc ? `<div class="row" style="color:var(--green)"><span>Discount</span><span>−${rs(disc)}</span></div>` : ''}
  <div class="row"><span>Shipping</span><span id="shipLbl">${def && def.where === 'abroad' ? 'Calculated by country' : 'Free'}</span></div><div class="row total"><span>To pay</span><span>${rs(sub - disc)}</span></div></div>
  <button class="btn block" style="height:54px;font-size:16px">Place order (demo)</button></form>`;
};

V.done = () => {
  const o = orders[0];
  return `<div class="empty"><div style="width:64px;height:64px;border-radius:32px;background:#E3F0E4;color:var(--green);display:flex;align-items:center;justify-content:center"><svg viewBox="0 0 24 24" style="width:32px;height:32px" aria-hidden="true"><path class="draw" d="M5 12l5 5 9-10"/></svg></div>
  <h1 style="font-size:26px">Order placed${o ? ', ' + esc(o.addr.name.split(' ')[0]) : ''}!</h1>
  <p class="muted" style="max-width:300px">This is how the confirmation screen would look. In this preview no order was created and nothing was charged.</p>
  ${o ? `<div class="box" style="width:100%;text-align:left"><p class="small muted">Order #${o.no}</p><p style="font-weight:600">${o.count} item${o.count === 1 ? '' : 's'} · ${rs(o.total)}</p><p class="small muted">Arriving in 3–7 business days</p></div>` : ''}
  ${user ? `<a class="btn" href="#/account/orders">View my orders</a>` : `<a class="btn" href="#/account/login">Create an account to track it</a>`}<a class="small" href="#/">Back to home</a></div>`;
};

V.search = q => {
  const term = (q.get('q') || '').trim();
  const words = term.toLowerCase().split(/\s+/).filter(Boolean);
  const res = words.length ? P.filter(p => { const h = (p.name + ' ' + p.sub + ' ' + p.tags.join(' ') + ' ' + catById[p.cat].name).toLowerCase(); return words.every(w => h.includes(w)); }) : [];
  const sugg = ['Avakaya', 'Chicken', 'Gongura', 'Karam podi', 'Laddu', 'Dosa mix', 'Combo'];
  return `<form class="searchbar" data-form="search" role="search"><label for="sq" hidden>Search products</label>
  <input id="sq" class="in" type="search" placeholder="Search pickles, podis, sweets…" value="${esc(term)}" autocomplete="off"></form>
  <section class="sec" style="padding-top:4px" id="sres">${searchBody(term, res, sugg)}</section>`;
};
function searchBody(term, res, sugg) {
  if (!term) return `<p class="small muted">Popular searches</p><div class="pills">${sugg.map(s => `<a class="chip" href="#/search?q=${encodeURIComponent(s)}">${s}</a>`).join('')}</div>`;
  if (!res.length) return `<p>No results for “${esc(term)}”.</p><p class="small muted">Try a shorter word, or browse <a href="#/categories">all categories</a>.</p>`;
  return `<p class="small muted">${res.length} result${res.length === 1 ? '' : 's'} for “${esc(term)}”</p><div class="grid">${res.map(card).join('')}</div>`;
}

const PAGES = {
  about: ['About us', `<p class="lead">Sitara Foods makes homemade Andhra and Telangana food: pickles, podis, sweets and snacks.</p>
    <div class="story" style="margin:0"><h2 style="font-size:20px">Made by women in village kitchens</h2><p style="line-height:1.55">Our food is made in small batches by rural women's teams. Ingredients are bought from local farmers at fair prices.</p></div>
    <div class="facts"><div><p>Happy families</p><p>2 lakh+</p></div><div><p>Countries shipped</p><p>106+</p></div><div><p>Average rating</p><p>★ 4.9</p></div><div><p>Preservatives</p><p>None added</p></div></div>
    <p class="small muted">[Add the founder's story and kitchen photos here]</p>`],
  shipping: ['Shipping & returns', `<details open><summary>Shipping in India</summary><p>Free shipping to any part of India. Delivery in 3–7 business days from the date of shipping.</p></details>
    <details open><summary>Same-day in Hyderabad</summary><p>Call or WhatsApp +91 79818 82581 before 12 PM for same-day delivery in Hyderabad.</p></details>
    <details><summary>International</summary><p>Price depends on the country of delivery. Delivery in 4–9 business days from the date of shipping. <a href="#/page/abroad">More about shipping abroad</a></p></details>
    <details><summary>Returns &amp; refunds</summary><p>[Add the return and refund policy]</p></details>`],
  abroad: ['Shipping abroad', `<p class="lead">We deliver to 106+ countries, including the USA, UK, Canada, Australia and the Gulf.</p>
    <div class="facts"><div><p>Delivery time</p><p>4–9 business days</p></div><div><p>Payment</p><p>International cards (Stripe)</p></div></div>
    <details open><summary>Flying out soon?</summary><p>Order at least 7 days before you travel so it reaches you in time.</p></details>
    <details><summary>Shipping cost</summary><p>Rates depend on the country and get cheaper per kg as you order more. [Add a rate table by country]</p></details>
    <details><summary>Customs</summary><p>Our support team helps if your parcel is held at customs.</p></details>
    <a class="btn" href="#/c/veg">Start shopping</a>`],
  faq: ['FAQs', [['Do you add preservatives?', 'No. Our products are made without preservatives or added colours.'], ['How fresh are the pickles?', 'Pickles are made fresh in small batches, so what reaches you is only a few days old.'], ['How should I store pickles?', 'Keep them in the fridge for longer shelf life and always use a dry spoon.'], ['Is shipping free?', 'Yes, anywhere in India. International shipping is charged by country.'], ['Do you have pickles without garlic?', 'Yes, see the no-garlic combo and ask us on WhatsApp for single jars.'], ['Can I get a discount on my first order?', 'Use code SITARA5 for an extra 5% off your first order.']].map(([q, a], i) => `<details${i ? '' : ' open'}><summary>${q}</summary><p>${a}</p></details>`).join('')],
  bulk: ['Bulk & wholesale', `<p class="lead">For weddings, corporate gifting, events and stores.</p>
    <form data-form="bulk" class="box" novalidate style="gap:12px">
    <div class="field" data-f="bname"><label for="bname">Your name</label><input id="bname" class="in" required><p class="err" hidden></p></div>
    <div class="field" data-f="bphone"><label for="bphone">Mobile or email</label><input id="bphone" class="in" required><p class="err" hidden></p></div>
    <div class="field"><label for="btype">What is it for?</label><select id="btype" class="in"><option>Wedding / function</option><option>Corporate gifting</option><option>Retail store</option><option>Restaurant</option><option>Other</option></select></div>
    <div class="field"><label for="bqty">Approximate quantity</label><select id="bqty" class="in"><option>5–20 kg</option><option>20–50 kg</option><option>50–100 kg</option><option>100 kg+</option></select></div>
    <div class="field"><label for="bmsg">Products and details</label><textarea id="bmsg" class="in" placeholder="Which products, delivery city and date"></textarea></div>
    <button class="btn">Request quote</button><p class="small muted">Demo form: nothing is sent.</p></form>`],
  contact: ['Contact', `<div class="box"><p style="font-weight:600">Customer support</p><a href="tel:+917981882581">+91 79818 82581</a><a href="mailto:wecare@sitarafoods.com">wecare@sitarafoods.com</a></div>
    <a class="btn" style="background:var(--wa)" href="https://wa.me/917981882581" target="_blank" rel="noopener">Chat on WhatsApp</a>
    <div class="box"><p style="font-weight:600">Head office</p><p class="small muted">221 Kalyan Nagar, Phase 1, Hyderabad, Telangana 500038</p>
    <p style="font-weight:600;margin-top:6px">Fulfilment centre</p><p class="small muted">SuryaLok Complex, Gunfoundry Road, Basheerbagh, Hyderabad, Telangana 500001</p></div>`],
  track: ['Track your order', `<form data-form="track" class="box" novalidate><div class="field" data-f="tno"><label for="tno">Order number</label><input id="tno" class="in" placeholder="e.g. 10452" inputmode="numeric" required><p class="err" hidden></p></div>
    <div class="field" data-f="tph"><label for="tph">Mobile number</label><input id="tph" class="in" type="tel" required><p class="err" hidden></p></div><button class="btn dark">Track</button></form><div id="tout"></div>`]
};
V.page = id => {
  const pg = PAGES[id]; if (!pg) return V.notfound();
  return `<p class="crumb"><a href="#/">Home</a> › ${pg[0]}</p><section class="sec" style="padding-top:8px"><h1 style="font-size:30px">${pg[0]}</h1>${pg[1]}</section>${footer()}`;
};
let login = { step: 'phone', phone: '' };
const ORDER_STEPS = ['Placed', 'Packed', 'Shipped', 'Delivered'];
// demo: status moves forward every 2 minutes so reviewers can see the tracker change
const stOf = o => o.adminSet ? o.status : ORDER_STEPS[Math.min(3, Math.floor((Date.now() - o.date) / 120000))];
V.account = (sub, rest, q) => {
  if (sub === 'login' || (!user && sub !== 'wishlist')) return V.login(q);
  const back = `<p class="crumb"><a href="#/account">‹ My account</a></p>`;
  if (sub === 'edit') return `${back}<form class="sec" data-form="profile" novalidate><h1 style="font-size:28px">Edit profile</h1>
    <div class="field" data-f="pname"><label for="pname">Full name</label><input id="pname" class="in" value="${esc(user.name)}" autocomplete="name"><p class="err" hidden></p></div>
    <div class="field"><label for="pphone">Mobile number</label><input id="pphone" class="in" value="${esc(user.phone)}" disabled><p class="small muted">Mobile number is your login and can't be changed here.</p></div>
    <div class="field" data-f="pemail"><label for="pemail">Email</label><input id="pemail" class="in" type="email" value="${esc(user.email || '')}" autocomplete="email"><p class="err" hidden></p></div>
    <button class="btn">Save changes</button></form>`;
  if (sub === 'orders') return `${back}<section class="sec"><h1 style="font-size:28px">My orders</h1>
    ${orders.length ? orders.map(o => `<div class="box"><div class="row"><p style="font-weight:700">Order #${o.no}</p><span class="pill ${stOf(o) === 'Delivered' ? 'g' : ''}">${stOf(o)}</span></div>
    <p class="small muted">${new Date(o.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })} · ${o.count} item${o.count === 1 ? '' : 's'} · ${rs(o.total)} · ${esc(o.pay)}</p>
    <div style="display:flex;gap:6px;overflow-x:auto">${o.lines.map(l => byId[l.id] ? `<img src="${byId[l.id].img}" alt="${esc(byId[l.id].name)}" title="${esc(byId[l.id].name)} (${esc(byId[l.id].sizes[l.s][0])}) × ${l.q}" style="width:48px;height:48px;border-radius:8px;object-fit:cover;flex:none">` : '').join('')}</div>
    <div class="prog" aria-label="Status ${stOf(o)}"><i style="width:${(ORDER_STEPS.indexOf(stOf(o)) + 1) / ORDER_STEPS.length * 100}%"></i></div>
    <p class="small muted">${ORDER_STEPS.join(' → ')}</p>
    <details style="padding:0;border:0"><summary style="font-size:14px">Details</summary><p>${o.lines.map(l => byId[l.id] ? `${esc(byId[l.id].name)} (${esc(byId[l.id].sizes[l.s][0])}) × ${l.q}` : '').join('<br>')}<br><br>Deliver to: ${esc(o.addr.name)}, ${esc(o.addr.line)}, ${esc(o.addr.city)} ${esc(o.addr.pincode)}</p></details>
    <button class="btn dark sm" data-reorder="${o.no}">Reorder</button></div>`).join('')
    : `<div class="empty"><p>No orders yet.</p><a class="btn" href="#/c/veg">Start shopping</a></div>`}</section>`;
  if (sub === 'addresses') {
    if (rest === 'new' || (rest && addrs.find(x => x.id === rest))) {
      const x = addrs.find(y => y.id === rest) || { label: 'Home', name: user.name, phone: user.phone, line: '', pincode: '', city: '', where: 'in' };
      const fld = (id, label, val, attrs = '') => `<div class="field" data-f="${id}"><label for="${id}">${label}</label><input id="${id}" class="in" value="${esc(val)}" ${attrs}><p class="err" hidden></p></div>`;
      return `<p class="crumb"><a href="#/account/addresses">‹ Saved addresses</a></p><form class="sec" data-form="addr" data-id="${rest}" novalidate><h1 style="font-size:28px">${rest === 'new' ? 'Add address' : 'Edit address'}</h1>
      <div class="field"><span style="font-size:13px;font-weight:600">Save as</span><div class="pills">${['Home', 'Work', 'Other'].map(l => `<label class="chip${x.label === l ? ' on' : ''}" style="cursor:pointer"><input type="radio" name="alabel" value="${l}"${x.label === l ? ' checked' : ''} hidden data-chip>${l}</label>`).join('')}</div></div>
      <div class="two" role="radiogroup"><label class="radio"><input type="radio" name="awhere" value="in"${x.where !== 'abroad' ? ' checked' : ''}> India</label><label class="radio"><input type="radio" name="awhere" value="abroad"${x.where === 'abroad' ? ' checked' : ''}> Abroad</label></div>
      ${fld('aname', 'Full name', x.name, 'autocomplete="name"')}${fld('aphone', 'Mobile number', x.phone, 'type="tel" autocomplete="tel"')}${fld('aline', 'House, street, area', x.line, 'autocomplete="street-address"')}
      <div class="two" style="gap:10px">${fld('apin', 'Pincode', x.pincode, 'inputmode="numeric" maxlength="10"')}${fld('acity', 'City', x.city)}</div>
      <label class="radio" style="border:0;background:none;padding:0"><input type="checkbox" name="adef"${x.def || !addrs.length ? ' checked' : ''}> Make this my default address</label>
      <button class="btn">Save address</button></form>`;
    }
    return `${back}<section class="sec"><h1 style="font-size:28px">Saved addresses</h1>
    ${addrs.map(x => `<div class="box"><div class="row"><p style="font-weight:700">${esc(x.label)}${x.def ? ' <span class="pill g" style="padding:2px 8px">Default</span>' : ''}</p></div>
    <p class="small" style="line-height:1.5">${esc(x.name)} · ${esc(x.phone)}<br>${esc(x.line)}, ${esc(x.city)} ${esc(x.pincode)}${x.where === 'abroad' ? ' (abroad)' : ''}</p>
    <div style="display:flex;gap:16px"><a class="small" href="#/account/addresses/${x.id}">Edit</a>${x.def ? '' : `<button class="link" data-adef="${x.id}">Set as default</button>`}<button class="link" data-adel="${x.id}">Delete</button></div></div>`).join('') || '<p class="muted">No saved addresses yet.</p>'}
    <a class="btn ghost" href="#/account/addresses/new">+ Add new address</a></section>`;
  }
  if (sub === 'wishlist') { const list = wish.map(i => byId[i]).filter(Boolean);
    return `${user ? back : ''}<section class="sec"><h1 style="font-size:28px">Wishlist</h1>${list.length ? `<div class="grid">${list.map(card).join('')}</div>` : `<div class="empty"><p>Tap the ♡ on any product to save it here.</p><a class="btn" href="#/categories">Browse products</a></div>`}</section>`; }
  const spent = orders.reduce((n, o) => n + o.total, 0);
  const item = (href, label, sub2, icon) => `<a href="${href}" class="mi">${icon}<span style="flex:1"><b>${label}</b>${sub2 ? `<span class="small muted" style="display:block">${sub2}</span>` : ''}</span><span class="muted" aria-hidden="true">›</span></a>`;
  const ic = d => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  return `<section class="sec"><div class="profile"><span class="avatar">${esc(initials(user.name))}</span><div style="flex:1;min-width:0"><h1 style="font-size:24px">${esc(user.name)}</h1><p class="small muted">${esc(user.phone)}${user.email ? ' · ' + esc(user.email) : ''}</p></div><a class="btn ghost sm" href="#/account/edit">Edit</a></div>
  <div class="facts"><div><p>Orders</p><p>${orders.length}</p></div><div><p>Wishlist</p><p>${wish.length} item${wish.length === 1 ? '' : 's'}</p></div></div>
  <div class="menu-list">
  ${item('#/account/orders', 'My orders', orders.length ? `Last: #${orders[0].no} · ${stOf(orders[0])}` : 'Track, reorder', ic('<path d="M5 7h14l-1.5 12h-11z"/><path d="M9 7a3 3 0 0 1 6 0"/>'))}
  ${item('#/account/addresses', 'Saved addresses', addrs.length ? `${addrs.length} saved` : 'Add home, work', ic('<path d="M12 21s-7-6-7-11a7 7 0 0 1 14 0c0 5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'))}
  ${item('#/account/wishlist', 'Wishlist', wish.length ? `${wish.length} saved item${wish.length === 1 ? '' : 's'}` : 'Products you love', ic('<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>'))}
  ${item('#/page/faq', 'Help & FAQs', '', ic('<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .8-1 1.5V14M12 17.5v.01"/>'))}
  ${item('#/page/contact', 'Contact support', 'WhatsApp, phone, email', ic('<path d="M21 12a9 9 0 0 1-13.5 7.8L3 21l1.2-4.5A9 9 0 1 1 21 12z"/>'))}
  </div><button class="btn ghost" data-logout>Log out</button>
  <p class="small muted" style="text-align:center">Demo account: saved only in this browser.</p></section>`;
};
V.login = q => {
  const next = q.get('next') || '';
  const head = `<section class="sec" style="padding-top:28px"><div class="avatar" style="margin:0 auto" aria-hidden="true">${ic2}</div><h1 style="font-size:28px;text-align:center">${login.step === 'name' ? 'Welcome! What\u2019s your name?' : 'Log in or sign up'}</h1>`;
  if (login.step === 'otp') return `${head}<p class="muted" style="text-align:center">Enter the code sent to +91 ${esc(login.phone)}. <button class="link" data-lchange>Change</button></p>
    <form data-form="otp" data-next="${esc(next)}" novalidate style="display:flex;flex-direction:column;gap:14px"><div class="field" data-f="otp"><label for="otp">4-digit code</label><input id="otp" class="in" inputmode="numeric" maxlength="4" autocomplete="one-time-code" style="letter-spacing:.5em;font-size:22px;text-align:center"><p class="err" hidden></p></div>
    <p class="small" style="background:var(--sand);padding:10px 12px;border-radius:10px">Demo: no SMS is sent. Type any 4 digits.</p><button class="btn">Verify</button></form></section>`;
  if (login.step === 'name') return `${head}<form data-form="lname" data-next="${esc(next)}" novalidate style="display:flex;flex-direction:column;gap:14px"><div class="field" data-f="lname"><label for="lname">Full name</label><input id="lname" class="in" autocomplete="name"><p class="err" hidden></p></div>
    <div class="field" data-f="lemail"><label for="lemail">Email (optional)</label><input id="lemail" class="in" type="email" autocomplete="email"><p class="err" hidden></p></div><button class="btn">Continue</button></form></section>`;
  return `${head}<p class="muted" style="text-align:center">Track orders, save addresses and check out faster.</p>
    <form data-form="lphone" data-next="${esc(next)}" novalidate style="display:flex;flex-direction:column;gap:14px"><div class="field" data-f="lphone"><label for="lphone">Mobile number</label><div style="display:flex;gap:8px"><span class="in" style="width:64px;display:flex;align-items:center;justify-content:center;background:var(--sand)">+91</span><input id="lphone" class="in" type="tel" inputmode="numeric" maxlength="10" autocomplete="tel-national" placeholder="10-digit mobile" style="flex:1"></div><p class="err" hidden></p></div>
    <button class="btn">Get code</button><p class="small muted" style="text-align:center">Demo: nothing is sent. Your details stay in this browser.</p></form>
    <a class="small" href="#/account/wishlist" style="text-align:center">Continue without logging in</a></section>`;
};
const ic2 = '<svg viewBox="0 0 24 24" style="width:30px;height:30px"><circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg>';
V.notfound = () => `<div class="empty"><h1 style="font-size:24px">Page not found</h1><a class="btn" href="#/">Go home</a></div>`;

// ---------- router ----------
const offers = ['<b>Winter gift:</b> Free 100g Karam Podi on orders over ₹799', 'First order? Extra 5% off with <b>SITARA5</b>', '<b>Hyderabad same-day:</b> WhatsApp +91 79818 82581 before 12 PM', '<b>Free shipping</b> across India', 'Shipping to <b>106+ countries</b>'];
const run = cls => `<div class="${cls}">${offers.map(o => `<span class="item">${o}<span class="dot" aria-hidden="true">✦</span></span>`).join('')}</div>`;
$('#offer').innerHTML = `<div class="track">${run('set')}${run('set dup').replace('class="set dup"', 'class="set dup" aria-hidden="true"')}</div>`;

function route() {
  const h = location.hash.slice(1) || '/';
  const [path, qs] = h.split('?');
  const q = new URLSearchParams(qs || '');
  const parts = path.split('/').filter(Boolean);
  let html, tab = '';
  document.body.classList.remove('buying', 'nowa');
  if (!parts.length) { html = V.home(); tab = 'home'; }
  else if (parts[0] === 'categories') { html = V.categories(); tab = 'categories'; }
  else if (parts[0] === 'c') { html = V.cat(parts[1], q); tab = 'categories'; }
  else if (parts[0] === 'p') { html = V.product(parts[1]); document.body.classList.add('buying'); }
  else if (parts[0] === 'cart') { html = V.cart(); tab = 'cart'; document.body.classList.add('nowa'); }
  else if (parts[0] === 'checkout') { html = V.checkout(); document.body.classList.add('buying'); }
  else if (parts[0] === 'done') html = V.done();
  else if (parts[0] === 'search') { html = V.search(q); tab = 'search'; }
  else if (parts[0] === 'page') html = V.page(parts[1]);
  else if (parts[0] === 'account') { html = V.account(parts[1], parts[2], q); tab = 'account'; }
  else html = V.notfound();
  if (rerendering && SM().patch) SM().patch(view, html);
  else if (SM().render) SM().render(view, html, /^(p|checkout|done)$/.test(parts[0]) || (parts[0] === 'account' && parts[1]) || (parts[0] === 'page') ? 'fwd' : 'up');
  else view.innerHTML = html;
  badges();
  if (!rerendering && SM().images) SM().images(view);
  SM().tabs && SM().tabs();
  if (parts[0] === 'done' && justOrdered) { justOrdered = false; SM().confetti && setTimeout(SM().confetti, 250); }
  if (!rerendering) $('#toast').hidden = true;
  document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab));
  const titles = { p: () => byId[parts[1]] && byId[parts[1]].name, c: () => catById[parts[1]] && catById[parts[1]].name };
  document.title = ((titles[parts[0]] && titles[parts[0]]()) || 'Homemade Andhra pickles, podis & sweets') + ' · Sitara Foods';
  closeMenu(); if (!rerendering && sh) closeSheet();
  if (!samePage(h)) window.scrollTo(0, 0);
  lastHash = h;
  if (parts[0] === 'search') { const i = $('#sq'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
}
let lastHash = '';
const samePage = h => h.split('?')[0] === lastHash.split('?')[0] && h.startsWith('/c/');
window.addEventListener('hashchange', route);

// re-render without scrolling (state changes)
let rerendering = false;
function rerender() { const y = window.scrollY; rerendering = true; route(); rerendering = false; window.scrollTo(0, y); }

// ---------- events ----------
document.addEventListener('click', e => {
  flyFrom = e.target.closest('button,a');
  const t = e.target.closest('[data-add],[data-size],[data-dq],[data-cs],[data-buy],[data-cq],[data-rm],[data-sh],[data-wish],[data-logout],[data-reorder],[data-adel],[data-adef],[data-lchange]');
  if (!t) return;
  const d = t.dataset;
  if (d.add) { e.preventDefault(); const p = byId[d.add]; sheetOpener = t; if (p.sizes.length > 1) openSheet(d.add); else { add(d.add, 0); rerender(); } }
  else if (d.cs) {
    e.preventDefault(); const [id, n] = d.cs.split(':'), p = byId[id], ls = linesOf(id);
    if (+n > 0) {
      if (p.sizes.length === 1) { SM().fly && SM().fly(t); setQty(id, 0, qtyOf(id, 0) + 1); rerender(); }
      else { sheetOpener = t; openRepeat(id); }
    } else if (ls.length === 1) { setQty(id, ls[0].s, ls[0].q - 1); rerender(); }
    else toast(`${esc(p.name)} has more than one size in your cart. Remove the one you don't want from the cart.`, '#/cart', 'Go to cart');
  }
  else if (d.sh) { sheetAct(d.sh, t); }
  else if (d.wish) { e.preventDefault(); const on = wish.includes(d.wish); SM().heart && SM().heart(t, !on); wish = on ? wish.filter(x => x !== d.wish) : [d.wish, ...wish]; persist(); rerender(); if (!on) document.querySelectorAll(`[data-wish="${d.wish}"]`).forEach(b => b.classList.add('pop')); toast(on ? 'Removed from wishlist' : 'Saved to wishlist', on ? '' : '#/account/wishlist', 'View'); }
  else if ('logout' in d) { user = null; persist(); login = { step: 'phone', phone: '' }; toast('Logged out'); location.hash = '#/'; }
  else if (d.reorder) { const o = orders.find(x => String(x.no) === d.reorder); o.lines.forEach(l => byId[l.id] && setQty(l.id, l.s, qtyOf(l.id, l.s) + l.q)); toast('Items added to your cart', '#/cart', 'View cart'); rerender(); }
  else if (d.adel) { if (confirm('Delete this address?')) { const wasDef = addrs.find(x => x.id === d.adel).def; addrs = addrs.filter(x => x.id !== d.adel); if (wasDef && addrs[0]) addrs[0].def = true; persist(); rerender(); toast('Address deleted'); } }
  else if (d.adef) { addrs.forEach(x => x.def = x.id === d.adef); persist(); rerender(); }
  else if ('lchange' in d) { login.step = 'phone'; rerender(); }
  else if (d.size) { const [id, i] = d.size.split(':'); sel[id].s = +i; rerender(); }
  else if (d.dq) { e.preventDefault(); const [id, s, n] = d.dq.split(':'); if (+n > 0 && SM().fly) SM().fly(t); setQty(id, +s, qtyOf(id, +s) + +n); rerender(); }
  else if (d.buy) { add(d.buy, sel[d.buy].s, 1, true); rerender(); }
  else if (d.cq) { const [i, n] = d.cq.split(':').map(Number); cart[i].q += n; if (cart[i].q < 1) cart.splice(i, 1); save(); rerender(); }
  else if (d.rm) { const go = () => { const l = cart.splice(+d.rm, 1)[0]; save(); rerender(); toast(`Removed ${esc(byId[l.id].name)}`); }; SM().leave ? SM().leave(t.closest('.line'), go) : go(); }
});
document.addEventListener('change', e => {
  if (e.target.dataset.sort) { const id = e.target.dataset.sort; const q = new URLSearchParams(location.hash.split('?')[1] || ''); q.set('sort', e.target.value); location.hash = `#/c/${id}?${q}`; }
  if (e.target.name === 'addrPick') { const nw = e.target.value === 'new'; $('#newAddr').hidden = !nw; const x = addrs.find(y => y.id === e.target.value); const s = $('#shipLbl'); if (s) s.textContent = (nw ? $('[name=where]:checked').value : x.where) === 'abroad' ? 'Calculated by country' : 'Free'; }
  if (e.target.dataset.chip !== undefined) { e.target.closest('.pills').querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c.contains(e.target))); }
  if (e.target.name === 'where') { const s = $('#shipLbl'); if (s) s.textContent = e.target.value === 'in' ? 'Free' : 'Calculated by country'; }
});
document.addEventListener('input', e => {
  if (e.target.id === 'sq') {
    const term = e.target.value.trim(), words = term.toLowerCase().split(/\s+/).filter(Boolean);
    const res = P.filter(p => { const h = (p.name + ' ' + p.sub + ' ' + p.tags.join(' ') + ' ' + catById[p.cat].name).toLowerCase(); return words.length && words.every(w => h.includes(w)); });
    $('#sres').innerHTML = searchBody(term, res, ['Avakaya', 'Chicken', 'Gongura', 'Karam podi', 'Laddu', 'Dosa mix', 'Combo']);
    history.replaceState(null, '', '#/search' + (term ? '?q=' + encodeURIComponent(term) : ''));
  }
  const f = e.target.closest('.field.bad'); if (f) { f.classList.remove('bad'); $('.err', f).hidden = true; }
});
function check(form, rules) {
  let ok = true, first;
  for (const [id, test, msg] of rules) {
    const el = $('#' + id, form), fld = el.closest('.field'), bad = !test(el.value.trim());
    fld.classList.toggle('bad', bad); const er = $('.err', fld); er.textContent = msg; er.hidden = !bad;
    if (bad && !first) first = el; ok = ok && !bad;
  }
  if (first) first.focus();
  return ok;
}
const req = v => v.length > 1, phone = v => /^(\+?\d[\d\s-]{8,14})$/.test(v), pin = v => /^\d{6}$/.test(v);
document.addEventListener('submit', e => {
  const f = e.target, k = f.dataset.form; if (!k) return;
  e.preventDefault();
  if (k === 'search') { const i = $('#sq'); i.blur(); }
  if (k === 'news') { f.reset(); toast('Thanks! (Demo: nothing was sent.)'); }
  if (k === 'pin') { const v = $('#pin').value.trim(), o = $('#pinOut'); if (!pin(v)) { o.style.color = '#B3261E'; o.textContent = 'Enter a 6-digit pincode'; } else { o.style.color = 'var(--green)'; o.textContent = `Delivers to ${v} · free shipping · 3–7 business days`; } }
  if (k === 'coupon') { coupon = $('#cp').value.trim().toUpperCase(); save(); rerender(); }
  if (k === 'checkout') {
    const el = f.elements, pick = el.addrPick ? el.addrPick.value : 'new';
    let ad;
    if (pick === 'new') {
      const abroad = el.where.value === 'abroad';
      if (!check(f, [['name', req, 'Enter your name'], ['phone', phone, 'Enter a valid mobile number'], ['addr', req, 'Enter your address'], ['pincode', v => abroad ? v.length > 2 : pin(v), abroad ? 'Enter your postcode' : 'Enter a 6-digit pincode'], ['city', req, 'Enter your city']].concat(user ? [] : [['email', v => !v || /^\S+@\S+\.\S+$/.test(v), 'Check the email address']]))) return;
      ad = { id: 'a' + Date.now(), label: 'Home', name: el.name.value.trim(), phone: el.phone.value.trim(), line: el.addr.value.trim(), pincode: el.pincode.value.trim(), city: el.city.value.trim(), where: abroad ? 'abroad' : 'in' };
      if (user && el.saveAddr && el.saveAddr.checked) { ad.def = !addrs.length; addrs.push(ad); }
    } else ad = addrs.find(x => x.id === pick);
    if (!user && el.email && !check(f, [['email', v => !v || /^\S+@\S+\.\S+$/.test(v), 'Check the email address']])) return;
    const sub = subtotal(), disc = coupon === COUPON ? Math.round(sub * 0.05) : 0;
    const short = cart.find(l => l.q > avail(l.id, l.s));
    if (short) { toast(`Sorry, only ${avail(short.id, short.s)} of ${esc(byId[short.id].name)} (${esc(byId[short.id].sizes[short.s][0])}) left. Update your cart.`, '#/cart', 'Go to cart'); return; }
    const ono = 10000 + Math.floor(Math.random() * 90000);
    if (window.SF) SF.record(cart.map(l => ({ dir: 'out', type: 'sale', sku: skuOf(l.id, l.s), qty: l.q, ref: 'Order #' + ono, party: ad.name, wh: SF.settings.defaultWh })), { doc: 'ORD-' + ono });
    orders.unshift({ no: ono, date: Date.now(), lines: cart.map(l => ({ ...l })), count: count(), total: sub - disc, disc, pay: el.pay.value, addr: ad, status: 'Placed' });
    persist(); cart = []; coupon = ''; save(); justOrdered = true; location.hash = '#/done';
  }
  if (k === 'lphone') { if (check(f, [['lphone', v => /^[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit mobile number']])) { login = { step: 'otp', phone: $('#lphone').value.trim() }; rerender(); $('#otp').focus(); } }
  if (k === 'otp') { if (check(f, [['otp', v => /^\d{4}$/.test(v), 'Enter the 4-digit code']])) {
      const known = store.get('known', {})[login.phone];
      if (known) { user = known; persist(); finishLogin(f.dataset.next); } else { login.step = 'name'; rerender(); $('#lname').focus(); } } }
  if (k === 'lname') { if (check(f, [['lname', req, 'Enter your name'], ['lemail', v => !v || /^\S+@\S+\.\S+$/.test(v), 'Check the email address']])) {
      user = { name: $('#lname').value.trim(), phone: login.phone, email: $('#lemail').value.trim() }; persist(); finishLogin(f.dataset.next); } }
  if (k === 'profile') { if (check(f, [['pname', req, 'Enter your name'], ['pemail', v => !v || /^\S+@\S+\.\S+$/.test(v), 'Check the email address']])) {
      user.name = $('#pname').value.trim(); user.email = $('#pemail').value.trim(); persist(); remember(); toast('Profile updated'); location.hash = '#/account'; } }
  if (k === 'addr') {
    const el = f.elements, abroad = el.awhere.value === 'abroad';
    if (!check(f, [['aname', req, 'Enter the name'], ['aphone', phone, 'Enter a valid mobile number'], ['aline', req, 'Enter the address'], ['apin', v => abroad ? v.length > 2 : pin(v), abroad ? 'Enter the postcode' : 'Enter a 6-digit pincode'], ['acity', req, 'Enter the city']])) return;
    const id = f.dataset.id === 'new' ? 'a' + Date.now() : f.dataset.id;
    const x = { id, label: el.alabel.value, name: $('#aname').value.trim(), phone: $('#aphone').value.trim(), line: $('#aline').value.trim(), pincode: $('#apin').value.trim(), city: $('#acity').value.trim(), where: abroad ? 'abroad' : 'in', def: el.adef.checked || !addrs.length };
    if (x.def) addrs.forEach(y => y.def = false);
    const i = addrs.findIndex(y => y.id === id); if (i > -1) addrs[i] = x; else addrs.push(x);
    if (!addrs.some(y => y.def)) addrs[0].def = true;
    persist(); toast('Address saved'); location.hash = '#/account/addresses';
  }
  if (k === 'bulk') { if (check(f, [['bname', req, 'Enter your name'], ['bphone', req, 'Enter a mobile number or email']])) { f.outerHTML = `<div class="box"><p style="font-weight:700">Thanks! We'd reply within a day.</p><p class="small muted">Demo form: nothing was sent.</p></div>`; } }
  if (k === 'track') { if (check(f, [['tno', v => /^\d{3,}$/.test(v), 'Enter your order number'], ['tph', phone, 'Enter the mobile number used to order']])) { $('#tout').innerHTML = `<div class="box" style="margin-top:12px"><p style="font-weight:700">Order #${esc($('#tno').value)} · Shipped</p><p class="small muted">Demo: this is how tracking would look. Packed → Shipped → Out for delivery → Delivered.</p><div class="prog"><i style="width:50%"></i></div></div>`; } }
});

function remember() { const k = store.get('known', {}); k[user.phone] = user; store.set('known', k); }
function finishLogin(next) { remember(); login = { step: 'phone', phone: '' }; toast(`Welcome, ${esc(user.name.split(' ')[0])}!`); const to = next === 'checkout' ? '#/checkout' : '#/account'; if (location.hash === to) route(); else location.hash = to; }

// customisation sheet (Swiggy-style)
const sheet = $('#sheet');
let sh = null;
function showSheet(html) { $('#toast').hidden = true; if (!sheet.hidden && SM().patch) { SM().patch(sheet, html); return; } sheet.innerHTML = html; sheet.hidden = false; $('#scrim').hidden = false; document.body.style.overflow = 'hidden'; const f = sheet.querySelector('[data-focus]') || sheet.querySelector('button'); f && f.focus(); }
function closeSheet() { sheet.hidden = true; sh = null; if ($('#drawer').hidden) { $('#scrim').hidden = true; document.body.style.overflow = ''; } }
function renderSheet() {
  const p = byId[sh.id], z = p.sizes[sh.s];
  showSheet(`<div class="sh-head"><img src="${p.img}" alt=""><div style="flex:1;min-width:0"><p class="small muted">${esc(p.tags.join(' · '))}</p><h2 style="font-size:20px">${esc(p.name)}</h2></div>
  <button class="icon" data-sh="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="sh-body"><div class="row"><p style="font-weight:700">Choose a size</p><span class="pill">Required · pick 1</span></div>
  <div class="opts" role="radiogroup" aria-label="Size">${p.sizes.map((x, i) => `<label class="opt${avail(p.id, i) ? '' : ' none'}"><input type="radio" name="shs" value="${i}"${i === sh.s ? ' checked data-focus' : ''}${avail(p.id, i) ? '' : ' disabled'} data-sh="size"><span class="grow">${esc(x[0])}${qtyOf(p.id, i) ? ` <em class="inc">· ${qtyOf(p.id, i)} in cart</em>` : !avail(p.id, i) ? ' <em class="out">· Sold out</em>' : avail(p.id, i) <= lowAt(p.id) ? ` <em class="inc">· Only ${avail(p.id, i)} left</em>` : ''}</span><b>${rs(x[1])}</b></label>`).join('')}</div></div>
  <div class="sh-foot"><div class="bstep" role="group" aria-label="Quantity"><button data-sh="dec" aria-label="Decrease quantity">−</button><span>${sh.q}</span><button data-sh="inc" aria-label="Increase quantity">+</button></div>
  <button class="btn" data-sh="add" style="flex:1;height:52px">Add item · ${rs(z[1] * sh.q)}</button></div>`);
}
function openSheet(id, s) { const p = byId[id]; let d = s ?? (lastSize[id] ?? Math.min(1, p.sizes.length - 1)); if (!avail(id, d)) d = firstIn(id); if (d < 0) return toast('Sold out'); sh = { id, s: d, q: 1 }; renderSheet(); }
function openRepeat(id) {
  const p = byId[id], ls = linesOf(id), s = lastSize[id] ?? ls[ls.length - 1].s;
  sh = { id, s, repeat: true };
  showSheet(`<div class="sh-head"><div style="flex:1"><p class="small muted">${esc(p.name)}</p><h2 style="font-size:20px">Repeat last size?</h2></div>
  <button class="icon" data-sh="close" aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>
  <div class="sh-body"><div class="box" style="flex-direction:row;align-items:center"><img src="${p.img}" alt="" style="width:48px;height:48px;border-radius:8px;object-fit:cover"><div style="flex:1"><p style="font-weight:600">${esc(p.sizes[s][0])}</p><p class="small muted">${rs(p.sizes[s][1])} · ${qtyOf(id, s)} in cart</p></div></div></div>
  <div class="sh-foot"><button class="btn ghost" data-sh="choose" style="flex:1;height:52px">I'll choose</button><button class="btn" data-sh="repeat" data-focus style="flex:1;height:52px">Repeat</button></div>`);
}
function sheetAct(a, el) {
  if (!sh && a !== 'close') return;
  if (a === 'close') return closeSheet();
  if (a === 'size') { sh.s = +el.value; sh.q = Math.max(1, Math.min(sh.q, avail(sh.id, sh.s) - qtyOf(sh.id, sh.s))); renderSheet(); return; }
  if (a === 'inc') { const mx = avail(sh.id, sh.s) - qtyOf(sh.id, sh.s); if (sh.q >= mx) { toast(`Only ${Math.max(0, mx)} more available`); return; } sh.q = Math.min(sh.q + 1, 20); renderSheet(); return; }
  if (a === 'dec') { sh.q = Math.max(sh.q - 1, 1); renderSheet(); return; }
  if (a === 'add') { const { id, s, q } = sh; flyFrom = sheetOpener; closeSheet(); add(id, s, q); rerender(); return; }
  if (a === 'choose') { openSheet(sh.id, sh.s); return; }
  if (a === 'repeat') { const { id, s } = sh; closeSheet(); SM().fly && SM().fly(sheetOpener); setQty(id, s, qtyOf(id, s) + 1); lastSize[id] = s; rerender(); }
}
sheet.addEventListener('keydown', e => { if (e.key === 'Escape') closeSheet(); });

// menu
const drawer = $('#drawer'), scrim = $('#scrim');
$('#drawerCats').innerHTML = CATS.map(c => `<a href="#/c/${c.id}"><img src="${c.img}" alt="">${esc(c.name)}</a>`).join('');
function openMenu() { drawer.hidden = scrim.hidden = false; $('#closeMenu').focus(); document.body.style.overflow = 'hidden'; }
function closeMenu() { drawer.hidden = scrim.hidden = true; document.body.style.overflow = ''; }
$('#menuBtn').onclick = openMenu; $('#closeMenu').onclick = closeMenu; scrim.onclick = () => { closeMenu(); closeSheet(); };
drawer.addEventListener('keydown', e => { if (e.key === 'Escape') { closeMenu(); $('#menuBtn').focus(); } });
$('#searchBtn').onclick = () => { location.hash = '#/search'; };

badges(); route();
// stay in sync with the admin panel open in another tab
addEventListener('storage', e => {
  if (!e.key || !/^sf_(catalog|ledger|settings|orders)$/.test(e.key) || !window.SF) return;
  SF.reload(); SF.applyToStorefront();
  Object.keys(byId).forEach(k => delete byId[k]); P.forEach(p => byId[p.id] = p);
  if (e.key === 'sf_orders') orders = store.get('orders', []);
  cart = cart.filter(l => byId[l.id] && byId[l.id].sizes.some(z => z[2] === l.k)).map(l => ({ ...l, s: byId[l.id].sizes.findIndex(z => z[2] === l.k) }));
  save(); if (!document.activeElement || !document.activeElement.closest('form')) rerender();
});
})();
