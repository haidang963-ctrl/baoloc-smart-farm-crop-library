/* Lớp dữ liệu duy nhất của app (0.2.0).
   Hai chế độ:
   - "local" : chưa điền js/config.js → dùng như bản 0.1.0: đọc data/db-snapshot.json (bản chụp đúng dạng bảng Supabase),
     chỉnh sửa lưu trên thiết bị này (IndexedDB), có nhật ký sửa trên máy.
   - "server": đã điền js/config.js → đọc/ghi Supabase (đăng nhập, phân quyền RLS, nhật ký thay đổi trên máy chủ).
     Bản dữ liệu tải về được lưu vào IndexedDB để mở offline (chỉ xem).
   Giỏ hàng, yêu thích, tùy chọn: vẫn lưu trên thiết bị (đơn hàng lên máy chủ ở sprint sau). */
(function () {
  const CFG = window.APP_CONFIG || {};
  const SB_KEY = CFG.SUPABASE_PUBLISHABLE_KEY || CFG.SUPABASE_ANON_KEY; // khóa công khai (publishable / anon), không bao giờ là khóa secret
  const SERVER = !!(CFG.SUPABASE_URL && SB_KEY && !/^sb_secret_|service_role/.test(SB_KEY) && window.supabase && window.supabase.createClient);
  // live(): đã cấu hình máy chủ VÀ đang đăng nhập. Khách (chưa đăng nhập) dùng dữ liệu gốc đóng gói trong app, chỉ xem.
  const live = () => SERVER && !!(me && me.user && me.user.id && me.user.id !== 'guest');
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
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { /* bỏ qua */ } }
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
        if (!d.objectStoreNames.contains('kv')) d.createObjectStore('kv');   // giỏ hàng, bản dữ liệu offline, nhật ký trên máy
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
  const kv = {
    async get(k, d) { try { const v = await tx('readonly', s => s.get(k), 'kv'); return v === undefined ? d : v; } catch (e) { return ls.get('huesa.kv.' + k, d); } },
    async set(k, v) { try { await tx('readwrite', s => s.put(v, k), 'kv'); } catch (e) { ls.set('huesa.kv.' + k, v); } },
    async del(k) { try { await tx('readwrite', s => s.delete(k), 'kv'); } catch (e) { ls.del('huesa.kv.' + k); } }
  };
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
    return tx('readwrite', s => s.put(copy, 'cart'), 'kv').then(() => { try { localStorage.removeItem(CART_LS); } catch (e) { /* bỏ qua */ } })
      .catch(() => ls.set(CART_LS, copy));
  }

  /* ---------- Supabase ---------- */
  const sb = SERVER ? window.supabase.createClient(CFG.SUPABASE_URL, SB_KEY, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false, storageKey: 'huesa-auth' }
  }) : null;
  function fail(error) {
    if (!error) return;
    const m = error.message || String(error);
    if (/Invalid login credentials/i.test(m)) throw new Error('Sai email hoặc mật khẩu.');
    if (/Email not confirmed/i.test(m)) throw new Error('Tài khoản chưa được xác nhận. Nhờ chủ trại kiểm tra.');
    if (/row-level security|permission denied/i.test(m)) throw new Error('Tài khoản của bạn không có quyền làm việc này.');
    if (/lo_le_hi/.test(m)) throw new Error('Giá trị "Từ" phải nhỏ hơn hoặc bằng "Đến".');
    if (/xac_minh_phai_co_nguon/.test(m)) throw new Error('Thông số "Đã xác minh" phải ghi mã nguồn.');
    if (/chua_co_khong_co_so/.test(m)) throw new Error('"Chưa có dữ liệu" thì không được có số.');
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) throw new Error('Không kết nối được máy chủ. Kiểm tra mạng rồi thử lại.');
    throw new Error(m);
  }
  // PostgREST trả tối đa 1000 dòng mỗi lần: đọc theo trang.
  async function fetchAll(table, cols, order) {
    const out = [], step = 1000;
    for (let from = 0; ; from += step) {
      let q = sb.from(table).select(cols);
      for (const o of order) q = q.order(o);
      const { data, error } = await q.range(from, from + step - 1); fail(error);
      out.push(...data);
      if (data.length < step) return out;
    }
  }
  async function serverRows() {
    const [crops, varieties, variety_params, code_aliases, sources, settings] = await Promise.all([
      fetchAll('crops', 'crop_id,name_vi,name_en,name_sci,family,group_name', ['crop_id']),
      fetchAll('varieties', 'variety_id,crop_id,variety_name,condition,zone_legacy,suitability,list_no,commercial_value,calendar,calendar_note,notes,cost_norms,data_origin,images,origin,updated_at,active', ['variety_id']),
      fetchAll('variety_params', 'variety_id,param_key,lo,hi,v,min_v,max_v,text_v,unit,status,src,note,updated', ['variety_id', 'param_key']),
      fetchAll('code_aliases', 'alias,kind,variety_id,crop_id,note', ['alias']),
      fetchAll('sources', 'code,title,url,type,note', ['code']),
      fetchAll('settings', 'key,value,status,src,note', ['key'])
    ]);
    return { generated: new Date().toISOString(), crops, varieties: varieties.filter(v => v.active !== false), variety_params, code_aliases, sources, settings };
  }

  /* ---------- Sprint 1: thông tin chung và hồ sơ mới (chế độ trên máy) ---------- */
  // Thông tin chung sửa được: cột của bảng crops và varieties (cùng tên cột CSDL).
  const CROP_F = ['name_vi', 'name_en', 'name_sci', 'family', 'group_name'];
  const VAR_F = ['variety_name', 'condition', 'commercial_value', 'notes'];
  const INFO_F = CROP_F.concat(VAR_F);
  const LOCAL_NEW = 'local_new_crops';   // kv: [{ crop: {...}, variety: {...} }] hồ sơ thêm trên máy này
  async function applyLocal(snap) {
    const r = JSON.parse(JSON.stringify(snap));
    for (const a of await kv.get(LOCAL_NEW, [])) {
      if (!r.crops.some(c => c.crop_id === a.crop.crop_id)) r.crops.push(a.crop);
      if (!r.varieties.some(v => v.variety_id === a.variety.variety_id)) r.varieties.push(Object.assign({ local_new: true }, a.variety));
    }
    for (const x of await kv.get('local_sources', [])) { const i = r.sources.findIndex(y => y.code === x.code); if (i >= 0) r.sources[i] = x; else r.sources.push(x); }
    for (const o of await overrides.all()) {
      if (!o || !o.info) continue;
      const v = r.varieties.find(x => x.variety_id === o.variety_id); if (!v) continue;
      const c = r.crops.find(x => x.crop_id === v.crop_id);
      for (const [k, val] of Object.entries(o.info)) { if (CROP_F.includes(k)) { if (c) c[k] = val; } else if (VAR_F.includes(k)) v[k] = val; }
    }
    return r;
  }
  // Kiểm tra dữ liệu nhập (dùng chung cho sửa và thêm). Trả về object sạch hoặc ném lỗi.
  function cleanInfo(info, needName) {
    const out = {};
    for (const k of INFO_F) if (k in info) { const t = String(info[k] == null ? '' : info[k]).trim().slice(0, k === 'notes' ? 2000 : 200); out[k] = t || null; }
    if ((needName || 'name_vi' in out) && !out.name_vi) throw new Error('Cần tên tiếng Việt.');
    return out;
  }
  async function localLog(table, op, key, before, after) {
    const log = await kv.get('local_audit', []), at = new Date().toISOString();
    const changed = Object.keys(after || {}).filter(k => JSON.stringify((before || {})[k] ?? null) !== JSON.stringify(after[k] ?? null));
    log.unshift({ id: at + JSON.stringify(key), at, actor_name: 'Trên máy này', table_name: table, op, row_key: key, changed, old_row: before || null, new_row: after });
    await kv.set('local_audit', log.slice(0, 300));
  }
  // Sửa thông tin chung của một hồ sơ. Trả về số trường đã đổi.
  async function saveInfo(id, info) {
    const m = await getModel(), c = m.full.get(id); if (!c) throw new Error('Không có hồ sơ ' + id);
    const clean = cleanInfo(info), cur = { name_vi: c.name_vi, name_en: c.name_en, name_sci: c.name_sci, family: c.family, group_name: c.group,
      variety_name: c.variety_name, condition: c.condition, commercial_value: c.commercial_value, notes: c.notes };
    const diff = {}, before = {};
    for (const [k, v] of Object.entries(clean)) if ((cur[k] ?? null) !== v) { diff[k] = v; before[k] = cur[k] ?? null; }
    if (!Object.keys(diff).length) return 0;
    if (SERVER && !live()) throw new Error('Cần đăng nhập để sửa.');
    if (!SERVER) {
      const o = (await overrides.get(id)) || { variety_id: id, params: {} };
      o.info = Object.assign({}, o.info || {}, diff); o.updated = new Date().toISOString();
      await overrides.put(o); await localLog('varieties', 'UPDATE', { variety_id: id }, before, diff);
      await getModel(true); return Object.keys(diff).length;
    }
    const cf = {}, vf = {};
    for (const [k, v] of Object.entries(diff)) (CROP_F.includes(k) ? cf : vf)[k] = v;
    if (Object.keys(cf).length) { const { data, error } = await sb.from('crops').update(cf).eq('crop_id', c.crop_id).select('crop_id'); fail(error); if (!data || !data.length) throw new Error('Không lưu được: chỉ chủ trại, quản lý được sửa.'); }
    if (Object.keys(vf).length) { const { data, error } = await sb.from('varieties').update(vf).eq('variety_id', id).select('variety_id'); fail(error); if (!data || !data.length) throw new Error('Không lưu được: chỉ chủ trại, quản lý được sửa.'); }
    await getModel(true); return Object.keys(diff).length;
  }
  // Thêm hồ sơ cây mới: mọi thông số để "chưa có" (không tự điền số liệu). Trả về Variety ID mới.
  async function addCrop(info) {
    const crop_id = String(info.crop_id || '').trim().toUpperCase();
    if (!/^[A-Z]{3}-[A-Z]{3}$/.test(crop_id)) throw new Error('Mã cây gồm 3 chữ, gạch nối, 3 chữ (ví dụ BRA-JUN).');
    const clean = cleanInfo(info, true);
    if (!clean.group_name) throw new Error('Cần chọn nhóm cây.');
    const m = await getModel(), used = new Set([...m.full.keys()]);
    let n = 1; while (used.has(crop_id + '-' + String(n).padStart(3, '0'))) n++;
    if (n > 999) throw new Error('Mã cây này đã đủ 999 giống.');
    // Nhập từ Excel: giữ đúng mã giống của file nếu còn trống.
    const want = String(info.variety_id || '').trim().toUpperCase();
    const variety_id = want && want.slice(0, 7) === crop_id && /^[A-Z]{3}-[A-Z]{3}-\d{3}$/.test(want) && !used.has(want) ? want : crop_id + '-' + String(n).padStart(3, '0');
    const existing = [...m.full.values()].find(x => x.crop_id === crop_id);
    if (existing && norm(existing.name_vi) !== norm(clean.name_vi)) throw new Error('Mã ' + crop_id + ' đã dùng cho ' + existing.name_vi + '. Chọn mã khác, hoặc nhập đúng tên để thêm giống mới.');
    const crop = { crop_id, name_vi: clean.name_vi, name_en: clean.name_en ?? null, name_sci: clean.name_sci ?? null, family: clean.family ?? null, group_name: clean.group_name };
    const variety = { variety_id, crop_id, variety_name: clean.variety_name ?? null, condition: clean.condition ?? null, zone_legacy: null, suitability: null, list_no: null,
      commercial_value: clean.commercial_value ?? null, calendar: null, calendar_note: null, notes: clean.notes ?? null, cost_norms: {}, data_origin: {}, images: [], origin: 'app',
      updated_at: new Date().toISOString() };
    if (SERVER && !live()) throw new Error('Cần đăng nhập để thêm hồ sơ.');
    if (!SERVER) {
      const a = await kv.get(LOCAL_NEW, []); a.push({ crop, variety }); await kv.set(LOCAL_NEW, a);
      await localLog('varieties', 'INSERT', { variety_id }, null, Object.assign({}, crop, variety));
      await getModel(true); return variety_id;
    }
    if (!existing) { const r = await sb.from('crops').insert(crop); fail(r.error); }
    const { updated_at, ...vrow } = variety;
    const r2 = await sb.from('varieties').insert(vrow); fail(r2.error);
    await getModel(true); return variety_id;
  }
  // Xóa hồ sơ đã thêm trên máy này (không xóa được hồ sơ gốc).
  async function removeLocalCrop(id) {
    if (SERVER) throw new Error('Khi nối máy chủ, ẩn hồ sơ thay vì xóa (sprint sau).');
    const a = await kv.get(LOCAL_NEW, []), b = a.filter(x => x.variety.variety_id !== id);
    if (a.length === b.length) throw new Error('Chỉ xóa được hồ sơ thêm trên máy này.');
    await kv.set(LOCAL_NEW, b); await overrides.remove(id); await localLog('varieties', 'DELETE', { variety_id: id }, { variety_id: id }, {});
    await getModel(true);
  }
  /* ---------- Sổ trại (sprint 1, module 3 + 5): chăm sóc, sâu bệnh, thu hoạch, ảnh ----------
     Luôn có bản trên thiết bị (kv 'farm_logs', ảnh ở kv 'farm_photo_<id>') để dùng khi mất mạng.
     Khi đã đăng nhập máy chủ: mỗi lần lưu gửi lên bảng farm_logs; mất mạng thì đánh dấu "chờ gửi" (_pend) và gửi lại lần sau.
     _srv = bản ghi đã có trên máy chủ. Ảnh: chưa lên máy chủ (kho ảnh làm sau), chỉ có trên máy đã chụp.
     App không tự điền số liệu kỹ thuật hay gợi ý thuốc: mọi nội dung do người dùng nhập. */
  const FARM = 'farm_logs', FPH = 'farm_photo_';
  const FKIND = { care: 'Chăm sóc', pest: 'Sâu bệnh', harvest: 'Thu hoạch', photo: 'Ảnh' };
  const CARE_ACTS = ['Tưới', 'Bón phân', 'Làm cỏ', 'Tỉa, bấm ngọn', 'Phun, xử lý', 'Gieo, trồng', 'Khác'];
  const SEV = { nhe: 'Nhẹ', vua: 'Vừa', nang: 'Nặng' }, PST = { theo_doi: 'Đang theo dõi', dang_xu_ly: 'Đang xử lý', da_xu_ly: 'Đã xử lý' };
  const GRADE = { A: 'Loại A', B: 'Loại B', C: 'Loại C', khac: 'Khác' };
  const T = (v, n) => String(v == null ? '' : v).trim().slice(0, n);
  const num = (v, lo, hi, lbl, req) => {
    const t = String(v == null ? '' : v).trim().replace(',', '.'); if (t === '') { if (req) throw new Error('Cần nhập ' + lbl + '.'); return null; }
    const x = Number(t); if (!isFinite(x) || x < lo || x > hi) throw new Error(lbl[0].toUpperCase() + lbl.slice(1) + ' phải từ ' + lo + ' đến ' + hi + '.'); return Math.round(x * 1000) / 1000;
  };
  // Kiểm tra và làm sạch một bản ghi. ids: tập Variety ID hợp lệ (mã cây có sẵn, không tạo mã mới).
  function farmClean(r, ids) {
    if (!r || !FKIND[r.kind]) throw new Error('Loại bản ghi không hợp lệ.');
    const o = { id: T(r.id, 40), kind: r.kind, variety_id: T(r.variety_id, 20) || null, zone: T(r.zone, 40) || null, date: T(r.date, 10), note: T(r.note, 2000) || null, is_sample: !!r.is_sample, photos: Array.isArray(r.photos) ? r.photos.map(x => T(x, 60)).filter(Boolean).slice(0, 12) : [] };
    if (o.variety_id && !ids.has(o.variety_id)) throw new Error('Mã cây ' + o.variety_id + ' không có trong thư viện.');
    if (!o.variety_id && r.kind !== 'photo') throw new Error('Cần chọn cây.');
    if (!o.variety_id && !o.zone) throw new Error('Cần chọn cây hoặc ghi khu vực.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(o.date) || isNaN(Date.parse(o.date))) throw new Error('Ngày không hợp lệ.');
    if (r.kind === 'care') { o.action = CARE_ACTS.includes(r.action) ? r.action : null; if (!o.action) throw new Error('Cần chọn việc chăm sóc.'); o.material = T(r.material, 200) || null; o.amount = T(r.amount, 60) || null; }
    if (r.kind === 'pest') {
      o.pest = T(r.pest, 120); if (!o.pest) throw new Error('Cần ghi tên sâu bệnh hoặc triệu chứng.');
      o.severity = SEV[r.severity] ? r.severity : null; if (!o.severity) throw new Error('Cần chọn mức độ.');
      o.area_pct = num(r.area_pct, 0, 100, 'tỉ lệ cây bị hại (%)'); o.treatment = T(r.treatment, 500) || null; o.status = PST[r.status] ? r.status : 'theo_doi';
    }
    if (r.kind === 'harvest') {
      o.kg = num(r.kg, 0.001, 100000, 'sản lượng (kg)', true); o.loss_kg = num(r.loss_kg, 0, 100000, 'hao hụt (kg)') || 0;
      o.grade = GRADE[r.grade] ? r.grade : null; o.loss_reason = T(r.loss_reason, 200) || null;
    }
    if (r.kind === 'photo' && !o.photos.length && !r._newPhotos) throw new Error('Cần chọn ít nhất 1 ảnh.');
    return o;
  }
  const FCOLS = 'id,kind,variety_id,zone,log_date,note,is_sample,action,material,amount,pest,severity,area_pct,treatment,pest_status,kg,grade,loss_kg,loss_reason,created_by,created_at,updated_at';
  const isNet = e => /Không kết nối được máy chủ|Failed to fetch|NetworkError|Load failed|fetch failed/i.test(String(e && e.message || e)) || (typeof navigator !== 'undefined' && navigator.onLine === false);
  const nn = v => v === undefined ? null : v;
  // Bản ghi trên máy → dòng bảng farm_logs (chỉ cột nội dung; id, người tạo, giờ do máy chủ giữ).
  function farmRow(o) {
    return { kind: o.kind, variety_id: nn(o.variety_id), zone: nn(o.zone), log_date: o.date, note: nn(o.note), is_sample: !!o.is_sample,
      action: nn(o.action), material: nn(o.material), amount: nn(o.amount), pest: nn(o.pest), severity: nn(o.severity), area_pct: nn(o.area_pct),
      treatment: nn(o.treatment), pest_status: o.kind === 'pest' ? nn(o.status) : null, kg: nn(o.kg), grade: nn(o.grade),
      loss_kg: o.kind === 'harvest' ? (o.loss_kg || 0) : 0, loss_reason: nn(o.loss_reason) };
  }
  let farmNames = {};
  function farmFrom(r, old) {
    const o = { id: r.id, kind: r.kind, variety_id: r.variety_id, zone: r.zone, date: String(r.log_date).slice(0, 10), note: r.note, is_sample: !!r.is_sample,
      photos: old ? old.photos : [], created_at: r.created_at, updated_at: r.updated_at, _srv: true,
      created_by: r.created_by && me && me.user && r.created_by === me.user.id ? (me.profile.full_name || me.user.email || '') : (farmNames[r.created_by] || (old && old.created_by) || '') };
    if (r.kind === 'care') Object.assign(o, { action: r.action, material: r.material, amount: r.amount });
    if (r.kind === 'pest') Object.assign(o, { pest: r.pest, severity: r.severity, area_pct: r.area_pct == null ? null : Number(r.area_pct), treatment: r.treatment, status: r.pest_status || 'theo_doi' });
    if (r.kind === 'harvest') Object.assign(o, { kg: Number(r.kg), loss_kg: Number(r.loss_kg || 0), grade: r.grade, loss_reason: r.loss_reason });
    return o;
  }
  // Gửi một bản ghi lên máy chủ. Ném lỗi nếu máy chủ từ chối (quyền, dữ liệu) hoặc mất mạng.
  async function farmPush(o) {
    const row = farmRow(o);
    if (!o._srv) {
      const r = await sb.from('farm_logs').insert(Object.assign({ id: o.id }, row)).select('id,created_at,updated_at');
      if (!r.error) return (r.data && r.data[0]) || {};
      if (!/duplicate key|23505/.test((r.error.message || '') + ' ' + (r.error.code || ''))) fail(r.error);
    }
    const u = await sb.from('farm_logs').update(row).eq('id', o.id).select('id,created_at,updated_at'); fail(u.error);
    if (!u.data || !u.data.length) throw new Error('Máy chủ không nhận sửa bản ghi này: nhân viên chỉ sửa được bản ghi của mình.');
    return u.data[0];
  }
  let farmSyncAt = 0, farmSyncP = null;
  // Đồng bộ: gửi bản ghi chờ, xóa chờ, rồi tải toàn bộ sổ trại từ máy chủ. Trả về { sent, failed, offline }.
  async function farmSync(force) {
    if (!live()) return { offline: false, sent: 0, failed: 0 };
    if (farmSyncP) return farmSyncP;
    if (!force && Date.now() - farmSyncAt < 15000) return { sent: 0, failed: 0, offline: false };
    farmSyncP = (async () => {
      const res = { sent: 0, failed: 0, offline: false };
      try {
        try { if (auth.can('audit')) (await admin.users()).forEach(u => { farmNames[u.id] = u.full_name || ''; }); } catch (e) { /* nhân viên không xem được danh sách người dùng */ }
        let all = await kv.get(FARM, []);
        for (const id of await kv.get('farm_del', [])) {
          const d = await sb.from('farm_logs').delete().eq('id', id).select('id'); fail(d.error);
          await kv.set('farm_del', (await kv.get('farm_del', [])).filter(x => x !== id));
        }
        for (const o of all.filter(x => !x._srv || x._pend)) {
          try { const r = await farmPush(o); Object.assign(o, { _srv: true, _pend: false, _err: null, created_at: r.created_at || o.created_at, updated_at: r.updated_at || o.updated_at }); res.sent++; }
          catch (e) { if (isNet(e)) throw e; o._err = e.message; o._pend = true; res.failed++; }
        }
        await kv.set(FARM, all);
        const rows = await fetchAll('farm_logs', FCOLS, ['id']);
        all = await kv.get(FARM, []);
        const loc = new Map(all.map(x => [x.id, x])), seen = new Set(), next = [];
        for (const r of rows) { const old = loc.get(r.id); seen.add(r.id); next.push(old && old._pend ? old : farmFrom(r, old)); }
        for (const o of all) if (!seen.has(o.id)) { if (o._srv && !o._pend) { for (const x of o.photos || []) await kv.del(FPH + x); } else next.push(o); }
        await kv.set(FARM, next); farmSyncAt = Date.now();
      } catch (e) { if (!isNet(e)) throw e; res.offline = true; }
      return res;
    })();
    try { return await farmSyncP; } finally { farmSyncP = null; }
  }
  const farm = {
    KIND: FKIND, CARE_ACTS, SEV, PST, GRADE,
    sync: farmSync,
    async list() { if (live()) { try { farm.lastSync = await farmSync(); } catch (e) { farm.lastSync = { error: e.message }; } } return (await kv.get(FARM, [])).slice(); },
    async pending() { return (await kv.get(FARM, [])).filter(x => !x._srv || x._pend).length; },
    async get(id) { return (await kv.get(FARM, [])).find(x => x.id === id) || null; },
    photo: id => kv.get(FPH + id, null),
    // Lưu (thêm hoặc sửa). newPhotos: mảng data URL ảnh đã thu nhỏ; dropPhotos: id ảnh bỏ đi.
    async save(rec, newPhotos, dropPhotos) {
      const m = await getModel(), ids = new Set(m.index.crops.map(c => c.variety_id)), all = await kv.get(FARM, []);
      const old = rec.id ? all.find(x => x.id === rec.id) : null;
      if (rec.id && !old) throw new Error('Không còn bản ghi này.');
      const drop = new Set(dropPhotos || []), add = (newPhotos || []).filter(u => /^data:image\/(jpeg|png|webp);base64,/.test(u));
      const keep = (old ? old.photos : []).filter(x => !drop.has(x));
      if (keep.length + add.length > 12) throw new Error('Mỗi bản ghi tối đa 12 ảnh.');
      const o = farmClean(Object.assign({}, rec, { photos: keep, _newPhotos: add.length }), ids), now = new Date().toISOString(), who = (me && me.profile && me.profile.full_name) || '';
      o.id = old ? old.id : 'F' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      const pids = add.map(() => o.id + '-' + Math.random().toString(36).slice(2, 9)); o.photos.push(...pids);
      o.created_at = old ? old.created_at : now; o.created_by = old ? old.created_by : who; o.updated_at = now;
      farm.lastSaveOffline = false;
      if (live()) {
        o._srv = !!(old && old._srv);
        try { const r = await farmPush(o); Object.assign(o, { _srv: true, _pend: false, _err: null, created_at: r.created_at || o.created_at, updated_at: r.updated_at || o.updated_at }); }
        catch (e) { if (!isNet(e)) throw e; o._pend = true; farm.lastSaveOffline = true; }   // máy chủ từ chối thì không lưu gì; mất mạng thì lưu chờ gửi
      }
      for (let i = 0; i < add.length; i++) await kv.set(FPH + pids[i], add[i]);
      for (const x of drop) if (old && old.photos.includes(x)) await kv.del(FPH + x);
      const next = old ? (await kv.get(FARM, [])).map(x => x.id === o.id ? o : x) : (await kv.get(FARM, [])).concat([o]);
      await kv.set(FARM, next);
      if (!live()) { const strip = x => { if (!x) return x; const y = Object.assign({}, x); for (const k of ['created_at', 'updated_at', '_srv', '_pend', '_err']) delete y[k]; return y; }; await localLog('farm_logs', old ? 'UPDATE' : 'INSERT', { id: o.id }, strip(old), strip(o)); }
      return o.id;
    },
    async remove(id) {
      const all = await kv.get(FARM, []), old = all.find(x => x.id === id); if (!old) throw new Error('Không còn bản ghi này.');
      if (live() && old._srv) {
        try { const d = await sb.from('farm_logs').delete().eq('id', id).select('id'); fail(d.error); if (!d.data || !d.data.length) throw new Error('Máy chủ không cho xóa: chỉ chủ trại, quản lý được xóa.'); }
        catch (e) { if (!isNet(e)) throw e; await kv.set('farm_del', (await kv.get('farm_del', [])).concat([id])); }
      }
      for (const x of old.photos) await kv.del(FPH + x);
      await kv.set(FARM, all.filter(x => x.id !== id)); if (!live()) await localLog('farm_logs', 'DELETE', { id }, old, {});
    },
    async exportData() { const logs = await kv.get(FARM, []), photos = {}; for (const r of logs) for (const x of r.photos) { const u = await kv.get(FPH + x, null); if (u) photos[x] = u; } return { logs, photos }; },
    // Nhập: thêm bản ghi mới, thay bản ghi cùng id nếu file mới hơn. Bỏ qua dòng sai (mã cây lạ, thiếu trường). Trả về số dòng đã nhận.
    async importData(f) {
      if (!f || !Array.isArray(f.logs)) return 0;
      const m = await getModel(), ids = new Set(m.index.crops.map(c => c.variety_id)), all = await kv.get(FARM, []), photos = f.photos || {};
      let n = 0;
      for (const r of f.logs) {
        let o; try { o = farmClean(Object.assign({}, r, { _newPhotos: 1 }), ids); } catch (e) { continue; }
        if (!/^F[a-z0-9]{6,30}$/.test(o.id)) continue;
        o.photos = o.photos.filter(x => x.startsWith(o.id + '-') && /^data:image\/(jpeg|png|webp);base64,/.test(photos[x] || ''));
        if (r.kind === 'photo' && !o.photos.length) continue;
        o.created_at = T(r.created_at, 40); o.created_by = T(r.created_by, 80); o.updated_at = T(r.updated_at, 40);
        const i = all.findIndex(x => x.id === o.id);
        if (i >= 0 && !(o.updated_at > all[i].updated_at)) continue;
        for (const x of o.photos) await kv.set(FPH + x, photos[x]);
        if (i >= 0) all[i] = o; else all.push(o); n++;
      }
      if (n) { await kv.set(FARM, all); await localLog('farm_logs', 'IMPORT', { file: 'json' }, null, { rows: n }); }
      return n;
    }
  };
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase().trim();

  /* ---------- Bảng dữ liệu → hồ sơ cây (cùng dạng JSON của bản 0.1.0) ---------- */
  let rowsP = null, model = null;
  async function loadRows(force) {
    if (rowsP && !force) return rowsP;
    rowsP = (async () => {
      if (!live()) { const r = SERVER ? JSON.parse(JSON.stringify(await getJSON('db-snapshot.json'))) : await applyLocal(await getJSON('db-snapshot.json')); r._from = 'snapshot'; return r; }
      try { const r = await serverRows(); await kv.set('rows', r); r._from = 'server'; return r; }
      catch (e) {
        const c = await kv.get('rows', null);
        if (c) { c._from = 'cache'; return c; }
        // Chưa từng tải được từ máy chủ (mất mạng lần đầu): dùng dữ liệu gốc đóng gói trong app để vẫn xem được.
        const r = JSON.parse(JSON.stringify(await getJSON('db-snapshot.json'))); r._from = 'fallback'; r._err = e.message; return r;
      }
    })();
    rowsP.catch(() => { rowsP = null; });
    return rowsP;
  }
  function paramOf(r) {
    const p = { status: r.status || 'chua_co', src: r.src || [], updated: r.updated || '' };
    if (r.lo != null) p.lo = Number(r.lo);
    if (r.hi != null) p.hi = Number(r.hi);
    if (r.v != null) p.v = Number(r.v);
    if (r.min_v != null) p.min = Number(r.min_v);
    if (r.max_v != null) p.max = Number(r.max_v);
    if (r.text_v) p.text = r.text_v;
    if (r.unit) p.unit = r.unit;
    if (r.note) p.note = r.note;
    return p;
  }
  function build(rows) {
    const crops = new Map(rows.crops.map(c => [c.crop_id, c]));
    const params = new Map();
    for (const r of rows.variety_params) { if (!params.has(r.variety_id)) params.set(r.variety_id, {}); params.get(r.variety_id)[r.param_key] = paramOf(r); }
    const byCrop = new Map(), byVar = new Map();
    for (const a of rows.code_aliases) {
      if (a.variety_id) { if (!byVar.has(a.variety_id)) byVar.set(a.variety_id, []); byVar.get(a.variety_id).push(a); }
      else if (a.crop_id) { if (!byCrop.has(a.crop_id)) byCrop.set(a.crop_id, []); byCrop.get(a.crop_id).push(a); }
    }
    const full = new Map(), index = [];
    for (const v of rows.varieties) {
      const c = crops.get(v.crop_id) || {}, p = params.get(v.variety_id) || {};
      const al = (byVar.get(v.variety_id) || []).concat(byCrop.get(v.crop_id) || []);
      const hoso = al.find(a => a.kind === 'excel_ma_ho_so'), macay = al.find(a => a.kind === 'excel_ma_cay');
      const aliases = [...new Set([v.variety_id].concat(al.map(a => a.alias)))];
      const imgs = Array.isArray(v.images) ? v.images : [];
      const crop = {
        schema_version: 1, origin: v.origin, crop_id: v.crop_id, variety_id: v.variety_id, variety_name: v.variety_name,
        excel: { ma_ho_so: hoso ? hoso.alias : null, ma_cay: macay ? macay.alias : null, note: (hoso && hoso.note) || undefined },
        name_vi: c.name_vi, name_en: c.name_en, name_sci: c.name_sci, family: c.family, group: c.group_name,
        condition: v.condition, zone: v.zone_legacy, suitability: v.suitability, list: v.list_no, commercial_value: v.commercial_value,
        calendar: v.calendar || [], calendar_note: v.calendar_note, params: p, cost_norms: v.cost_norms || {}, notes: v.notes,
        data_origin: v.data_origin || {}, aliases, images: imgs, updated_at: v.updated_at, local_new: !!v.local_new
      };
      full.set(v.variety_id, crop);
      const vals = Object.values(p), g = p['growth.das'] || {};
      index.push({
        variety_id: v.variety_id, crop_id: v.crop_id, name_vi: c.name_vi, name_en: c.name_en, name_sci: c.name_sci, family: c.family,
        group: c.group_name, condition: v.condition, list: v.list_no, aliases, calendar: v.calendar || [], origin: v.origin,
        excel_code: crop.excel.ma_ho_so, local_new: !!v.local_new, das: g.v != null ? g.v : g.hi, thumb: imgs[0] ? (imgs[0].thumb || imgs[0].src) : null,
        completeness: Math.round(Math.min(1, vals.filter(x => x.status !== 'chua_co').length / Math.max(1, vals.length)) * 100) / 100
      });
    }
    // Hồ sơ có ảnh lên trước (giống thứ tự bản 0.1.0), rồi theo danh sách ưu tiên và tên.
    index.sort((a, b) => (b.thumb ? 1 : 0) - (a.thumb ? 1 : 0) || (a.list || 9) - (b.list || 9) || String(a.name_vi).localeCompare(String(b.name_vi), 'vi'));
    const settings = {};
    for (const s of rows.settings) settings[s.key] = s.value;
    if (!settings.updated) settings.updated = String(rows.generated || '').slice(0, 10);
    const sources = {};
    for (const s of rows.sources) sources[s.code] = { title: s.title, url: s.url || undefined, type: s.type, note: s.note || undefined };
    return { index: { generated: rows.generated, count: index.length, from: rows._from, crops: index }, full, settings, sources };
  }
  async function getModel(force) {
    if (model && !force) return model;
    model = build(await loadRows(force));
    return model;
  }
  async function baseCrop(id) {
    const m = await getModel(), c = m.full.get(id);
    if (!c) throw new Error('Không có hồ sơ ' + id);
    return JSON.parse(JSON.stringify(c));
  }

  /* ---------- Đăng nhập, vai trò ---------- */
  const ROLES = { owner: 'Chủ trại', manager: 'Quản lý', staff: 'Nhân viên', viewer: 'Chỉ xem' };
  const LOCAL_ROLE_KEY = 'huesa.local.role';
  let me = null;
  // Khách: mở app khi chưa đăng nhập (xem thư viện, giỏ hàng, tham quan). Không sửa, không ghi sổ trại.
  const guest = () => ({ user: { id: 'guest', email: '' }, profile: { id: 'guest', full_name: 'Khách', role: 'guest', active: true }, guest: true });
  const auth = {
    get mode() { return live() ? 'server' : 'local'; },
    configured: SERVER,
    isGuest: () => !!(me && me.guest),
    ROLES,
    me: () => me,
    can(what) {
      const r = me && me.profile && me.profile.active !== false ? me.profile.role : null;
      if (what === 'edit' || what === 'audit') return r === 'owner' || r === 'manager';
      if (what === 'users') return r === 'owner';
      if (what === 'farm') return !!r && r !== 'viewer' && r !== 'guest';
      if (what === 'farm_read') return !!r && r !== 'guest';
      return !!r;
    },
    async load() {
      if (!SERVER) {
        // Trên máy này: người dùng là chủ trại; có thể "xem như" vai trò khác để thử giao diện.
        const role = ls.get(LOCAL_ROLE_KEY, 'owner');
        me = { user: { id: 'local', email: '' }, profile: { id: 'local', full_name: 'Trên máy này', role: ROLES[role] ? role : 'owner', active: true } };
        return me;
      }
      const { data, error } = await sb.auth.getSession();
      if (error) { me = guest(); return me; }
      const user = data.session && data.session.user;
      if (!user) { me = guest(); ls.del('huesa.me'); return me; }
      try {
        const r = await sb.from('profiles').select('id,full_name,role,active').eq('id', user.id).maybeSingle(); fail(r.error);
        me = { user: { id: user.id, email: user.email }, profile: r.data || { id: user.id, full_name: '', role: 'viewer', active: true } };
        ls.set('huesa.me', me);
      } catch (e) {
        // Offline: dùng hồ sơ đăng nhập lần trước (chỉ để hiển thị; máy chủ vẫn kiểm quyền khi ghi).
        const last = ls.get('huesa.me', null);
        me = last && last.user && last.user.id === user.id ? last : { user: { id: user.id, email: user.email }, profile: { id: user.id, full_name: '', role: 'viewer', active: true } };
      }
      return me;
    },
    async signIn(email, password) {
      if (!SERVER) return auth.load();
      const { error } = await sb.auth.signInWithPassword({ email, password }); fail(error);
      await auth.load(); await getModel(true);
      return me;
    },
    async signOut() {
      if (!SERVER) return;
      try { await sb.auth.signOut(); } catch (e) { /* offline: vẫn xoá phiên trên máy */ }
      me = guest(); ls.del('huesa.me'); await kv.del('rows'); rowsP = null; model = null;
      await getModel(true);
    },
    async changePassword(password) {
      if (!SERVER) throw new Error('Chưa nối máy chủ nên chưa có mật khẩu.');
      fail((await sb.auth.updateUser({ password })).error);
    },
    setLocalRole(role) { if (!SERVER && ROLES[role]) { ls.set(LOCAL_ROLE_KEY, role); if (me) me.profile.role = role; } }
  };

  /* ---------- Người dùng, nhật ký (chủ trại / quản lý) ---------- */
  const EXAMPLE_USERS = [
    { id: 'local', full_name: 'Bạn (trên máy này)', role: 'owner', active: true },
    { id: 'vd-2', full_name: 'Quản lý A (VÍ DỤ)', role: 'manager', active: true, example: true },
    { id: 'vd-3', full_name: 'Nhân viên B (VÍ DỤ)', role: 'staff', active: true, example: true },
    { id: 'vd-4', full_name: 'Người xem C (VÍ DỤ)', role: 'viewer', active: false, example: true }
  ];
  const admin = {
    async users() {
      if (!live()) return EXAMPLE_USERS.map(u => Object.assign({}, u, u.id === 'local' ? { role: me ? me.profile.role : 'owner' } : {}));
      const { data, error } = await sb.from('profiles').select('id,full_name,role,active,created_at').order('created_at'); fail(error);
      return data;
    },
    async setUser(id, fields) {
      if (!live()) throw new Error('Chưa nối máy chủ: danh sách này là ví dụ, chưa lưu được vai trò.');
      const { data, error } = await sb.from('profiles').update(fields).eq('id', id).select('id'); fail(error);
      if (!data || !data.length) throw new Error('Không lưu được. Chỉ chủ trại đổi được vai trò.');
    },
    async audit(limit) {
      if (!live()) return kv.get('local_audit', []);
      const { data, error } = await sb.from('audit_log').select('id,at,actor,table_name,op,row_key,old_row,new_row,changed').order('at', { ascending: false }).limit(limit || 200); fail(error);
      const names = {};
      try { (await admin.users()).forEach(u => { names[u.id] = u.full_name || ''; }); } catch (e) { /* quản lý vẫn xem được nhật ký */ }
      return data.map(r => Object.assign(r, { actor_name: r.actor ? (names[r.actor] || r.actor.slice(0, 8)) : 'hệ thống' }));
    }
  };

  /* ---------- Nguồn tài liệu (nhập từ Excel) ---------- */
  // list: [{code, title, url, type, note}] thêm mới hoặc cập nhật. Không xóa nguồn cũ.
  async function saveSources(list) {
    const rows = (list || []).filter(x => x && /^[A-Za-z0-9_-]{1,30}$/.test(x.code) && x.title).map(x => ({ code: x.code, title: String(x.title).slice(0, 500), url: x.url || null, type: x.type || 'tai_lieu', note: x.note ? String(x.note).slice(0, 2000) : null }));
    if (!rows.length) return 0;
    if (SERVER && !live()) throw new Error('Cần đăng nhập để sửa.');
    if (!SERVER) {
      const a = await kv.get('local_sources', []);
      for (const r of rows) { const i = a.findIndex(y => y.code === r.code); if (i >= 0) a[i] = r; else a.push(r); }
      await kv.set('local_sources', a); await localLog('sources', 'UPDATE', { file: 'excel' }, null, { codes: rows.map(r => r.code) });
      await getModel(true); return rows.length;
    }
    const { error } = await sb.from('sources').upsert(rows, { onConflict: 'code' }); fail(error);
    await getModel(true); return rows.length;
  }
  // Ghi một dòng nhật ký nhập file (trên máy). Trên máy chủ, mỗi dòng dữ liệu đổi đã có nhật ký tự động.
  async function logImport(info) { if (!live()) await localLog('excel', 'IMPORT', { file: info.file || 'xlsx' }, null, info); }

  /* ---------- Lưu thông số ---------- */
  // recs: { param_key: {v, lo, hi, unit, text, status, src, note, updated} } (đã kiểm tra ở giao diện); old: giá trị trước khi sửa.
  async function saveParams(id, recs, old) {
    if (SERVER && !live()) throw new Error('Cần đăng nhập để sửa.');
    if (!SERVER) {
      const o = (await overrides.get(id)) || { variety_id: id, params: {} };
      Object.assign(o.params, recs); o.updated = new Date().toISOString();
      await overrides.put(o);
      const log = await kv.get('local_audit', []), at = new Date().toISOString();
      for (const k of Object.keys(recs)) {
        const b = (old || {})[k] || {}, a = recs[k];
        const changed = ['v', 'lo', 'hi', 'unit', 'text', 'status', 'src', 'note'].filter(x => JSON.stringify(b[x] ?? null) !== JSON.stringify(a[x] ?? null) && !(x === 'src' && !(b.src || []).length && !(a.src || []).length));
        log.unshift({ id: at + k, at, actor_name: 'Trên máy này', table_name: 'variety_params', op: 'UPDATE', row_key: { variety_id: id, param_key: k }, changed, old_row: b, new_row: a });
      }
      await kv.set('local_audit', log.slice(0, 300));
      return;
    }
    const rows = Object.entries(recs).map(([k, p]) => ({
      variety_id: id, param_key: k, lo: p.lo ?? null, hi: p.hi ?? null, v: p.v ?? null, min_v: p.min ?? null, max_v: p.max ?? null,
      text_v: p.text || null, unit: p.unit || null, status: p.status, src: p.src || [], note: p.note || null, updated: p.updated
    }));
    const { error } = await sb.from('variety_params').upsert(rows, { onConflict: 'variety_id,param_key' }); fail(error);
    await getModel(true);
  }

  window.DataSource = {
    get mode() { return auth.mode; },
    configured: SERVER,
    auth, admin, saveParams, saveInfo, addCrop, removeLocalCrop, saveSources, logImport, INFO_F, farm,
    reload: () => getModel(true),
    async getIndex() { const m = await getModel(); return JSON.parse(JSON.stringify(m.index)); },
    getSchema: () => getJSON('schema.json'),
    async getSettings() { return JSON.parse(JSON.stringify((await getModel()).settings)); },
    async getSources() { return (await getModel()).sources; },
    getCustomers: () => getJSON('customers.json').catch(() => ({ customers: [] })),
    baseCrop,
    // Hồ sơ đầy đủ. Trên máy này: gộp chỉnh sửa trên thiết bị (đánh dấu local_edit).
    async getCrop(id) {
      const c = await baseCrop(id);
      if (live()) { c._edited = false; return c; }
      const o = await overrides.get(id);
      if (o && o.params) c.params = Object.assign({}, c.params, o.params);
      c._edited = !!(o && o.params && Object.keys(o.params).length);
      return c;
    },
    overrides,
    async exportAll() {
      const m = await getModel();
      const crops = await Promise.all(m.index.crops.map(c => this.getCrop(c.variety_id)));
      return { app: 'HUESA SMART FARM – Crop Library', version: '0.4.0', mode: auth.mode, exported_at: new Date().toISOString(), crops, overrides: live() ? [] : await overrides.all(), new_crops: live() ? [] : await kv.get(LOCAL_NEW, []), cart: cartMem, farm: await farm.exportData() };
    },
    // Nhận file đã xuất. Chỉ nhận Variety ID có trong thư viện. Trả về số hồ sơ đã nhập.
    // Khi nối máy chủ: chỉ nhập giỏ hàng (thông số sửa trực tiếp để có nhật ký).
    async importAll(obj) {
      const m = await getModel(), ids = new Set(m.index.crops.map(c => c.variety_id));
      if (!obj || (!Array.isArray(obj.overrides) && !Array.isArray(obj.crops) && !Array.isArray(obj.cart) && !(obj.farm && Array.isArray(obj.farm.logs)))) throw new Error('File không đúng định dạng xuất của app.');
      let n = 0;
      if (Array.isArray(obj.cart)) {
        const keep = obj.cart.filter(l => l && typeof l === 'object' && ids.has(l.variety));
        const have = new Set(cartMem.map(l => (l.order || '') + '|' + (l.variety || '') + '|' + (l.created || '')));
        const add = keep.filter(l => !have.has((l.order || '') + '|' + (l.variety || '') + '|' + (l.created || '')));
        if (add.length) await cartSave(cartMem.concat(add));
        this._cartImported = add.length;
      }
      this._farmImported = obj.farm ? await farm.importData(obj.farm) : 0;
      if (SERVER) return 0;
      if (Array.isArray(obj.new_crops) && obj.new_crops.length) {
        const a = await kv.get(LOCAL_NEW, []), have = new Set(a.map(x => x.variety.variety_id));
        for (const x of obj.new_crops) {
          const vid = x && x.variety && x.variety.variety_id, cid = x && x.crop && x.crop.crop_id;
          if (!vid || ids.has(vid) || have.has(vid) || !/^[A-Z]{3}-[A-Z]{3}-\d{3}$/.test(vid) || !/^[A-Z]{3}-[A-Z]{3}$/.test(cid) || x.variety.crop_id !== cid || !x.crop.name_vi) continue;
          a.push({ crop: Object.assign({ crop_id: cid }, cleanInfo(x.crop)), variety: Object.assign({}, x.variety, cleanInfo(x.variety), { images: [], cost_norms: {}, data_origin: {}, origin: 'app' }) });
          have.add(vid); ids.add(vid); n++;
        }
        await kv.set(LOCAL_NEW, a); await getModel(true);
      }
      if (Array.isArray(obj.overrides) && obj.overrides.length) {
        for (const o of obj.overrides) if (o && ids.has(o.variety_id) && o.params && typeof o.params === 'object') { const rec = { variety_id: o.variety_id, params: o.params, updated: o.updated || '' }; if (o.info && typeof o.info === 'object') rec.info = cleanInfo(o.info); await overrides.put(rec); n++; }
        await getModel(true);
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
