/* Điều hướng (hash) + các màn hình: Thư viện, Hồ sơ cây (6 tab), Bản in. */
{
  const D = window.DataSource, C = window.Calc, U = window.UI, esc = U.esc;
  const $ = s => document.querySelector(s);
  const view = $('#view'), tabbar = $('#tabbar');
  const TABS = [
    ['tong-quan', 'Tổng quan', 'info'], ['ky-thuat', 'Kỹ thuật', 'leaf'], ['quy-trinh', 'Quy trình', 'layers'],
    ['chi-phi', 'Chi phí', 'calc'], ['gio-hang', 'Giỏ hàng', 'cart'], ['san-luong', 'Sản lượng', 'bars']
  ];
  const APP_VERSION = '0.1.0';
  const st = { idx: null, schema: null, S: null, src: null, cust: null, crop: null, tab: 'tong-quan', lib: { q: '', group: '', cond: '', month: '', dur: '', fav: false } };

  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2600); }
  function openSheet(title, html) {
    $('#sheetTitle').textContent = title; $('#sheetBody').innerHTML = html; $('#sheet').hidden = false;
    document.body.style.overflow = 'hidden'; setTimeout(() => $('#sheet [data-close].ib').focus(), 30);
  }
  function closeSheet() { $('#sheet').hidden = true; document.body.style.overflow = ''; }
  $('#sheet').addEventListener('click', e => { if (e.target.closest('[data-close]')) closeSheet(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#sheet').hidden) closeSheet(); });
  async function copyText(txt, okMsg) {
    try { await navigator.clipboard.writeText(txt); toast(okMsg); }
    catch (e) { openSheet('Sao chép thủ công', '<div class="pad"><p class="small">Trình duyệt chặn sao chép tự động. Chạm vào ô dưới, chọn tất cả và sao chép.</p><textarea style="width:100%;height:220px;font:13px monospace" readonly>' + esc(txt) + '</textarea></div>'); }
  }
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase();

  /* ---------- Thư viện ---------- */
  function libFilter() {
    const f = st.lib, q = norm(f.q).trim(), favs = D.favorites.all();
    return st.idx.crops.filter(c => {
      if (q && !norm([c.name_vi, c.name_en, c.name_sci, c.family, c.group, c.variety_id, c.crop_id, c.excel_code, (c.aliases || []).join(' ')].join(' ')).includes(q)) return false;
      if (f.group && c.group !== f.group) return false;
      if (f.cond && c.condition !== f.cond) return false;
      if (f.month !== '' && !['T', 'x'].includes((c.calendar || [])[+f.month])) return false;
      if (f.dur === 's' && !(c.das && c.das <= 45)) return false;
      if (f.dur === 'm' && !(c.das && c.das > 45 && c.das <= 120)) return false;
      if (f.dur === 'l' && !(c.das && c.das > 120)) return false;
      if (f.dur === 'n' && c.das) return false;
      if (f.fav && !favs.includes(c.variety_id)) return false;
      return true;
    });
  }
  function renderLibrary(focus) {
    tabbar.hidden = true; $('#btnFav').hidden = true; $('#btnBack').style.visibility = 'hidden';
    const uniq = k => [...new Set(st.idx.crops.map(c => c[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    const f = st.lib;
    const chipSel = (name, opts, cur, all) => '<select data-f="' + name + '" aria-label="' + esc(all) + '"><option value="">' + esc(all) + '</option>' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    view.innerHTML = '<div class="lib-h"><h1>Thư viện cây trồng</h1><p class="small" style="margin:-4px 4px 10px">Tổng số cây: <b>' + st.idx.count + '</b> · Demo ' + APP_VERSION + '</p>' +
      '<label class="sbox">' + U.icon('search') + '<input id="q" type="search" inputmode="search" placeholder="Tên cây, mã cây, họ, nhóm…" value="' + esc(f.q) + '" aria-label="Tìm cây trồng"></label>' +
      '<div class="chips">' +
      '<button data-fav aria-pressed="' + f.fav + '">♥ Yêu thích</button>' +
      chipSel('group', uniq('group').map(g => [g, g]), f.group, 'Mọi nhóm cây') +
      chipSel('cond', uniq('condition').map(g => [g, g]), f.cond, 'Mọi điều kiện') +
      chipSel('month', Array.from({ length: 12 }, (_, i) => [i, 'Gieo được tháng ' + (i + 1)]), f.month, 'Mọi mùa vụ') +
      chipSel('dur', [['s', '≤ 45 ngày'], ['m', '46–120 ngày'], ['l', '> 120 ngày'], ['n', 'Chưa có thời gian']], f.dur, 'Mọi thời gian sinh trưởng') +
      '</div></div><p class="small pad" id="cnt"></p><div class="list" id="list"></div>' +
      '<div class="btns" style="margin-top:14px"><a class="btn ghost" href="#quan-tri">' + U.icon('layers') + 'Quản trị dữ liệu</a></div>' +
      '<p class="small pad" style="margin-top:10px">Thanh xanh trên mỗi thẻ là tỷ lệ thông số đã có dữ liệu. Bảng đối chiếu mã: BOK-001 = BRA-PAK-001, COR-001 = COR-SAT-001, TOM-001 = SOL-LYC-001.</p>';
    const draw = () => {
      const rows = libFilter(), favs = D.favorites.all();
      $('#cnt').textContent = rows.length + ' hồ sơ';
      $('#list').innerHTML = rows.length ? rows.map(c => U.LibItem(c, favs.includes(c.variety_id))).join('') : '<p class="empty">Không có cây nào khớp. Thử bỏ bớt bộ lọc.</p>';
    };
    draw();
    $('#q').addEventListener('input', e => { f.q = e.target.value; draw(); });
    view.querySelectorAll('select[data-f]').forEach(s => s.addEventListener('change', () => { f[s.dataset.f] = s.value; draw(); }));
    view.querySelector('[data-fav]').addEventListener('click', e => { f.fav = !f.fav; e.currentTarget.setAttribute('aria-pressed', f.fav); draw(); });
    if (focus) setTimeout(() => $('#q').focus(), 50);
  }
  function switcher(id) {
    return '<nav class="sw-row" aria-label="Chuyển cây">' + st.idx.crops.map(c => '<a href="#c-' + esc(c.variety_id) + '-' + st.tab + '"' + (c.variety_id === id ? ' aria-current="true"' : '') + '>' + esc(c.name_vi) + '</a>').join('') + '</nav>';
  }

  /* ---------- Hồ sơ cây ---------- */
  function cardById(id) { return st.schema.env_cards.concat(st.schema.cult_cards, st.schema.hero_cards || []).find(c => c.id === id); }
  function bindCards() {
    view.querySelectorAll('[data-card]').forEach(b => b.addEventListener('click', () => {
      const c = cardById(b.dataset.card);
      openSheet(c.id === 'nutri' ? 'Giá trị dinh dưỡng (trên 100 g tươi)' : c.title, U.ParamRows(c.detail, st.crop, st.src) + U.legend());
    }));
  }
  function bindGallery() {
    const g = $('#gallery'), dots = [...document.querySelectorAll('#dots button')];
    if (!g) return;
    g.addEventListener('scroll', () => { const i = Math.round(g.scrollLeft / g.clientWidth); dots.forEach((d, j) => d.setAttribute('aria-current', i === j)); }, { passive: true });
    dots.forEach(d => d.addEventListener('click', () => g.scrollTo({ left: +d.dataset.i * g.clientWidth, behavior: 'smooth' })));
    g.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); g.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * g.clientWidth, behavior: 'smooth' }); } });
  }
  function bindStrip() {
    const hs = $('#hs'), th = $('#hsThumb'), pv = $('#hsPrev'), nx = $('#hsNext');
    if (!hs) return;
    const upd = () => {
      const max = hs.scrollWidth - hs.clientWidth, w = Math.max(12, hs.clientWidth / hs.scrollWidth * 100);
      th.style.width = w + '%'; th.style.transform = 'translateX(' + (max > 0 ? hs.scrollLeft / max * (100 / w * 100 - 100) : 0) + '%)';
      pv.disabled = hs.scrollLeft <= 2; nx.disabled = hs.scrollLeft >= max - 2;
    };
    const step = () => (hs.querySelector('.pc') || {}).offsetWidth + 10 || 148;
    hs.addEventListener('scroll', upd, { passive: true });
    const ro = new ResizeObserver(upd); ro.observe(hs);
    pv.addEventListener('click', () => hs.scrollBy({ left: -step() * 2, behavior: 'smooth' }));
    nx.addEventListener('click', () => hs.scrollBy({ left: step() * 2, behavior: 'smooth' }));
    hs.tabIndex = 0;
    hs.addEventListener('keydown', e => { if (e.key === 'ArrowRight') nx.click(); if (e.key === 'ArrowLeft') pv.click(); });
    upd();
  }
  function sec(title, ico, body, extra) { return '<section class="sec"><div class="sec-h">' + U.icon(ico) + '<h2>' + esc(title) + '</h2>' + (extra || '') + '</div>' + body + '</section>'; }
  const disclaimer = c => '<p class="note warn">' + esc(c.notes && c.origin === 'manual' ? c.notes : 'Số liệu là dữ liệu mẫu (tài liệu, nhà cung cấp giống hoặc giả định), chưa phải định mức sản xuất tại Bảo Lộc. Không dùng làm cam kết năng suất hay định mức tưới.') + '</p>';

  function tabOverview(c) {
    const ex = c.excel || {};
    return U.Hero(c, st.schema) + U.CultStrip(c, st.schema) +
      sec('Lịch thời vụ', 'cal', U.Calendar(c, st.S) + (c.calendar_note ? '<p class="small pad">' + esc(c.calendar_note) + '</p>' : '')) +
      sec('Nhận diện, nguồn dữ liệu', 'tag', '<ul class="rows">' +
        [['Crop ID', c.crop_id], ['Variety ID', c.variety_id], ['Giống', c.variety_name || 'Chưa có dữ liệu'], ['Họ thực vật', c.family], ['Điều kiện trồng', c.condition], ['Khu sản xuất', c.zone],
         ['Mã hồ sơ Excel', (ex.ma_ho_so || '–') + (ex.note ? ' (' + ex.note + ')' : '')]].map(r => '<li><span class="k">' + esc(r[0]) + '</span><span class="v t">' + esc(r[1] || '–') + '</span></li>').join('') + '</ul>' +
        originBlock(c) + (c.notes && c.origin !== 'manual' ? '<p class="note">' + esc(c.notes) + '</p>' : '') + disclaimer(c));
  }
  function originBlock(c) {
    const o = c.data_origin || {}, T = st.schema.source_types;
    return '<ul class="rows">' + Object.keys(T).map(k => '<li><span class="k">' + esc(T[k]) + '</span><span class="v t">' + ((o[k] || []).length ? U.srcLinks(o[k], st.src) : '<span class="nodata">Chưa có</span>') + '</span></li>').join('') + '</ul>';
  }
  function tabTech(c) {
    const known = new Set(st.schema.tech_sections.flatMap(s => s.keys));
    const extra = Object.keys(c.params || {}).filter(k => !known.has(k));
    const used = [...new Set(Object.values(c.params || {}).flatMap(p => p.src || []))];
    return '<div class="hero" style="padding:14px"><h1 style="font-size:24px;margin:0">' + esc(c.name_vi) + '</h1><p class="sci">' + esc(c.name_sci || '') + ' · ' + esc(c.variety_id) + '</p></div>' +
      '<div class="btns noprint"><a class="btn sm" href="#in-' + esc(c.variety_id) + '">' + U.icon('print') + 'Bản in / PDF</a></div>' +
      sec('Nhãn độ tin cậy', 'info', U.legend() + '<p class="small pad">Đã xác minh chỉ dành cho số đo khảo nghiệm tại trại. Hiện chưa có số nào đạt mức này.</p>') +
      st.schema.tech_sections.map(s => sec(s.title, 'leaf', U.ParamRows(s.keys, c, st.src))).join('') +
      (extra.length ? sec('Thông số khác', 'layers', U.ParamRows(extra, c, st.src)) : '') +
      sec('Nguồn của hồ sơ này', 'tag', '<ul class="rows">' + used.map(id => { const s = st.src[id] || {}; return '<li><span class="k">' + esc(id) + ' · ' + esc(st.schema.source_types[s.type] || '') + '</span><span class="n">' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>' : esc(s.title || '')) + '</span></li>'; }).join('') + '</ul>') + disclaimer(c);
  }
  function tabProcess(c) {
    const start = C.parseD(D.prefs.get('start', '')) || C.today();
    return sec('Quy trình canh tác', 'layers',
      '<div class="form noprint"><label>Ngày xuống giống (gieo hạt)<input type="date" id="pStart" value="' + C.iso(start) + '"></label></div>' +
      '<div id="tl" style="margin-top:12px">' + U.Timeline(c, st.S, start) + '</div>' +
      '<p class="small pad">Các mốc ngày tự tính từ thông số trong hồ sơ; thông số có khoảng (ví dụ 21–28 ngày) lấy giá trị giữa. Chấm màu là nhãn tin cậy của từng số.</p>' +
      '<div class="btns noprint"><a class="btn sm" href="#in-' + esc(c.variety_id) + '">' + U.icon('print') + 'Bản in / PDF</a></div>') +
      sec('Lịch thời vụ', 'cal', U.Calendar(c, st.S)) + disclaimer(c);
  }
  function bindProcess() {
    const i = $('#pStart'); if (!i) return;
    i.addEventListener('change', () => { const d = C.parseD(i.value); if (!d) return; D.prefs.set('start', i.value); $('#tl').innerHTML = U.Timeline(st.crop, st.S, d); });
  }
  function tabCost(c) {
    const sk = D.prefs.get('scenario', 'hien_tai');
    const r = C.cost(c, st.S, sk), m = C.money;
    const seg = '<div class="seg" role="group" aria-label="Quy mô">' + Object.entries(st.S.scenarios).map(([k, v]) => '<button data-sc="' + k + '" aria-pressed="' + (k === sk) + '">' + esc(v.label) + '</button>').join('') + '</div>';
    const neg = r.profit_kg != null && r.profit_kg < 0;
    return sec('Giá thành ước tính', 'calc', seg +
      '<div class="kpis"><div class="kpi"><b>' + m(r.full_kg) + '</b><span>Giá thành đầy đủ/kg</span></div><div class="kpi"><b>' + (r.price ? m(r.price) : 'Chưa có') + '</b><span>Giá bán tham chiếu/kg</span></div>' +
      '<div class="kpi' + (neg ? ' neg' : '') + '"><b>' + m(r.profit_kg) + '</b><span>Lãi/kg</span></div><div class="kpi"><b>' + (r.min_order ? C.fmtN(r.min_order, 0) + ' kg' : r.profit_kg != null ? 'Lỗ' : '–') + '</b><span>Đơn tối thiểu/chuyến</span></div></div>' +
      '<p class="pad" style="margin:10px 0 0">' + U.badge(r.status) + '</p>' +
      (r.ok ? '' : '<p class="note warn">Thiếu ' + esc(r.missing.join(', ')) + ' nên chưa tính được giá thành/kg.</p>') +
      '<div class="scroll" style="margin-top:8px"><table class="t"><thead><tr><th>Biến phí theo m² mỗi vụ</th><th class="r">đ/m²</th></tr></thead><tbody>' +
      r.items.map(i => '<tr><td>' + esc(i[0]) + '</td><td class="r">' + C.fmtN(i[1], 0) + '</td></tr>').join('') +
      '</tbody><tfoot><tr><td>Cộng</td><td class="r">' + C.fmtN(r.var_m2, 0) + '</td></tr></tfoot></table>' +
      '<table class="t" style="margin-top:10px"><tbody>' +
      [['Kg thương phẩm/m²/vụ', C.fmtN(r.kgtp_m2)], ['Biến phí trực tiếp/kg (thu, sơ chế, bao bì)', m(r.var_kg_direct)], ['Biến phí/kg', m(r.var_kg)],
       ['Vụ/năm hiệu dụng', C.fmtN(r.cycles)], ['Định phí phân bổ (đ/m²/năm)', r.veg ? m(r.fixed_m2_yr) : 'Khu không chịu định phí rau'], ['Định phí/kg', m(r.fixed_kg)], ['Giá thành đầy đủ/kg', m(r.full_kg)]]
        .map(x => '<tr><td>' + esc(x[0]) + '</td><td class="r">' + esc(x[1] || '–') + '</td></tr>').join('') + '</tbody></table></div>' +
      '<p class="small pad">Cách tính giống sheet BAO_CAO trong Excel v2: định mức biến phí của hồ sơ, công ' + C.money(r.hourly) + '/giờ, định phí từ CHI_PHI_CO_DINH chia theo m² luống rau (' + C.fmtN(r.scenario.veg_area_m2, 0) + ' m²). ' +
      esc((c.cost_norms || {}).note || '') + '</p>') +
      '<p class="note warn">Định mức chi phí, năng suất và định phí đều là GIẢ ĐỊNH. Kết quả để định cỡ, không phải lãi/lỗ đã xác minh.</p>';
  }
  function bindCost() { view.querySelectorAll('[data-sc]').forEach(b => b.addEventListener('click', () => { D.prefs.set('scenario', b.dataset.sc); renderTab(); })); }

  function tabYield(c) {
    const a = D.prefs.get('area', st.S.bed_area_m2);
    return sec('Tính sản lượng theo diện tích', 'bars', '<div class="form"><div class="two"><label>Diện tích mặt luống (m²)<input type="number" inputmode="decimal" min="0" step="1" id="yArea" value="' + esc(a) + '"></label>' +
      '<label>Số luống chuẩn (' + st.S.bed_area_m2 + ' m²)<input type="number" inputmode="numeric" min="0" step="1" id="yBeds" value="' + esc(Math.round(a / st.S.bed_area_m2 * 100) / 100) + '"></label></div></div><div id="yOut" style="margin-top:10px"></div>') +
      '<p class="note warn">Số dự kiến từ năng suất lập kế hoạch và tỷ lệ mặc định. Không phải cam kết sản lượng.</p>';
  }
  function drawYield() {
    const c = st.crop, a = +$('#yArea').value || 0, I = C.inputs(c, st.S), r = C.cost(c, st.S, 'hien_tai');
    const gross = I.ns ? I.ns * a : null, net = gross != null ? gross * I.tp : null;
    const plants = I.dens ? Math.ceil(a * I.dens) : null, seed = plants && I.perg ? plants / (I.germ * I.surv) / I.perg : null;
    const k = (v, l) => '<div class="kpi"><b>' + (v == null ? 'Chưa có' : v) + '</b><span>' + l + '</span></div>';
    $('#yOut').innerHTML = '<div class="kpis">' + k(plants != null ? C.fmtN(plants, 0) : null, 'Số cây trồng') + k(seed != null ? C.fmtN(seed, 2) + ' g' : null, 'Lượng hạt cần (gồm hao hụt)') +
      k(gross != null ? C.fmtN(gross, 1) + ' kg' : null, 'Sản lượng mỗi vụ') + k(net != null ? C.fmtN(net, 1) + ' kg' : null, 'Thương phẩm mỗi vụ') +
      k(r.cycles != null ? C.fmtN(r.cycles, 1) : null, 'Vụ/năm hiệu dụng') + k(net != null && r.cycles ? C.fmtN(net * r.cycles, 0) + ' kg' : null, 'Thương phẩm/năm') + '</div>' +
      '<p class="pad" style="margin:10px 0 0">' + U.badge(C.worst(I.statuses.slice(0, 3))) + '</p>' +
      '<p class="small pad">Năng suất ' + (I.ns ? C.fmtN(I.ns) + ' kg/m²/vụ' : 'chưa có') + ', đạt chuẩn ' + C.pct(I.tp) + ', mật độ ' + (I.dens ? C.fmtN(I.dens) + ' cây/m²' : 'chưa có') + ', nảy mầm ' + C.pct(I.germ) + ', sống ' + C.pct(I.surv) + '. Vụ/năm = số tháng gieo được × 365/12 ÷ (ngày trồng→thu + ' + st.S.rest_days + ' ngày nghỉ luống) × hiệu suất luống ' + C.pct(st.S.bed_utilization) + '.</p>';
  }
  function bindYield() {
    const A = $('#yArea'), B = $('#yBeds');
    A.addEventListener('input', () => { B.value = Math.round((+A.value || 0) / st.S.bed_area_m2 * 100) / 100; D.prefs.set('area', +A.value || 0); drawYield(); });
    B.addEventListener('input', () => { A.value = Math.round((+B.value || 0) * st.S.bed_area_m2 * 100) / 100; D.prefs.set('area', +A.value || 0); drawYield(); });
    drawYield();
  }

  /* ---------- Giỏ hàng ---------- */
  function nextOrderCode() {
    const d = C.today(), p = 'DH-' + String(d.getFullYear()).slice(2) + String(d.getMonth() + 1).padStart(2, '0') + '-';
    const n = D.cart.all().map(l => l.order).filter(o => o && o.startsWith(p)).map(o => +o.slice(p.length) || 0);
    return p + String((n.length ? Math.max(...n) : 0) + 1).padStart(3, '0');
  }
  function tabCart(c) {
    const draft = D.prefs.get('cartDraft', {});
    const opt = st.idx.crops.map(x => '<option value="' + esc(x.variety_id) + '"' + (x.variety_id === c.variety_id ? ' selected' : '') + '>' + esc(x.name_vi + ' – ' + x.condition + ' (' + x.variety_id + ')') + '</option>').join('');
    const cl = (st.cust.customers || []).map(k => '<option value="' + esc(k.code) + '">' + esc(k.name || '') + '</option>').join('');
    const v = (k, d) => esc(draft[k] != null ? draft[k] : d);
    return sec('Thêm dòng đơn', 'cart', '<form class="form" id="cf" autocomplete="off">' +
      '<div class="two"><label>Mã đơn<input name="order" value="' + v('order', nextOrderCode()) + '" required></label><label>Mã khách hàng<input name="customer" list="custList" placeholder="KH-001" value="' + v('customer', '') + '" required></label></div>' +
      '<datalist id="custList">' + cl + '</datalist>' +
      '<label>Cây trồng (hồ sơ)<select name="variety">' + opt + '</select></label>' +
      '<div class="two"><label>Số lượng đặt (kg)<input name="kg" type="number" inputmode="decimal" min="0" step="0.1" value="' + v('kg', 50) + '" required></label><label>Ngày xuống giống<input name="sow" type="date" value="' + v('sow', C.iso(C.today())) + '" required></label></div>' +
      '<div class="two"><label>Thời gian thu hoạch, sơ chế (ngày)<input name="harvest_days" type="number" inputmode="numeric" min="0" step="1" value="' + v('harvest_days', st.S.harvest_to_delivery_days) + '"></label>' +
      '<label>Thời gian vận chuyển (ngày)<input name="transport_days" type="number" inputmode="numeric" min="0" step="1" value="' + v('transport_days', st.S.transport_days ?? 1) + '"></label></div>' +
      '<div class="two"><label>Ngày khách cần (nếu có)<input name="need" type="date" value="' + v('need', '') + '"></label><label>Giá cố định (đ/kg, bỏ trống = giá tham chiếu)<input name="price" type="number" inputmode="numeric" min="0" step="100" value="' + v('price', '') + '"></label></div>' +
      '<label>Chi phí giao riêng (đ, nhập 0 cho dòng giao chung chuyến)<input name="ship" type="number" inputmode="numeric" min="0" step="1000" value="' + v('ship', st.S.delivery_cost) + '"></label>' +
      '<div id="cPrev"></div><div class="two"><button class="btn" type="submit">' + U.icon('cart') + 'Thêm vào giỏ</button><button class="btn ghost" type="button" id="cNew">Đơn mới</button></div></form>') +
      '<section class="sec"><div class="sec-h">' + U.icon('basket') + '<h2>Giỏ hàng</h2></div><div id="cartList"></div></section>' +
      '<p class="note warn">Giỏ hàng lưu trên máy này để chạy thử. Khi có máy chủ, thay phần lưu trữ trong js/data.js bằng API đơn hàng. Năng suất, giá thành là GIẢ ĐỊNH.</p>';
  }
  function formVals() { const f = $('#cf'); return Object.fromEntries(new FormData(f).entries()); }
  // Dòng thời gian của một dòng đơn: các đoạn dài theo tỷ lệ số ngày, có mốc ngày và vạch "Hôm nay".
  function timelineHTML(p) {
    if (p.t_total == null || !p.sow || !p.delivery) return '';
    const seg = [['Vườn ươm', Math.round(p.t_nursery), 'n'], ['Trồng → thu', Math.round(p.t_field), 'f'], ['Thu hoạch', Math.round(p.t_harvest), 'h'], ['Vận chuyển', Math.round(p.t_transport), 't']].filter(x => x[1] > 0);
    const tot = seg.reduce((a, x) => a + x[1], 0) || 1;
    const N = v => C.fmtN(v, 0);
    const bars = seg.map(x => '<i class="otl-' + x[2] + '" style="flex:' + x[1] + ' 1 0" title="' + esc(x[0]) + ': ' + N(x[1]) + ' ngày"><span>' + N(x[1]) + 'd</span></i>').join('');
    const marks = [[p.sow, 'Xuống giống'], [p.plant, 'Trồng'], [p.harvest, 'Thu'], [p.delivery, 'Giao']].filter(x => x[0]);
    const pos = dt => Math.max(0, Math.min(100, (dt - p.sow) / 864e5 / tot * 100));
    const now = C.today(), np = (now - p.sow) / 864e5 / tot * 100;
    const today = np >= 0 && np <= 100 ? '<b class="otl-now" style="left:' + np.toFixed(1) + '%"><em>Hôm nay</em></b>' : '';
    const status = np < 0 ? 'Còn ' + Math.ceil(-np * tot / 100) + ' ngày đến ngày xuống giống' : np > 100 ? 'Đã qua ngày giao' : 'Hôm nay: ngày ' + Math.floor(np * tot / 100 + 1) + '/' + N(tot);
    return '<div class="otl" aria-label="Dòng thời gian đơn hàng"><div class="otl-bar">' + bars + today + '</div>' +
      '<div class="otl-marks">' + marks.map((x, i) => {
        const L = pos(x[0]), prev = i ? pos(marks[i - 1][0]) : -99, low = i && L - prev < 24 && !(i > 1 && L - pos(marks[i - 2][0]) < 24 && marks[i - 1]._low);
        x._low = low; const tf = L > 82 ? 'translateX(-100%);text-align:right' : L < 18 ? 'none;text-align:left' : 'translateX(-50%)';
        return '<span style="left:' + L.toFixed(1) + '%;top:' + (low ? 30 : 0) + 'px;transform:' + tf + '"><b>' + esc(x[1]) + '</b>' + C.dmy(x[0]).slice(0, 5) + '</span>';
      }).join('') + '</div>' +
      '<div class="otl-leg">' + seg.map(x => '<span><i class="otl-' + x[2] + '"></i>' + esc(x[0]) + ' ' + N(x[1]) + ' ngày</span>').join('') + '</div>' +
      '<p class="small otl-st">' + status + ' · tổng ' + N(tot) + ' ngày</p></div>';
  }
  function planHTML(p, crop, compact) {
    const m = C.money, F = (x, d) => x == null ? '–' : C.fmtN(x, d);
    const formula = p.t_total != null ? '<p class="small" style="margin:6px 0">Ngày giao = ' + C.dmy(p.sow) + ' (xuống giống) + ' + F(p.t_nursery, 0) + ' (vườn ươm) + ' + F(p.t_field, 0) + ' (trồng→thu) + ' + F(p.t_harvest, 0) + ' (thu hoạch) + ' + F(p.t_transport, 0) + ' (vận chuyển) = <b>' + C.dmy(p.delivery) + '</b></p>' : '';
    const rows = [
      ['Diện tích cần', p.area != null ? F(p.area, 1) + ' m² · ' + p.beds + ' luống' : '–'], ['Số cây · hạt', (p.plants != null ? F(p.plants, 0) + ' cây' : '–') + ' · ' + (p.seed_g != null ? F(p.seed_g, 2) + ' g' : '–')],
      ['Trồng · thu', C.dmy(p.plant) + ' · ' + C.dmy(p.harvest)], ['Giao dự kiến', C.dmy(p.delivery) + (p.season ? ' · ' + p.season : '')],
      ['Giá áp dụng', p.price ? m(p.price) + '/kg · ' + p.price_src : p.price_src], ['Doanh thu', m(p.revenue)], ['Chi phí ước tính (gồm giao)', m(p.cost_total)],
      ['Lãi đơn sau giao', m(p.profit) + (p.margin != null ? ' · ' + C.pct(p.margin) : '')], ['Đơn tối thiểu', typeof p.min_order === 'number' ? F(p.min_order, 0) + ' kg' : (p.min_order || '–')]
    ];
    return (compact ? '' : formula + timelineHTML(p)) + '<table class="t"><tbody>' + rows.map(r => '<tr><td>' + esc(r[0]) + '</td><td class="r">' + esc(r[1]) + '</td></tr>').join('') + '</tbody></table>' +
      (compact ? formula + timelineHTML(p) : '') + (p.latest_sow ? '<p class="alerts">Muốn kịp ngày khách cần: xuống giống chậm nhất ' + C.dmy(p.latest_sow) + '.</p>' : '') +
      (p.warn.length ? '<p class="alerts">⚠ ' + esc(p.warn.join(' · ')) + '</p>' : '') + '<p style="margin:4px 0 0">' + U.badge(p.status) + '</p>';
  }
  async function drawCartPreview() {
    const o = formVals(); D.prefs.set('cartDraft', o);
    const crop = await D.getCrop(o.variety);
    $('#cPrev').innerHTML = '<div class="kpi" style="background:var(--soft)">' + planHTML(C.plan(crop, st.S, o, D.prefs.get('scenario', 'hien_tai')), crop) + '</div>';
  }
  async function drawCart() {
    const lines = D.cart.all(), box = $('#cartList');
    if (!lines.length) { box.innerHTML = '<p class="empty">Giỏ hàng trống.</p>'; return; }
    const crops = await Promise.all(lines.map(l => D.getCrop(l.variety)));
    const sk = D.prefs.get('scenario', 'hien_tai');
    const plans = lines.map((l, i) => C.plan(crops[i], st.S, l, sk));
    const orders = [...new Set(lines.map(l => l.order))];
    const tot = { rev: 0, cost: 0, prof: 0, area: 0 };
    const M = (x, miss) => miss ? 'Chưa có giá' : C.money(x);
    const noPrice = ix => ix.some(i => plans[i].revenue == null);
    const allIx = lines.map((l, i) => i);
    let html = orders.map(o => {
      const ix = lines.map((l, i) => l.order === o ? i : -1).filter(i => i >= 0);
      const s = ix.reduce((a, i) => ({ rev: a.rev + (plans[i].revenue || 0), cost: a.cost + (plans[i].cost_total || 0), prof: a.prof + (plans[i].profit || 0), area: a.area + (plans[i].area || 0) }), { rev: 0, cost: 0, prof: 0, area: 0 });
      Object.keys(tot).forEach(k => tot[k] += s[k]);
      return '<div class="order"><h3><span>' + esc(o) + '</span><span class="small">' + esc(lines[ix[0]].customer) + '</span></h3>' +
        ix.map(i => '<div class="line"><div class="row"><b>' + esc(crops[i].name_vi) + ' · ' + C.fmtN(+lines[i].kg, 1) + ' kg</b><button class="ib" data-del="' + i + '" aria-label="Xóa dòng">' + U.icon('trash') + '</button></div>' + planHTML(plans[i], crops[i], true) + '</div>').join('') +
        '<div class="kpis" style="padding:0;margin-top:6px"><div class="kpi"><b>' + M(s.rev, noPrice(ix)) + '</b><span>Doanh thu đơn</span></div><div class="kpi' + (s.prof < 0 && !noPrice(ix) ? ' neg' : '') + '"><b>' + M(s.prof, noPrice(ix)) + '</b><span>Lãi đơn (chi phí ' + C.money(s.cost) + ')</span></div></div></div>';
    }).join('');
    html += '<div class="kpis" style="margin-top:6px"><div class="kpi"><b>' + C.fmtN(tot.area, 1) + ' m²</b><span>Tổng diện tích cần</span></div><div class="kpi' + (tot.prof < 0 && !noPrice(allIx) ? ' neg' : '') + '"><b>' + M(tot.prof, noPrice(allIx)) + '</b><span>Tổng lãi · doanh thu ' + M(tot.rev, noPrice(allIx)) + '</span></div></div>' +
      '<div class="btns"><button class="btn sm ghost" id="cCopy">' + U.icon('copy') + 'Sao chép sang Excel (DON_HANG)</button><button class="btn sm ghost" id="cClear">' + U.icon('trash') + 'Xóa giỏ</button></div>';
    box.innerHTML = html;
    box.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { const a = D.cart.all(); a.splice(+b.dataset.del, 1); D.cart.save(a); drawCart(); updateCount(); }));
    $('#cClear').addEventListener('click', () => { if ($('#cClear').dataset.ok) { D.cart.save([]); drawCart(); updateCount(); } else { $('#cClear').dataset.ok = 1; $('#cClear').lastChild.textContent = 'Chạm lần nữa để xóa'; } });
    $('#cCopy').addEventListener('click', () => {
      const H = ['Mã dòng đơn', 'Ngày đặt', 'Mã khách', 'Mã hồ sơ cây', 'Kg đặt', 'Ngày giao', 'Giá cố định theo đơn (đ/kg)', 'Mã lô hạt', 'Luống được gán', 'Chi phí giao riêng (đ)', 'Trạng thái', 'Variety ID', 'Ngày xuống giống', 'Diện tích (m²)', 'Số luống', 'Số cây', 'Hạt (g)', 'Doanh thu (đ)', 'Chi phí (đ)', 'Lãi đơn (đ)'];
      const n = {}; const rows = lines.map((l, i) => { n[l.order] = (n[l.order] || 0) + 1; const p = plans[i]; return [l.order + (lines.filter(x => x.order === l.order).length > 1 ? '-' + n[l.order] : ''), C.dmy(C.parseD(l.created)), l.customer, (crops[i].excel || {}).ma_ho_so || '', l.kg, C.dmy(p.delivery), l.price || '', '', '', p.ship, 'Kế hoạch', l.variety, C.dmy(p.sow), p.area != null ? p.area.toFixed(1) : '', p.beds ?? '', p.plants ?? '', p.seed_g != null ? p.seed_g.toFixed(2) : '', Math.round(p.revenue || 0), Math.round(p.cost_total || 0), Math.round(p.profit || 0)].join('\t'); });
      copyText([H.join('\t')].concat(rows).join('\n'), 'Đã sao chép ' + rows.length + ' dòng. Dán vào sheet DON_HANG.');
    });
  }
  function updateCount() { const n = D.cart.all().length, b = tabbar.querySelector('.cnt'); if (b) { b.textContent = n; b.hidden = !n; } }
  function bindCart() {
    const f = $('#cf');
    f.addEventListener('input', drawCartPreview); f.addEventListener('change', drawCartPreview);
    f.addEventListener('submit', e => {
      e.preventDefault(); const o = formVals();
      if (!(+o.kg > 0) || !o.customer.trim()) { toast('Nhập mã khách và số kg lớn hơn 0.'); return; }
      const a = D.cart.all(); a.push(Object.assign(o, { customer: o.customer.trim(), created: C.iso(C.today()) })); D.cart.save(a);
      toast('Đã thêm vào giỏ ' + o.order); drawCart(); updateCount();
    });
    $('#cNew').addEventListener('click', () => { f.order.value = nextOrderCode(); f.customer.value = ''; drawCartPreview(); f.customer.focus(); });
    drawCartPreview(); drawCart();
  }

  /* ---------- Bản in ---------- */
  function renderPrint(c) {
    tabbar.hidden = true;
    const start = C.parseD(D.prefs.get('start', '')) || C.today();
    const rowsT = keys => keys.map(k => { const p = (c.params || {})[k] || { status: 'chua_co' }, s = C.show(p); return '<tr><td>' + esc(U.label(k)) + '</td><td>' + (s ? esc(s.main + (s.unit ? ' ' + s.unit : '')) + (s.extra ? '<br><small>' + esc(s.extra) + '</small>' : '') : 'Chưa có dữ liệu') + '</td><td>' + esc(U.stLabel(p.status)) + '</td><td>' + esc((p.src || []).join(', ')) + '</td><td>' + esc(p.note || '') + '</td></tr>'; }).join('');
    const used = [...new Set(Object.values(c.params || {}).flatMap(p => p.src || []))];
    view.innerHTML = '<div class="btns noprint"><a class="btn sm ghost" href="#c-' + esc(c.variety_id) + '-ky-thuat">' + U.icon('back') + 'Về hồ sơ</a><button class="btn sm" id="doPrint">' + U.icon('print') + 'In / Lưu PDF</button></div>' +
      '<article class="print"><h1>' + esc(c.name_vi) + '</h1><p><i>' + esc(c.name_sci || '') + '</i> · ' + esc(c.name_en || '') + ' · ' + esc(c.group || '') + ' · ' + esc(c.condition || '') + '<br>Mã: ' + esc(c.variety_id) + ' (Crop ID ' + esc(c.crop_id) + ', Excel ' + esc((c.excel || {}).ma_ho_so || '–') + ') · BAO LOC SMART FARM – HUESA ECO FARM · In ngày ' + C.dmy(C.today()) + '</p>' +
      '<p class="disc">' + esc(c.notes && c.origin === 'manual' ? c.notes : 'Dữ liệu mẫu, chưa phải định mức sản xuất tại Bảo Lộc. Không dùng làm cam kết năng suất hay định mức tưới.') + ' Nhãn: Đã xác minh = khảo nghiệm tại trại; Tham khảo = có nguồn tài liệu/nhà cung cấp giống; Giả định = số tạm; Chưa có dữ liệu = để trống.</p>' +
      '<h2>Quy trình kỹ thuật (xuống giống ' + C.dmy(start) + ')</h2>' + U.Timeline(c, st.S, start).replace('class="tl"', 'class="tl" style="padding-left:24px"') +
      '<h2>Thông số kỹ thuật</h2>' + st.schema.tech_sections.map(s => '<h3 style="margin:10px 0 4px;font-size:14px">' + esc(s.title) + '</h3><table><thead><tr><th>Thông số</th><th>Giá trị</th><th>Nhãn</th><th>Nguồn</th><th>Ghi chú</th></tr></thead><tbody>' + rowsT(s.keys) + '</tbody></table>').join('') +
      '<h2>Lịch thời vụ</h2>' + U.Calendar(c, st.S) +
      '<h2>Nguồn</h2><ul>' + used.map(id => { const s = st.src[id] || {}; return '<li><b>' + esc(id) + '</b> – ' + esc(s.title || '') + (s.url ? ' <small>' + esc(s.url) + '</small>' : '') + '</li>'; }).join('') + '</ul></article>';
    $('#doPrint').addEventListener('click', () => { try { window.print(); } catch (e) { } setTimeout(() => toast('Nếu hộp thoại in không mở (trong khung xem của Claude), hãy dùng file PDF đã xuất sẵn hoặc mở app trên trình duyệt.'), 400); });
  }

  /* ---------- Quản trị: sửa thông số, lưu IndexedDB, xuất/nhập JSON ---------- */
  async function renderAdmin() {
    tabbar.hidden = true; $('#btnFav').hidden = true; $('#btnBack').style.visibility = 'visible'; st.crop = null;
    const id = D.prefs.get('adminCrop', st.idx.crops[0].variety_id);
    const c = await D.getCrop(id), base = await D.baseCrop(id), keys = st.schema.admin_keys || [];
    const ovr = (await D.overrides.get(id)) || { params: {} };
    const stOpt = cur => Object.entries(st.schema.statuses).map(([k, v]) => '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(v.label) + '</option>').join('');
    const nv = x => x == null ? '' : esc(x);
    view.innerHTML = '<div class="lib-h"><h1>Quản trị dữ liệu</h1><p class="small" style="margin:-4px 4px 8px">Sửa thông số demo. Thay đổi lưu trong bộ nhớ của trình duyệt trên thiết bị này (IndexedDB), không gửi đi đâu.</p></div>' +
      '<div class="form"><label>Chọn cây<select id="aCrop">' + st.idx.crops.map(x => '<option value="' + esc(x.variety_id) + '"' + (x.variety_id === id ? ' selected' : '') + '>' + esc(x.name_vi + ' (' + x.variety_id + ')') + '</option>').join('') + '</select></label></div>' +
      '<form id="aForm">' + keys.map(k => {
        const p = c.params[k] || { status: 'chua_co' }, edited = !!ovr.params[k];
        return '<fieldset class="adm' + (edited ? ' ed' : '') + '" data-k="' + esc(k) + '"><legend>' + esc(U.label(k)) + (edited ? ' · đã sửa' : '') + '</legend>' +
          '<div class="g4"><label>Giá trị<input inputmode="decimal" name="v" value="' + nv(p.v) + '"></label><label>Từ<input inputmode="decimal" name="lo" value="' + nv(p.lo ?? p.min) + '"></label><label>Đến<input inputmode="decimal" name="hi" value="' + nv(p.hi ?? p.max) + '"></label><label>Đơn vị<input name="unit" value="' + nv(p.unit) + '"></label></div>' +
          '<label>Chữ (nếu là mô tả)<input name="text" value="' + nv(p.text) + '"></label>' +
          '<div class="two"><label>Trạng thái<select name="status">' + stOpt(p.status) + '</select></label><label>Nguồn (mã, cách nhau dấu phẩy)<input name="src" value="' + nv((p.src || []).join(', ')) + '"></label></div>' +
          '<label>Ghi chú<input name="note" value="' + nv(p.note) + '"></label></fieldset>';
      }).join('') + '<div class="btns sticky-act"><button class="btn" type="submit">Lưu thay đổi</button><button class="btn ghost" type="button" id="aReset">Khôi phục dữ liệu gốc của cây này</button></div></form>' +
      '<section class="sec"><div class="sec-h">' + U.icon('copy') + '<h2>Xuất / nhập JSON</h2></div><div class="btns"><button class="btn" id="aExp">Xuất dữ liệu JSON</button><label class="btn ghost" for="aImp">Nhập lại file JSON</label><input type="file" id="aImp" accept="application/json,.json" hidden></div>' +
      '<p class="small pad">File xuất gồm toàn bộ 5 hồ sơ (đã gộp chỉnh sửa) và danh sách chỉnh sửa. Nhập lại trên máy khác để mang theo các chỉnh sửa.</p></section>';
    $('#aCrop').addEventListener('change', e => { D.prefs.set('adminCrop', e.target.value); renderAdmin(); });
    const num = x => { x = String(x).trim().replace(/\s/g, ''); if (!x) return undefined; x = x.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); const n = Number(x); return isFinite(n) ? n : undefined; };
    $('#aForm').addEventListener('submit', async e => {
      e.preventDefault();
      const out = Object.assign({}, ovr.params), today = C.iso(C.today());
      let changed = 0, bad = [];
      view.querySelectorAll('fieldset.adm').forEach(fs => {
        const k = fs.dataset.k, g = n => fs.querySelector('[name=' + n + ']').value;
        const rec = { status: g('status'), src: g('src').split(',').map(x => x.trim()).filter(Boolean), updated: today };
        ['v', 'lo', 'hi'].forEach(n => { const raw = g(n); const x = num(raw); if (raw.trim() && x === undefined) bad.push(U.label(k)); if (x !== undefined) rec[n] = x; });
        if (g('unit').trim()) rec.unit = g('unit').trim(); if (g('text').trim()) rec.text = g('text').trim(); if (g('note').trim()) rec.note = g('note').trim();
        const hasVal = rec.v !== undefined || rec.lo !== undefined || rec.hi !== undefined || rec.text;
        if (!hasVal) rec.status = 'chua_co';
        else if (rec.status === 'chua_co') rec.status = 'gia_dinh';
        const cur = c.params[k] || {}, strip = o => JSON.stringify({ v: o.v, lo: o.lo ?? o.min, hi: o.hi ?? o.max, unit: o.unit || undefined, text: o.text || undefined, status: o.status, src: (o.src || []).join(','), note: o.note || undefined });
        if (strip(rec) !== strip(cur)) { rec.local_edit = today; out[k] = rec; changed++; }
      });
      if (bad.length) { toast('Số không hợp lệ ở: ' + bad.join(', ')); return; }
      if (!changed) { toast('Không có thay đổi.'); return; }
      await D.overrides.put({ variety_id: id, params: out, updated: new Date().toISOString() });
      toast('Đã lưu ' + changed + ' thông số trên thiết bị.'); renderAdmin();
    });
    $('#aReset').addEventListener('click', async ev => {
      const b = ev.currentTarget; if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Chạm lần nữa để khôi phục'; return; }
      await D.overrides.remove(id); toast('Đã khôi phục dữ liệu gốc.'); renderAdmin();
    });
    $('#aExp').addEventListener('click', async () => {
      const data = await D.exportAll(), txt = JSON.stringify(data, null, 1);
      try {
        const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
        a.download = 'baoloc-crop-library-' + C.iso(C.today()) + '.json'; document.body.appendChild(a); a.click();
        setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500); toast('Đã xuất file JSON.');
      } catch (e) { copyText(txt, 'Đã sao chép JSON.'); }
    });
    $('#aImp').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { const n = await D.importAll(JSON.parse(await f.text())); const k = D._cartImported || 0; D._cartImported = 0; toast((n ? 'Đã nhập chỉnh sửa cho ' + n + ' hồ sơ.' : 'Không có thông số nào khác dữ liệu gốc.') + (k ? ' Thêm ' + k + ' dòng giỏ hàng.' : '')); renderAdmin(); }
      catch (err) { toast('Không nhập được: ' + err.message); }
    });
  }

  /* ---------- Router ---------- */
  function renderTabbar(id) {
    tabbar.hidden = false;
    tabbar.style.gridTemplateColumns = 'repeat(' + tabsOn().length + ',minmax(0,1fr))';
    tabbar.innerHTML = tabsOn().map(t => '<a href="#c-' + esc(id) + '-' + t[0] + '"' + (t[0] === st.tab ? ' aria-current="page"' : '') + '>' + U.icon(t[2]) + '<span>' + t[1] + '</span>' + (t[0] === 'gio-hang' ? '<b class="cnt" hidden></b>' : '') + '</a>').join('');
    updateCount();
  }
  function tabsOn() { const on = st.schema.tabs; return on ? TABS.filter(t => on.includes(t[0])) : TABS; }
  function renderTab() {
    const c = st.crop, t = st.tab;
    const html = { 'tong-quan': tabOverview, 'ky-thuat': tabTech, 'quy-trinh': tabProcess, 'chi-phi': tabCost, 'gio-hang': tabCart, 'san-luong': tabYield }[t](c);
    view.innerHTML = switcher(c.variety_id) + (c._edited ? '<p class="note" style="margin:0 0 8px">Hồ sơ này có thông số đã sửa trên thiết bị. <a href="#quan-tri">Xem trong Quản trị</a></p>' : '') + html;
    const cur = view.querySelector('.sw-row [aria-current]'); if (cur) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
    bindCards();
    if (t === 'tong-quan') { bindGallery(); bindStrip(); }
    if (t === 'quy-trinh') bindProcess();
    if (t === 'chi-phi') bindCost();
    if (t === 'san-luong') bindYield();
    if (t === 'gio-hang') bindCart();
  }
  async function route() {
    closeSheet();
    const h = decodeURIComponent(location.hash.slice(1));
    let m = /^c-([A-Z]{3}-[A-Z]{3}-\d{3})(?:-([a-z-]+))?$/.exec(h), p = /^in-([A-Z]{3}-[A-Z]{3}-\d{3})$/.exec(h);
    if (!m && !p) { if (h === 'tim-kiem') return renderLibrary(true); if (h === 'thu-vien' || h === '') return renderLibrary(false); if (h === 'quan-tri') return renderAdmin(); return renderLibrary(false); }
    const id = (m || p)[1];
    try { st.crop = await D.getCrop(id); }
    catch (e) { view.innerHTML = '<p class="empty">Không tìm thấy hồ sơ ' + esc(id) + '. <a href="#thu-vien">Về thư viện</a></p>'; tabbar.hidden = true; return; }
    D.prefs.set('last', id);
    $('#btnBack').style.visibility = 'visible'; $('#btnFav').hidden = false;
    $('#btnFav').setAttribute('aria-pressed', D.favorites.has(id));
    document.title = st.crop.name_vi + ' – Crop Profile';
    if (p) return renderPrint(st.crop);
    st.tab = tabsOn().some(t => t[0] === m[2]) ? m[2] : 'tong-quan';
    renderTabbar(id); renderTab(); window.scrollTo(0, 0);
  }
  $('#btnBack').addEventListener('click', () => { location.hash = /^#in-/.test(location.hash) && st.crop ? 'c-' + st.crop.variety_id + '-ky-thuat' : 'thu-vien'; });
  $('#btnSearch').addEventListener('click', () => { if (location.hash === '#tim-kiem') renderLibrary(true); else location.hash = 'tim-kiem'; });
  $('#btnFav').addEventListener('click', () => { if (!st.crop) return; const on = D.favorites.toggle(st.crop.variety_id); $('#btnFav').setAttribute('aria-pressed', on); toast(on ? 'Đã thêm vào yêu thích' : 'Đã bỏ yêu thích'); });
  window.addEventListener('hashchange', route);

  Promise.all([D.getIndex(), D.getSchema(), D.getSettings(), D.getSources(), D.getCustomers(), D.cart.load()]).then(([i, s, S, src, cu]) => {
    Object.assign(st, { idx: i, schema: s, S, src, cust: cu }); U.setSchema(s); return route();
  }).catch(e => { view.innerHTML = '<p class="empty">Không tải được dữ liệu: ' + esc(e.message) + '</p>'; })
    .finally(() => { const sp = $('#splash'); if (sp) { sp.classList.add('off'); setTimeout(() => sp.remove(), 400); } });

  /* ---------- PWA: service worker (chạy offline sau lần tải đầu) ---------- */
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    window.addEventListener('load', () => {
      const hadCtrl = !!navigator.serviceWorker.controller; let reloaded = false;
      // Bản mới kích hoạt (skipWaiting + clients.claim) thì tự tải lại một lần để dùng giao diện mới.
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (hadCtrl && !reloaded) { reloaded = true; location.reload(); } });
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
        reg.update().catch(() => {});
        document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      }).catch(() => {});
    });
  }
  window.addEventListener('offline', () => toast('Đang offline: dùng dữ liệu đã lưu trên máy.'));
}
