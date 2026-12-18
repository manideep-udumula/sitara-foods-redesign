// Sitara Foods – motion layer. Pure transforms/opacity; everything is skipped when the
// visitor's device asks for reduced motion, and content is always visible without it.
(() => {
  const rm = matchMedia('(prefers-reduced-motion: reduce)');
  const off = () => rm.matches;
  const $ = (s, el = document) => el.querySelector(s);
  const M = window.SFMotion = {};

  // 1. Page enter: content rises in; sections/cards reveal as they scroll into view (staggered)
  let io;
  M.page = (view, isNewPage) => {
    if (off()) return;
    if (isNewPage) { view.classList.remove('enter'); void view.offsetWidth; view.classList.add('enter'); }
    if (io) io.disconnect();
    if (!('IntersectionObserver' in window)) return;
    io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return;
      const el = e.target; io.unobserve(el);
      el.classList.add('in');
      el.addEventListener('animationend', () => el.classList.remove('rv', 'in'), { once: true });
    }), { rootMargin: '0px 0px -6% 0px' });
    if (!isNewPage) return;
    const groups = view.querySelectorAll('.grid, .rail, .cats, .facts, .menu-list, .sizes, .opts');
    groups.forEach(g => [...g.children].forEach((c, i) => { c.classList.add('rv'); c.style.setProperty('--d', (i % 6) * 55 + 'ms'); io.observe(c); }));
    view.querySelectorAll('.band, .story, .dashed, .stats, .box, details, footer > *').forEach(c => { if (c.closest('.grid,.rail')) return; c.classList.add('rv'); io.observe(c); });
    // hero headline: word-by-word rise
    const h = view.querySelector('.hero h1');
    if (h && !h.dataset.split) { h.dataset.split = 1; h.innerHTML = h.textContent.split(' ').map((w, i) => `<span class="w" style="--d:${120 + i * 70}ms">${w}</span>`).join(' '); }
    // stats count-up
    view.querySelectorAll('.stats b').forEach(b => countUp(b));
  };

  function countUp(b) {
    const m = b.textContent.match(/^(\D*)([\d.,]+)(.*)$/); if (!m) return;
    const end = parseFloat(m[2].replace(/,/g, '')), dec = (m[2].split('.')[1] || '').length, t0 = performance.now(), dur = 1100;
    const step = t => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 3);
      b.textContent = m[1] + (end * e).toFixed(dec) + m[3]; if (k < 1 && !off()) requestAnimationFrame(step); else b.textContent = m[0]; };
    requestAnimationFrame(step);
  }

  // 2. Images: soft shimmer while loading, fade in when ready
  M.images = view => view.querySelectorAll('img').forEach(img => {
    if (img.complete && img.naturalWidth) return;
    img.classList.add('loading');
    const done = () => img.classList.remove('loading');
    img.addEventListener('load', done, { once: true }); img.addEventListener('error', () => { done(); img.classList.add('broken'); }, { once: true });
  });

  // 3. Fly-to-cart: product image arcs into the cart icon, then the badge bumps
  M.fly = (fromEl) => {
    const target = document.querySelector('.tabs:not([style*="none"]) a[data-tab=cart]');
    const cartIcon = (target && target.offsetParent) ? target : $('.top a[href="#/cart"]');
    bump();
    if (off() || !fromEl || !cartIcon) return;
    const card = fromEl.closest('.card, .sheet, main') || document;
    const img = card.querySelector('.card img, .sh-head img, .pimg img');
    if (!img) return;
    const a = img.getBoundingClientRect(), b = cartIcon.getBoundingClientRect();
    if (!a.width) return;
    const g = img.cloneNode(); g.className = 'flyer'; g.removeAttribute('loading');
    const size = Math.min(a.width, 120);
    Object.assign(g.style, { left: a.left + a.width / 2 - size / 2 + 'px', top: a.top + a.height / 2 - size / 2 + 'px', width: size + 'px', height: size + 'px' });
    document.body.appendChild(g);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    g.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 90}px) scale(.55)`, opacity: 1, offset: .5 },
      { transform: `translate(${dx}px, ${dy}px) scale(.12)`, opacity: .4 }
    ], { duration: 650, easing: 'cubic-bezier(.5,0,.4,1)' }).onfinish = () => { g.remove(); bump(); };
  };
  function bump() { if (off()) return; document.querySelectorAll('#cartBadge, #tabBadge').forEach(x => { x.classList.remove('bump'); void x.offsetWidth; x.classList.add('bump'); }); }

  // 4. Heart burst
  M.heart = (btn, on) => {
    if (off() || !btn || !on) return;
    const r = btn.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    for (let i = 0; i < 8; i++) {
      const d = document.createElement('i'); d.className = 'spark'; d.style.left = cx + 'px'; d.style.top = cy + 'px';
      document.body.appendChild(d);
      const ang = i / 8 * Math.PI * 2, dist = 22 + Math.random() * 10;
      d.animate([{ transform: 'translate(-50%,-50%) scale(1)', opacity: 1 }, { transform: `translate(calc(-50% + ${Math.cos(ang) * dist}px), calc(-50% + ${Math.sin(ang) * dist}px)) scale(.2)`, opacity: 0 }],
        { duration: 520, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove();
    }
  };
  M.heartPop = view => { if (!off()) view.querySelectorAll('[data-wish][aria-pressed=true]').forEach(b => b.dataset.just && b.classList.add('pop')); };

  // 5. Celebration on order placed
  M.confetti = () => {
    if (off()) return;
    const colors = ['#A1301F', '#E9A825', '#1F7A4A', '#F6E3DE', '#2B1D16'];
    for (let i = 0; i < 70; i++) {
      const c = document.createElement('i'); c.className = 'confetti';
      c.style.left = (40 + Math.random() * 20) + 'vw'; c.style.background = colors[i % colors.length];
      c.style.width = c.style.height = (6 + Math.random() * 6) + 'px'; if (i % 3 === 0) c.style.borderRadius = '50%';
      document.body.appendChild(c);
      const x = (Math.random() - .5) * 120, up = 30 + Math.random() * 25, rot = Math.random() * 720;
      c.animate([{ transform: 'translate(0, 0) rotate(0)', opacity: 1 }, { transform: `translate(${x * .6}vw, -${up}vh) rotate(${rot / 2}deg)`, opacity: 1, offset: .35 }, { transform: `translate(${x}vw, 40vh) rotate(${rot}deg)`, opacity: 0 }],
        { duration: 1600 + Math.random() * 900, easing: 'cubic-bezier(.2,.6,.4,1)', delay: Math.random() * 150 }).onfinish = () => c.remove();
    }
  };

  // 6. Tab bar: sliding active indicator
  M.tabs = () => {
    const nav = $('.tabs'); if (!nav) return;
    let ind = $('.tab-ind', nav); if (!ind) { ind = document.createElement('span'); ind.className = 'tab-ind'; nav.appendChild(ind); }
    const on = $('a.on', nav);
    if (!on) { ind.style.opacity = 0; return; }
    ind.style.opacity = 1; ind.style.transform = `translateX(${on.offsetLeft + on.offsetWidth / 2 - 14}px)`;
  };
  addEventListener('resize', () => M.tabs());

  // 7. Header gains a soft shadow once you scroll
  const top = $('.top');
  addEventListener('scroll', () => top && top.classList.toggle('scrolled', scrollY > 8), { passive: true });

  // 8. Hero parallax (tiny), only while hero is on screen
  addEventListener('scroll', () => {
    if (off()) return; const img = $('.hero img'); if (!img) return;
    const y = scrollY; if (y > 600) return; img.style.transform = `translateY(${y * 0.12}px) scale(${1.04 + y * 0.00008})`;
  }, { passive: true });
})();
