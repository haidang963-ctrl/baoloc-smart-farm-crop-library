/* Điều hướng (hash) + các màn hình: Thư viện, Hồ sơ cây (6 tab), Bản in. */
{
  const D = window.DataSource, C = window.Calc, U = window.UI, esc = U.esc;
  const $ = s => document.querySelector(s);
  const view = $('#view'), tabbar = $('#tabbar');
  const TABS = [
    ['tong-quan', 'Tổng quan', 'info'], ['ky-thuat', 'Kỹ thuật', 'leaf'], ['quy-trinh', 'Quy trình', 'layers'],
    ['chi-phi', 'Chi phí', 'calc'], ['gio-hang', 'Giỏ hàng', 'cart'], ['san-luong', 'Sản lượng', 'bars']
  ];
  const APP_VERSION = '0.4.0';
  const A = D.auth;
  const st = { idx: null, schema: null, S: null, src: null, cust: null, crop: null, tab: 'tong-quan', lib: { q: '', group: '', cond: '', month: '', dur: '', data: '', fav: false } };

  // Nút trên đầu trang theo từng màn hình: quay lại, tìm, yêu thích (trang bìa đã có ô tìm nên ẩn nút tìm).
  function hdr(o) {
    $('#btnBack').style.visibility = o.back ? 'visible' : 'hidden';
    $('#btnHome').hidden = !o.back;
    $('#btnSearch').hidden = !o.search; $('#btnFav').hidden = !o.fav; $('#btnMe').hidden = false;
  }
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
      if (f.cat && f.cat !== 'tat-ca' && U.catOf(c).id !== f.cat) return false;
      if (f.group && c.group !== f.group) return false;
      if (f.cond && c.condition !== f.cond) return false;
      if (f.month !== '' && !['T', 'x'].includes((c.calendar || [])[+f.month])) return false;
      if (f.dur === 's' && !(c.das && c.das <= 45)) return false;
      if (f.dur === 'm' && !(c.das && c.das > 45 && c.das <= 120)) return false;
      if (f.dur === 'l' && !(c.das && c.das > 120)) return false;
      if (f.dur === 'n' && c.das) return false;
      if (f.fav && !favs.includes(c.variety_id)) return false;
      const cp = c.completeness || 0;
      if (f.data === 'du' && cp < 0.7) return false;
      if (f.data === 'mot' && (cp < 0.3 || cp >= 0.7)) return false;
      if (f.data === 'it' && cp >= 0.3) return false;
      return true;
    });
  }
  // Chữ trên thanh đầu trang: trang chính ghi tên nông trại, thư viện và hồ sơ cây ghi "Thư viện cây trồng".
  // Tham số: true = thư viện; chữ = dòng dưới tên HUESA SMART FARM (ví dụ CUSTOMER ORDER); rỗng = trang chính.
  function setBrand(lib) {
    const b = $('.brand b'), sm = $('.brand small'); if (!b) return;
    if (typeof lib === 'string' && lib) { b.textContent = 'HUESA SMART FARM'; sm.textContent = lib; return; }
    b.textContent = lib ? 'Thư viện cây trồng' : 'HUESA SMART FARM'; sm.textContent = lib ? 'HUESA SMART FARM' : 'Tươi lành từ nông trại';
  }
  // Dòng dưới tiêu đề cho từng tab của hồ sơ cây (góp ý 14/12)
  const TAB_SUB = { 'ky-thuat': 'Thông số kỹ thuật', 'quy-trinh': 'Quy trình canh tác', 'chi-phi': 'Chi phí', 'gio-hang': 'CUSTOMER ORDER', 'san-luong': 'Sản lượng' };
  function renderHubPage() {
    hdr({}); st.crop = null; tabbar.hidden = true; setBrand(false); document.title = 'HUESA SMART FARM';
    const last = D.prefs.get('last', ''), id = st.idx.crops.some(c => c.variety_id === last) ? last : st.idx.crops[0].variety_id;
    Intro.renderHub(view, { count: st.idx.count, cartHref: '#c-' + id + '-gio-hang', isAdmin: A.can('edit') || A.can('users') || A.can('audit'),
      meta: 'Bản ' + APP_VERSION + ' · ' + modeLine() });
    window.scrollTo(0, 0);
  }
  /* Thư viện chia 5 mục lớn: 4 nhóm cây và Tất cả (góp ý 14/12). Chạm một mục để xem danh sách của nhóm đó. */
  const LIB_ALL = { id: 'tat-ca', name: 'Tất cả sản phẩm', short: 'Tất cả', icon: 'layers' };
  const libCats = () => U.CATS.concat([LIB_ALL]);
  const inCat = (c, id) => id === 'tat-ca' || U.catOf(c).id === id;
  function renderLibHome() {
    hdr({ back: 1 }); st.crop = null; renderHomeTabbar(''); setBrand(true); document.title = 'Thư viện cây trồng – HUESA SMART FARM';
    const card = k => {
      const L = st.idx.crops.filter(c => inCat(c, k.id)), pic = L.find(c => c.thumb);
      return '<a class="libcat' + (k.id === 'tat-ca' ? ' all' : '') + (L.length ? '' : ' empty') + '" href="#thu-vien-' + k.id + '">' +
        (pic ? '<img src="' + esc(pic.thumb) + '" alt="" loading="lazy" width="96" height="96">' : '<span class="lc-ph">' + U.icon(k.icon) + '</span>') +
        '<span class="lc-t"><b>' + esc(k.name) + '</b><small>' + (L.length ? L.length + ' loại' : 'Trại sẽ bổ sung') + '</small></span>' + U.icon('back', 'lc-go') + '</a>';
    };
    view.innerHTML = '<div class="lib-h"><p class="lib-meta"><span><b>' + st.idx.count + '</b> cây</span><span>Bản ' + APP_VERSION + '</span><span>' + esc(modeLine()) + '</span></p>' +
      '<a class="sbox" href="#tim-kiem">' + U.icon('search') + '<span class="sbox-ph">Tìm tên cây, mã cây, họ, nhóm…</span></a></div>' +
      '<nav class="libcats" aria-label="Nhóm sản phẩm">' + libCats().map(card).join('') + '</nav>' + adminLinks();
    window.scrollTo(0, 0);
  }
  function renderLibrary(focus, cat) {
    hdr({ back: 1 }); st.crop = null; renderHomeTabbar(''); setBrand(true);
    const f = st.lib;
    if (cat && cat !== f.cat) { f.cat = cat; f.group = ''; }
    if (!f.cat) f.cat = 'tat-ca';
    const K = libCats().find(k => k.id === f.cat) || LIB_ALL;
    document.title = K.name + ' – HUESA SMART FARM';
    const uniq = k => [...new Set(st.idx.crops.filter(c => inCat(c, f.cat)).map(c => c[k]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    const chipSel = (name, opts, cur, all) => '<select data-f="' + name + '" aria-label="' + esc(all) + '"><option value="">' + esc(all) + '</option>' + opts.map(o => '<option value="' + esc(o[0]) + '"' + (String(cur) === String(o[0]) ? ' selected' : '') + '>' + esc(o[1]) + '</option>').join('') + '</select>';
    view.innerHTML = '<div class="lib-h"><nav class="libseg" aria-label="Chọn nhóm">' + libCats().map(k => '<a href="#thu-vien-' + k.id + '"' + (k.id === f.cat ? ' aria-current="page"' : '') + '>' + U.icon(k.icon) + '<span>' + esc(k.id === 'tat-ca' ? k.short : k.name) + '</span></a>').join('') + '</nav>' +
      '<label class="sbox">' + U.icon('search') + '<input id="q" type="search" inputmode="search" placeholder="Tên cây, mã cây, họ, nhóm…" value="' + esc(f.q) + '" aria-label="Tìm cây trồng"></label>' +
      '<div class="chips">' +
      '<button data-fav aria-pressed="' + f.fav + '">♥ Yêu thích</button>' +
      chipSel('group', uniq('group').map(g => [g, g]), f.group, 'Mọi nhóm cây') +
      chipSel('cond', uniq('condition').map(g => [g, g]), f.cond, 'Mọi điều kiện') +
      chipSel('month', Array.from({ length: 12 }, (_, i) => [i, 'Gieo được tháng ' + (i + 1)]), f.month, 'Mọi mùa vụ') +
      chipSel('dur', [['s', '≤ 45 ngày'], ['m', '46–120 ngày'], ['l', '> 120 ngày'], ['n', 'Chưa có thời gian']], f.dur, 'Mọi thời gian sinh trưởng') +
      chipSel('data', [['du', 'Đủ dữ liệu (≥ 70% thông số)'], ['mot', 'Một phần (30–69%)'], ['it', 'Ít dữ liệu (< 30%)']], f.data, 'Mọi mức dữ liệu') +
      '</div></div><p class="small pad" id="cnt"></p><div class="list" id="list"></div>' +
      adminLinks() +
      '<p class="small pad" style="margin-top:10px">Thanh xanh trên mỗi thẻ là tỷ lệ thông số đã có dữ liệu. Bảng đối chiếu mã: BOK-001 = BRA-PAK-001, COR-001 = COR-SAT-001, TOM-001 = SOL-LYC-001.</p>';
    const draw = () => {
      const rows = libFilter(), favs = D.favorites.all();
      $('#cnt').textContent = K.name + ': ' + rows.length + ' hồ sơ';
      const none = !st.idx.crops.some(c => inCat(c, f.cat));
      $('#list').innerHTML = rows.length ? rows.map(c => U.LibItem(c, favs.includes(c.variety_id))).join('') : '<p class="empty">' + (none ? 'Nhóm ' + esc(K.name) + ' chưa có cây, trại sẽ bổ sung sau.' : 'Không có cây nào khớp. Thử bỏ bớt bộ lọc.') + '</p>';
    };
    draw();
    $('#q').addEventListener('input', e => { f.q = e.target.value; draw(); });
    view.querySelectorAll('select[data-f]').forEach(s => s.addEventListener('change', () => { f[s.dataset.f] = s.value; draw(); }));
    view.querySelector('[data-fav]').addEventListener('click', e => { f.fav = !f.fav; e.currentTarget.setAttribute('aria-pressed', f.fav); draw(); });
    if (focus) setTimeout(() => $('#q').focus(), 50);
  }
  // Danh sách cây cùng nhóm với cây đang xem (Rau lá, Rau ăn củ, Rau ăn bông, Cây ăn trái): dùng cho hàng chip và vuốt ảnh.
  function catCrops(id) {
    const cur = st.idx.crops.find(c => c.variety_id === id), k = cur ? U.catOf(cur).id : 'la';
    return st.idx.crops.filter(c => U.catOf(c).id === k);
  }
  function switcher(id) {
    return '<nav class="sw-row" aria-label="Chuyển cây">' + catCrops(id).map(c => '<a href="#c-' + esc(c.variety_id) + '-' + (c.variety_id === id ? 'tong-quan' : st.tab) + '"' + (c.variety_id === id ? ' aria-current="true"' : '') + '>' + esc(c.name_vi) + '</a>').join('') + '</nav>';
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
    g.addEventListener('keydown', e => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault(); const d = e.key === 'ArrowRight' ? 1 : -1, max = g.scrollWidth - g.clientWidth;
      if ((d > 0 && g.scrollLeft >= max - 2) || (d < 0 && g.scrollLeft <= 2)) return goNeighbour(d);
      g.scrollBy({ left: d * g.clientWidth, behavior: 'smooth' });
    });
  }
  /* Vuốt trên ảnh sang trái/phải: sang cây liền kề theo thứ tự hàng tên cây. Nếu cây có nhiều ảnh, vuốt hết ảnh mới sang cây. */
  function neighbour(d) {
    const L = catCrops(st.crop.variety_id), i = L.findIndex(c => c.variety_id === st.crop.variety_id);
    return L.length > 1 && i >= 0 ? L[(i + d + L.length) % L.length] : null;
  }
  function goNeighbour(d) {
    const n = neighbour(d); if (!n) return;
    st.swipe = d;
    const h = $('.hero'); if (h) h.classList.add(d > 0 ? 'out-l' : 'out-r');
    setTimeout(() => location.replace('#c-' + n.variety_id + '-' + st.tab), h ? 140 : 0);
  }
  /* Ô nhóm trên ảnh: chạm mở bảng chọn 4 nhóm, chọn nhóm hiện danh sách cây để xem hoặc đặt hàng */
  function catSheet(catId) {
    const n = id => st.idx.crops.filter(c => U.catOf(c).id === id).length;
    openSheet('Chọn nhóm cây', '<div class="catseg">' + U.CATS.map(k => '<button type="button" data-cat="' + k.id + '"' + (k.id === catId ? ' aria-current="true"' : '') + '>' +
      U.icon(k.icon) + '<span>' + esc(k.name) + '</span><small>' + n(k.id) + ' cây</small></button>').join('') + '</div>');
    $('#sheetBody').querySelectorAll('.catseg [data-cat]').forEach(b => b.addEventListener('click', () => {
      const first = st.idx.crops.find(c => U.catOf(c).id === b.dataset.cat);
      if (!first) { toast('Nhóm ' + b.textContent.replace(/\d+ cây$/, '').trim() + ' chưa có cây, sẽ bổ sung sau.'); return; }
      closeSheet();
      if (st.crop && U.catOf(st.crop).id === b.dataset.cat) return;
      location.hash = 'c-' + first.variety_id + '-tong-quan';
    }));
  }
  function bindCat() {
    const b = $('.hero .chip-w[data-cat]');
    if (b) b.addEventListener('click', () => catSheet(b.dataset.cat));
  }
  /* Các ô trên ảnh rộng đúng bằng ô nhóm (Rau lá), ô nhóm giữ cỡ gốc */
  function fitHeroBoxes() {
    const h = $('.hero'), cw = h && h.querySelector('.chip-w');
    if (!cw || !cw.getBoundingClientRect) return;
    const set = () => { const w = Math.ceil(cw.getBoundingClientRect().width || 0); if (w > 40) h.style.setProperty('--hw', w + 'px'); };
    set(); if (window.ResizeObserver) new ResizeObserver(set).observe(cw);
  }
  function bindSwipe() {
    const stage = $('.hero .stage'), g = $('#gallery'), bar = $('#dots');
    if (!stage || !st.idx || !st.crop || catCrops(st.crop.variety_id).length < 2) return;
    const h = $('.hero');
    if (st.swipe && h) { h.classList.add(st.swipe > 0 ? 'in-r' : 'in-l'); st.swipe = 0; }
    if (bar) {
      const p = neighbour(-1), n = neighbour(1), dd = document.createElement('div');
      dd.className = 'dd'; [...bar.children].forEach(b => dd.appendChild(b)); bar.appendChild(dd);
      bar.insertAdjacentHTML('afterbegin', '<a class="nb" href="#c-' + esc(p.variety_id) + '-' + st.tab + '" aria-label="Cây trước: ' + esc(p.name_vi) + '">‹ ' + esc(p.name_vi) + '</a>');
      bar.insertAdjacentHTML('beforeend', '<a class="nb r" href="#c-' + esc(n.variety_id) + '-' + st.tab + '" aria-label="Cây sau: ' + esc(n.name_vi) + '">' + esc(n.name_vi) + ' ›</a>');
      bar.classList.add('has-nb');
      bar.querySelectorAll('.nb').forEach((a, k) => a.addEventListener('click', e => { e.preventDefault(); goNeighbour(k ? 1 : -1); }));
    }
    let x0 = 0, y0 = 0, s0 = 0, on = false;
    stage.addEventListener('touchstart', e => {
      if (e.touches.length !== 1 || e.target.closest('.env,.code')) { on = false; return; }
      on = true; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; s0 = g ? g.scrollLeft || 0 : 0;
    }, { passive: true });
    stage.addEventListener('touchend', e => {
      if (!on) return; on = false;
      const t = e.changedTouches[0], dx = t.clientX - x0, dy = t.clientY - y0;
      if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy) * 1.5) return;
      const max = g ? (g.scrollWidth - g.clientWidth) || 0 : 0, d = dx < 0 ? 1 : -1;
      if ((d > 0 && s0 >= max - 2) || (d < 0 && s0 <= 2)) goNeighbour(d);
    }, { passive: true });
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
  const COLOR_ICONS = /^(c-|sun$|thermo$|drop$|soil$)/;
  function sec(title, ico, body, extra) { return '<section class="sec"><div class="sec-h">' + U.icon(ico, COLOR_ICONS.test(ico) ? 'ci' : '') + '<h2>' + esc(title) + '</h2>' + (extra || '') + '</div>' + body + '</section>'; }
  const disclaimer = c => '<p class="note warn">' + esc(c.notes && c.origin === 'manual' ? c.notes : 'Số liệu là dữ liệu mẫu (tài liệu, nhà cung cấp giống hoặc giả định), chưa phải định mức sản xuất tại Bảo Lộc. Không dùng làm cam kết năng suất hay định mức tưới.') + '</p>';

  function tabOverview(c) {
    const ex = c.excel || {};
    return U.Hero(c, st.schema) + U.CultStrip(c, st.schema) +
      sec('Lịch thời vụ', 'c-cal', U.Calendar(c, st.S) + (c.calendar_note ? '<p class="small pad">' + esc(c.calendar_note) + '</p>' : '')) +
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
      st.schema.tech_sections.map(s => sec(s.title, s.icon || 'leaf', U.ParamRows(s.keys, c, st.src))).join('') +
      (extra.length ? sec('Thông số khác', 'layers', U.ParamRows(extra, c, st.src)) : '') +
      sec('Nguồn của hồ sơ này', 'tag', '<ul class="rows">' + used.map(id => { const s = st.src[id] || {}; return '<li><span class="k">' + esc(id) + ' · ' + esc(st.schema.source_types[s.type] || '') + '</span><span class="n">' + (s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.title) + '</a>' : esc(s.title || '')) + '</span></li>'; }).join('') + '</ul>') + disclaimer(c);
  }
  /* Các bước canh tác chi tiết (góp ý 14/12). Số ngày làm đất và thứ tự việc là GIẢ ĐỊNH theo cách làm phổ biến. */
  const PREP = 7;
  function farmSteps(c, start) {
    if (U.catOf(c).id === 'trai') return [
      ['Chăm sóc vườn quanh năm', 'c-grow', null, [[null, 'Làm cỏ gốc, tủ gốc giữ ẩm'], [null, 'Tưới nước mùa khô (khoảng tháng 12 đến tháng 4)'], [null, 'Tỉa cành, tạo tán sau thu hoạch']]],
      ['Dinh dưỡng theo giai đoạn', 'c-nutri', null, [[null, 'Bón phân phục hồi sau thu hoạch'], [null, 'Bón trước ra hoa'], [null, 'Bón nuôi trái']]],
      ['Phòng trừ sâu bệnh', 'c-shield', null, [[null, 'Thăm vườn hằng tuần, ưu tiên biện pháp sinh học'], [null, 'Tuân thủ thời gian cách ly trước thu hái']]],
      ['Thu hái, đóng thùng', 'c-box', null, [[null, 'Thu hái đúng độ chín'], [null, 'Phân loại, đóng thùng, dán tem mã vườn và ngày thu hái']]]];
    const p = C.plan(c, st.S, { kg: 1, sow: C.iso(start), harvest_days: '', transport_days: '', ship: 0 });
    const T = p.plant, nur = p.t_nursery > 0;
    const at = k => T ? C.addD(T, k) : null;
    const out = [['Làm đất', 'soil', [at(-PREP), at(-1)], [[at(-7), 'Dọn cỏ, dọn tàn dư vụ trước'], [at(-6), 'Cày xới, phơi đất'], [at(-4), 'Bón lót phân hữu cơ hoai mục (và vôi nếu đất chua)'],
      [at(-3), 'Lên luống rộng 1 m, rãnh 0,4 m'], [at(-2), 'Lắp hệ thống tưới (ống nhỏ giọt hoặc béc phun)'], [at(-2), 'Phủ bạt (màng phủ nông nghiệp)'], [at(-1), 'Đục lỗ bạt theo khoảng cách trồng']]]];
    if (nur) out.push(['Gieo ươm cây con', 'c-tray', [p.sow, at(-1)], [[p.sow, 'Gieo hạt vào khay ươm'], [null, 'Chăm cây con trong vườn ươm ' + C.fmtN(p.t_nursery, 0) + ' ngày']]]);
    out.push([nur ? 'Trồng cây con' : 'Gieo hạt', 'c-seed', [T, T], [[T, nur ? 'Trồng cây con vào lỗ bạt, lúc chiều mát' : 'Gieo thẳng vào lỗ bạt'], [T, 'Tưới đẫm sau khi trồng']]]);
    out.push(['Chăm sóc', 'drop', [at(1), p.harvest ? C.addD(p.harvest, -1) : null], [[null, 'Tưới nước sáng sớm hoặc chiều mát, theo độ ẩm đất'], [null, 'Bón phân thúc định kỳ theo hồ sơ dinh dưỡng của cây'],
      [null, 'Thăm đồng hằng tuần, phòng trừ sâu bệnh, ưu tiên biện pháp sinh học'], [null, 'Dặm cây chết, làm cỏ rãnh, kiểm tra bạt và ống tưới']]]);
    out.push(['Thu hoạch, sơ chế, đóng gói', 'c-box', [p.harvest, p.harvest ? C.addD(p.harvest, p.t_harvest) : null], [[p.harvest, 'Thu hoạch lúc sáng sớm'], [null, 'Rửa, phân loại, đóng gói, dán tem mã lô'], [null, 'Ngừng phun thuốc đủ thời gian cách ly trước thu hoạch']]]);
    return out;
  }
  function stepsHTML(c, start) {
    const d5 = d => d ? C.dmy(d).slice(0, 5) : '';
    const rng = r => !r || !r[0] ? '' : d5(r[0]) + (r[1] && +r[1] !== +r[0] ? ' – ' + d5(r[1]) : '');
    return '<ol class="fsteps">' + farmSteps(c, start).map((g, i) => '<li><span class="fs-n">' + (i + 1) + '</span><div><h3>' + U.icon(g[1], 'ci') + esc(g[0]) + (rng(g[2]) ? '<span class="fd">' + rng(g[2]) + '</span>' : '') + '</h3><ul>' +
      g[3].map(x => '<li>' + (x[0] ? '<span class="fd">' + d5(x[0]) + '</span>' : '') + esc(x[1]) + '</li>').join('') + '</ul></div></li>').join('') + '</ol>' +
      '<p class="small pad"><span class="gd">Giả định</span> Thứ tự việc và ' + PREP + ' ngày làm đất là cách làm phổ biến, trại sửa lại cho đúng cách làm của mình.' + (U.catOf(c).id === 'trai' ? ' Cây ăn trái lâu năm nên quy trình tính theo năm, không theo ngày gieo.' : '') + '</p>';
  }
  function tabProcess(c) {
    const start = C.parseD(D.prefs.get('start', '')) || C.today();
    return sec('Các bước canh tác', 'c-rows',
      '<div class="form noprint"><label>Ngày xuống giống (gieo hạt)<input type="date" id="pStart" value="' + C.iso(start) + '"></label></div>' +
      '<div id="fs" style="margin-top:12px">' + stepsHTML(c, start) + '</div>') +
      sec('Mốc sinh trưởng theo hồ sơ cây', 'layers',
      '<div id="tl" style="margin-top:4px">' + U.Timeline(c, st.S, start) + '</div>' +
      '<p class="small pad">Các mốc ngày tự tính từ thông số trong hồ sơ; thông số có khoảng (ví dụ 21–28 ngày) lấy giá trị giữa. Chấm màu là nhãn tin cậy của từng số.</p>' +
      '<div class="btns noprint"><a class="btn sm" href="#in-' + esc(c.variety_id) + '">' + U.icon('print') + 'Bản in / PDF</a></div>') +
      sec('Lịch thời vụ', 'cal', U.Calendar(c, st.S)) + disclaimer(c);
  }
  function bindProcess() {
    const i = $('#pStart'); if (!i) return;
    i.addEventListener('change', () => { const d = C.parseD(i.value); if (!d) return; D.prefs.set('start', i.value); $('#tl').innerHTML = U.Timeline(st.crop, st.S, d); $('#fs').innerHTML = stepsHTML(st.crop, d); });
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
    return sec('Sản phẩm', 'c-box', '<div id="cShow">' + showcase(c) + '</div>') + sec('Thêm dòng đơn', 'cart', '<form class="form" id="cf" autocomplete="off">' +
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
      '<a class="tour-cta" href="#tham-quan"><span class="ti">' + U.icon('h-tour') + '</span><span><b>Book tour tham quan nông trại</b><small>Đặt lịch đến vườn, xem tiến độ sản xuất tận nơi</small></span>' + U.icon('back') + '</a>' +
      '<p class="note warn">Giỏ hàng lưu trên máy này để chạy thử. Khi có máy chủ, thay phần lưu trữ trong js/data.js bằng API đơn hàng. Năng suất, giá thành là GIẢ ĐỊNH.</p>';
  }
  /* Ảnh rau, ảnh đóng gói, quy cách và bao bì của sản phẩm đang chọn (góp ý 14/12) */
  function showcase(crop) {
    const k = U.catOf(crop), s = Products.spec(crop, k.id), P = Products.PACK_PHOTO;
    const fig = (src, alt, tag, cap, cls) => '<figure' + (cls ? ' class="' + cls + '"' : '') + '><img src="' + esc(src) + '" alt="' + esc(alt) + '" loading="lazy" onerror="this.style.visibility=\'hidden\'"><figcaption><b>' + esc(tag) + '</b>' + esc(cap) + '</figcaption></figure>';
    const all = crop.images || [], imgs = all.filter(im => im.kind !== 'pack'), packs = all.filter(im => im.kind === 'pack');
    const pics = (imgs.length ? imgs.map(im => fig(im.src, im.alt || crop.name_vi, 'Ảnh rau', im.credit || (im.author ? 'Ảnh: ' + im.author : crop.name_vi))).join('')
      : '<figure class="noimg"><span class="ph-i">' + U.icon(k.icon) + '</span><figcaption><b>Ảnh rau</b>Chưa có ảnh ' + esc(crop.name_vi) + ', trại bổ sung sau</figcaption></figure>') +
      (packs.length ? packs.map(im => fig(im.src, im.alt || crop.name_vi, 'Đóng gói', im.credit || '', 'pk')).join('') : fig(P.src, P.alt, 'Đóng gói', P.credit));
    st.showId = crop.variety_id;
    return '<div class="pshow"><div class="pshow-h"><h3>' + esc(crop.name_vi) + '</h3><span class="tg">' + esc(k.name) + '</span></div><div class="pgal" tabindex="0" aria-label="Ảnh sản phẩm, vuốt ngang">' + pics + '</div>' +
      '<ul class="rows pspec"><li><span class="k">Quy cách</span><span class="v t">' + esc(s.unit) + '</span></li><li><span class="k">Bao bì</span><span class="v t">' + esc(s.pack) + '</span></li><li><span class="k">Đóng thùng giao</span><span class="v t">' + esc(s.box) + '</span></li></ul>' +
      '<p class="small pad"><span class="gd">Giả định</span> Quy cách và bao bì là số tạm, trại xác nhận lại. Ảnh đóng gói là ảnh mẫu; mỗi lô thật có ảnh riêng trong trang theo dõi đơn.</p></div>';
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
    if (st.showId !== crop.variety_id && $('#cShow')) $('#cShow').innerHTML = showcase(crop);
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
        '<a class="otrack" href="#don-' + encodeURIComponent(o) + '">' + U.icon('c-cal', 'ci') + '<span><b>Theo dõi đơn</b><small>Mốc ngày, vị trí trồng, ảnh rau, nhật ký</small></span>' + U.icon('back') + '</a>' +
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
      const a = D.cart.all(); a.push(Object.assign(o, { customer: o.customer.trim(), created: C.iso(C.today()), id: Date.now().toString(36) })); D.cart.save(a);
      toast('Đã nhận đơn ' + o.order + '. Bấm Theo dõi đơn để xem tiến độ.'); drawCart(); updateCount();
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

  /* ---------- Sprint 1: thông tin chung, thêm hồ sơ cây ---------- */
  const INFO_LABEL = { name_vi: 'Tên tiếng Việt', name_en: 'Tên tiếng Anh', name_sci: 'Tên khoa học', family: 'Họ thực vật', group_name: 'Nhóm cây',
    variety_name: 'Tên giống', condition: 'Điều kiện trồng', commercial_value: 'Giá trị thương mại', notes: 'Ghi chú' };
  function groupOptions(cur) {
    const g = [...new Set(st.idx.crops.map(c => c.group).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'vi'));
    if (cur && !g.includes(cur)) g.unshift(cur);
    return '<option value="">Chọn nhóm…</option>' + g.map(x => '<option value="' + esc(x) + '"' + (x === cur ? ' selected' : '') + '>' + esc(x) + '</option>').join('');
  }
  function infoFields(v) {
    const inp = (k, req) => '<label>' + INFO_LABEL[k] + (req ? ' *' : '') + '<input name="' + k + '" value="' + esc(v[k] || '') + '"' + (req ? ' required' : '') + ' maxlength="200"></label>';
    return inp('name_vi', 1) + '<div class="two">' + inp('name_en') + inp('name_sci') + '</div>' +
      '<div class="two">' + inp('family') + '<label>Nhóm cây *<select name="group_name" required>' + groupOptions(v.group_name) + '</select></label></div>' +
      '<div class="two">' + inp('variety_name') + inp('condition') + '</div>' + inp('commercial_value') +
      '<label>Ghi chú<textarea name="notes" rows="3" maxlength="2000">' + esc(v.notes || '') + '</textarea></label>';
  }
  function infoForm(c) {
    const v = { name_vi: c.name_vi, name_en: c.name_en, name_sci: c.name_sci, family: c.family, group_name: c.group, variety_name: c.variety_name,
      condition: c.condition, commercial_value: c.commercial_value, notes: c.notes };
    return '<form id="iForm" class="form adm-info"><h2>Thông tin chung</h2>' + infoFields(v) +
      '<div class="btns"><button class="btn" type="submit">Lưu thông tin chung</button></div></form>';
  }
  function readInfo(form) { const o = {}; D.INFO_F.forEach(k => { const el = form.querySelector('[name=' + k + ']'); if (el) o[k] = el.value; }); return o; }
  function bindInfoForm(id, after) {
    const f = $('#iForm'); if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      try { const n = await D.saveInfo(id, readInfo(f)); toast(n ? 'Đã lưu ' + n + ' mục thông tin chung' + (D.mode === 'server' ? ' lên máy chủ.' : ' trên thiết bị.') : 'Không có thay đổi.'); if (n) await after(); else btn.disabled = false; }
      catch (err) { btn.disabled = false; toast('Chưa lưu: ' + err.message); }
    });
  }
  function renderAddCrop() {
    tabbar.hidden = true; hdr({ back: 1, search: 1 }); st.crop = null; setBrand('Thêm hồ sơ cây');
    if (!A.can('edit')) return denied('Thêm hồ sơ cây');
    view.innerHTML = '<div class="lib-h"><h1>Thêm hồ sơ cây mới</h1><p class="small" style="margin:-4px 4px 8px">Mọi thông số kỹ thuật để trạng thái "Chưa có dữ liệu". Nhập số liệu sau ở Quản trị dữ liệu, kèm nguồn.' +
      (D.mode === 'server' ? '' : ' Chưa nối máy chủ: hồ sơ lưu trên thiết bị này; nhớ Xuất JSON để giữ bản sao.') + '</p></div>' +
      '<form id="nForm" class="form"><label>Mã cây * <small>(3 chữ, gạch nối, 3 chữ; ví dụ BRA-JUN. Mã đã có thì thêm giống mới của cây đó)</small><input name="crop_id" required maxlength="7" autocapitalize="characters" pattern="[A-Za-z]{3}-[A-Za-z]{3}"></label>' +
      infoFields({}) + '<div class="btns"><button class="btn" type="submit">Thêm hồ sơ</button><a class="btn ghost" href="#quan-tri">Hủy</a></div></form>';
    const f = $('#nForm');
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      try {
        const info = readInfo(f); info.crop_id = f.querySelector('[name=crop_id]').value;
        const id = await D.addCrop(info);
        st.idx = await D.getIndex(); D.prefs.set('adminCrop', id);
        toast('Đã thêm hồ sơ ' + id + '.'); location.hash = 'c-' + id + '-tong-quan';
      } catch (err) { btn.disabled = false; toast('Chưa thêm: ' + err.message); }
    });
  }

  /* ---------- Quản trị: sửa thông số, lưu IndexedDB, xuất/nhập JSON ---------- */
  async function renderAdmin() {
    tabbar.hidden = true; hdr({ back: 1, search: 1 }); st.crop = null;
    if (!A.can('edit')) return denied('Quản trị dữ liệu');
    const SV = D.mode === 'server';
    const id = D.prefs.get('adminCrop', st.idx.crops[0].variety_id);
    const c = await D.getCrop(id), base = await D.baseCrop(id), keys = st.schema.admin_keys || [];
    const ovr = SV ? { params: {} } : ((await D.overrides.get(id)) || { params: {} });
    const stOpt = cur => Object.entries(st.schema.statuses).map(([k, v]) => '<option value="' + k + '"' + (k === cur ? ' selected' : '') + '>' + esc(v.label) + '</option>').join('');
    const nv = x => x == null ? '' : esc(x);
    view.innerHTML = '<div class="lib-h"><h1>Quản trị dữ liệu</h1><p class="small" style="margin:-4px 4px 8px">' + (SV ? 'Thay đổi lưu lên máy chủ, mọi người cùng thấy, và được ghi vào Nhật ký thay đổi (ai sửa, lúc nào, cột nào).' : 'Chưa nối máy chủ: thay đổi lưu trên thiết bị này (IndexedDB) và ghi vào Nhật ký thay đổi trên máy. Nhớ Xuất JSON để giữ bản sao.') + '</p></div>' +
      '<div class="form"><label>Chọn cây<select id="aCrop">' + st.idx.crops.map(x => '<option value="' + esc(x.variety_id) + '"' + (x.variety_id === id ? ' selected' : '') + '>' + esc(x.name_vi + ' (' + x.variety_id + ')') + '</option>').join('') + '</select></label>' +
      '<div class="btns"><a class="btn ghost" href="#them-cay">+ Thêm hồ sơ cây mới</a>' + (c.local_new && !SV ? '<button class="btn ghost" type="button" id="aDel">Xóa hồ sơ thêm trên máy này</button>' : '') + '</div></div>' +
      infoForm(c) +
      '<form id="aForm">' + keys.map(k => {
        const p = c.params[k] || { status: 'chua_co' }, edited = !!ovr.params[k];
        return '<fieldset class="adm' + (edited ? ' ed' : '') + '" data-k="' + esc(k) + '"><legend>' + esc(U.label(k)) + (edited ? ' · đã sửa' : '') + '</legend>' +
          '<div class="g4"><label>Giá trị<input inputmode="decimal" name="v" value="' + nv(p.v) + '"></label><label>Từ<input inputmode="decimal" name="lo" value="' + nv(p.lo ?? p.min) + '"></label><label>Đến<input inputmode="decimal" name="hi" value="' + nv(p.hi ?? p.max) + '"></label><label>Đơn vị<input name="unit" value="' + nv(p.unit) + '"></label></div>' +
          '<label>Chữ (nếu là mô tả)<input name="text" value="' + nv(p.text) + '"></label>' +
          '<div class="two"><label>Trạng thái<select name="status">' + stOpt(p.status) + '</select></label><label>Nguồn (mã, cách nhau dấu phẩy)<input name="src" value="' + nv((p.src || []).join(', ')) + '"></label></div>' +
          '<label>Ghi chú<input name="note" value="' + nv(p.note) + '"></label></fieldset>';
      }).join('') + '<div class="btns sticky-act"><button class="btn" type="submit">Lưu thay đổi</button>' + (SV ? '' : '<button class="btn ghost" type="button" id="aReset">Khôi phục dữ liệu gốc của cây này</button>') + '</div></form>' +
      '<section class="sec" id="xlSec"><div class="sec-h">' + U.icon('layers') + '<h2>Nhập từ Excel</h2></div>' +
      '<p class="small pad">Chọn file Master Database (.xlsx) bản mới nhất. App đọc file ngay trên máy, so với dữ liệu đang có và cho bạn xem trước. Chưa lưu gì cho tới khi bạn bấm Lưu. Không xóa dữ liệu cũ; giá trị cũ còn trong Nhật ký thay đổi.</p>' +
      '<div class="btns"><label class="btn" for="xlFile">Chọn file Excel</label><input type="file" id="xlFile" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" hidden></div><div id="xlOut"></div></section>' +
      '<section class="sec"><div class="sec-h">' + U.icon('copy') + '<h2>Xuất / nhập JSON</h2></div><div class="btns"><button class="btn" id="aExp">Xuất dữ liệu JSON</button><label class="btn ghost" for="aImp">Nhập lại file JSON</label><input type="file" id="aImp" accept="application/json,.json" hidden></div>' +
      '<p class="small pad">' + (SV ? 'File xuất gồm toàn bộ ' + st.idx.count + ' hồ sơ và giỏ hàng trên máy này. Khi đã nối máy chủ, nhập file chỉ thêm giỏ hàng; thông số sửa trực tiếp ở trên để có nhật ký.' : 'File xuất gồm toàn bộ ' + st.idx.count + ' hồ sơ (đã gộp chỉnh sửa), danh sách chỉnh sửa và giỏ hàng. Nhập lại trên máy khác để mang theo các chỉnh sửa.') + '</p></section>';
    $('#aCrop').addEventListener('change', e => { D.prefs.set('adminCrop', e.target.value); renderAdmin(); });
    bindInfoForm(id, async () => { st.idx = await D.getIndex(); renderAdmin(); });
    const del = $('#aDel'); if (del) del.addEventListener('click', async ev => {
      const b = ev.currentTarget; if (!b.dataset.ok) { b.dataset.ok = 1; b.textContent = 'Chạm lần nữa để xóa ' + c.name_vi; return; }
      try { await D.removeLocalCrop(id); } catch (err) { toast(err.message); return; }
      st.idx = await D.getIndex(); D.prefs.set('adminCrop', st.idx.crops[0].variety_id); toast('Đã xóa hồ sơ ' + id + '.'); renderAdmin();
    });
    const num = x => { x = String(x).trim().replace(/\s/g, ''); if (!x) return undefined; x = x.replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.'); const n = Number(x); return isFinite(n) ? n : undefined; };
    $('#aForm').addEventListener('submit', async e => {
      e.preventDefault();
      const out = {}, old = {}, today = C.iso(C.today());
      let changed = 0, bad = [];
      view.querySelectorAll('fieldset.adm').forEach(fs => {
        const k = fs.dataset.k, g = n => fs.querySelector('[name=' + n + ']').value;
        const rec = { status: g('status'), src: g('src').split(',').map(x => x.trim()).filter(Boolean), updated: today };
        ['v', 'lo', 'hi'].forEach(n => { const raw = g(n); const x = num(raw); if (raw.trim() && x === undefined) bad.push(U.label(k)); if (x !== undefined) rec[n] = x; });
        if (g('unit').trim()) rec.unit = g('unit').trim(); if (g('text').trim()) rec.text = g('text').trim(); if (g('note').trim()) rec.note = g('note').trim();
        const hasVal = rec.v !== undefined || rec.lo !== undefined || rec.hi !== undefined || rec.text;
        if (!hasVal) rec.status = 'chua_co';
        else if (rec.status === 'chua_co') rec.status = 'gia_dinh';
        const cur = c.params[k] || { status: 'chua_co' }, strip = o => JSON.stringify({ v: o.v, lo: o.lo ?? o.min, hi: o.hi ?? o.max, unit: o.unit || undefined, text: o.text || undefined, status: o.status, src: (o.src || []).join(','), note: o.note || undefined });
        if (rec.lo !== undefined && rec.hi !== undefined && rec.lo > rec.hi) bad.push(U.label(k) + ' (Từ lớn hơn Đến)');
        if (rec.status === 'da_xac_minh' && !rec.src.length) bad.push(U.label(k) + ' (Đã xác minh cần mã nguồn)');
        if (strip(rec) !== strip(cur)) { if (!SV) rec.local_edit = today; out[k] = rec; old[k] = cur; changed++; }
      });
      if (bad.length) { toast('Chưa lưu. Kiểm tra: ' + bad.join(', ')); return; }
      if (!changed) { toast('Không có thay đổi.'); return; }
      const btn = e.submitter || $('#aForm [type=submit]'); if (btn) btn.disabled = true;
      try { await D.saveParams(id, out, old); }
      catch (err) { if (btn) btn.disabled = false; toast('Chưa lưu: ' + err.message); return; }
      st.idx = await D.getIndex();
      toast('Đã lưu ' + changed + ' thông số' + (SV ? ' lên máy chủ.' : ' trên thiết bị.')); renderAdmin();
    });
    if (!SV) $('#aReset').addEventListener('click', async ev => {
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
    bindExcel();
    $('#aImp').addEventListener('change', async e => {
      const f = e.target.files[0]; if (!f) return;
      try { const n = await D.importAll(JSON.parse(await f.text())); const k = D._cartImported || 0; D._cartImported = 0; const fk = D._farmImported || 0; D._farmImported = 0; toast((n ? 'Đã nhập chỉnh sửa cho ' + n + ' hồ sơ.' : 'Không có thông số nào khác dữ liệu gốc.') + (k ? ' Thêm ' + k + ' dòng giỏ hàng.' : '') + (fk ? ' Sổ trại: ' + fk + ' bản ghi.' : '')); renderAdmin(); }
      catch (err) { toast('Không nhập được: ' + err.message); }
    });
  }

  /* ---------- Nhập từ Excel (Master Database) ---------- */
  function bindExcel() {
    const inp = $('#xlFile'), out = $('#xlOut'); if (!inp || !window.ExcelImport) return;
    const X = window.ExcelImport, T = { new_crop: 'Cây mới', info: 'Thông tin chung', param: 'Thông số', source: 'Nguồn tài liệu' };
    const FL = { name_vi: 'Tên tiếng Việt', name_en: 'Tên tiếng Anh', name_sci: 'Tên khoa học', family: 'Họ thực vật', group_name: 'Nhóm cây' };
    const pv = p => { if (!p || p.status === 'chua_co') return 'chưa có'; const n = x => C.fmtN(x, x % 1 ? 2 : 0); const a = []; if (p.v != null) a.push(n(p.v)); if (p.lo != null) a.push(n(p.lo) + '–' + n(p.hi)); if (p.min != null || p.max != null) a.push('ngưỡng ' + (p.min != null ? n(p.min) : '?') + '–' + (p.max != null ? n(p.max) : '?')); if (!a.length && p.text) a.push(p.text); return a.join(', ') + (p.unit ? ' ' + p.unit : '') + ' · ' + ((st.schema.statuses[p.status] || {}).label || p.status) + ((p.src || []).length ? ' · ' + p.src.join(', ') : ''); };
    const line = it => it.type === 'new_crop' ? esc(it.info.name_vi) + ' · ' + esc(it.vid) + ' · ' + esc(it.info.group_name)
      : it.type === 'info' ? esc(it.label) + ' · ' + esc(FL[it.field]) + ': <s>' + esc(it.old || 'trống') + '</s> → ' + esc(it.val)
      : it.type === 'param' ? esc(it.label) + ' · ' + esc(U.label(it.key)) + ': <s>' + esc(pv(it.old)) + '</s> → ' + esc(pv(it.val))
      : esc(it.code) + ': ' + (it.old ? '<s>' + esc(it.old.title) + '</s> → ' : '<b>mới</b> ') + esc(it.val.title) + (it.val.url ? ' <span class="small">(' + esc(it.val.url) + ')</span>' : '');
    inp.addEventListener('change', async () => {
      const f = inp.files[0]; inp.value = ''; if (!f) return;
      out.innerHTML = '<p class="loading">Đang đọc ' + esc(f.name) + '…</p>';
      let p; try { p = await X.plan(await X.readXlsx(await f.arrayBuffer()), f.name); } catch (e) { out.innerHTML = '<p class="note warn">Không đọc được file: ' + esc(e.message) + '</p>'; return; }
      const sk = p.skipped, groups = ['new_crop', 'info', 'param', 'source'];
      out.innerHTML = '<div class="note"><b>' + esc(f.name) + '</b>' + (p.version ? ' · bản ' + esc(p.version) : '') + '<br>' +
        (p.items.length ? groups.filter(g => p.counts[g]).map(g => T[g] + ': ' + p.counts[g]).join(' · ') : 'Không có gì khác dữ liệu đang có.') +
        (sk.unmapped || sk.noValue || sk.badId.length || sk.noCrop.length ? '<br><span class="small">Không tự nạp: ' + [sk.unmapped ? sk.unmapped + ' dòng thông số chưa có ô tương ứng trong app (vẫn giữ trong file)' : '', sk.noValue ? sk.noValue + ' dòng cần nghiên cứu, cần đo (không ghi đè số đang có)' : '', sk.badId.length ? sk.badId.length + ' cây có mã chưa đúng dạng AAA-AAA-000 (' + esc(sk.badId.slice(0, 4).join(', ')) + (sk.badId.length > 4 ? '…' : '') + '), thêm tay ở Thêm hồ sơ cây mới' : '', sk.noCrop.length ? 'thông số của mã chưa có trong thư viện: ' + esc(sk.noCrop.join(', ')) : ''].filter(Boolean).join('; ') + '.</span>' : '') + '</div>' +
        (p.items.length ? '<form id="xlForm">' + groups.filter(g => p.counts[g]).map(g => '<fieldset class="adm"><legend>' + T[g] + ' (' + p.counts[g] + ')' + (g === 'info' ? ' · ô chưa chọn sẵn là app đang có chữ khác, bạn tự quyết' : '') + '</legend>' +
          p.items.filter(it => it.type === g).map(it => '<label class="chk xl"><input type="checkbox" name="xl" value="' + it.n + '"' + (it.on ? ' checked' : '') + '> <span>' + line(it) + '</span></label>').join('') + '</fieldset>').join('') +
          '<div class="btns sticky-act"><button class="btn" type="submit">Lưu các mục đã chọn' + (D.mode === 'server' ? ' lên máy chủ' : '') + '</button><button class="btn ghost" type="button" id="xlCancel">Hủy</button></div></form>' : '');
      const fm = $('#xlForm'); if (!fm) return;
      $('#xlCancel').addEventListener('click', () => { out.innerHTML = ''; });
      fm.addEventListener('submit', async e => {
        e.preventDefault();
        const chosen = new Set([...fm.querySelectorAll('[name=xl]')].filter(x => x.checked).map(x => +x.value));
        if (!chosen.size) { toast('Chưa chọn mục nào.'); return; }
        const b = fm.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Đang lưu ' + chosen.size + ' mục…';
        let r; try { r = await X.apply(p, chosen); } catch (err) { b.disabled = false; toast('Chưa lưu được: ' + err.message); return; }
        st.idx = await D.getIndex(); st.src = await D.getSources();
        toast('Đã lưu ' + r.done + ' mục từ Excel' + (r.errors.length ? ', ' + r.errors.length + ' mục lỗi' : '') + '.');
        out.innerHTML = '<p class="note">Đã lưu ' + r.done + ' mục từ ' + esc(p.file) + '.' + (r.errors.length ? '</p><p class="note warn">Chưa lưu được: ' + r.errors.map(esc).join('; ') : '') + '</p>';
      });
    });
  }

  /* ---------- Tài khoản, người dùng, nhật ký (0.2.0) ---------- */
  function modeLine() {
    if (D.configured && A.isGuest()) return 'Dữ liệu công khai, chưa đăng nhập';
    if (st.idx && st.idx.from === 'fallback') return 'Chưa tải được dữ liệu máy chủ, đang xem dữ liệu gốc';
    if (D.mode !== 'server') return 'Dữ liệu trên máy này, chưa nối máy chủ';
    const t = st.idx && st.idx.generated ? new Date(st.idx.generated) : null, when = t && !isNaN(t) ? t.toLocaleString('vi-VN', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' }) : '';
    return st.idx && st.idx.from === 'cache' ? 'Đang offline, dữ liệu lưu lúc ' + when : 'Máy chủ, cập nhật ' + when;
  }
  function adminLinks() {
    const l = [];
    if (A.can('edit')) l.push('<a class="btn ghost" href="#quan-tri">' + U.icon('layers') + 'Quản trị dữ liệu</a>');
    if (A.can('audit')) l.push('<a class="btn ghost" href="#nhat-ky">' + U.icon('copy') + 'Nhật ký thay đổi</a>');
    if (A.can('users')) l.push('<a class="btn ghost" href="#nguoi-dung">' + U.icon('user') + 'Người dùng</a>');
    return l.length ? '<div class="btns" style="margin-top:14px">' + l.join('') + '</div>' : '';
  }
  function pageTop() { tabbar.hidden = true; hdr({ back: 1, search: 1 }); st.crop = null; }
  function denied(what) { pageTop(); view.innerHTML = '<p class="empty">Vai trò ' + esc(A.ROLES[(A.me() || {}).profile ? A.me().profile.role : ''] || '') + ' chưa mở được trang ' + esc(what) + '. <a href="#thu-vien">Về thư viện</a></p>'; }
  function renderLogin(msg) {
    tabbar.hidden = true; $('#btnFav').hidden = true; $('#btnBack').style.visibility = 'hidden'; $('#btnHome').hidden = true; $('#btnSearch').hidden = true; $('#btnMe').hidden = true;
    view.innerHTML = '<div class="login"><svg class="logo-lg"><use href="#i-logo"/></svg><h1>Đăng nhập</h1><p class="small">Tài khoản nội bộ của trại. Chưa có tài khoản thì nhờ chủ trại tạo.</p>' +
      '<form id="lf" class="form" novalidate><label>Email<input name="email" type="email" autocomplete="username" required></label>' +
      '<label>Mật khẩu<input name="password" type="password" autocomplete="current-password" required></label>' +
      '<p class="err" id="lerr" role="alert">' + esc(msg || '') + '</p><button class="btn" type="submit">Đăng nhập</button>' +
      (A.me() ? '<a class="btn ghost" href="#trang-chinh">Quay lại, xem không cần đăng nhập</a>' : '') + '</form></div>';
    $('#lf').addEventListener('submit', async e => {
      e.preventDefault();
      const f = e.currentTarget, email = f.querySelector('[name=email]').value.trim(), pw = f.querySelector('[name=password]').value, b = f.querySelector('button');
      if (!email || !pw) { $('#lerr').textContent = 'Nhập email và mật khẩu.'; return; }
      b.disabled = true; b.textContent = 'Đang đăng nhập…';
      try { await A.signIn(email, pw); await loadAll(); $('#btnMe').hidden = false; location.hash = 'thu-vien'; route(); }
      catch (err) { b.disabled = false; b.textContent = 'Đăng nhập'; $('#lerr').textContent = err.message; }
    });
  }
  function openAccount() {
    const me = A.me(); if (!me) return;
    if (D.configured && A.isGuest()) {
      openSheet('Tài khoản', '<div class="acct"><p class="pad"><b>Bạn đang xem với tư cách khách</b><br><span class="small">Xem thư viện cây, giỏ hàng và đặt tham quan không cần tài khoản. Người của trại đăng nhập để sửa dữ liệu và ghi sổ trại.</span></p>' +
        '<div class="btns pad"><a class="btn" href="#dang-nhap">' + U.icon('user') + 'Đăng nhập</a><a class="btn ghost" href="#van-hanh">' + U.icon('map') + 'Bản đồ nông trại</a><a class="btn ghost" href="#gioi-thieu">' + U.icon('info') + 'About us</a></div></div>');
      $('#sheetBody').querySelectorAll('a').forEach(a => a.addEventListener('click', closeSheet));
      return;
    }
    const SV = D.mode === 'server', r = me.profile.role;
    const roleSel = SV ? '' : '<label class="pad" style="display:grid;gap:4px">Xem giao diện như vai trò<select id="mRole">' + Object.entries(A.ROLES).map(([k, v]) => '<option value="' + k + '"' + (k === r ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select></label>' +
      '<p class="small pad">Chưa nối máy chủ nên chưa có đăng nhập. Đổi vai trò ở đây chỉ để thử xem mỗi người sẽ thấy gì.</p>';
    openSheet('Tài khoản', '<div class="acct"><p class="pad"><b>' + esc(me.profile.full_name || me.user.email || 'Tài khoản') + '</b><br><span class="small">' + esc(me.user.email || '') + (me.user.email ? ' · ' : '') + 'Vai trò: ' + esc(A.ROLES[r] || r) + '</span><br><span class="small">' + esc(modeLine()) + '</span></p>' +
      '<div class="btns pad"><a class="btn ghost" href="#van-hanh">' + U.icon('map') + 'Bản đồ nông trại</a><a class="btn ghost" href="#gioi-thieu">' + U.icon('info') + 'About us</a></div>' +
      roleSel + '<div class="btns pad">' + adminLinks().replace(/^<div class="btns" style="margin-top:14px">|<\/div>$/g, '') +
      (SV ? '<button class="btn ghost" id="mOut">Đăng xuất</button>' : '') + '</div></div>');
    const s = $('#mRole'); if (s) s.addEventListener('change', () => { A.setLocalRole(s.value); closeSheet(); toast('Đang xem như: ' + A.ROLES[s.value]); route(); });
    const o = $('#mOut'); if (o) o.addEventListener('click', async () => { o.disabled = true; await A.signOut(); Object.assign(st, { idx: null, crop: null }); closeSheet(); await loadAll(); toast('Đã đăng xuất.'); location.hash = 'trang-chinh'; route(); });
    $('#sheetBody').querySelectorAll('a').forEach(a => a.addEventListener('click', closeSheet));
  }
  async function renderUsers() {
    pageTop(); if (!A.can('users')) return denied('Người dùng');
    view.innerHTML = '<p class="loading">Đang tải…</p>';
    let rows; try { rows = await D.admin.users(); } catch (e) { view.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; return; }
    const SV = D.mode === 'server', meId = A.me().user.id;
    view.innerHTML = '<div class="lib-h"><h1>Người dùng</h1><p class="small" style="margin:-4px 4px 8px">' +
      (SV ? 'Tạo tài khoản mới ở Supabase › Authentication › Users › Add user. Người mới mặc định chỉ xem; chọn vai trò ở đây. Tắt "Hoạt động" để khoá tài khoản.' : 'Chưa nối máy chủ: đây là danh sách VÍ DỤ để xem trước. Khi nối Supabase, chủ trại tạo tài khoản và chọn vai trò ở đây.') + '</p></div>' +
      '<section class="sec"><table class="tbl"><thead><tr><th>Tên</th><th>Vai trò</th><th>Hoạt động</th></tr></thead><tbody>' +
      rows.map(u => '<tr data-id="' + esc(u.id) + '"><td>' + esc(u.full_name || '(chưa đặt tên)') + (u.id === meId ? ' <span class="small">(bạn)</span>' : '') + '</td><td><select aria-label="Vai trò"' + (SV ? '' : ' disabled') + '>' +
        Object.entries(A.ROLES).map(([k, v]) => '<option value="' + k + '"' + (k === u.role ? ' selected' : '') + '>' + esc(v) + '</option>').join('') + '</select></td><td><input type="checkbox" aria-label="Đang hoạt động"' + (u.active ? ' checked' : '') + (SV ? '' : ' disabled') + '></td></tr>').join('') +
      '</tbody></table></section>' +
      '<section class="sec"><div class="sec-h">' + U.icon('info') + '<h2>Mỗi vai trò làm được gì</h2></div><ul class="small pad">' +
      '<li><b>Chủ trại:</b> mọi việc, kể cả cấp quyền và xem chi phí cố định.</li><li><b>Quản lý:</b> sửa thư viện cây, xem nhật ký thay đổi.</li>' +
      '<li><b>Nhân viên:</b> xem thư viện; ghi nhật ký vườn ở sprint sau.</li><li><b>Chỉ xem:</b> chỉ xem thư viện.</li></ul></section>';
    if (!SV) return;
    view.querySelectorAll('tr[data-id]').forEach(tr => {
      const id = tr.dataset.id, save = async f => { try { await D.admin.setUser(id, f); toast('Đã lưu.'); } catch (e) { toast(e.message); renderUsers(); } };
      tr.querySelector('select').addEventListener('change', e => save({ role: e.target.value }));
      tr.querySelector('input').addEventListener('change', e => save({ active: e.target.checked }));
    });
  }
  async function renderAudit() {
    pageTop(); if (!A.can('audit')) return denied('Nhật ký thay đổi');
    view.innerHTML = '<p class="loading">Đang tải…</p>';
    let rows; try { rows = await D.admin.audit(200); } catch (e) { view.innerHTML = '<p class="empty">' + esc(e.message) + '</p>'; return; }
    const SV = D.mode === 'server', opT = { INSERT: 'Thêm', UPDATE: 'Sửa', DELETE: 'Xóa', IMPORT: 'Nhập' };
    const nameOf = vid => { const c = st.idx.crops.find(x => x.variety_id === vid); return c ? c.name_vi : vid; };
    const what = r => { const k = r.row_key || {}; if (r.table_name === 'farm_logs') { const x = r.new_row && r.new_row.kind ? r.new_row : r.old_row || {}; return 'Sổ trại · ' + esc(r.op === 'IMPORT' ? 'nhập file' : (D.farm.KIND[x.kind] || '') + (x.variety_id ? ' · ' + nameOf(x.variety_id) : '') + (x.date ? ' · ' + fdate(x.date) : '')); } return k.variety_id ? esc(nameOf(k.variety_id)) + (k.param_key ? ' · ' + esc(U.label(k.param_key)) : '') : esc(Object.values(k).join(' · ')); };
    const val = p => { if (!p) return ''; const s = C.show(Object.assign({}, p, p.min_v != null ? { min: p.min_v } : {}, p.max_v != null ? { max: p.max_v } : {}, p.text_v ? { text: p.text_v } : {})); return s ? s.main + (s.unit ? ' ' + s.unit : '') : 'Chưa có'; };
    view.innerHTML = '<div class="lib-h"><h1>Nhật ký thay đổi</h1><p class="small" style="margin:-4px 4px 8px">' +
      (SV ? '200 thay đổi gần nhất trên máy chủ. Không ai sửa hay xóa được nhật ký này.' : 'Các lần sửa thông số trên máy này. Khi nối máy chủ, nhật ký ghi trên máy chủ và ghi tên người sửa.') + '</p></div>' +
      (rows.length ? '<div class="list">' + rows.map(r => '<div class="item audit"><div><h3>' + what(r) + '</h3><p class="small">' + esc(opT[r.op] || r.op) + ' · ' + esc(new Date(r.at).toLocaleString('vi-VN')) + ' · ' + esc(r.actor_name || '') + '</p>' +
        (r.table_name !== 'farm_logs' && (r.old_row || r.new_row) ? '<p class="small">' + (r.old_row ? esc(val(r.old_row)) + ' → ' : '') + esc(val(r.new_row)) + '</p>' : '') +
        ((r.changed || []).length ? '<p class="small">Cột đổi: ' + esc(r.changed.join(', ')) + '</p>' : '') + '</div></div>').join('') + '</div>'
        : '<p class="empty">Chưa có thay đổi nào.</p>');
  }

  /* ---------- Trang bìa: chọn cây cho một tab ---------- */
  function miniThumb(c) {
    const ini = (c.name_vi || '?').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    return c.thumb ? '<img class="th" src="' + esc(c.thumb) + '" alt="" loading="lazy" width="44" height="44">' : '<span class="th" aria-hidden="true">' + esc(ini) + '</span>';
  }
  function renderPick(tab) {
    const t = tabsOn().find(x => x[0] === tab && x[0] !== 'gio-hang');
    if (!t) { location.hash = 'thu-vien'; return; }
    hdr({ back: 1, search: 1 }); st.crop = null; renderHomeTabbar(tab); setBrand(TAB_SUB[tab] || true);
    view.innerHTML = '<div class="pg-h">' + U.icon(t[2]) + '<h1>Chọn cây để xem ' + esc(t[1]) + '</h1></div>' +
      '<section class="sec"><div class="pick">' + st.idx.crops.map(c => '<a href="#c-' + esc(c.variety_id) + '-' + t[0] + '">' + miniThumb(c) + '<span>' + esc(c.name_vi) + '<br><span class="small">' + esc(c.condition || '') + '</span></span></a>').join('') + '</div></section>';
    window.scrollTo(0, 0);
  }

  /* ---------- Sơ đồ khu rau mẫu và luồng vận hành (GIẢ ĐỊNH, chạy trên máy) ----------
     Bố trí theo bản đề xuất 14/12: khu rau 25 × 200 m; hai đường dọc 1 m; Khu P 14 m ở đầu;
     4 đường ngang 2,5 m; 4 khu A–D, mỗi khu 44 m; mỗi khu 4 lô × 7 hàng; hàng (luống) 1 × 23 m, bước 1,4 m. */
  const FARM = (() => {
    const BED_LEN = 23, PITCH = 1.4, ROWS = 7, LOS = 4, EDGE = 0.6, LGAP = 1.2, ZLEN = 44, XP = 2.5, PLEN = 14;
    const zones = [], beds = []; let x = PLEN;
    ['A', 'B', 'C', 'D'].forEach(z => {
      x += XP; const z0 = x, zo = { code: z, x0: z0, x1: z0 + ZLEN, los: [] }; zones.push(zo);
      for (let l = 0; l < LOS; l++) {
        const lo = z + String(l + 1).padStart(2, '0'), lx = z0 + EDGE + l * (ROWS * PITCH + LGAP);
        zo.los.push({ code: lo, x0: lx, x1: lx + (ROWS - 1) * PITCH + 1 });
        for (let r = 1; r <= ROWS; r++) beds.push({ zone: z, lo, r, code: lo + '-R' + String(r).padStart(2, '0'), x0: lx + (r - 1) * PITCH });
      }
      x = z0 + ZLEN;
    });
    return { BED_LEN, PLEN, ZLEN, XP, zones, beds, PREP: 7, area: beds.length * BED_LEN };
  })();
  const PAL = ['#e53935', '#1e88e5', '#f9a825', '#8e24aa', '#00897b', '#6d4c41', '#d81b60', '#3949ab'];
  const OPS_DEFAULT = [{ v: 'LET-LOL-001', kg: 100 }, { v: 'BRA-PAK-001', kg: 50 }, { v: 'BRA-CNG-001', kg: 30 }, { v: 'LET-ROM-001', kg: 60 }];
  const F1 = v => C.fmtN(v, 1), D5 = d => C.dmy(d).slice(0, 5);
  function defaultDeliver() { const d = C.addD(C.today(), 91); return C.addD(d, (4 - d.getDay() + 7) % 7); }
  function opsRows() { const r = D.prefs.get('opsOrders', null); return Array.isArray(r) ? r : OPS_DEFAULT.map(x => Object.assign({}, x)); }
  // Xếp diện tích vào hàng theo zig-zag: hàng lẻ từ đầu đến cuối, hàng chẵn từ cuối về đầu; phần còn lại của hàng dành cho đơn sau.
  function allocate(groups) {
    let bi = 0, used = 0; const segs = [];
    for (const g of groups) {
      let need = g.area || 0; g.segs = [];
      while (need > 1e-6 && bi < FARM.beds.length) {
        const b = FARM.beds[bi], take = Math.min(FARM.BED_LEN - used, need);
        const from = b.r % 2 ? used : FARM.BED_LEN - used - take, s = { g, bed: b, from, to: from + take };
        segs.push(s); g.segs.push(s); used += take; need -= take;
        if (FARM.BED_LEN - used < 1e-6) { bi++; used = 0; }
      }
      g.short = need > 1e-6 ? need : 0;
    }
    return segs;
  }
  async function opsPlan() {
    const deliver = C.parseD(D.prefs.get('opsDeliver', '')) || defaultDeliver(), groups = [];
    for (const [i, o] of opsRows().entries()) {
      if (!o.v || !(+o.kg > 0)) continue;
      let crop; try { crop = await D.getCrop(o.v); } catch (e) { continue; }
      const base = { kg: +o.kg, sow: C.iso(C.today()), harvest_days: '', transport_days: '', ship: 0 };
      const p0 = C.plan(crop, st.S, base), g = { i, crop, kg: +o.kg, color: PAL[i % PAL.length] };
      if (p0.t_total != null) {
        g.p = C.plan(crop, st.S, Object.assign({}, base, { sow: C.iso(C.addD(deliver, -p0.t_total)) }));
        g.prep = C.addD(g.p.plant, -FARM.PREP);
        g.late = g.prep < C.today() || g.p.sow < C.today();
        g.earliest = C.addD(C.today(), p0.t_total + Math.max(0, FARM.PREP - p0.t_nursery));
      } else g.p = p0;
      g.area = g.p.area;
      groups.push(g);
    }
    return { deliver, groups, segs: allocate(groups.filter(g => g.area)) };
  }
  function mapOverview(R, zsel) {
    const lab = (x, y, t, fs) => '<text x="' + x + '" y="' + y + '" font-size="' + fs + '" font-weight="700" text-anchor="middle" paint-order="stroke" stroke="#fff" stroke-width="1.6">' + t + '</text>';
    let h = '<svg class="map" viewBox="0 0 200 25" role="img" aria-label="Sơ đồ tổng khu rau 25 × 200 m"><rect width="200" height="25" fill="#e6dccf"/>' +
      '<rect x="0" y="1" width="' + FARM.PLEN + '" height="23" fill="#b0bec5"/>' + lab(FARM.PLEN / 2, 15.5, 'P', 8);
    FARM.zones.forEach(z => { h += '<rect class="z" data-z="' + z.code + '" x="' + z.x0 + '" y="1" width="' + FARM.ZLEN + '" height="23" fill="#f1f8e9"' + (z.code === zsel ? ' stroke="#e65100" stroke-width="1.2"' : '') + '/>'; });
    FARM.beds.forEach(b => { h += '<rect x="' + b.x0.toFixed(2) + '" y="1" width="1" height="23" fill="#c5e1a5" pointer-events="none"/>'; });
    R.segs.forEach(s => { h += '<rect x="' + s.bed.x0.toFixed(2) + '" y="' + (1 + s.from).toFixed(2) + '" width="1" height="' + (s.to - s.from).toFixed(2) + '" fill="' + s.g.color + '" pointer-events="none"/>'; });
    FARM.zones.forEach(z => { h += '<g pointer-events="none">' + lab((z.x0 + z.x1) / 2, 15.5, z.code, 9) + '</g>'; });
    return h + '</svg>';
  }
  function mapZone(R, zc) {
    const z = FARM.zones.find(x => x.code === zc), Y = v => (v - z.x0).toFixed(2);
    let h = '<svg class="map" viewBox="-0.3 -1.8 25.6 46.4" role="img" aria-label="Sơ đồ khu ' + zc + ': 4 lô, 28 hàng">' +
      '<rect x="0" y="0" width="25" height="44" fill="#e6dccf"/><rect x="1" y="0" width="23" height="44" fill="#f1f8e9"/>' +
      '<text x="1" y="-0.6" font-size=".95" font-weight="700">Đầu hàng</text><text x="24" y="-0.6" font-size=".95" font-weight="700" text-anchor="end">Cuối hàng</text>';
    FARM.beds.filter(b => b.zone === zc).forEach(b => {
      h += '<rect x="1" y="' + Y(b.x0) + '" width="23" height="1" fill="#c5e1a5"/>' +
        '<text x=".5" y="' + (b.x0 - z.x0 + .78).toFixed(2) + '" font-size=".8" text-anchor="middle" fill="#33691e">' + (b.r % 2 ? '→' : '←') + '</text>';
    });
    R.segs.filter(s => s.bed.zone === zc).forEach(s => {
      const y = s.bed.x0 - z.x0, w = s.to - s.from;
      h += '<rect x="' + (1 + s.from).toFixed(2) + '" y="' + y.toFixed(2) + '" width="' + w.toFixed(2) + '" height="1" fill="' + s.g.color + '"><title>' + esc(s.bed.code + ' · ' + s.g.crop.name_vi + ' · ' + F1(s.from) + '–' + F1(s.to) + ' m') + '</title></rect>' +
        (w >= 8 ? '<text x="' + (1 + s.from + w / 2).toFixed(2) + '" y="' + (y + .76).toFixed(2) + '" font-size=".72" text-anchor="middle" style="fill:#fff">' + esc(s.g.crop.name_vi.length > 18 ? s.g.crop.name_vi.slice(0, 17) + '…' : s.g.crop.name_vi) + '</text>' : '');
    });
    FARM.beds.filter(b => b.zone === zc).forEach(b => { h += '<text x="1.25" y="' + (b.x0 - z.x0 + .76).toFixed(2) + '" font-size=".62" fill="#1b5e20" opacity=".85">R' + b.r + '</text>'; });
    z.los.forEach(l => { const cy = ((l.x0 + l.x1) / 2 - z.x0).toFixed(2); h += '<text transform="translate(24.22 ' + cy + ') rotate(90)" font-size=".8" font-weight="700" text-anchor="middle" fill="#4e342e">Lô ' + l.code + '</text>'; });
    return h + '</svg>';
  }
  async function renderOps() {
    hdr({ back: 1, search: 1 }); st.crop = null; renderHomeTabbar(''); setBrand('Bản đồ nông trại'); document.title = 'Bản đồ nông trại – HUESA SMART FARM';
    const rows = opsRows(), dv = C.parseD(D.prefs.get('opsDeliver', '')) || defaultDeliver();
    const opt = cur => st.idx.crops.map(c => '<option value="' + esc(c.variety_id) + '"' + (c.variety_id === cur ? ' selected' : '') + '>' + esc(c.name_vi + ' – ' + (c.condition || '')) + '</option>').join('');
    view.innerHTML = '<div class="pg-h">' + U.icon('c-map') + '<h1>Bản đồ nông trại: sơ đồ trồng và vận hành</h1></div>' +
      '<p class="note warn">Bố trí, mã khu và số liệu là <b>GIẢ ĐỊNH</b> để chạy thử quy trình. Hướng dốc, đầu hàng, thiết bị tưới bổ sung sau. Dữ liệu chỉ lưu trên máy này.</p>' +
      sec('1. Nhận đơn tuần', 'c-cal', '<form class="form" id="of" autocomplete="off"><label>Ngày giao (mặc định Thứ Năm)<input type="date" name="deliver" value="' + C.iso(dv) + '"></label>' +
        rows.map((r, i) => '<div class="ops-line" data-i="' + i + '"><label>Cây<select name="v">' + opt(r.v) + '</select></label><label>Kg<input name="kg" type="number" inputmode="decimal" min="0" step="1" value="' + esc(r.kg) + '"></label><button type="button" class="ib" data-del aria-label="Xóa dòng">' + U.icon('trash') + '</button></div>').join('') +
        '<div class="btns" style="padding:0"><button type="button" class="btn sm ghost" id="oAdd">+ Thêm dòng</button><button type="button" class="btn sm ghost" id="oCart">' + U.icon('cart') + 'Lấy từ giỏ hàng</button><button type="button" class="btn sm ghost" id="oReset">Đơn ví dụ</button></div></form>') +
      '<div id="oOut"><p class="loading">Đang tính…</p></div>';
    const save = () => {
      const f = $('#of');
      D.prefs.set('opsDeliver', f.querySelector('[name=deliver]').value);
      D.prefs.set('opsOrders', [...f.querySelectorAll('.ops-line')].map(l => ({ v: l.querySelector('select').value, kg: +l.querySelector('input').value || 0 })));
    };
    const f = $('#of');
    f.addEventListener('change', () => { save(); drawOps(); });
    f.addEventListener('input', e => { if (e.target.name === 'kg') { save(); clearTimeout(f._t); f._t = setTimeout(drawOps, 250); } });
    f.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', () => { b.closest('.ops-line').remove(); save(); renderOps(); }));
    $('#oAdd').addEventListener('click', () => { save(); D.prefs.set('opsOrders', opsRows().concat([{ v: st.idx.crops[0].variety_id, kg: 20 }])); renderOps(); });
    $('#oReset').addEventListener('click', () => { D.prefs.set('opsOrders', null); D.prefs.set('opsDeliver', ''); renderOps(); });
    $('#oCart').addEventListener('click', () => {
      const lines = D.cart.all(); if (!lines.length) { toast('Giỏ hàng đang trống.'); return; }
      D.prefs.set('opsOrders', lines.map(l => ({ v: l.variety, kg: +l.kg || 0 }))); toast('Đã lấy ' + lines.length + ' dòng từ giỏ hàng.'); renderOps();
    });
    await drawOps();
    if (location.hash === '#van-hanh') window.scrollTo(0, 0);
  }
  async function drawOps() {
    const box = $('#oOut'); if (!box) return;
    const R = await opsPlan(), G = R.groups;
    if (!G.length) { box.innerHTML = '<p class="empty">Chưa có dòng đơn nào có số kg.</p>'; return; }
    const zones = [...new Set(R.segs.map(s => s.bed.zone))];
    if (!st.opsZone || !FARM.zones.some(z => z.code === st.opsZone)) st.opsZone = zones[0] || 'A';
    const sw = g => '<i class="dot-c" style="background:' + g.color + '"></i>';
    const tot = G.reduce((a, g) => a + (g.area || 0), 0), nb = new Set(R.segs.map(s => s.bed.code)).size;
    // 2. Diện tích
    const t2 = '<div class="scroll"><table class="t"><thead><tr><th>Cây</th><th class="r">Kg</th><th class="r">m² luống</th><th class="r">Số cây</th><th class="r">Hạt</th></tr></thead><tbody>' +
      G.map(g => '<tr><td>' + sw(g) + esc(g.crop.name_vi) + '</td><td class="r">' + C.fmtN(g.kg, 0) + '</td>' +
        (g.area ? '<td class="r">' + F1(g.area) + '</td><td class="r">' + (g.p.plants != null ? C.fmtN(g.p.plants, 0) : '–') + '</td><td class="r">' + (g.p.seed_g != null ? C.fmtN(g.p.seed_g, 1) + ' g' : '–') + '</td>' : '<td class="r" colspan="3"><span class="nodata">Thiếu năng suất, không tính được</span></td>') + '</tr>').join('') +
      '</tbody><tfoot><tr><td>Cộng</td><td></td><td class="r">' + F1(tot) + '</td><td></td><td></td></tr></tfoot></table></div>' +
      '<p class="small pad">m² = kg ÷ (năng suất × tỷ lệ đạt chuẩn) × (1 + dự phòng ' + C.pct(st.S.reserve) + '). Mỗi hàng 1 × 23 m = 23 m². Năng suất, mật độ trong hồ sơ cây đều là giả định.</p>';
    // 3. Sơ đồ
    const segList = G.filter(g => g.segs && g.segs.length).map(g => '<li><span class="k">' + sw(g) + esc(g.crop.name_vi) + ' · ' + F1(g.area) + ' m²</span><span class="n">' +
      g.segs.map(s => esc(s.bed.code) + ' @ ' + F1(s.from) + '–' + F1(s.to) + ' m').join(' · ') + (g.short ? ' · <b style="color:var(--red)">thiếu ' + F1(g.short) + ' m²</b>' : '') + '</span></li>').join('');
    const t3 = '<div class="pad">' + mapOverview(R, st.opsZone) + '<p class="small" style="margin:4px 0 0">Dọc 200 m × ngang 25 m. P: sơ chế, kho, bồn nước (14 m). Đường ngang 2,5 m giữa các khu; mỗi khu 44 m, 4 lô × 7 hàng. Chạm khu để xem.</p></div>' +
      '<div class="zsel" role="group" aria-label="Chọn khu">' + FARM.zones.map(z => '<button data-z="' + z.code + '" aria-pressed="' + (z.code === st.opsZone) + '">Khu ' + z.code + '</button>').join('') + '</div>' +
      '<div class="pad">' + mapZone(R, st.opsZone) + '</div>' +
      '<div class="lg">' + G.filter(g => g.area).map(g => '<span><i style="background:' + g.color + '"></i>' + esc(g.crop.name_vi) + '</span>').join('') + '<span><i style="background:#c5e1a5"></i>Hàng trống</span></div>' +
      '<p class="small pad">Mũi tên bên trái là chiều xếp: hàng lẻ từ đầu đến cuối (→), hàng chẵn từ cuối về đầu (←); phần còn lại của hàng dành cho đơn sau. Vị trí ghi bằng mét tính từ đầu hàng.</p>' +
      '<ul class="rows">' + segList + '</ul>';
    // 4. Lịch việc
    const ev = [];
    G.filter(g => g.p.t_total != null).forEach(g => {
      const n = g.crop.name_vi, rowsTxt = g.segs && g.segs.length ? ' (' + g.segs.map(s => s.bed.code).join(', ') + ')' : '';
      ev.push([g.prep, 'Làm đất, bón lót ' + n + rowsTxt, g]);
      if (g.p.t_nursery > 0) ev.push([g.p.sow, 'Gieo khay ' + n + (g.p.seed_g != null ? ' · ' + C.fmtN(g.p.seed_g, 1) + ' g hạt' : ''), g]);
      ev.push([g.p.plant, (g.p.t_nursery > 0 ? 'Trồng ' : 'Gieo thẳng ') + n + (g.p.plants != null ? ' · ' + C.fmtN(g.p.plants, 0) + ' cây' : ''), g]);
      ev.push([g.p.harvest, 'Thu hoạch ' + n + ' · ' + C.fmtN(g.kg, 0) + ' kg', g]);
    });
    ev.push([R.deliver, 'Giao hàng cả đơn tuần', null]);
    ev.sort((a, b) => a[0] - b[0]);
    const today = C.today();
    const t4 = '<ul class="evt">' + ev.map(e => '<li><span class="d' + (e[0] < today ? ' past' : '') + '">' + D5(e[0]) + '</span><span>' + (e[2] ? sw(e[2]) : '') + esc(e[1]) + '</span></li>').join('') + '</ul>' +
      '<p class="small pad">Tính ngược từ ngày giao: thu = giao − ' + st.S.harvest_to_delivery_days + ' ngày sơ chế − ' + (st.S.transport_days ?? 1) + ' ngày vận chuyển; trồng = thu − số ngày trồng đến thu; gieo khay = trồng − số ngày vườn ươm; làm đất = trồng − ' + FARM.PREP + ' ngày (giả định). Ngày màu đỏ là đã qua.</p>';
    // 5. Mùa vụ
    const MN = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10', '11', '12'];
    const t5 = '<ul class="rows">' + G.map(g => {
      const cal = g.crop.calendar || [], m = g.p.sow ? g.p.sow.getMonth() : -1;
      const w = (g.p.warn || []).filter(x => /thời vụ|sinh trưởng|năng suất/i.test(x));
      return '<li><span class="k">' + sw(g) + esc(g.crop.name_vi) + '</span><span class="v t">' + (g.p.season ? esc(g.p.season) : '–') + '</span><span class="n"><span class="mm">' + MN.map((x, i) => '<i class="m-' + esc(cal[i] || '_') + (i === m ? ' cur' : '') + '">' + x + '</i>').join('') + '</span>' +
        (g.p.sow ? 'Gieo tháng ' + (m + 1) + ' (ô viền cam). ' : '') + (w.length ? '<b style="color:#8a5300">' + esc(w.join(' · ')) + '</b>' : '') + '</span></li>';
    }).join('') + '</ul><p class="small pad">Ô xanh đậm: gieo tốt · xanh nhạt: được · xám: không nên (lịch thời vụ trong hồ sơ cây). Bảo Lộc mùa mưa khoảng tháng 4–10 theo bảng khí hậu trong Excel.</p>';
    // 6. Ngày giao
    const late = G.filter(g => g.late), noT = G.filter(g => g.p.t_total == null), short = G.filter(g => g.short);
    const t6 = '<div class="kpis"><div class="kpi"><b>' + C.dmy(R.deliver) + '</b><span>Ngày giao đơn tuần</span></div><div class="kpi"><b>' + F1(tot) + ' m²</b><span>' + nb + ' hàng · ' + C.pct(tot / FARM.area) + ' mặt luống khu rau</span></div></div>' +
      (late.length ? '<p class="note warn">Không kịp: ' + late.map(g => esc(g.crop.name_vi) + ' (ngày làm đất hoặc gieo đã qua; giao sớm nhất ' + C.dmy(g.earliest) + ')').join(' · ') + '.</p>' : '<p class="note">Mọi dòng có đủ thời gian sinh trưởng để kịp ngày giao.</p>') +
      (noT.length ? '<p class="note warn">Thiếu thời gian sinh trưởng, chưa lên lịch: ' + noT.map(g => esc(g.crop.name_vi)).join(', ') + '.</p>' : '') +
      (short.length ? '<p class="note warn">Không đủ hàng trống cho: ' + short.map(g => esc(g.crop.name_vi) + ' thiếu ' + F1(g.short) + ' m²').join(', ') + '.</p>' : '') +
      '<p class="small pad">Chưa kiểm tra luân canh, nghỉ đất và nước tưới theo ca (các bước sau). Mỗi tuần giao sẽ là một vụ riêng; khi có máy chủ, đơn thật và hàng đang có cây sẽ được tính vào.</p>';
    box.innerHTML = sec('2. Diện tích, số cây, hạt', 'c-space', t2) + sec('3. Xếp vào hàng trên sơ đồ', 'c-rows', t3) + sec('4. Lịch gieo, trồng, thu', 'c-cal', t4) +
      sec('5. Mùa vụ', 'sun', t5) + sec('6. Ngày giao', 'c-box', t6);
    const pick = z => { st.opsZone = z; drawOps(); };
    box.querySelectorAll('[data-z]').forEach(el => el.addEventListener('click', () => pick(el.dataset.z)));
  }

  /* ---------- Theo dõi đơn hàng cho khách (góp ý 14/12) ----------
     Mốc ngày từ nhận đơn đến giao, lô và hàng dự kiến (xếp zig-zag trên sơ đồ mẫu), ảnh rau theo tuần,
     ảnh đóng gói, nhật ký đơn. Bản thử: ảnh và nhật ký lưu trên máy này; trại (vai trò được sửa) mới thêm được. */
  const MEDIA_KEY = 'huesa.orderMedia', LOG_KEY = 'huesa.orderLog';
  const store = {
    get(k, d) { try { const v = JSON.parse(localStorage.getItem(k) || 'null'); return v == null ? d : v; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  };
  const d6 = d => { const s = C.dmy(d); return s.slice(0, 6) + s.slice(8); };   // 14/12/26
  const d5r = (a, b) => C.dmy(a).slice(0, 5) + (b && +b !== +a ? ' – ' + C.dmy(b).slice(0, 5) : '');
  async function orderData(code) {
    const all = D.cart.all(), sk = D.prefs.get('scenario', 'hien_tai');
    const crops = await Promise.all(all.map(l => D.getCrop(l.variety).catch(() => null)));
    const groups = all.map((l, i) => crops[i] ? { i, crop: crops[i], kg: +l.kg || 0, color: PAL[i % PAL.length], p: C.plan(crops[i], st.S, l, sk) } : null).filter(Boolean);
    groups.forEach(g => { g.area = g.p.area; });
    allocate(groups.filter(g => g.area));   // xếp cả giỏ theo thứ tự đặt, đơn trước nằm trước
    const lines = groups.filter(g => all[g.i].order === code).map(g => ({ g, l: all[g.i], p: g.p, id: all[g.i].id || code + '-' + g.i }));
    return { groups, lines };
  }
  function milestones(p, l) {
    const created = C.parseD(l.created) || C.today(), m = [[created, 'Nhận đơn']];
    if (!p || !p.plant) return m;
    m.push([C.addD(p.plant, -PREP), 'Làm đất', C.addD(p.plant, -1)]);
    if (p.t_nursery > 0) m.push([p.sow, 'Gieo hạt (vườn ươm)', C.addD(p.plant, -1)]);
    m.push([p.plant, p.t_nursery > 0 ? 'Trồng cây con' : 'Gieo hạt']);
    m.push([C.addD(p.plant, 1), 'Chăm sóc', C.addD(p.harvest, -1)]);
    m.push([p.harvest, 'Thu hoạch']);
    if (p.t_harvest > 0) m.push([p.harvest, 'Sơ chế, đóng gói', C.addD(p.harvest, p.t_harvest)]);
    if (p.t_transport > 0) m.push([C.addD(p.harvest, p.t_harvest), 'Vận chuyển', p.delivery]);
    m.push([p.delivery, 'Giao hàng']);
    return m.map((x, i) => [x, i]).sort((a, b) => a[0][0] - b[0][0] || a[1] - b[1]).map(x => x[0]);
  }
  function stepState(a, b, today) { return today < a ? 'next' : (b || a) < today ? 'done' : 'now'; }
  function photoSlots(p) {
    if (!p || !p.plant || !p.harvest) return [{ k: 'pack', t: 'Đóng gói lô hàng', a: null }];
    const n = Math.max(1, Math.ceil(p.t_field / 7)), out = [];
    for (let w = 1; w <= n; w++) { const a = C.addD(p.plant, (w - 1) * 7); let b = C.addD(a, 6); if (b > p.harvest) b = p.harvest; out.push({ k: 'w' + w, t: 'Tuần ' + w, a, b }); }
    out.push({ k: 'pack', t: 'Đóng gói lô hàng', a: p.harvest, b: C.addD(p.harvest, p.t_harvest) });
    return out;
  }
  function placeText(g) {
    if (!g.area) return '<p class="small pad">Chưa xếp được vị trí: hồ sơ cây thiếu năng suất nên chưa tính được diện tích.</p>';
    const byLo = {};
    (g.segs || []).forEach(s => { (byLo[s.bed.lo] = byLo[s.bed.lo] || []).push(s); });
    const lo = Object.keys(byLo);
    return '<ul class="rows">' +
      '<li><span class="k">Diện tích</span><span class="v">' + F1(g.area) + ' m²</span></li>' +
      '<li><span class="k">Khu · lô</span><span class="v t">' + (lo.length ? lo.map(x => 'Khu ' + x[0] + ' · Lô ' + x).join(', ') : '–') + '</span></li>' +
      '<li><span class="k">Hàng</span><span class="v t">' + (lo.length ? lo.map(x => byLo[x].map(s => s.bed.code.split('-')[1] + ' (' + F1(s.from) + '–' + F1(s.to) + ' m)').join(', ')).join('; ') : '–') + '</span></li></ul>' +
      (g.short ? '<p class="note warn">Khu rau mẫu không đủ hàng trống, còn thiếu ' + F1(g.short) + ' m².</p>' : '') +
      (lo.length ? '<div class="btns" style="padding-top:6px"><button type="button" class="btn sm" data-map="' + g.i + '">' + U.icon('c-map', 'ci') + 'Xem đúng vị trí trên bản đồ</button></div>' : '');
  }
  function mapSheet(R, gi) {
    const g = R.groups.find(x => x.i === gi); if (!g) return;
    const grey = { color: '#b0bec5', crop: { name_vi: 'Đơn khác' } };
    const segs = R.groups.flatMap(x => x.segs || []).map(s => s.g === g ? s : Object.assign({}, s, { g: grey }));
    const zones = [...new Set((g.segs || []).map(s => s.bed.zone))];
    openSheet('Vị trí trồng: ' + g.crop.name_vi, '<div class="pad">' + mapOverview({ segs }, zones[0]) + zones.map(z => '<h3 class="mz-h">Khu ' + esc(z) + '</h3>' + mapZone({ segs }, z)).join('') +
      '<p class="small">Màu ' + '<i class="dot-c" style="background:' + g.color + '"></i>' + 'là ' + esc(g.crop.name_vi) + ' của đơn này, màu xám là đơn khác. Hàng lẻ xếp từ đầu đến cuối hàng, hàng chẵn từ cuối về đầu. Sơ đồ là GIẢ ĐỊNH.</p></div>');
  }
  function shrinkImage(file) {
    return new Promise((ok, bad) => {
      const r = new FileReader(); r.onerror = bad;
      r.onload = () => { const im = new Image(); im.onerror = bad; im.onload = () => {
        const k = Math.min(1, 900 / Math.max(im.width, im.height)), cv = document.createElement('canvas');
        cv.width = Math.round(im.width * k); cv.height = Math.round(im.height * k); cv.getContext('2d').drawImage(im, 0, 0, cv.width, cv.height);
        ok(cv.toDataURL('image/jpeg', 0.72)); }; im.src = r.result; };
      r.readAsDataURL(file);
    });
  }
  async function renderOrder(code) {
    hdr({ back: 1, search: 1 }); st.crop = null; tabbar.hidden = true; setBrand('CUSTOMER ORDER'); document.title = 'Đơn ' + code + ' – HUESA SMART FARM';
    const R = await orderData(code);
    if (!R.lines.length) { view.innerHTML = '<p class="empty">Không tìm thấy đơn ' + esc(code) + ' trên máy này. <a href="#trang-chinh">Về trang chính</a></p>'; return; }
    const edit = A.can('edit'), today = C.today(), first = R.lines[0].l, media = store.get(MEDIA_KEY, {}), logs = store.get(LOG_KEY, {})[code] || [];
    const created = C.parseD(first.created) || today, dv = R.lines.map(x => x.p && x.p.delivery).filter(Boolean).sort((a, b) => b - a)[0];
    const k2 = (v, l) => '<div class="kpi"><b>' + esc(v) + '</b><span>' + esc(l) + '</span></div>';
    const lineHTML = x => {
      const ms = milestones(x.p, x.l), cat = U.catOf(x.g.crop);
      const step = '<ol class="ostep">' + ms.map(m => { const s = stepState(m[0], m[2], today); return '<li class="' + s + '"><i aria-hidden="true"></i><span class="od">' + d5r(m[0], m[2]) + '</span><b>' + esc(m[1]) + '</b>' + (s === 'now' ? '<em>Đang ở bước này</em>' : '') + '</li>'; }).join('') + '</ol>' +
        (x.p && !x.p.plant ? '<p class="note warn">Hồ sơ cây thiếu thời gian sinh trưởng nên chưa tính được các mốc sau ngày nhận đơn.</p>' : '');
      const ph = '<div class="wk">' + photoSlots(x.p).map(s => {
        const key = code + '|' + x.id + '|' + s.k, img = media[key], fut = s.a && s.a > today;
        return '<figure class="wk-i' + (img ? '' : ' empty') + '">' + (img ? '<img src="' + esc(img) + '" alt="' + esc(x.g.crop.name_vi + ' – ' + s.t) + '">' : '<span class="wk-ph">' + U.icon(s.k === 'pack' ? 'c-box' : 'c-grow', 'ci') + (fut ? 'Sắp tới' : 'Chưa có ảnh') + '</span>') +
          '<figcaption><b>' + esc(s.t) + '</b>' + (s.a ? d5r(s.a, s.b) : '') + '</figcaption>' +
          (edit ? '<label class="wk-up">' + (img ? 'Đổi ảnh' : '+ Thêm ảnh') + '<input type="file" accept="image/*" data-up="' + esc(key) + '" hidden></label>' : '') + '</figure>';
      }).join('') + '</div>';
      return '<section class="sec oline"><div class="sec-h">' + U.icon(cat.icon) + '<h2>' + esc(x.g.crop.name_vi) + ' · ' + C.fmtN(x.g.kg, 1) + ' kg</h2></div>' +
        '<h3 class="oh">' + U.icon('c-cal', 'ci') + 'Các mốc ngày</h3>' + step +
        '<h3 class="oh">' + U.icon('c-map', 'ci') + 'Lô, hàng trồng dự kiến</h3>' + placeText(x.g) +
        '<h3 class="oh">' + U.icon('c-grow', 'ci') + 'Ảnh rau theo tuần, ảnh đóng gói</h3>' + ph + '</section>';
    };
    // Nhật ký: dòng trại ghi + mốc dự kiến chưa tới
    const plan = [];
    R.lines.forEach(x => milestones(x.p, x.l).slice(1).forEach(m => { if (m[0] > today) plan.push({ d: m[0], t: m[1] + ' ' + x.g.crop.name_vi, plan: 1 }); }));
    const real = [{ d: created, t: 'Nhận đơn ' + code + ' (' + R.lines.map(x => x.g.crop.name_vi + ' ' + C.fmtN(x.g.kg, 0) + ' kg').join(', ') + ')', auto: 1 }]
      .concat(logs.map((e, i) => ({ d: C.parseD(e.d) || today, t: e.t, i })));
    const rows = real.concat(plan).sort((a, b) => a.d - b.d || (a.plan ? 1 : 0) - (b.plan ? 1 : 0));
    const logHTML = '<ul class="olog">' + rows.map(e => '<li class="' + (e.plan ? 'plan' : 'real') + '"><span class="od">' + d6(e.d) + '</span><span>' + esc(e.t) + (e.plan ? ' <em>dự kiến</em>' : '') + '</span>' +
      (edit && e.i != null ? '<button type="button" class="ib" data-dlog="' + e.i + '" aria-label="Xóa dòng nhật ký">' + U.icon('trash') + '</button>' : '') + '</li>').join('') + '</ul>' +
      (edit ? '<form class="logf" id="logF" autocomplete="off"><input type="date" name="d" value="' + C.iso(today) + '" aria-label="Ngày"><input name="t" placeholder="Ví dụ: Làm đất, bón lót hàng A01-R01" aria-label="Ghi chép" required><button class="btn sm" type="submit">Ghi</button></form>' : '');
    view.innerHTML = '<div class="pg-h">' + U.icon('h-shop') + '<h1>Đơn ' + esc(code) + '</h1></div>' +
      '<div class="kpis okpi">' + k2(first.customer, 'Khách hàng') + k2(C.dmy(created), 'Ngày nhận đơn') + k2(dv ? C.dmy(dv) : 'Chưa tính được', 'Giao dự kiến') + k2(R.lines.length + ' loại', 'Sản phẩm trong đơn') + '</div>' +
      '<p class="note">Trang để khách theo dõi đơn: mốc ngày từ làm đất đến giao hàng, vị trí trồng, ảnh rau từng tuần, ảnh đóng gói và nhật ký của trại.' + (edit ? ' Bạn đang ở vai trò của trại nên thêm được ảnh và ghi nhật ký.' : '') + '</p>' +
      R.lines.map(lineHTML).join('') +
      sec('Nhật ký đơn hàng', 'c-rows', logHTML + '<p class="small pad">Dòng in đậm là việc trại đã ghi; dòng "dự kiến" là mốc tính từ hồ sơ cây.</p>') +
      '<a class="tour-cta" href="#tham-quan?don=' + encodeURIComponent(code) + '"><span class="ti">' + U.icon('h-tour') + '</span><span><b>Book lịch tham quan nông trại</b><small>Đến vườn xem tận nơi rau của đơn này đang lớn</small></span>' + U.icon('back') + '</a>' +
      '<p class="note warn">Bản thử: đơn, ảnh và nhật ký chỉ lưu trên máy này. Khi nối máy chủ, khách mở trang này trên điện thoại của mình. Lô, hàng là xếp tự động trên sơ đồ mẫu, ngày làm đất tính ' + PREP + ' ngày trước khi trồng (GIẢ ĐỊNH).</p>';
    view.querySelectorAll('[data-map]').forEach(b => b.addEventListener('click', () => mapSheet(R, +b.dataset.map)));
    view.querySelectorAll('[data-up]').forEach(inp => inp.addEventListener('change', async () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      try {
        const url = await shrinkImage(f), m = store.get(MEDIA_KEY, {}); m[inp.dataset.up] = url;
        if (!store.set(MEDIA_KEY, m)) { toast('Bộ nhớ máy này đầy, chưa lưu được ảnh.'); return; }
        toast('Đã lưu ảnh.'); renderOrder(code);
      } catch (e) { toast('Không đọc được ảnh này.'); }
    }));
    const lf = $('#logF');
    if (lf) lf.addEventListener('submit', e => {
      e.preventDefault(); const t = lf.querySelector('[name=t]').value.trim(), dv = lf.querySelector('[name=d]').value; if (!t) { toast('Nhập nội dung ghi chép.'); return; }
      const all = store.get(LOG_KEY, {}); (all[code] = all[code] || []).push({ d: dv || C.iso(today), t, at: new Date().toISOString() });
      if (!store.set(LOG_KEY, all)) { toast('Máy này không cho lưu dữ liệu.'); return; }
      toast('Đã ghi nhật ký.'); renderOrder(code);
    });
    view.querySelectorAll('[data-dlog]').forEach(b => b.addEventListener('click', () => {
      const all = store.get(LOG_KEY, {}); (all[code] || []).splice(+b.dataset.dlog, 1); store.set(LOG_KEY, all); renderOrder(code);
    }));
    window.scrollTo(0, 0);
  }

  /* ---------- Sổ trại (sprint 1, module 3) ---------- */
  const FKC = { care: 'c-grow', pest: 'c-shield', harvest: 'c-box', photo: 'c-cal' };
  const fdate = d => d ? d.slice(8, 10) + '/' + d.slice(5, 7) + '/' + d.slice(0, 4) : '';
  const cropName = id => { const c = st.idx.crops.find(x => x.variety_id === id); return c ? c.name_vi : id || ''; };
  const cropOpts = cur => '<option value="">Chọn cây…</option>' + st.idx.crops.slice().sort((a, b) => a.name_vi.localeCompare(b.name_vi, 'vi'))
    .map(c => '<option value="' + esc(c.variety_id) + '"' + (c.variety_id === cur ? ' selected' : '') + '>' + esc(c.name_vi + ' · ' + c.variety_id) + '</option>').join('');
  const selOpts = (obj, cur, blank) => (blank ? '<option value="">' + esc(blank) + '</option>' : '') + Object.entries(obj).map(([k, v]) => '<option value="' + esc(k) + '"' + (k === cur ? ' selected' : '') + '>' + esc(v) + '</option>').join('');
  function farmSummary(r) {
    const F = D.farm, n = x => C.fmtN(x, x % 1 ? 1 : 0);
    if (r.kind === 'care') return [r.action, r.material, r.amount].filter(Boolean).join(' · ');
    if (r.kind === 'pest') return [r.pest, 'mức ' + (F.SEV[r.severity] || '').toLowerCase(), r.area_pct != null ? n(r.area_pct) + '% cây bị hại' : '', F.PST[r.status]].filter(Boolean).join(' · ') + (r.treatment ? '. Biện pháp đã làm: ' + r.treatment : '');
    if (r.kind === 'harvest') return n(r.kg) + ' kg' + (r.grade ? ' · ' + F.GRADE[r.grade] : '') + (r.loss_kg ? ' · hao hụt ' + n(r.loss_kg) + ' kg' + (r.loss_reason ? ' (' + r.loss_reason + ')' : '') : '');
    return r.photos.length + ' ảnh';
  }
  async function renderFarm(vid) {
    pageTop(); setBrand('Sổ trại'); document.title = 'Sổ trại – HUESA SMART FARM';
    const F = st.farmF = st.farmF || { kind: '', vid: '', zone: '', from: '', to: '', q: '', hide: false, photo: false };
    if (vid !== undefined) F.vid = vid;
    if (!A.can('farm_read')) { view.innerHTML = '<p class="empty">Sổ trại dành cho người của trại. <a href="#dang-nhap">Đăng nhập</a> để xem và ghi.</p>'; return; }
    const FM = D.farm, canW = A.can('farm'), canDel = A.can('edit');
    const all = (await FM.list()).sort((a, b) => b.date.localeCompare(a.date) || String(b.updated_at).localeCompare(String(a.updated_at)));
    const pend = D.mode === 'server' ? all.filter(x => !x._srv || x._pend).length : 0;
    const q = norm(F.q).trim(), z = norm(F.zone).trim();
    const rows = all.filter(r => (!F.kind || r.kind === F.kind) && (!F.vid || r.variety_id === F.vid) && (!z || norm(r.zone).includes(z)) &&
      (!F.from || r.date >= F.from) && (!F.to || r.date <= F.to) && (!F.hide || !r.is_sample) && (!F.photo || r.photos.length) &&
      (!q || ((h) => q.split(/\s+/).every(w => h.includes(w)))(norm([cropName(r.variety_id), r.variety_id, r.zone, r.note, farmSummary(r), FM.KIND[r.kind]].join(' ')))));
    const hv = rows.filter(r => r.kind === 'harvest'), kg = hv.reduce((a, r) => a + r.kg, 0), loss = hv.reduce((a, r) => a + (r.loss_kg || 0), 0);
    const open = rows.filter(r => r.kind === 'pest' && r.status !== 'da_xu_ly').length;
    const k2 = (v, l) => '<div class="kpi"><b>' + esc(v) + '</b><span>' + esc(l) + '</span></div>';
    const zones = [...new Set(all.map(r => r.zone).filter(Boolean))].sort();
    const byCrop = {}; hv.forEach(r => { const b = byCrop[r.variety_id] = byCrop[r.variety_id] || { n: 0, kg: 0, loss: 0 }; b.n++; b.kg += r.kg; b.loss += r.loss_kg || 0; });
    const pct = (l, k) => k + l > 0 ? C.fmtN(l / (k + l) * 100, 1) + '%' : '–';
    const item = r => '<li class="fitem" id="f-' + esc(r.id) + '"><div class="fh"><span class="od">' + fdate(r.date) + '</span><b class="badge fk-' + r.kind + '">' + esc(FM.KIND[r.kind]) + '</b>' +
      (r.is_sample ? '<span class="gd">DỮ LIỆU THỬ</span>' : '') + '</div>' +
      '<h3>' + esc(r.variety_id ? cropName(r.variety_id) + ' · ' + r.variety_id : 'Không gắn cây') + '</h3>' +
      (r.zone ? '<p class="small">Khu vực: ' + esc(r.zone) + '</p>' : '') + '<p>' + esc(farmSummary(r)) + '</p>' + (r.note ? '<p class="small">' + esc(r.note) + '</p>' : '') +
      (r.photos.length ? '<div class="fph">' + r.photos.map(x => '<button type="button" class="fthumb" data-pid="' + esc(x) + '" data-cap="' + esc(fdate(r.date) + ' · ' + (r.variety_id ? cropName(r.variety_id) : '') + (r.zone ? ' · ' + r.zone : '')) + '"><img alt="Ảnh ' + esc(cropName(r.variety_id) || r.zone || '') + '"></button>').join('') + '</div>' : '') +
      (canW ? '<div class="btns"><a class="btn sm ghost" href="#so-trai-sua-' + esc(r.id) + '">Sửa</a>' + (canDel ? '<button class="btn sm ghost" type="button" data-fdel="' + esc(r.id) + '">Xóa</button>' : '') + '</div>' : '') + '</li>';
    view.innerHTML = '<div class="pg-h">' + U.icon('c-rows') + '<h1>Sổ trại</h1></div>' +
      (D.mode === 'server'
        ? '<p class="note">Ghi chăm sóc, sâu bệnh, thu hoạch và ảnh theo cây, khu vực, ngày. Bản ghi lưu lên máy chủ, cả trại cùng xem. Ảnh hiện chỉ có trên máy đã chụp (kho ảnh làm sau). App không gợi ý thuốc hay liều lượng.</p>' +
          (pend || (FM.lastSync && (FM.lastSync.offline || FM.lastSync.error)) ? '<p class="note warn">' + (pend ? pend + ' bản ghi chưa gửi lên máy chủ' + (FM.lastSync && FM.lastSync.offline ? ' (đang mất mạng)' : '') + '. ' : '') + (FM.lastSync && FM.lastSync.error ? 'Lỗi: ' + esc(FM.lastSync.error) + ' ' : '') + '<button class="btn sm ghost" type="button" id="fSync">Gửi lại</button></p>' : '')
        : '<p class="note">Ghi chăm sóc, sâu bệnh, thu hoạch và ảnh theo cây, khu vực, ngày. Dữ liệu lưu trên thiết bị này; nhớ xuất file sao lưu trong Quản trị. App không gợi ý thuốc hay liều lượng.</p>') +
      (canW ? '<div class="btns pad"><a class="btn sm" href="#so-trai-moi-care">+ Chăm sóc</a><a class="btn sm" href="#so-trai-moi-pest">+ Sâu bệnh</a><a class="btn sm" href="#so-trai-moi-harvest">+ Thu hoạch</a><a class="btn sm" href="#so-trai-moi-photo">+ Ảnh</a></div>' : '') +
      '<form id="fF" class="form ffilter" autocomplete="off"><div class="two"><label>Loại<select name="kind">' + selOpts(FM.KIND, F.kind, 'Tất cả') + '</select></label>' +
      '<label>Cây<select name="vid">' + cropOpts(F.vid).replace('Chọn cây…', 'Tất cả cây') + '</select></label></div>' +
      '<div class="two"><label>Khu vực<input name="zone" list="fZones" value="' + esc(F.zone) + '"></label><label>Tìm<input name="q" type="search" value="' + esc(F.q) + '" placeholder="Sâu, ghi chú, việc…"></label></div>' +
      '<div class="two"><label>Từ ngày<input type="date" name="from" value="' + esc(F.from) + '"></label><label>Đến ngày<input type="date" name="to" value="' + esc(F.to) + '"></label></div>' +
      '<label class="chk"><input type="checkbox" name="hide"' + (F.hide ? ' checked' : '') + '> Ẩn dữ liệu thử</label> <label class="chk"><input type="checkbox" name="photo"' + (F.photo ? ' checked' : '') + '> Chỉ bản ghi có ảnh</label>' +
      '<datalist id="fZones">' + zones.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist></form>' +
      '<div class="kpis okpi">' + k2(rows.length + ' / ' + all.length, 'Bản ghi đang xem') + k2(String(open), 'Sâu bệnh chưa xử lý xong') + k2(C.fmtN(kg, 1) + ' kg', 'Thu hoạch (' + hv.length + ' lần)') + k2(pct(loss, kg), 'Tỉ lệ hao hụt') + '</div>' +
      (hv.length ? sec('Thu hoạch theo cây', 'c-box', '<div class="tblw"><table class="tbl ftbl"><thead><tr><th>Cây</th><th>Lần</th><th>Sản lượng</th><th>Hao hụt</th></tr></thead><tbody>' +
        Object.entries(byCrop).map(([id, b]) => '<tr><td>' + esc(cropName(id)) + '</td><td>' + b.n + '</td><td>' + C.fmtN(b.kg, 1) + ' kg</td><td>' + C.fmtN(b.loss, 1) + ' kg (' + pct(b.loss, b.kg) + ')</td></tr>').join('') + '</tbody></table></div>') : '') +
      (rows.length ? '<ul class="flist">' + rows.map(item).join('') + '</ul>' : '<p class="empty">' + (all.length ? 'Không có bản ghi khớp bộ lọc. <button class="btn ghost" type="button" id="fClear">Bỏ lọc, xem tất cả</button>' : 'Chưa có bản ghi nào.') + '</p>');
    const ff = $('#fF');
    ff.addEventListener('change', () => { ['kind', 'vid', 'zone', 'q', 'from', 'to'].forEach(k => { F[k] = ff.querySelector('[name=' + k + ']').value; }); F.hide = ff.querySelector('[name=hide]').checked; F.photo = ff.querySelector('[name=photo]').checked; renderFarm(); });
    ff.addEventListener('submit', e => { e.preventDefault(); ff.dispatchEvent(new window.Event('change')); });
    view.querySelectorAll('.fthumb').forEach(async b => { const u = await FM.photo(b.dataset.pid); const im = b.querySelector('img'); if (u) im.src = u; else b.classList.add('miss');
      b.addEventListener('click', () => { if (u) openSheet('Ảnh ' + b.dataset.cap, '<div class="pad"><img class="fbig" src="' + esc(u) + '" alt=""><p class="small">' + esc(b.dataset.cap) + '</p></div>'); }); });
    const fc = $('#fClear'); if (fc) fc.addEventListener('click', () => { Object.assign(F, { kind: '', vid: '', zone: '', from: '', to: '', q: '', hide: false, photo: false }); renderFarm(); });
    const fs = $('#fSync'); if (fs) fs.addEventListener('click', async () => { fs.disabled = true; try { const r = await FM.sync(true); toast(r.offline ? 'Vẫn chưa kết nối được máy chủ.' : 'Đã gửi ' + r.sent + ' bản ghi' + (r.failed ? ', ' + r.failed + ' bản ghi máy chủ không nhận' : '') + '.'); } catch (e) { toast('Chưa gửi được: ' + e.message); } renderFarm(); });
    view.querySelectorAll('[data-fdel]').forEach(b => b.addEventListener('click', async () => {
      if (!b.dataset.arm) { b.dataset.arm = '1'; b.textContent = 'Chạm lần nữa để xóa'; setTimeout(() => { if (b.isConnected) { delete b.dataset.arm; b.textContent = 'Xóa'; } }, 4000); return; }
      try { await FM.remove(b.dataset.fdel); toast('Đã xóa bản ghi.'); renderFarm(); } catch (e) { toast('Chưa xóa: ' + e.message); }
    }));
    window.scrollTo(0, 0);
  }
  async function renderFarmForm(kind, id) {
    pageTop(); const FM = D.farm;
    if (!A.can('farm')) return denied('Ghi sổ trại');
    const r = id ? await FM.get(id) : null;
    if (id && !r) { view.innerHTML = '<p class="empty">Không còn bản ghi này. <a href="#so-trai">Về sổ trại</a></p>'; return; }
    kind = r ? r.kind : kind; const v = r || { date: C.iso(C.today()), variety_id: (st.farmF && st.farmF.vid) || '', photos: [] };
    setBrand('Sổ trại'); document.title = (r ? 'Sửa' : 'Ghi') + ' ' + FM.KIND[kind] + ' – HUESA SMART FARM';
    const inp = (n, l, val, extra) => '<label>' + l + '<input name="' + n + '" value="' + esc(val == null ? '' : val) + '"' + (extra || '') + '></label>';
    const zones = [...new Set((await FM.list()).map(x => x.zone).filter(Boolean))].sort();
    let body = '<div class="two"><label>Ngày *<input type="date" name="date" required value="' + esc(v.date) + '"></label>' +
      '<label>Cây' + (kind === 'photo' ? '' : ' *') + '<select name="variety_id">' + cropOpts(v.variety_id) + '</select></label></div>' +
      inp('zone', 'Khu vực, luống' + (kind === 'photo' ? ' (cần nếu không chọn cây)' : ''), v.zone, ' list="fZones" maxlength="40" placeholder="Ví dụ: R1, luống 3"') + '<datalist id="fZones">' + zones.map(x => '<option value="' + esc(x) + '">').join('') + '</datalist>';
    if (kind === 'care') body += '<div class="two"><label>Việc *<select name="action" required><option value="">Chọn…</option>' + FM.CARE_ACTS.map(a => '<option value="' + esc(a) + '"' + (a === v.action ? ' selected' : '') + '>' + esc(a) + '</option>').join('') + '</select></label>' +
      inp('amount', 'Lượng (tự ghi, kèm đơn vị)', v.amount, ' maxlength="60"') + '</div>' + inp('material', 'Vật tư đã dùng (tự ghi)', v.material, ' maxlength="200"');
    if (kind === 'pest') body += inp('pest', 'Sâu bệnh hoặc triệu chứng *', v.pest, ' required maxlength="120"') +
      '<div class="two"><label>Mức độ *<select name="severity" required>' + selOpts(FM.SEV, v.severity, 'Chọn…') + '</select></label>' + inp('area_pct', 'Tỉ lệ cây bị hại (%)', v.area_pct, ' inputmode="decimal"') + '</div>' +
      '<label>Biện pháp trại đã làm<textarea name="treatment" rows="2" maxlength="500">' + esc(v.treatment || '') + '</textarea></label><p class="small">Ghi đúng việc đã làm. App không gợi ý thuốc hay liều lượng.</p>' +
      '<label>Tình trạng<select name="status">' + selOpts(FM.PST, v.status || 'theo_doi') + '</select></label>';
    if (kind === 'harvest') body += '<div class="two">' + inp('kg', 'Sản lượng (kg) *', v.kg, ' required inputmode="decimal"') + '<label>Chất lượng<select name="grade">' + selOpts(FM.GRADE, v.grade, 'Chưa phân loại') + '</select></label></div>' +
      '<div class="two">' + inp('loss_kg', 'Hao hụt (kg)', v.loss_kg || '', ' inputmode="decimal"') + inp('loss_reason', 'Lý do hao hụt', v.loss_reason, ' maxlength="200"') + '</div>';
    body += '<label>Ghi chú<textarea name="note" rows="3" maxlength="2000">' + esc(v.note || '') + '</textarea></label>' +
      (v.photos.length ? '<div class="fph">' + v.photos.map(x => '<label class="fkeep"><img data-pid="' + esc(x) + '" alt=""><span><input type="checkbox" name="drop" value="' + esc(x) + '"> Bỏ ảnh</span></label>').join('') + '</div>' : '') +
      '<label>Thêm ảnh' + (kind === 'photo' ? ' *' : '') + '<input type="file" name="ph" accept="image/*" multiple></label>' +
      '<label class="chk"><input type="checkbox" name="is_sample"' + (v.is_sample ? ' checked' : '') + '> Đây là dữ liệu thử, không phải số liệu thật</label>';
    view.innerHTML = '<div class="pg-h">' + U.icon(FKC[kind]) + '<h1>' + (r ? 'Sửa' : 'Ghi') + ' ' + esc(FM.KIND[kind].toLowerCase()) + '</h1></div>' +
      '<form id="frF" class="form" autocomplete="off">' + body + '<div class="btns"><button class="btn" type="submit">Lưu</button><a class="btn ghost" href="#so-trai">Hủy</a></div></form>';
    view.querySelectorAll('img[data-pid]').forEach(async im => { const u = await FM.photo(im.dataset.pid); if (u) im.src = u; });
    const f = $('#frF');
    f.addEventListener('submit', async e => {
      e.preventDefault(); const btn = f.querySelector('[type=submit]'); btn.disabled = true;
      const val = n => { const el = f.querySelector('[name=' + n + ']'); return el ? el.value : undefined; };
      const rec = { id: r ? r.id : undefined, kind, date: val('date'), variety_id: val('variety_id'), zone: val('zone'), note: val('note'), is_sample: f.querySelector('[name=is_sample]').checked,
        action: val('action'), material: val('material'), amount: val('amount'), pest: val('pest'), severity: val('severity'), area_pct: val('area_pct'), treatment: val('treatment'), status: val('status'),
        kg: val('kg'), grade: val('grade'), loss_kg: val('loss_kg'), loss_reason: val('loss_reason') };
      const drops = [...f.querySelectorAll('[name=drop]')].filter(x => x.checked).map(x => x.value);
      try {
        const files = [...(f.querySelector('[name=ph]').files || [])], urls = [];
        for (const file of files) { try { urls.push(await shrinkImage(file)); } catch (er) { throw new Error('Không đọc được ảnh ' + (file.name || '')); } }
        await FM.save(rec, urls, drops); toast('Đã lưu ' + FM.KIND[kind].toLowerCase() + (D.mode === 'server' ? (FM.lastSaveOffline ? ' trên máy, chưa gửi được (mất mạng). App sẽ gửi lại sau.' : ' lên máy chủ.') : '.'));
        // Bộ lọc cũ (tìm, khu vực, ngày) có thể che bản ghi vừa lưu: bỏ lọc để thấy ngay.
        if (st.farmF) Object.assign(st.farmF, { kind: '', zone: '', from: '', to: '', q: '', hide: false, photo: false });
        location.hash = 'so-trai';
      } catch (err) { btn.disabled = false; toast('Chưa lưu: ' + (/quota|QuotaExceeded/i.test(err.message) ? 'bộ nhớ máy này đầy.' : err.message)); }
    });
    window.scrollTo(0, 0);
  }

  /* ---------- About us ---------- */
  function renderAbout() {
    hdr({ back: 1, search: 1 }); st.crop = null; renderHomeTabbar('about'); setBrand(false);
    const grp = {}; st.idx.crops.forEach(c => { const k = c.group || 'Khác'; grp[k] = (grp[k] || 0) + 1; });
    const TODO = '<span class="gd">Chưa có nội dung</span>', CHK = '<span class="gd">Cần xác nhận</span>';
    view.innerHTML = '<div class="pg-h">' + U.icon('logo') + '<h1>About us</h1></div>' +
      '<p class="note warn">Bản nháp. Chỉ dùng số liệu đang có trong dự án; ô "Chưa có nội dung" chờ bạn gửi chữ và ảnh. Không đăng công khai cho tới khi bạn duyệt.</p>' +
      '<section class="sec about"><div class="sec-h">' + U.icon('c-grow', 'ci') + '<h2>HUESA ECO FARM · HUESA SMART FARM</h2></div>' +
      '<p><span class="gd">Bài mẫu, chờ bạn sửa</span></p>' +
      '<p>HUESA ECO FARM nằm trên vùng cao nguyên Bảo Lộc, Lâm Đồng, nơi trời mát quanh năm và sương sớm phủ trên từng luống rau. Trại có khu rau 5.000 m², vườn măng cụt và vườn sầu riêng, mỗi vườn khoảng 1,5 ha.</p>' +
      '<p>HUESA SMART FARM ra đời từ một mong muốn giản dị: trồng rau sạch cho người mình ăn, và làm việc đó bằng số liệu thay vì phỏng đoán. Mỗi loại cây có hồ sơ riêng về ánh sáng, nhiệt độ, nước tưới và đất trồng. Đơn hàng được tính ngược thành ngày gieo, luống trồng và ngày giao, để rau đến tay khách vừa độ tươi ngon.</p>' +
      '<p>Chúng tôi đang hoàn thiện nhật ký canh tác và mã QR truy xuất nguồn gốc, để bạn biết bó rau trên bàn mình đến từ luống nào, gieo ngày nào.</p></section>' +
      sec('Diện tích', 'c-map', '<ul class="rows">' +
        '<li><span class="k">Khu rau</span><span class="v">25 × 200 m = 5.000 m²</span><span class="n">Bạn xác nhận ngày 14/12. Sơ đồ chia khu là giả định.</span></li>' +
        '<li><span class="k">Vườn măng cụt</span><span class="v">~1,5 ha</span><span class="n">Bạn xác nhận ngày 14/12.</span></li>' +
        '<li><span class="k">Vườn sầu riêng</span><span class="v">~1,5 ha</span><span class="n">Bạn xác nhận ngày 14/12.</span></li></ul>') +
      sec('Sản phẩm', 'c-box', '<ul class="rows">' + Object.entries(grp).sort((a, b) => b[1] - a[1]).map(([k, n]) => '<li><span class="k">' + esc(k) + '</span><span class="v">' + n + ' loại</span></li>').join('') + '</ul>' +
        '<p class="small pad">Theo thư viện cây trồng hiện có (' + st.idx.count + ' hồ sơ). Cây nào đang trồng thật, cây nào dự kiến: ' + TODO + '</p>') +
      sec('Cách chúng tôi làm', 'c-shield', '<ul class="rows"><li><span class="k">Quy trình canh tác, phân bón, thuốc</span><span class="v">' + TODO + '</span></li>' +
        '<li><span class="k">Chứng nhận (VietGAP, hữu cơ…)</span><span class="v">' + TODO + '</span></li>' +
        '<li><span class="k">Truy xuất nguồn gốc bằng mã QR</span><span class="v t">Đang xây dựng</span></li>' +
        '<li><span class="k">Ảnh vườn hằng tuần</span><span class="v t">Đang xây dựng</span></li></ul>') +
      sec('Liên hệ', 'info', '<ul class="rows"><li><span class="k">Địa chỉ, điện thoại, email, Zalo</span><span class="v">' + TODO + '</span></li></ul>');
    window.scrollTo(0, 0);
  }

  /* ---------- Router ---------- */
  function renderTabbar(id) {
    tabbar.hidden = false;
    tabbar.style.gridTemplateColumns = 'repeat(' + tabsOn().length + ',minmax(0,1fr))';
    // Ô đầu luôn là About us (thay Tổng quan); xem tổng quan cây bằng cách chạm tên cây ở hàng trên
    const tabs = tabsOn().map(t => t[0] === 'tong-quan' ? ['about', 'About us', 'info'] : t);
    tabbar.innerHTML = tabs.map(t => '<a href="' + (t[0] === 'about' ? '#gioi-thieu' : '#c-' + esc(id) + '-' + t[0]) + '"' + (t[0] === st.tab ? ' aria-current="page"' : '') + '>' + U.icon(t[2]) + '<span>' + t[1] + '</span>' + (t[0] === 'gio-hang' ? '<b class="cnt" hidden></b>' : '') + '</a>').join('');
    updateCount();
  }
  function tabsOn() { const on = st.schema.tabs; return on ? TABS.filter(t => on.includes(t[0])) : TABS; }
  function renderTab() {
    const c = st.crop, t = st.tab;
    const html = { 'tong-quan': tabOverview, 'ky-thuat': tabTech, 'quy-trinh': tabProcess, 'chi-phi': tabCost, 'gio-hang': tabCart, 'san-luong': tabYield }[t](c);
    view.innerHTML = switcher(c.variety_id) + (c._edited ? '<p class="note" style="margin:0 0 8px">Hồ sơ này có thông số đã sửa trên thiết bị. <a href="#quan-tri">Xem trong Quản trị</a></p>' : '') + html;
    const cur = view.querySelector('.sw-row [aria-current]'); if (cur) cur.scrollIntoView({ inline: 'center', block: 'nearest' });
    bindCards();
    if (t === 'tong-quan') view.insertAdjacentHTML('beforeend', '<p class="small pad flink"><a href="#so-trai-cay-' + esc(c.variety_id) + '">Sổ trại của cây này (chăm sóc, sâu bệnh, thu hoạch, ảnh)</a></p>');
    if (t === 'tong-quan') { bindGallery(); bindStrip(); bindSwipe(); bindCat(); fitHeroBoxes(); }
    if (t === 'quy-trinh') bindProcess();
    if (t === 'chi-phi') bindCost();
    if (t === 'san-luong') bindYield();
    if (t === 'gio-hang') bindCart();
  }
  async function route() {
    closeSheet();
    const h0 = decodeURIComponent(location.hash.slice(1));
    // Trang bìa giới thiệu: lần đầu mở app, hoặc khi chọn "Xem lại giới thiệu".
    if (h0 === 'chao' || (h0 === '' && !Intro.hasSeen())) return Intro.renderIntro();
    Intro.close();
    if (!A.me()) return renderLogin();
    if (h0 === 'dang-nhap') { if (D.configured && A.isGuest()) return renderLogin(); location.hash = 'trang-chinh'; return; }
    if (!st.idx) return;
    const h = decodeURIComponent(location.hash.slice(1));
    let m = /^c-([A-Z]{3}-[A-Z]{3}-\d{3})(?:-([a-z-]+))?$/.exec(h), p = /^in-([A-Z]{3}-[A-Z]{3}-\d{3})$/.exec(h);
    const pk = /^chon-([a-z-]+)$/.exec(h);
    if (pk) return renderPick(pk[1]);
    if (h === 'van-hanh') return renderOps();
    const od = /^don-(.+)$/.exec(h); if (od) return renderOrder(od[1]);
    const lc = /^thu-vien-(la|cu|bong|trai|tat-ca)$/.exec(h); if (lc) return renderLibrary(false, lc[1]);
    if (h === 'gioi-thieu') return renderAbout();
    if (h === 'trang-chinh' || h === '') return renderHubPage();
    if (h === 'truy-xuat') { pageTop(); setBrand(); return Intro.renderTrace(view); }
    if (h.split('?')[0] === 'tham-quan') { pageTop(); setBrand('Tham quan nông trại'); document.title = 'Tham quan nông trại – HUESA SMART FARM'; const dn = /[?&]don=([^&]+)/.exec(h); return Intro.renderTour(view, toast, { note: dn ? 'Khách của đơn ' + dn[1] : '' }); }
    if (h === 'so-trai') return renderFarm();
    const fc = /^so-trai-cay-([A-Z]{3}-[A-Z]{3}-\d{3})$/.exec(h); if (fc) return renderFarm(fc[1]);
    const fn = /^so-trai-moi-(care|pest|harvest|photo)$/.exec(h); if (fn) return renderFarmForm(fn[1]);
    const fe = /^so-trai-sua-(F[a-z0-9]+)$/.exec(h); if (fe) return renderFarmForm(null, fe[1]);
    if (!m && !p) { if (h === 'tim-kiem') return renderLibrary(true, 'tat-ca'); if (h === 'thu-vien') return renderLibHome(); if (h === 'quan-tri') return renderAdmin(); if (h === 'them-cay') return renderAddCrop(); if (h === 'nguoi-dung') return renderUsers(); if (h === 'nhat-ky') return renderAudit(); return renderLibHome(); }
    const id = (m || p)[1];
    try { st.crop = await D.getCrop(id); }
    catch (e) { view.innerHTML = '<p class="empty">Không tìm thấy hồ sơ ' + esc(id) + '. <a href="#thu-vien">Về thư viện</a></p>'; tabbar.hidden = true; return; }
    D.prefs.set('last', id); setBrand(true);
    hdr({ back: 1, search: 1, fav: 1 });
    $('#btnFav').setAttribute('aria-pressed', D.favorites.has(id));
    document.title = st.crop.name_vi + ' – Crop Profile';
    if (p) return renderPrint(st.crop);
    st.tab = tabsOn().some(t => t[0] === m[2]) ? m[2] : 'tong-quan';
    setBrand(TAB_SUB[st.tab] || true);
    renderTabbar(id); renderTab(); window.scrollTo(0, 0);
  }
  $('#btnMe').addEventListener('click', openAccount);
  $('#btnHome').addEventListener('click', () => { location.hash = '#trang-chinh'; });
  $('#btnBack').addEventListener('click', () => {
    const h = location.hash;
    const last = D.prefs.get('last', '') || (st.idx ? st.idx.crops[0].variety_id : '');
    location.hash = /^#in-/.test(h) && st.crop ? 'c-' + st.crop.variety_id + '-ky-thuat'
      : /^#don-/.test(h) ? 'c-' + last + '-gio-hang'
      : /^#so-trai-(moi|sua)-/.test(h) ? 'so-trai'
      : /^#so-trai/.test(h) ? 'trang-chinh'
      : /^#thu-vien-/.test(h) ? 'thu-vien'
      : /^#c-/.test(h) && st.crop ? 'thu-vien-' + U.catOf(st.crop).id
      : (h === '#thu-vien' || h === '#tim-kiem' || h === '#truy-xuat' || h === '#gioi-thieu' || /^#tham-quan/.test(h) || h === '#van-hanh') ? 'trang-chinh' : 'thu-vien';
  });
  // Chạm vào thẻ tab trên trang bìa (chưa chọn cây): mở danh sách chọn cây, riêng Giỏ hàng mở thẳng.
  function renderHomeTabbar(cur) {
    tabbar.hidden = false;
    tabbar.style.gridTemplateColumns = 'repeat(' + tabsOn().length + ',minmax(0,1fr))';
    const last = D.prefs.get('last', '') , ok = st.idx.crops.some(c => c.variety_id === last), cartId = ok ? last : st.idx.crops[0].variety_id;
    // Trang bìa: ô đầu tiên là About us thay cho Tổng quan
    const tabs = tabsOn().map(t => t[0] === 'tong-quan' ? ['about', 'About us', 'info'] : t);
    tabbar.innerHTML = tabs.map(t => '<a href="' + (t[0] === 'gio-hang' ? '#c-' + esc(cartId) + '-gio-hang' : t[0] === 'about' ? '#gioi-thieu' : '#chon-' + t[0]) + '"' + (t[0] === cur ? ' aria-current="page"' : '') + '>' + U.icon(t[2]) + '<span>' + t[1] + '</span>' + (t[0] === 'gio-hang' ? '<b class="cnt" hidden></b>' : '') + '</a>').join('');
    updateCount();
  }
  $('#btnSearch').addEventListener('click', () => { if (location.hash === '#tim-kiem') renderLibrary(true); else location.hash = 'tim-kiem'; });
  $('#btnFav').addEventListener('click', () => { if (!st.crop) return; const on = D.favorites.toggle(st.crop.variety_id); $('#btnFav').setAttribute('aria-pressed', on); toast(on ? 'Đã thêm vào yêu thích' : 'Đã bỏ yêu thích'); });
  window.addEventListener('hashchange', route);

  async function loadAll() {
    const [i, s, S, src, cu] = await Promise.all([D.getIndex(), D.getSchema(), D.getSettings(), D.getSources(), D.getCustomers(), D.cart.load()]);
    Object.assign(st, { idx: i, schema: s, S, src, cust: cu }); U.setSchema(s);
  }
  async function start() {
    try {
      await A.load();
      if (A.me()) await loadAll();
      await route();
    } catch (e) { view.innerHTML = '<p class="empty">Không tải được dữ liệu: ' + esc(e.message) + '</p>'; }
    finally { const sp = $('#splash'); if (sp) { sp.classList.add('off'); setTimeout(() => sp.remove(), 400); } }
  }
  start();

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
