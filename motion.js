// Sitara Foods – motion layer v2.
// Rules: only transform/opacity animate; nothing is hidden unless JS is about to reveal it;
// re-renders patch the DOM in place (no image reloads); all motion is skipped under
// "reduce motion".
(() => {
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  const off = () => rm.matches;
  const $ = (s, el = document) => el.querySelector(s);
  const M = window.SFMotion = {};

  // ---------- splash: hold the first paint until fonts + hero are ready (max 1.4s) ----------
  const splash = document.getElementById('splash');
  let ready = !splash;
  const waiters = [];
  M.whenReady = fn => ready ? fn() : waiters.push(fn);
  function finishSplash() {
    if (ready) return; ready = true;
    document.documentElement.classList.remove('booting');
    if (splash) { splash.classList.add('out'); setTimeout(() => splash.remove(), off() ? 0 : 650); }
    waiters.splice(0).forEach(f => f());
  }
  if (splash) {
    const hero = new Promise(r => { const i = new Image(); i.onload = i.onerror = r; i.src = 'images/hero.jpg'; });
    const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
    const minShow = new Promise(r => setTimeout(r, off() ? 0 : 700));
    Promise.all([Promise.all([hero, fonts]), minShow]).then(finishSplash);
    setTimeout(finishSplash, 1600);
  }

  // ---------- DOM patching (used for re-renders so images/inputs are kept) ----------
  function syncAttrs(a, b) {
    const keepStyle = a.classList.contains('keep-style');
    for (const { name } of [...a.attributes]) if (!b.hasAttribute(name) && name !== 'open' && !(name === 'style' && keepStyle)) a.removeAttribute(name);
    for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value && !(name === 'style' && keepStyle)) a.setAttribute(name, value);
  }
  function morphChildren(a, b) {
    const ac = [...a.childNodes], bc = [...b.childNodes];
    bc.forEach((n, i) => {
      const o = ac[i];
      if (!o) { a.appendChild(n); return; }
      if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName || (o.nodeType === 1 && o.tagName === 'IMG' && o.getAttribute('src') !== n.getAttribute('src'))) { a.replaceChild(n, o); return; }
      if (o.nodeType === 3 || o.nodeType === 8) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
      syncAttrs(o, n);
      if ((o.tagName === 'INPUT' || o.tagName === 'TEXTAREA') && o !== document.activeElement && 'value' in n.attributes) o.value = n.getAttribute('value');
      if (o.tagName === 'INPUT' && (o.type === 'radio' || o.type === 'checkbox')) o.checked = n.hasAttribute('checked');
      morphChildren(o, n);
    });
    for (let i = ac.length - 1; i >= bc.length; i--) ac[i].remove();
  }
  M.patch = (el, html) => { const t = document.createElement('template'); t.innerHTML = html; morphChildren(el, t.content); };

  // ---------- new page: prepare reveal classes BEFORE inserting (no flicker) ----------
  let io;
  M.render = (view, html, dir) => {
    const t = document.createElement('template'); t.innerHTML = html;
    const frag = t.content;
    if (!off()) {
      let i = 0;
      [...frag.children].forEach(c => { if (c.matches('script,style,input,.buybar')) return; c.classList.add('rv'); c.style.setProperty('--d', Math.min(i++, 6) * 70 + 'ms'); });
      frag.querySelectorAll('.grid, .rail, .cats, .facts, .menu-list, .sizes, .pills').forEach(g =>
        [...g.children].forEach((c, k) => { c.classList.add('rv2'); c.style.setProperty('--d2', Math.min(k, 7) * 60 + 'ms'); }));
      const h = frag.querySelector('.hero h1');
      if (h) h.innerHTML = h.textContent.split(' ').map((w, k) => `<span class="w" style="--d:${180 + k * 80}ms">${w}</span>`).join(' ');
      frag.querySelectorAll('.stats b').forEach(b => { b.dataset.count = b.textContent; });
    }
    view.dataset.dir = dir || 'up';
    view.replaceChildren(frag);
    if (off()) return;
    M.whenReady(() => observe(view));
  };

  function observe(view) {
    if (io) io.disconnect();
    const show = el => {
      el.classList.add('rv-in');
      el.querySelectorAll && el.querySelectorAll('[data-count]').forEach(countUp);
      const clean = e => { if (e.target !== el) return; el.classList.remove('rv', 'rv2', 'rv-in'); el.style.removeProperty('--d'); el.style.removeProperty('--d2'); if (!el.getAttribute('style')) el.removeAttribute('style'); el.removeEventListener('animationend', clean); };
      el.addEventListener('animationend', clean);
    };
    if (!('IntersectionObserver' in window)) { view.querySelectorAll('.rv,.rv2').forEach(show); return; }
    io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { io.unobserve(e.target); show(e.target); } }), { rootMargin: '0px 0px 40px 0px' });
    view.querySelectorAll('.rv, .rv2').forEach(el => io.observe(el));
  }

  function countUp(b) {
    const txt = b.dataset.count; delete b.dataset.count;
    const m = txt.match(/^(\D*)([\d.,]+)(.*)$/); if (!m) return;
    const end = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length, t0 = performance.now(), dur = 1200;
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4);
      b.textContent = m[1] + (end * e).toFixed(dec) + m[3]; if (k < 1) requestAnimationFrame(step); else b.textContent = txt; };
    requestAnimationFrame(step);
  }

  // ---------- images: shimmer only for images that are actually still downloading ----------
  M.images = root => root.querySelectorAll('img').forEach(img => {
    if (img.complete) { if (!img.naturalWidth) img.classList.add('broken'); return; }
    img.classList.add('loading');
    img.addEventListener('load', () => img.classList.remove('loading'), { once: true });
    img.addEventListener('error', () => { img.classList.remove('loading'); img.classList.add('broken'); }, { once: true });
  });

  // ---------- fly-to-cart ----------
  M.fly = fromEl => {
    bumpLater(0);
    if (off() || !fromEl) return;
    const tabCart = $('.tabs a[data-tab=cart]');
    const cartIcon = tabCart && tabCart.offsetParent && getComputedStyle($('.tabs')).display !== 'none' ? tabCart.querySelector('svg') : $('.top a[href="#/cart"] svg');
    const scope = fromEl.closest('.card, .sheet, .buybar') ;
    const img = scope && scope.matches('.buybar') ? $('.pimg img') : scope ? scope.querySelector('img') : null;
    if (!img || !cartIcon) return;
    const a = img.getBoundingClientRect(), b = cartIcon.getBoundingClientRect();
    if (!a.width) return;
    const size = Math.min(a.width, 96);
    const g = document.createElement('img'); g.src = img.currentSrc || img.src; g.className = 'flyer'; g.alt = '';
    Object.assign(g.style, { left: a.left + a.width / 2 - size / 2 + 'px', top: a.top + a.height / 2 - size / 2 + 'px', width: size + 'px', height: size + 'px' });
    document.body.appendChild(g);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    g.animate([
      { transform: 'translate3d(0,0,0) scale(.9)', opacity: 0 },
      { transform: 'translate3d(0,-14px,0) scale(1.05)', opacity: 1, offset: .15 },
      { transform: `translate3d(${dx * .5}px, ${Math.min(dy * .5, 0) - 80}px, 0) scale(.6)`, opacity: 1, offset: .55 },
      { transform: `translate3d(${dx}px, ${dy}px, 0) scale(.15)`, opacity: .6 }
    ], { duration: 700, easing: 'cubic-bezier(.45,0,.35,1)' }).onfinish = () => { g.remove(); bumpLater(0); };
  };
  function bumpLater(ms) { if (off()) return; setTimeout(() => document.querySelectorAll('#cartBadge, #tabBadge, .tabs a[data-tab=cart] svg').forEach(x => { x.classList.remove('bump'); void x.offsetWidth; x.classList.add('bump'); }), ms); }

  // ---------- heart burst ----------
  M.heart = (btn, on) => {
    if (off() || !btn || !on) return;
    const r = btn.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const ring = document.createElement('i'); ring.className = 'ringfx'; Object.assign(ring.style, { left: cx + 'px', top: cy + 'px' }); document.body.appendChild(ring);
    ring.animate([{ transform: 'translate(-50%,-50%) scale(.3)', opacity: .9 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0 }], { duration: 500, easing: 'ease-out' }).onfinish = () => ring.remove();
    for (let i = 0; i < 10; i++) {
      const d = document.createElement('i'); d.className = 'spark' + (i % 2 ? ' t' : ''); Object.assign(d.style, { left: cx + 'px', top: cy + 'px' });
      document.body.appendChild(d);
      const ang = i / 10 * Math.PI * 2, dist = 24 + Math.random() * 12;
      d.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(.1)`, opacity: 0 }],
        { duration: 560, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove();
    }
  };

  // ---------- leave animation (cart line removal) ----------
  M.leave = (el, done) => {
    if (off() || !el) return done();
    el.animate([{ transform: 'none', opacity: 1 }, { transform: 'translateX(-40px)', opacity: 0 }], { duration: 220, easing: 'ease-in' }).onfinish = done;
  };

  // ---------- confetti ----------
  M.confetti = () => {
    if (off()) return;
    const colors = ['#A1301F', '#E9A825', '#1F7A4A', '#F7D58A', '#2B1D16'];
    const frag = document.createDocumentFragment(), bits = [];
    for (let i = 0; i < 60; i++) {
      const c = document.createElement('i'); c.className = 'confetti';
      Object.assign(c.style, { left: (35 + Math.random() * 30) + 'vw', background: colors[i % 5], width: (6 + Math.random() * 6) + 'px', height: (8 + Math.random() * 8) + 'px', borderRadius: i % 3 ? '2px' : '50%' });
      frag.appendChild(c); bits.push(c);
    }
    document.body.appendChild(frag);
    bits.forEach(c => {
      const x = (Math.random() - .5) * 110, up = 28 + Math.random() * 28, rot = (Math.random() - .5) * 1080;
      c.animate([{ transform: 'translate3d(0,0,0) rotate(0)', opacity: 1 }, { transform: `translate3d(${x * .55}vw, -${up}vh, 0) rotate(${rot / 2}deg)`, opacity: 1, offset: .35 }, { transform: `translate3d(${x}vw, 45vh, 0) rotate(${rot}deg)`, opacity: 0 }],
        { duration: 1700 + Math.random() * 900, easing: 'cubic-bezier(.15,.6,.35,1)', delay: Math.random() * 120 }).onfinish = () => c.remove();
    });
  };

  // ---------- tap ripple on buttons ----------
  document.addEventListener('pointerdown', e => {
    if (off()) return;
    const b = e.target.closest('.btn, .cstep button, .bstep button, .size, .chip'); if (!b) return;
    const r = b.getBoundingClientRect(), s = Math.max(r.width, r.height) * 2;
    const w = document.createElement('span'); w.className = 'ripple';
    Object.assign(w.style, { width: s + 'px', height: s + 'px', left: e.clientX - r.left - s / 2 + 'px', top: e.clientY - r.top - s / 2 + 'px' });
    b.appendChild(w);
    w.animate([{ transform: 'scale(0)', opacity: .35 }, { transform: 'scale(1)', opacity: 0 }], { duration: 550, easing: 'ease-out' }).onfinish = () => w.remove();
  }, { passive: true });

  // ---------- tab bar indicator ----------
  M.tabs = () => {
    const nav = $('.tabs'); if (!nav) return;
    let ind = $('.tab-ind', nav); if (!ind) { ind = document.createElement('span'); ind.className = 'tab-ind'; ind.setAttribute('aria-hidden', 'true'); nav.appendChild(ind); }
    const on = $('a.on', nav);
    ind.style.opacity = on ? 1 : 0;
    if (on) ind.style.transform = `translateX(${on.offsetLeft + on.offsetWidth / 2 - 14}px)`;
  };
  addEventListener('resize', () => M.tabs(), { passive: true });

  // ---------- scroll effects, batched in one animation frame ----------
  let ticking = false;
  const topBar = $('.top');
  addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = scrollY;
      topBar && topBar.classList.toggle('scrolled', y > 8);
      if (off()) return;
      const hi = $('.hero-img img');
      if (hi && y < 700) hi.style.transform = `translate3d(0, ${y * 0.1}px, 0) scale(1.05)`;
    });
  }, { passive: true });
})();
