// Shared data layer for the storefront and the admin panel (frontend only: localStorage).
// Catalog: products with sizes that carry a stable key `k`, so stock survives renames/reprices.
// Stock is never stored directly: it is the sum of the movement ledger (in − out) per SKU per warehouse.
(() => {
  const LS = {
    get(k, d) { try { const v = localStorage.getItem('sf_' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('sf_' + k, JSON.stringify(v)); return true; } catch (e) { alert('Storage is full. Remove some uploaded images or reset demo data.'); return false; } }
  };
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'x';
  const uid = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  // ---- catalog ----
  function defaults() {
    return {
      v: 1,
      cats: CATS.map(c => ({ ...c })),
      products: P.map(p => ({ ...p, tags: [...p.tags], hidden: false, low: null,
        sizes: p.sizes.map(([label, price]) => ({ k: slug(label), label, price, cost: null })) }))
    };
  }
  let catalog = LS.get('catalog', null);
  if (!catalog || !catalog.products) catalog = defaults();
  const settings = Object.assign({ warehouses: [{ id: 'basheerbagh', name: 'Basheerbagh fulfilment centre' }], defaultWh: 'basheerbagh', lowDefault: 5, seeded: false }, LS.get('settings', {}));
  let ledger = LS.get('ledger', []);

  const SF = window.SF = {
    LS, slug, uid,
    get catalog() { return catalog; },
    get settings() { return settings; },
    get ledger() { return ledger; },
    saveCatalog() { return LS.set('catalog', catalog); },
    saveSettings() { return LS.set('settings', settings); },
    product: id => catalog.products.find(p => p.id === id),
    sku: (pid, k) => pid + ':' + k,
    skus() { const out = []; catalog.products.forEach(p => p.sizes.forEach(s => out.push({ sku: SF.sku(p.id, s.k), p, s }))); return out; },
    lowOf: p => p.low ?? settings.lowDefault,
  };

  // ---- ledger / stock ----
  let cache = null;
  function build() {
    const m = {};
    for (const mv of ledger) {
      const key = mv.sku + '@' + mv.wh;
      m[key] = (m[key] || 0) + (mv.dir === 'in' ? mv.qty : -mv.qty);
    }
    cache = m;
  }
  SF.stock = (sku, wh) => {
    if (!cache) build();
    if (wh) return cache[sku + '@' + wh] || 0;
    return settings.warehouses.reduce((n, w) => n + (cache[sku + '@' + w.id] || 0), 0);
  };
  // moves: [{dir:'in'|'out', type, sku, qty, wh, cost?, batch?, mfg?, exp?, ref?, party?, note?}]
  SF.record = (moves, meta = {}) => {
    const ts = meta.ts || Date.now(), doc = meta.doc || uid(moves[0] && moves[0].dir === 'in' ? 'GRN-' : 'OUT-').toUpperCase().slice(0, 14);
    moves.forEach(m => ledger.push({ id: uid('m'), ts, doc, wh: settings.defaultWh, ...m, qty: Math.round(+m.qty) }));
    cache = null;
    LS.set('ledger', ledger);
    return doc;
  };
  SF.reload = () => { catalog = LS.get('catalog', null) || defaults(); ledger = LS.get('ledger', []); Object.assign(settings, LS.get('settings', {})); cache = null; };

  // Demo opening stock so the storefront isn't empty on first visit. Clearly labelled.
  if (!settings.seeded) {
    const t0 = Date.now() - 14 * 864e5, moves = [];
    catalog.products.forEach(p => p.sizes.forEach((s, i) => moves.push({ dir: 'in', type: 'opening', sku: SF.sku(p.id, s.k), qty: [12, 20, 15, 8][i % 4], note: 'Opening stock (demo placeholder)' })));
    SF.record(moves, { ts: t0, doc: 'OPENING-DEMO' });
    settings.seeded = true; SF.saveSettings();
    if (!LS.get('catalog', null)) SF.saveCatalog();
  }

  // ---- storefront view: visible products, sizes as [label, price, key] arrays ----
  SF.applyToStorefront = () => {
    if (typeof P === 'undefined') return;
    const live = catalog.products.filter(p => !p.hidden && p.sizes.length);
    P.length = 0;
    live.forEach(p => P.push({ ...p, sizes: p.sizes.map(s => [s.label, s.price, s.k]) }));
    CATS.length = 0;
    catalog.cats.forEach(c => CATS.push({ ...c }));
  };
})();
