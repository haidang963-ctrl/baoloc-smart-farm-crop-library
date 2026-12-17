/* Nhập Master Database (.xlsx) vào thư viện cây – HUESA SMART FARM, sprint 1.
   Đọc file ngay trong trình duyệt (không gửi file đi đâu), so với dữ liệu đang có, cho xem trước rồi mới lưu.
   - 02_CROP_MASTER   → cây mới (mã đúng dạng AAA-AAA-000), tên/họ/nhóm khác app.
   - 03_TECHNICAL_DATA → chỉ các thông số khớp rõ ràng với một ô của app (bảng MAP); dòng khác giữ trong file, báo số lượng.
   - 04_SOURCE_REGISTER → nguồn mới hoặc đổi tên/đường link.
   Không xóa gì. Giá trị cũ còn trong Nhật ký thay đổi. Chỉ chủ trại, quản lý lưu được (máy chủ chặn thêm bằng RLS). */
(function () {
  const D = () => window.DataSource;

  /* ---------- Đọc .xlsx (zip + XML), không cần thư viện ngoài ---------- */
  async function inflate(bytes) {
    if (typeof DecompressionStream === 'undefined') throw new Error('Trình duyệt này chưa đọc được file Excel. Mở bằng Edge, Chrome hoặc Safari mới.');
    const ds = new DecompressionStream('deflate-raw');
    const out = new Response(new Blob([bytes]).stream().pipeThrough(ds));
    return new Uint8Array(await out.arrayBuffer());
  }
  async function unzip(buf) {
    const b = new Uint8Array(buf), dv = new DataView(buf), files = {};
    let e = b.length - 22;
    while (e >= 0 && dv.getUint32(e, true) !== 0x06054b50) e--;
    if (e < 0) throw new Error('File không phải .xlsx (không đọc được).');
    const n = dv.getUint16(e + 10, true); let p = dv.getUint32(e + 16, true);
    const dec = new TextDecoder();
    for (let i = 0; i < n; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) throw new Error('File .xlsx bị hỏng.');
      const method = dv.getUint16(p + 10, true), csize = dv.getUint32(p + 20, true), nl = dv.getUint16(p + 28, true), xl = dv.getUint16(p + 30, true), cl = dv.getUint16(p + 32, true), off = dv.getUint32(p + 42, true);
      const name = dec.decode(b.subarray(p + 46, p + 46 + nl));
      p += 46 + nl + xl + cl;
      if (!/^xl\/(workbook\.xml|_rels\/workbook\.xml\.rels|sharedStrings\.xml|worksheets\/[^/]+\.xml)$/.test(name)) continue;
      const lo = off + 30 + dv.getUint16(off + 26, true) + dv.getUint16(off + 28, true), raw = b.subarray(lo, lo + csize);
      if (csize > 30e6) throw new Error('File quá lớn.');
      files[name] = dec.decode(method === 0 ? raw : method === 8 ? await inflate(raw) : (() => { throw new Error('File .xlsx nén kiểu lạ.'); })());
    }
    return files;
  }
  const ent = s => s.replace(/&(lt|gt|amp|quot|apos|#x[0-9a-f]+|#\d+);/gi, (m, k) => ({ lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" })[k.toLowerCase()] ?? String.fromCodePoint(k[1] === 'x' || k[1] === 'X' ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10)));
  const texts = x => { let t = ''; x.replace(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g, (m, v) => { t += ent(v); }); return t; };
  const colNo = ref => { let n = 0; for (const ch of ref.replace(/\d+/g, '')) n = n * 26 + ch.charCodeAt(0) - 64; return n - 1; };
  // Trả về { 'Tên sheet': [[ô, ô…], …] } (chữ hoặc số).
  async function readXlsx(buf) {
    const f = await unzip(buf);
    if (!f['xl/workbook.xml']) throw new Error('File không phải sổ Excel .xlsx.');
    const ss = []; (f['xl/sharedStrings.xml'] || '').replace(/<si>([\s\S]*?)<\/si>/g, (m, x) => { ss.push(texts(x)); });
    const rel = {}; (f['xl/_rels/workbook.xml.rels'] || '').replace(/<Relationship\b[^>]*>/g, m => { const id = /Id="([^"]+)"/.exec(m), t = /Target="([^"]+)"/.exec(m); if (id && t) rel[id[1]] = t[1].replace(/^\/?(xl\/)?/, 'xl/'); });
    const out = {};
    f['xl/workbook.xml'].replace(/<sheet\b[^>]*>/g, m => {
      const nm = /name="([^"]*)"/.exec(m), rid = /r:id="([^"]+)"/.exec(m); if (!nm || !rid) return;
      const xml = f[rel[rid[1]]]; if (!xml) return;
      const rows = [];
      xml.replace(/<row\b[^>]*>([\s\S]*?)<\/row>/g, (m2, rx) => {
        const r = []; let i = 0;
        rx.replace(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g, (m3, at, body) => {
          const ref = /r="([A-Z]+\d+)"/.exec(at); if (ref) i = colNo(ref[1]);
          const t = (/t="([^"]+)"/.exec(at) || [])[1], v = body ? (/<v>([\s\S]*?)<\/v>/.exec(body) || [])[1] : undefined;
          let val = null;
          if (t === 's') val = ss[+v] ?? null; else if (t === 'inlineStr') val = texts(body || ''); else if (t === 'str' || t === 'e') val = v != null ? ent(v) : null;
          else if (t === 'b') val = v === '1'; else if (v != null) val = Number(v);
          r[i++] = val;
        });
        rows.push(r);
      });
      out[ent(nm[1])] = rows;
    });
    return out;
  }

  /* ---------- Hiểu nội dung Master Database ---------- */
  const norm = s => String(s == null ? '' : s).normalize('NFC').replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim().toLowerCase();
  const cell = v => v == null ? '' : String(v).trim();
  function sheet(wb, key) { const k = Object.keys(wb).find(n => norm(n).replace(/^\d+_/, '') === key); return k ? wb[k] : null; }
  function table(rows) {
    if (!rows || !rows.length) return [];
    const head = (rows[0] || []).map(norm);
    return rows.slice(1).filter(r => r && r.some(x => x != null && String(x).trim() !== '')).map(r => { const o = {}; head.forEach((h, i) => { if (h) o[h] = r[i]; }); return o; });
  }
  const get = (o, ...names) => { for (const n of names) { const v = o[norm(n)]; if (v != null && String(v).trim() !== '') return v; } return null; };
  const xdate = v => typeof v === 'number' ? new Date(Math.round((v - 25569) * 864e5)).toISOString().slice(0, 10) : cell(v).slice(0, 10);
  // "0,7" | "6,0–6,8" | "30.000–33.000" | "200–300" → { v } hoặc { lo, hi }. Chữ khác → null.
  function nums(v) {
    if (typeof v === 'number') return { v };
    const t = cell(v).replace(/\s/g, '').replace(/[–—]/g, '-'); if (!t) return null;
    const one = x => { if (!/^-?\d+([.,]\d+)*$/.test(x)) return NaN; if (/^-?\d{1,3}(\.\d{3})+$/.test(x)) x = x.replace(/\./g, ''); return Number(x.replace(',', '.')); };
    const m = /^(-?[\d.,]+)-(-?[\d.,]+)$/.exec(t);
    if (m) { const lo = one(m[1]), hi = one(m[2]); return isFinite(lo) && isFinite(hi) && lo <= hi ? { lo, hi } : null; }
    const x = one(t); return isFinite(x) ? { v: x } : null;
  }
  // Tên thông số trong file → ô của app. f: v (một số) | range (lo–hi) | min | max. units: đơn vị nhận, k: hệ số đổi.
  const MAP = {
    'kc đầu vụ': { key: 'water.kc_ini', f: 'auto', units: { '': [1, null] } },
    'kc giữa vụ': { key: 'water.kc_mid', f: 'auto', units: { '': [1, null] } },
    'kc cuối vụ': { key: 'water.kc_end', f: 'auto', units: { '': [1, null] } },
    'ph đất thích hợp': { key: 'soil.ph', f: 'range', units: { 'ph': [1, 'pH'], '': [1, 'pH'] } },
    'nhiệt độ đất nảy mầm - khoảng tối ưu': { key: 'temp.germ', f: 'range', units: { '°c': [1, '°C'] } },
    'nhiệt độ đất nảy mầm - tối thiểu': { key: 'temp.germ', f: 'min', units: { '°c': [1, '°C'] } },
    'nhiệt độ đất nảy mầm - tối đa': { key: 'temp.germ', f: 'max', units: { '°c': [1, '°C'] } },
    'lượng hạt giống': { key: 'seed.kg_ha', f: 'auto', units: { 'g/ha': [0.001, 'kg/ha'], 'kg/ha': [1, 'kg/ha'] } },
    'tuổi cây con khi trồng': { key: 'nursery.true_leaves', f: 'auto', units: { 'lá thật': [1, 'lá'], 'lá': [1, 'lá'] } }
  };
  const STATUS = { VERIFIED: 'da_xac_minh', PARTIAL: 'tham_khao', UNVERIFIED: 'tham_khao' };
  const round = x => Math.round(x * 1e6) / 1e6;
  const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);

  // Lập bảng thay đổi. Trả về { version, file, items: [...], skipped: {...}, counts }.
  async function plan(wb, fileName) {
    const crops = table(sheet(wb, 'crop_master')), tech = table(sheet(wb, 'technical_data')), srcs = table(sheet(wb, 'source_register'));
    if (!crops.length && !tech.length && !srcs.length) throw new Error('Không thấy sheet CROP_MASTER, TECHNICAL_DATA hay SOURCE_REGISTER. File có đúng mẫu Master Database không?');
    let version = '';
    const dash = sheet(wb, 'dashboard'); if (dash) for (const r of dash) if (r && /phiên bản/i.test(cell(r[0]))) { version = cell(r[1]); break; }
    const idx = await D().getIndex(), known = new Map();
    for (const c of idx.crops) for (const a of c.aliases.concat([c.variety_id])) known.set(String(a).toUpperCase(), c.variety_id);
    const resolve = id => known.get(cell(id).toUpperCase()) || null;
    const items = [], skipped = { badId: [], noCrop: new Set(), unmapped: 0, unmappedNames: new Map(), noValue: 0 };
    let n = 0; const add = o => { o.n = ++n; items.push(o); };
    const full = {}; const crop = async vid => full[vid] || (full[vid] = await D().getCrop(vid));
    // 1. Cây
    for (const r of crops) {
      const id = cell(get(r, 'Crop_ID')).toUpperCase(); if (!id) continue;
      const info = { name_vi: cell(get(r, 'Tên tiếng Việt')), name_en: cell(get(r, 'Tên tiếng Anh')), name_sci: cell(get(r, 'Tên khoa học (tham khảo)', 'Tên khoa học')), family: cell(get(r, 'Họ thực vật')), group_name: cell(get(r, 'Nhóm cây trồng')) };
      const vid = resolve(id);
      if (!vid) {
        if (/^[A-Z]{3}-[A-Z]{3}-\d{3}$/.test(id) && info.name_vi && info.group_name) add({ type: 'new_crop', on: true, vid: id, info, label: info.name_vi + ' (' + id + ')' });
        else skipped.badId.push(id + (info.name_vi ? ' ' + info.name_vi : ''));
        continue;
      }
      const c = await crop(vid), cur = { name_vi: c.name_vi, name_en: c.name_en, name_sci: c.name_sci, family: c.family, group_name: c.group };
      for (const [k, v] of Object.entries(info)) {
        if (!v || norm(v) === norm(cur[k])) continue;
        // App chưa có thì điền (chọn sẵn); app đã có chữ khác thì để bạn quyết (không chọn sẵn).
        add({ type: 'info', on: !cur[k], vid, field: k, old: cur[k] || '', val: v, label: c.name_vi });
      }
    }
    // 2. Thông số
    const agg = new Map();
    for (const r of tech) {
      const id = cell(get(r, 'Crop_ID')), pname = norm(get(r, 'Tên thông số')), st = cell(get(r, 'Trạng thái xác minh')).toUpperCase();
      const m = MAP[pname];
      if (!m) { skipped.unmapped++; const nm = cell(get(r, 'Tên thông số')); skipped.unmappedNames.set(nm, (skipped.unmappedNames.get(nm) || 0) + 1); continue; }
      const vid = resolve(id); if (!vid) { skipped.noCrop.add(id); continue; }
      if (!STATUS[st]) { skipped.noValue++; continue; }   // NEED_RESEARCH, FIELD_TEST_REQUIRED: không ghi đè số đang có
      const u = m.units[norm(get(r, 'Đơn vị'))]; const val = nums(get(r, 'Giá trị'));
      if (!u || !val) { skipped.unmapped++; const nm = cell(get(r, 'Tên thông số')) + ' (giá trị/đơn vị lạ)'; skipped.unmappedNames.set(nm, (skipped.unmappedNames.get(nm) || 0) + 1); continue; }
      const k = vid + '|' + m.key; if (!agg.has(k)) agg.set(k, { vid, key: m.key, unit: u[1], status: new Set(), src: new Set(), notes: [], date: '', vals: {} });
      const a = agg.get(k);
      const f = m.f === 'auto' ? ('lo' in val ? 'range' : 'v') : m.f;
      if (f === 'range') { if (!('lo' in val)) { skipped.unmapped++; continue; } a.vals.lo = round(val.lo * u[0]); a.vals.hi = round(val.hi * u[0]); }
      else { const x = round(('v' in val ? val.v : val.lo) * u[0]); if (f === 'min') a.vals.min = x; else if (f === 'max') a.vals.max = x; else a.vals.v = x; }
      a.status.add(STATUS[st]); a.raw = st;
      const s = cell(get(r, 'Source_ID')); if (s) s.split(/[;,]\s*/).filter(Boolean).forEach(x => a.src.add(x));
      const note = cell(get(r, 'Ghi chú')); if (note && !a.notes.includes(note)) a.notes.push(note);
      const d = xdate(get(r, 'Ngày cập nhật')); if (d > a.date) a.date = d;
    }
    for (const a of agg.values()) {
      const c = await crop(a.vid), old = c.params[a.key] || { status: 'chua_co' };
      const status = a.status.has('tham_khao') ? 'tham_khao' : 'da_xac_minh';
      const src = [...new Set([...(old.src || []), ...a.src])];   // giữ nguồn cũ, thêm nguồn mới
      if (status === 'da_xac_minh' && !src.length) { skipped.unmapped++; continue; }
      const nv = Object.assign({ lo: old.lo, hi: old.hi, v: old.v, min: old.min, max: old.max }, a.vals);
      if ('lo' in a.vals && !('v' in a.vals)) nv.v = undefined; if ('v' in a.vals && !('lo' in a.vals)) { nv.lo = undefined; nv.hi = undefined; }
      const rec = { status, src, updated: a.date || new Date().toISOString().slice(0, 10), unit: a.unit || old.unit, text: old.text,
        note: (a.notes.join(' ') || old.note || '').replace(/\s*\(Excel v[^)]*\)\s*$/, '') + ' (Excel v' + (version || '?') + ': ' + a.raw + ')' };
      for (const f of ['lo', 'hi', 'v', 'min', 'max']) if (nv[f] != null) rec[f] = nv[f];
      if (!rec.unit) delete rec.unit; if (!rec.text) delete rec.text;
      const changed = ['lo', 'hi', 'v', 'min', 'max', 'unit', 'status'].some(f => !same(old[f], rec[f])) || !same([...(old.src || [])].sort(), [...src].sort());
      if (!changed) continue;
      add({ type: 'param', on: true, vid: a.vid, key: a.key, old, val: rec, label: c.name_vi });
    }
    // 3. Nguồn
    const have = await D().getSources();
    for (const r of srcs) {
      const code = cell(get(r, 'Source_ID')); if (!/^[A-Za-z0-9_-]{1,30}$/.test(code)) continue;
      const title = cell(get(r, 'Tên tài liệu')); if (!title) continue;
      const url = cell(get(r, 'URL')) || null;
      const bits = [['Tác giả', get(r, 'Tác giả')], ['Cơ quan', get(r, 'Cơ quan phát hành')], ['Năm', get(r, 'Năm xuất bản')], ['Loại', get(r, 'Loại tài liệu')], ['Khu vực', get(r, 'Khu vực nghiên cứu')], ['Mục', get(r, 'Trang hoặc mục tham chiếu')], ['Truy cập', get(r, 'Ngày truy cập')], ['Tin cậy', get(r, 'Mức độ tin cậy')], ['Giới hạn', get(r, 'Giới hạn áp dụng')], ['Ghi chú', get(r, 'Ghi chú')]].filter(x => cell(x[1]));
      const note = bits.map(x => x[0] + ': ' + (typeof x[1] === 'number' && x[0] === 'Truy cập' ? xdate(x[1]) : cell(x[1]))).join(' · ');
      const old = have[code];
      if (old && old.title === title && (old.url || null) === url) continue;
      // Nguồn mới hoặc đổi link: chọn sẵn. Chỉ khác cách ghi tên: để bạn quyết.
      add({ type: 'source', on: !old || (old.url || null) !== url || !old.title, code, old: old || null, val: { code, title, url, type: (old && old.type) || 'tai_lieu', note: note || (old && old.note) || null }, label: code });
    }
    const counts = {}; for (const it of items) counts[it.type] = (counts[it.type] || 0) + 1;
    return { version, file: fileName || '', items, skipped: { badId: skipped.badId, noCrop: [...skipped.noCrop], unmapped: skipped.unmapped, unmappedNames: [...skipped.unmappedNames.entries()].sort((a, b) => b[1] - a[1]), noValue: skipped.noValue }, counts };
  }

  // Lưu các dòng đã chọn. Thứ tự: nguồn → cây mới → thông tin → thông số. Trả về { done, errors: [] }.
  async function apply(p, chosen) {
    const pick = p.items.filter(it => chosen.has(it.n)), errors = []; let done = 0;
    const src = pick.filter(it => it.type === 'source').map(it => it.val);
    if (src.length) { try { done += await D().saveSources(src); } catch (e) { errors.push('Nguồn: ' + e.message); } }
    for (const it of pick.filter(x => x.type === 'new_crop')) {
      try { await D().addCrop(Object.assign({ crop_id: it.vid.slice(0, 7), variety_id: it.vid }, it.info)); done++; } catch (e) { errors.push(it.label + ': ' + e.message); }
    }
    const byVid = (type) => { const m = new Map(); for (const it of pick.filter(x => x.type === type)) { if (!m.has(it.vid)) m.set(it.vid, []); m.get(it.vid).push(it); } return m; };
    for (const [vid, its] of byVid('info')) {
      const info = {}; for (const it of its) info[it.field] = it.val;
      try { await D().saveInfo(vid, info); done += its.length; } catch (e) { errors.push(its[0].label + ': ' + e.message); }
    }
    for (const [vid, its] of byVid('param')) {
      const recs = {}, old = {}; for (const it of its) { recs[it.key] = it.val; old[it.key] = it.old; }
      try { await D().saveParams(vid, recs, old); done += its.length; } catch (e) { errors.push(its[0].label + ': ' + e.message); }
    }
    try { await D().logImport({ file: p.file, version: p.version, saved: done, errors: errors.length }); } catch (e) { /* nhật ký trên máy không bắt buộc */ }
    await D().reload();
    return { done, errors };
  }

  window.ExcelImport = { readXlsx, plan, apply, MAP };
})();
