/* Trang bìa giới thiệu (5 trang vuốt) và màn hình chức năng chính.
   Nội dung và ảnh từng trang nằm trong data/intro.json, sửa ở đó, không cần sửa mã này.
   Tách riêng khỏi thư viện cây trồng (app.js) để không ảnh hưởng tốc độ thư viện. */
(() => {
  const U = window.UI, esc = U.esc;
  let cfg = null, timer = null, paused = false, idx = 0;
  const $ = s => document.querySelector(s);

  async function load() {
    if (!cfg) cfg = await (await fetch('data/intro.json', { cache: 'no-cache' })).json();
    return cfg;
  }
  const reduce = () => !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  function pic(im, i, cls, sizes) {
    const set = im.small && im.small !== im.src ? ' srcset="' + esc(im.small) + ' 640w, ' + esc(im.src) + ' ' + (im.w || 1280) + 'w" sizes="' + (sizes || '100vw') + '"' : '';
    return '<img class="' + (cls || '') + '" src="' + esc(im.src) + '"' + set + ' alt="' + esc(im.alt || '') + '" width="' + (im.w || 1200) + '" height="' + (im.h || 800) + '"' +
      (im.focus ? ' style="object-position:' + esc(im.focus) + '"' : '') + (i ? ' loading="lazy"' : ' fetchpriority="high"') + ' decoding="async">';
  }
  function credit(s) {
    const c = [...new Set((s.images || []).map(i => i.credit).filter(Boolean))];
    return c.length ? '<small class="cr">' + esc(c.join(' · ')) + '</small>' : '';
  }
  function cap(s, n, total) {
    return '<div class="cap"><p class="kick">' + esc(s.kicker || '') + '</p><h2>' + esc(s.title || '') + '</h2>' + (s.text ? '<p class="txt">' + esc(s.text) + '</p>' : '') +
      (s.actions ? '<div class="acts">' + s.actions.map(a => '<a class="ia' + (a.primary ? ' pri' : '') + '" data-seen href="' + esc(a.href) + '">' + esc(a.label) + '</a>').join('') + '</div>' : '') + '</div>';
  }
  function pending(s) {
    return '<div class="pend" aria-hidden="true"><svg viewBox="0 0 24 24"><use href="#i-fruit"/></svg><svg viewBox="0 0 24 24"><use href="#i-leaf"/></svg><svg viewBox="0 0 24 24"><use href="#i-basket"/></svg></div>' +
      '<p class="pend-note">' + esc(s.pending || 'Đang chờ ảnh') + '</p>';
  }
  function slide(s, i, total) {
    const lbl = (i + 1) + '/' + total + ': ' + (s.title || '');
    const head = '<section class="sl sl-' + esc(s.layout || 'full') + ' acc-' + esc(s.accent || 'sun') + '" role="group" aria-roledescription="trang" aria-label="' + esc(lbl) + '">';
    const ims = s.images || [];
    let body = '';
    if (!ims.length) body = '<div class="bg art"></div>' + pending(s);
    else if (s.layout === 'mosaic') body = '<div class="mos m' + Math.min(ims.length, 4) + '">' + ims.map((im, j) => '<figure>' + pic(im, i + j, '', '(min-width:900px) 33vw, 60vw') + (im.label ? '<figcaption>' + esc(im.label) + '</figcaption>' : '') + '</figure>').join('') + '</div>';
    else if (s.layout === 'journey') body = '<div class="bg">' + pic(ims[0], i) + '</div>' + (ims[1] ? '<figure class="inset">' + pic(ims[1], i + 1, '', '200px') + (ims[1].label ? '<figcaption>' + esc(ims[1].label) + '</figcaption>' : '') + '</figure>' : '');
    else body = '<div class="bg">' + pic(ims[0], i) + '</div>';
    const steps = s.steps ? '<ol class="steps">' + s.steps.map((t, j) => '<li><span class="ic">' + U.icon(t.icon) + '</span><b>' + (j + 1) + '</b><span>' + esc(t.label) + '</span></li>').join('') + '</ol>' : '';
    return head + body + '<div class="shade"></div>' + cap(s, i, total) + steps + credit(s) + '</section>';
  }

  function seen() { try { localStorage.setItem('huesa.pref.introSeen', '1'); } catch (e) {} }
  function stop() { clearInterval(timer); timer = null; }
  function close() { stop(); document.body.classList.remove('intro-on'); const el = $('#intro'); if (el) el.remove(); }

  async function renderIntro() {
    const c = await load(), S = c.slides || [], n = S.length;
    close(); idx = 0; paused = reduce();
    document.body.classList.add('intro-on');
    const el = document.createElement('div');
    el.id = 'intro'; el.className = 'intro'; el.setAttribute('role', 'region'); el.setAttribute('aria-roledescription', 'trình chiếu'); el.setAttribute('aria-label', 'Giới thiệu HUESA SMART FARM');
    el.innerHTML = '<div class="i-top"><span class="i-brand"><svg viewBox="0 0 48 48" aria-hidden="true"><use href="#i-logo"/></svg>HUESA SMART FARM</span>' +
      '<a class="i-skip" data-seen href="#trang-chinh">Bỏ qua</a></div>' +
      '<div class="track" id="iTrack" tabindex="0" aria-live="off">' + S.map((s, i) => slide(s, i, n)).join('') + '</div>' +
      '<button class="i-arr l" id="iPrev" aria-label="Trang trước"><svg viewBox="0 0 24 24"><use href="#i-back"/></svg></button>' +
      '<button class="i-arr r" id="iNext" aria-label="Trang sau"><svg viewBox="0 0 24 24"><use href="#i-back"/></svg></button>' +
      '<div class="i-bot"><span class="i-cnt" id="iCnt" aria-live="polite">1/' + n + '</span>' +
      '<div class="i-dots" id="iDots">' + S.map((s, i) => '<button aria-label="Trang ' + (i + 1) + '"' + (i ? '' : ' aria-current="true"') + ' data-i="' + i + '"></button>').join('') + '</div>' +
      '<button class="i-play" id="iPlay" aria-label="' + (paused ? 'Tự chạy' : 'Dừng tự chạy') + '"><svg viewBox="0 0 24 24"><use href="#' + (paused ? 'i-play' : 'i-pause') + '"/></svg></button>' +
      '<a class="i-go" data-seen href="#trang-chinh">Khám phá ngay<svg viewBox="0 0 24 24"><use href="#i-right"/></svg></a></div>';
    document.body.appendChild(el);
    const tr = $('#iTrack'), dots = [...el.querySelectorAll('#iDots button')];
    const show = i => {
      idx = Math.max(0, Math.min(n - 1, i));
      $('#iCnt').textContent = (idx + 1) + '/' + n;
      dots.forEach((d, j) => d.setAttribute('aria-current', j === idx));
      el.querySelectorAll('.sl').forEach((s, j) => s.classList.toggle('on', j === idx));
      $('#iPrev').disabled = idx === 0; $('#iNext').disabled = idx === n - 1;
    };
    const go = i => { i = Math.max(0, Math.min(n - 1, i)); tr.scrollTo({ left: i * tr.clientWidth, behavior: reduce() ? 'auto' : 'smooth' }); show(i); };
    let raf = 0;
    tr.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { const w = tr.clientWidth || 1, i = Math.round((tr.scrollLeft || 0) / w); if (i !== idx) show(i); }); }, { passive: true });
    const setPlay = p => {
      paused = !p; stop();
      const b = $('#iPlay'); if (b) { b.setAttribute('aria-label', paused ? 'Tự chạy' : 'Dừng tự chạy'); b.querySelector('use').setAttribute('href', paused ? '#i-play' : '#i-pause'); }
      if (!paused) timer = setInterval(() => { if (idx >= n - 1) return setPlay(false); go(idx + 1); }, Math.max(5, c.autoplay_seconds || 8) * 1000);
    };
    // Người xem chạm, vuốt hay bấm phím là dừng tự chạy để họ xem từng trang.
    ['pointerdown', 'touchstart', 'wheel'].forEach(ev => tr.addEventListener(ev, () => { if (!paused) setPlay(false); }, { passive: true }));
    $('#iPrev').addEventListener('click', () => { setPlay(false); go(idx - 1); });
    $('#iNext').addEventListener('click', () => { setPlay(false); go(idx + 1); });
    dots.forEach(d => d.addEventListener('click', () => { setPlay(false); go(+d.dataset.i); }));
    $('#iPlay').addEventListener('click', () => setPlay(paused));
    el.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { setPlay(false); go(idx + 1); e.preventDefault(); }
      if (e.key === 'ArrowLeft') { setPlay(false); go(idx - 1); e.preventDefault(); }
    });
    el.querySelectorAll('[data-seen]').forEach(a => a.addEventListener('click', () => { seen(); close(); }));
    show(0); setPlay(!paused);
    setTimeout(() => tr.focus && tr.focus({ preventScroll: true }), 50);
  }

  /* ---------- Màn hình chức năng chính ---------- */
  const TILES = [
    { id: 'lib', icon: 'h-lib', title: 'Thư viện cây trồng', sub: n => n + ' hồ sơ cây, tìm và lọc', href: '#thu-vien', tone: 'mint' },
    { id: 'tech', icon: 'c-grow', title: 'Kỹ thuật canh tác', sub: () => 'Ánh sáng, nước, đất, mật độ', href: '#chon-ky-thuat', tone: 'lime' },
    { id: 'proc', icon: 'c-cal', title: 'Quy trình sản xuất', sub: () => 'Gieo, chăm sóc, thu hoạch', href: '#chon-quy-trinh', tone: 'sun' },
    { id: 'farm', icon: 'c-rows', title: 'Sổ trại', sub: () => 'Chăm sóc, sâu bệnh, thu hoạch, ảnh', href: '#so-trai', tone: 'lime' },
    { id: 'map', icon: 'c-map', title: 'Bản đồ nông trại', sub: () => 'Khu rau 25 × 200 m (sơ đồ mẫu)', href: '#van-hanh', tone: 'sky' },
    { id: 'shop', icon: 'h-shop', title: 'Sản phẩm và đặt hàng', sub: () => 'Giỏ hàng, ngày giao dự kiến', href: '', tone: 'tomato' },
    { id: 'trace', icon: 'h-qr', title: 'Truy xuất nguồn gốc', sub: () => 'Mã QR cho từng lô rau', href: '#truy-xuat', tone: 'plum', soon: 1 },
    { id: 'tour', icon: 'h-tour', title: 'Tham quan nông trại', sub: () => 'Đặt lịch, xem tận nơi rau đang lớn', href: '#tham-quan', tone: 'teal' },
    { id: 'about', icon: 'h-farm', title: 'About Us', sub: () => 'Câu chuyện nông trại', href: '#gioi-thieu', tone: 'carrot' },
    { id: 'admin', icon: 'h-admin', title: 'Quản trị nông trại', sub: () => 'Dữ liệu, người dùng, nhật ký', href: '#quan-tri', tone: 'slate', admin: 1 }
  ];
  function renderHub(view, o) {
    const tiles = TILES.filter(t => !t.admin || o.isAdmin).map(t =>
      '<a class="tile t-' + t.tone + '" href="' + esc(t.id === 'shop' ? o.cartHref : t.href) + '"><span class="ti">' + U.icon(t.icon) + '</span>' +
      '<span class="tt"><b>' + esc(t.title) + '</b><small>' + esc(t.sub(o.count)) + '</small></span>' + (t.soon ? '<i class="soon">Sắp có</i>' : '') + (t.admin ? '<i class="soon adm">Nội bộ</i>' : '') + '</a>').join('');
    view.innerHTML = '<section class="hub-hero"><img src="images/intro/p1-ruong-xa-lach-s.webp" srcset="images/intro/p1-ruong-xa-lach-s.webp 640w, images/intro/p1-ruong-xa-lach.webp 1920w" sizes="(min-width:560px) 520px, 100vw" alt="Những hàng xà lách xanh dưới nắng sớm" width="1920" height="720" style="object-position:50% 70%">' +
      '<div class="hh-c"><p class="kick">Tươi lành từ nông trại</p><h1>HUESA SMART FARM</h1><a class="hh-re" href="#chao">' + U.icon('play') + 'Xem lại giới thiệu</a></div></section>' +
      '<h2 class="hub-h">Khám phá</h2><nav class="hub" aria-label="Chức năng chính">' + tiles + '</nav>' +
      '<p class="small pad hub-meta">' + esc(o.meta) + '</p>';
  }
  function renderTrace(view) {
    view.innerHTML = '<div class="pg-h">' + U.icon('h-qr') + '<h1>Truy xuất nguồn gốc</h1></div><section class="sec"><p class="pad">Phần này sắp có. Mỗi lô rau sẽ có một mã QR: khách quét mã để xem cây gì, gieo ngày nào, ở luống nào, thu hoạch và đóng gói ngày nào, theo nhật ký sản xuất của trại.</p>' +
      '<p class="pad small">Cần có nhật ký sản xuất thật trên máy chủ trước khi làm phần này.</p><div class="btns pad"><a class="btn" href="#trang-chinh">Về trang chính</a></div></section>';
  }
  /* ---------- Đặt lịch tham quan nông trại (bản thử: lưu trên máy này) ---------- */
  const TOUR_KEY = 'huesa.tours';
  const SLOTS = ['08:00', '09:30', '14:00', '15:30'];
  const STOPS = [['c-tray', 'Vườn ươm', 'Khay hạt mới gieo và cây con sắp xuống luống'], ['c-grow', 'Khu rau 5.000 m²', 'Các luống rau đang lớn, đúng tiến độ vụ đang trồng'],
    ['i-fruit', 'Vườn măng cụt và sầu riêng', 'Mỗi vườn khoảng 1,5 ha'], ['c-box', 'Khu sơ chế, đóng gói', 'Rau được rửa, phân loại và đóng gói trước khi giao']];
  function tours() { try { return JSON.parse(localStorage.getItem(TOUR_KEY) || '[]'); } catch (e) { return []; } }
  function saveTours(a) { try { localStorage.setItem(TOUR_KEY, JSON.stringify(a)); return true; } catch (e) { return false; } }
  function ymd(d) { return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function vnDate(s) { const p = String(s).split('-'); return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : s; }
  function tourList() {
    const a = tours();
    if (!a.length) return '<p class="small pad">Chưa có lịch nào trên máy này.</p>';
    return '<ul class="tour-list">' + a.map((t, i) => '<li><div><b>' + esc(vnDate(t.date)) + ' · ' + esc(t.slot) + '</b><small>' + esc(t.people) + ' người · ' + esc(pkgName(t)) + (t.total ? ' · ' + vnd(t.total) : ' · miễn phí') + ' · ' + esc(t.name) + ' · ' + esc(t.phone) + (t.note ? ' · ' + esc(t.note) : '') + '</small></div>' +
      '<button type="button" class="btn sm" data-del="' + i + '">Hủy</button></li>').join('') + '</ul>';
  }
  /* Gói tham quan (góp ý 14/12). Giá là GIÁ MẪU Dang đưa làm ví dụ, trại xác nhận sau. */
  const PRICE = { lunch: 150000, dinner: 150000, room: 150000 };
  const vnd = n => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + ' đ';
  const pkgName = t => t.stay ? 'Ở lại qua đêm' + (t.lunch ? ' + cơm trưa' : '') : t.lunch ? 'Tham quan + cơm trưa' : 'Tham quan miễn phí';
  const tourTotal = (people, lunch, stay) => (people > 0 ? people : 0) * ((lunch ? PRICE.lunch : 0) + (stay ? PRICE.dinner + PRICE.room : 0));
  const PKGS = [
    ['Loại 1 · Miễn phí', '0 đ', 'Vào cổng tham quan vườn rau, vườn cây ăn trái cùng người của trại.'],
    ['Thêm suất cơm trưa', vnd(PRICE.lunch) + '/người', 'Cơm trưa ưu tiên rau của trại, nước uống và trái cây của trại (cà chua bi, măng cụt). Bạn chọn khi đặt lịch.'],
    ['Ở lại qua đêm', vnd(PRICE.dinner + PRICE.room) + '/người', 'Cơm tối ' + vnd(PRICE.dinner) + ' và phòng nghỉ ' + vnd(PRICE.room) + ' cho 1 người, 1 đêm.']
  ];
  function renderTour(view, toast, o) {
    o = o || {};
    const t1 = new Date(); t1.setDate(t1.getDate() + 1);
    view.innerHTML = '<section class="hub-hero tour-hero"><img src="images/intro/p5-toan-canh-s.webp" srcset="images/intro/p5-toan-canh-s.webp 640w, images/intro/p5-toan-canh.webp 1920w" sizes="(min-width:560px) 520px, 100vw" alt="Toàn cảnh nông trại nhìn từ trên cao" width="1920" height="1080">' +
      '<div class="hh-c"><p class="kick">Tham quan nông trại</p><h1>Đến tận vườn, xem rau đang lớn</h1></div></section>' +
      '<section class="sec"><div class="sec-h">' + U.icon('c-rows', 'ci') + '<h2>Bạn sẽ thấy</h2></div><ol class="tour-stops">' +
      STOPS.map(x => '<li><span class="ic">' + U.icon(x[0].replace(/^i-/, '')) + '</span><span><b>' + esc(x[1]) + '</b><small>' + esc(x[2]) + '</small></span></li>').join('') + '</ol>' +
      '<p class="small pad">Lịch trình mẫu, khoảng 90 phút. Giờ đón khách và số khách mỗi đoàn là giả định, trại sẽ chốt sau.</p></section>' +
      '<section class="sec"><div class="sec-h">' + U.icon('tag', 'ci') + '<h2>Gói tham quan</h2></div><ul class="tour-pk">' +
      PKGS.map(x => '<li><div><b>' + esc(x[0]) + '</b><small>' + esc(x[2]) + '</small></div><span class="pk-p">' + esc(x[1]) + '</span></li>').join('') + '</ul>' +
      '<p class="small pad"><span class="gd">Giá mẫu</span> Giá ghi theo ví dụ, trại sẽ xác nhận khi gọi lại.</p></section>' +
      '<section class="sec"><div class="sec-h">' + U.icon('c-cal', 'ci') + '<h2>Đặt lịch tham quan</h2></div>' +
      '<form id="tourF" class="tour-f pad" novalidate>' +
      '<label>Ngày<input type="date" name="date" required min="' + ymd(t1) + '" value="' + ymd(t1) + '"></label>' +
      '<fieldset><legend>Giờ</legend><div class="slots">' + SLOTS.map((h, i) => '<label><input type="radio" name="slot" value="' + h + '"' + (i ? '' : ' checked') + '><span>' + h + '</span></label>').join('') + '</div></fieldset>' +
      '<label>Số người<input type="number" name="people" min="1" max="30" value="2" inputmode="numeric" required></label>' +
      '<fieldset class="tour-opt"><legend>Chọn thêm</legend>' +
      '<label><input type="checkbox" name="lunch"><span><b>Dùng cơm trưa tại trại</b><small>' + vnd(PRICE.lunch) + '/người: cơm, rau trại, nước uống, cà chua bi, măng cụt</small></span></label>' +
      '<label><input type="checkbox" name="stay"><span><b>Ở lại qua đêm</b><small>' + vnd(PRICE.dinner + PRICE.room) + '/người: cơm tối và phòng nghỉ 1 đêm</small></span></label></fieldset>' +
      '<p class="tour-sum" id="tourSum" aria-live="polite"></p>' +
      '<label>Họ tên<input name="name" autocomplete="name" required></label>' +
      '<label>Điện thoại<input type="tel" name="phone" autocomplete="tel" inputmode="tel" required></label>' +
      '<label>Ghi chú<textarea name="note" rows="2" placeholder="Ví dụ: có trẻ nhỏ, muốn xem vườn sầu riêng">' + esc(o.note || '') + '</textarea></label>' +
      '<p class="small" id="tourErr" role="alert"></p>' +
      '<button class="btn pri" type="submit">Đặt lịch</button></form>' +
      '<p class="small pad">Bản thử: lịch chỉ lưu trên máy này, chưa gửi cho trại. Khi có máy chủ, lịch sẽ tới thẳng trại và trại gọi lại xác nhận.</p></section>' +
      '<section class="sec"><div class="sec-h">' + U.icon('c-box', 'ci') + '<h2>Lịch đã đặt trên máy này</h2></div><div id="tourL">' + tourList() + '</div></section>';
    const f = view.querySelector('#tourF'), err = view.querySelector('#tourErr'), L = view.querySelector('#tourL'), sum = view.querySelector('#tourSum');
    const ck = n => !!(f.querySelector('[name=' + n + ']') || {}).checked;
    const drawSum = () => {
      const n = parseInt((f.querySelector('[name=people]') || {}).value, 10) || 0, tot = tourTotal(n, ck('lunch'), ck('stay'));
      sum.innerHTML = tot ? 'Tạm tính: <b>' + vnd(tot) + '</b> cho ' + n + ' người (giá mẫu)' : 'Tham quan miễn phí, không tính phí.';
    };
    f.addEventListener('input', drawSum); f.addEventListener('change', drawSum); drawSum();
    f.addEventListener('submit', e => {
      e.preventDefault();
      const g = n => (f.querySelector('[name=' + n + ']') || {}).value || '';
      const slot = (f.querySelector('[name=slot]:checked') || {}).value || '';
      const r = { date: g('date'), slot, people: parseInt(g('people'), 10), name: g('name').trim(), phone: g('phone').trim(), note: g('note').trim(), lunch: ck('lunch'), stay: ck('stay'), at: new Date().toISOString() };
      r.total = tourTotal(r.people, r.lunch, r.stay);
      const bad = [];
      if (!r.date || r.date < ymd(t1)) bad.push('ngày (từ ngày mai trở đi)');
      if (!slot) bad.push('giờ');
      if (!(r.people >= 1 && r.people <= 30)) bad.push('số người (1 – 30)');
      if (!r.name) bad.push('họ tên');
      if (!/^[+\d][\d\s.-]{7,}$/.test(r.phone)) bad.push('số điện thoại');
      if (bad.length) { err.textContent = 'Kiểm tra lại: ' + bad.join(', ') + '.'; return; }
      err.textContent = '';
      const a = tours(); a.push(r);
      if (!saveTours(a)) { err.textContent = 'Máy này không cho lưu dữ liệu, chưa đặt được.'; return; }
      L.innerHTML = tourList(); f.querySelector('[name=name]').value = ''; f.querySelector('[name=phone]').value = ''; f.querySelector('[name=note]').value = ''; f.querySelector('[name=lunch]').checked = false; f.querySelector('[name=stay]').checked = false; drawSum();
      toast('Đã ghi lịch ' + vnDate(r.date) + ' lúc ' + r.slot + ' trên máy này.');
    });
    L.addEventListener('click', e => {
      const b = e.target.closest('[data-del]'); if (!b) return;
      const a = tours(); a.splice(+b.dataset.del, 1); saveTours(a); L.innerHTML = tourList(); toast('Đã hủy lịch.');
    });
  }
  window.Intro = { renderIntro, renderHub, renderTrace, renderTour, close, seen, hasSeen: () => { try { return localStorage.getItem('huesa.pref.introSeen') === '1'; } catch (e) { return false; } } };
})();
