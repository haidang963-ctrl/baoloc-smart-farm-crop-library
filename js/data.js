/* Lớp dữ liệu duy nhất của app. Dữ liệu gốc: file JSON trong data/. Chỉnh sửa trên thiết bị: IndexedDB
   (kho "overrides", mỗi bản ghi = một Variety ID với các thông số đã sửa). Sau này nối API/CSDL: thay các hàm get* và overrides. */
(function () {
  const BASE = 'data/';
  const cache = new Map();
  async function getJSON(path) {
    if (cache.has(path)) return cache.get(path);
    const p = fetch(BASE + path).then(r => { if (!r.ok) throw new Error('Không tải được ' + path + ' (' + r.status + ')'); return r.json(); });
    cache.set(path, p); p.catch(() => cache.delete(path));
    return p;
  }
  const ls = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  // IndexedDB tối giản, có dự phòng localStorage nếu trình duyệt chặn IndexedDB.
  let dbp = null;
  function db() {
    if (dbp) return dbp;
    dbp = new Promise((res, rej) => {
      if (!('indexedDB' in window)) return rej(new Error('no idb'));
      const r = indexedDB.open('baoloc-crop-library', 2);
      r.onupgradeneeded = () => {
        const d = r.result;
        if (!d.objectStoreNames.contains('overrides')) d.createObjectStore('overrides', { keyPath: 'variety_id' });
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');   // giỏ hàng / đơn hàng
      };
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    });
    return dbp;
  }
  async function tx(mode, fn, store) {
    const d = await db();
    return new Promise((res, rej) => {
      const t = d.transaction(store || 'overrides', mode), st = t.objectStore(store || 'overrides'), out = fn(st);
      t.oncomplete = () => res(out && out.result !== undefined ? out.result : undefined); t.onerror = () => rej(t.error); t.onabort = () => rej(t.error);
    });
  }
  const overrides = {
    async all() { try { return await tx('readonly', s => s.getAll()) || []; } catch (e) { return Object.values(ls.get('huesa.ovr.v1', {})); } },
    async get(id) { try { return await tx('readonly', s => s.get(id)) || null; } catch (e) { return ls.get('huesa.ovr.v1', {})[id] || null; } },
    async put(rec) {
      try { await tx('readwrite', s => s.put(rec)); }
      catch (e) { const a = ls.get('huesa.ovr.v1', {}); a[rec.variety_id] = rec; ls.set('huesa.ovr.v1', a); }
    },
    async remove(id) {
      try { await tx('readwrite', s => s.delete(id)); }
      catch (e) { const a = ls.get('huesa.ovr.v1', {}); delete a[id]; ls.set('huesa.ovr.v1', a); }
    },
    async clear() { try { await tx('readwrite', s => s.clear()); } catch (e) { ls.set('huesa.ovr.v1', {}); } }
  };
  // Giỏ hàng: lưu IndexedDB (kho kv, khoá "cart"); giữ bản trong bộ nhớ để giao diện đọc ngay.
  let cartMem = [];
  const CART_LS = 'huesa.cart.v1';
  async function cartLoad() {
    try {
      const v = await tx('readonly', s => s.get('cart'), 'kv');
      if (Array.isArray(v)) cartMem = v;
      else { cartMem = ls.get(CART_LS, []); if (cartMem.length) await tx('readwrite', s => s.put(cartMem, 'cart'), 'kv'); }
    } catch (e) { cartMem = ls.get(CART_LS, []); }
    return cartMem;
  }
  function cartSave(l) {
    cartMem = Array.isArray(l) ? l : [];
    const copy = JSON.parse(JSON.stringify(cartMem));
    return tx('readwrite', s => s.put(copy, 'cart'), 'kv').then(() => { try { localStorage.removeItem(CART_LS); } catch (e) {} })
      .catch(() => ls.set(CART_LS, copy));
  }
  async function baseCrop(id) {
    const [c, n, im] = await Promise.all([getJSON('crops/' + encodeURIComponent(id) + '.json'), getJSON('nutrition.json').catch(() => ({})), getJSON('images.json').catch(() => ({ images: {} }))]);
    return Object.assign({}, c, { images: (im.images || {})[id] || c.images || [], params: Object.assign({}, c.params, n[id] || {}) });
  }
  window.DataSource = {
    getIndex: () => Promise.all([getJSON('crops/index.json'), getJSON('images.json').catch(() => ({ images: {} }))]).then(([i, im]) => {
      i.crops.forEach(c => { const a = (im.images || {})[c.variety_id]; if (a && a[0]) c.thumb = a[0].thumb || a[0].src; }); return i; }),
    getSchema: () => getJSON('schema.json'),
    getSettings: () => getJSON('settings.json'),
    getSources: () => getJSON('sources.json'),
    getCustomers: () => getJSON('customers.json').catch(() => ({ customers: [] })),
    baseCrop,
    // Hồ sơ đầy đủ = JSON gốc + dinh dưỡng + chỉnh sửa trên thiết bị (đánh dấu local_edit).
    async getCrop(id) {
      const c = await baseCrop(id), o = await overrides.get(id);
      if (o && o.params) c.params = Object.assign({}, c.params, o.params);
      c._edited = !!(o && o.params && Object.keys(o.params).length);
      return c;
    },
    overrides,
    async exportAll() {
      const idx = await getJSON('crops/index.json');
      const crops = await Promise.all(idx.crops.map(c => this.getCrop(c.variety_id)));
      return { app: 'BAO LOC SMART FARM – Crop Library', version: '0.1.0', exported_at: new Date().toISOString(), crops, overrides: await overrides.all(), cart: cartMem };
    },
    // Nhận file đã xuất. Chỉ nhận Variety ID có trong thư viện. Trả về số hồ sơ đã nhập.
    async importAll(obj) {
      const idx = await getJSON('crops/index.json'), ids = new Set(idx.crops.map(c => c.variety_id));
      if (!obj || (!Array.isArray(obj.overrides) && !Array.isArray(obj.crops) && !Array.isArray(obj.cart))) throw new Error('File không đúng định dạng xuất của app.');
      let n = 0;
      if (Array.isArray(obj.cart)) {
        const keep = obj.cart.filter(l => l && typeof l === 'object' && ids.has(l.variety));
        const have = new Set(cartMem.map(l => (l.order || '') + '|' + (l.variety || '') + '|' + (l.created || '')));
        const add = keep.filter(l => !have.has((l.order || '') + '|' + (l.variety || '') + '|' + (l.created || '')));
        if (add.length) await cartSave(cartMem.concat(add));
        this._cartImported = add.length;
      }
      if (Array.isArray(obj.overrides) && obj.overrides.length) {
        for (const o of obj.overrides) if (o && ids.has(o.variety_id) && o.params && typeof o.params === 'object') { await overrides.put({ variety_id: o.variety_id, params: o.params, updated: o.updated || '' }); n++; }
      } else {
        for (const c of obj.crops || []) {
          if (!c || !ids.has(c.variety_id) || !c.params) continue;
          const base = await baseCrop(c.variety_id), diff = {};
          for (const [k, v] of Object.entries(c.params)) if (JSON.stringify(base.params[k]) !== JSON.stringify(v)) diff[k] = v;
          if (Object.keys(diff).length) { await overrides.put({ variety_id: c.variety_id, params: diff, updated: new Date().toISOString() }); n++; }
        }
      }
      return n;
    },
    favorites: {
      all: () => ls.get('huesa.fav.v1', []),
      has(id) { return this.all().includes(id); },
      toggle(id) { const a = this.all(); const i = a.indexOf(id); i < 0 ? a.push(id) : a.splice(i, 1); ls.set('huesa.fav.v1', a); return i < 0; }
    },
    cart: { load: cartLoad, all: () => cartMem.slice(), save: cartSave },
    prefs: { get: (k, d) => ls.get('huesa.pref.' + k, d), set: (k, v) => ls.set('huesa.pref.' + k, v) }
  };
})();
