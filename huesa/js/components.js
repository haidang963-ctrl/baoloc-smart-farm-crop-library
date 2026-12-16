/* Component dùng chung: mỗi hàm nhận dữ liệu cây (JSON) + schema và trả về HTML.
   Không có thông tin riêng của loại cây nào ở đây: thêm cây = thêm file JSON. */
(function () {
  const C = window.Calc;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (id, cls) => '<svg' + (cls ? ' class="' + cls + '"' : '') + ' aria-hidden="true"><use href="#i-' + id + '"/></svg>';
  let SCHEMA = null;
  const label = k => (SCHEMA && SCHEMA.fields[k]) || k;
  const stLabel = s => (SCHEMA && SCHEMA.statuses[s] ? SCHEMA.statuses[s].label : s);
  const dot = s => '<i class="st st-' + esc(s) + '" title="' + esc(stLabel(s)) + '" role="img" aria-label="' + esc(stLabel(s)) + '"></i>';
  const badge = s => '<span class="badge b-' + esc(s) + '">' + dot(s) + esc(stLabel(s)) + '</span>';
  const NODATA = '<span class="nodata">Chưa có dữ liệu</span>';

  function legend() {
    return '<div class="legend">' + ['da_xac_minh', 'tham_khao', 'gia_dinh', 'chua_co'].map(s => '<span>' + dot(s) + esc(stLabel(s)) + '</span>').join('') + '</div>';
  }
  // Giá trị cho thẻ: nếu có min/max thì hiện khoảng, giá trị tối ưu đưa xuống dòng phụ.
  function cardValue(p) {
    if (!p || p.status === 'chua_co') return null;
    if (typeof p.min === 'number' && typeof p.max === 'number' && !p.text) {
      const s = C.show(Object.assign({}, p, { v: undefined, lo: p.min, hi: p.max }));
      const o = C.show(Object.assign({}, p, { min: undefined, max: undefined }));
      return { main: s.main, unit: s.unit, opt: o && o.main !== s.main ? 'Tối ưu: ' + o.main + ' ' + o.unit : '' };
    }
    const s = C.show(p);
    return s ? { main: s.main, unit: s.unit, text: s.text } : null;
  }
  function pill(crop, keys) {
    const P = crop.params || {};
    for (const k of keys) {
      const v = cardValue(P[k]);
      if (v) return { html: '<div class="pill">' + esc(v.main) + (v.unit ? '<small>' + esc(v.unit) + '</small>' : '') + '</div>', key: k, st: P[k].status, opt: v.opt, text: v.text };
    }
    return { html: '<div class="pill">' + NODATA + '</div>', key: keys[0], st: 'chua_co' };
  }
  function subs(crop, keys, max) {
    const P = crop.params || {};
    const out = [];
    for (const k of keys) {
      const s = C.show(P[k]);
      if (s) out.push(esc(label(k)) + ': ' + esc(s.main) + (s.unit ? ' ' + esc(s.unit) : '') + dot(P[k].status));
      if (out.length >= (max || 2)) break;
    }
    return out;
  }

  function EnvCard(card, crop) {
    const p = pill(crop, card.primary);
    const sub = (p.opt ? [esc(p.opt) + dot(p.st)] : []).concat(subs(crop, card.secondary, p.opt ? 1 : 2));
    return '<button class="env" data-card="' + esc(card.id) + '" aria-label="' + esc(card.title) + ': xem chi tiết">' + icon(card.icon) +
      '<h3>' + esc(card.title) + dot(p.st) + '</h3>' + p.html + (sub.length ? '<div class="sub">' + sub.join('<br>') + '</div>' : '') + '</button>';
  }
  function CultCard(card, crop) {
    const p = pill(crop, card.primary);
    const sub = (p.opt ? [esc(p.opt)] : []).concat(subs(crop, card.secondary, 2));
    return '<button class="pc" data-card="' + esc(card.id) + '">' + icon(card.icon) + '<h3>' + esc(card.title) + '</h3>' +
      p.html.replace('class="pill"', 'class="pill' + (p.text ? ' t' : '') + '"') + dot(p.st) +
      (sub.length ? '<div class="sub">' + sub.join('<br>') + '</div>' : '') + '</button>';
  }
  // Nhóm hiển thị cho khách: 4 nhóm lớn, suy ra từ group_name trong dữ liệu.
  const CATS = [
    { id: 'la', name: 'Rau lá', short: 'Rau lá', icon: 'leaf' },
    { id: 'cu', name: 'Rau ăn củ, quả', short: 'Rau củ, quả', icon: 'root' },
    { id: 'bong', name: 'Rau ăn bông', short: 'Rau ăn bông', icon: 'flower' },
    { id: 'trai', name: 'Cây ăn trái', short: 'Cây ăn trái', icon: 'fruit' }];
  const CAT_OF_GROUP = { 'Cây ăn trái': 'trai', 'Cây lâu năm': 'trai', 'Củ gia vị': 'cu', 'Rau ăn củ': 'cu', 'Rau quả': 'cu', 'Rau ăn quả': 'cu', 'Rau ăn củ, quả': 'cu', 'Rau ăn bông': 'bong', 'Rau họ đậu': 'cu', 'Củ': 'cu', 'Rau ăn thân củ': 'cu', 'Rau gia vị/củ': 'cu', 'Rau thân/củ': 'cu' };
  function catOf(crop) { const id = CAT_OF_GROUP[crop.group] || 'la'; return CATS.find(c => c.id === id); }
  function placeholder(crop) {
    const ini = (crop.name_vi || '?').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    return '<div class="ph"><svg viewBox="0 0 120 120" style="width:55%;height:auto" aria-hidden="true"><use href="#i-logo"/></svg></div><figcaption>Chưa có ảnh ' + esc(crop.name_vi) + '. Thêm ảnh chụp tại trại vào hồ sơ.</figcaption>';
  }
  // Nút trên header xanh (ví dụ Dinh dưỡng): chạm mở bảng chi tiết.
  function HeroBtn(card, crop) {
    const P = crop.params || {}, k = card.primary.find(k => P[k] && P[k].status !== 'chua_co'), s = k ? C.show(P[k]) : null;
    return '<button class="chip-b" data-card="' + esc(card.id) + '" aria-label="' + esc(card.title) + ': xem bảng chi tiết">' + icon(card.icon) +
      '<span>' + esc(card.title) + '<small>' + (s ? esc(s.main + ' ' + s.unit) : 'Chưa có dữ liệu') + '</small></span></button>';
  }
  function Hero(crop, schema) {
    const imgs = crop.images || [];
    const figs = imgs.length ? imgs.map((im, i) => '<figure' + (im.kind === 'pack' ? ' class="pk"' : '') + '><img src="' + esc(im.src) + '" alt="' + esc(im.alt || crop.name_vi) + '" width="' + (im.w || 800) + '" height="' + (im.h || 1000) + '"' + (im.focus ? ' style="object-position:' + esc(im.focus) + '"' : '') + ' onerror="this.style.visibility=\'hidden\'"' +
      (i ? ' loading="lazy"' : ' fetchpriority="high"') + ' decoding="async">' + (im.credit || im.author ? '<figcaption>' + esc(im.credit || ('Ảnh: ' + im.author + (im.license ? ' · ' + im.license : '') + ' · ' + (im.source || ''))) + '</figcaption>' : '') + '</figure>').join('')
      : '<figure>' + placeholder(crop) + '</figure>';
    return '<section class="hero" aria-label="Hồ sơ ' + esc(crop.name_vi) + '">' +
      '<div class="hero-h"><svg class="mono" viewBox="0 0 48 48" aria-hidden="true"><use href="#i-logo"/></svg><div><h1>' + esc(crop.name_vi) + '</h1>' +
      (crop.name_en ? '<p class="en">' + esc(crop.name_en) + '</p>' : '') + (crop.name_sci ? '<p class="sci">' + esc(crop.name_sci) + '</p>' : '') + '</div>' +
      '<div class="hero-r">' + (k => '<button type="button" class="chip-w" data-cat="' + k.id + '" aria-haspopup="dialog" aria-label="Nhóm ' + esc(k.name) + ': chọn nhóm và cây khác">' + icon(k.icon) + '<span>' + esc(k.short) + '</span>' + icon('down') + '</button>')(catOf(crop)) +
      (schema.hero_cards || []).map(c => HeroBtn(c, crop)).join('') + '</div></div>' +
      '<div class="stage"><div class="gallery" id="gallery" tabindex="0" aria-label="Ảnh cây, vuốt ngang để xem ảnh khác">' + figs + '</div>' +
      '<div class="envcol">' + schema.env_cards.map(c => EnvCard(c, crop)).join('') + '</div>' +
      '<div class="code">Mã cây: <b>' + esc(crop.variety_id) + '</b></div></div>' +
      '<div class="dots" id="dots">' + (imgs.length > 1 ? imgs.map((_, i) => '<button aria-label="Ảnh ' + (i + 1) + '" data-i="' + i + '"' + (i ? '' : ' aria-current="true"') + '></button>').join('') : '') + '</div></section>';
  }
  function CultStrip(crop, schema) {
    return '<section class="sec" aria-label="Thông số canh tác chính"><div class="sec-h">' + icon('sprout') + '<h2>Thông số canh tác chính</h2><span class="hint">Vuốt ngang' + icon('dright') + '</span></div>' +
      '<div class="hs" id="hs">' + schema.cult_cards.map(c => CultCard(c, crop)).join('') + '</div>' +
      '<div class="hs-nav"><button id="hsPrev" aria-label="Thẻ trước">' + icon('left') + '</button><div class="track" aria-hidden="true"><div class="thumb" id="hsThumb"></div></div><button id="hsNext" aria-label="Thẻ sau">' + icon('right') + '</button></div>' +
      legend() + '</section>';
  }
  function srcLinks(ids, sources) {
    return (ids || []).map(id => {
      const s = sources[id];
      return s && s.url ? '<a href="' + esc(s.url) + '" target="_blank" rel="noopener" title="' + esc(s.title) + '">' + esc(id) + '</a>' : '<span title="' + esc(s ? s.title : '') + '">' + esc(id) + '</span>';
    }).join(', ');
  }
  function ParamRows(keys, crop, sources) {
    const P = crop.params || {};
    return '<ul class="rows">' + keys.map(k => {
      const p = P[k] || { status: 'chua_co' };
      const s = C.show(p);
      return '<li><span class="k">' + esc(label(k)) + '</span><span class="v' + (s && s.text ? ' t' : '') + '">' + (s ? esc(s.main) + (s.unit ? ' ' + esc(s.unit) : '') : NODATA) + '</span>' +
        '<span class="m">' + badge(p.status || 'chua_co') + (s && s.extra ? '<span>' + esc(s.extra) + '</span>' : '') +
        (p.src && p.src.length ? '<span class="srcs">Nguồn: ' + srcLinks(p.src, sources) + '</span>' : '') + (p.updated ? '<span>Cập nhật ' + esc(C.dmy(C.parseD(p.updated))) + '</span>' : '') + '</span>' +
        (p.local_edit ? '<span class="n"><b>Đã sửa trên thiết bị ' + esc(C.dmy(C.parseD(p.local_edit))) + '</b></span>' : '') + (p.note ? '<span class="n">' + esc(p.note) + '</span>' : '') + '</li>';
    }).join('') + '</ul>';
  }
  const MN = ['T1', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'T8', 'T9', 'T10', 'T11', 'T12'];
  function Calendar(crop, S) {
    const cal = crop.calendar || [];
    const cl = (S.climate_bao_loc || {}).months || [];
    const mx = Math.max(1, ...cl.map(m => m.rain_mm || 0));
    return '<div class="months" role="list">' + MN.map((m, i) => '<div role="listitem" class="m-' + esc(cal[i] || '_') + '" title="' + (cal[i] === 'T' ? 'Tốt' : cal[i] === 'x' ? 'Được' : 'Không nên') + '">' + m + '</div>').join('') + '</div>' +
      (cl.length ? '<div class="rain" aria-label="Lượng mưa Bảo Lộc theo tháng">' + cl.map(m => '<i style="height:' + Math.round(m.rain_mm / mx * 100) + '%" title="T' + m.month + ': ' + C.fmtN(m.rain_mm, 0) + ' mm"></i>').join('') + '</div>' +
        '<p class="small pad">Ô xanh đậm: gieo tốt · xanh nhạt: được · xám: không nên. Cột xanh dương: mưa trung bình Bảo Lộc (S1, 62–458 mm/tháng).</p>' : '');
  }
  // Quy trình: tự dựng từ thông số (ươm, trồng, thu, bảo quản). Hồ sơ có "process" riêng thì dùng bản đó.
  function stages(crop, S) {
    if (Array.isArray(crop.process) && crop.process.length) return crop.process;
    const P = crop.params || {}, v = k => C.val(P[k]);
    const sh = k => { const s = C.show(P[k]); return s ? label(k) + ': ' + s.main + (s.unit ? ' ' + s.unit : '') : null; };
    const n = v('nursery.days') || 0, dat = v('growth.dat'), h = v('nursery.hardening');
    const out = [];
    if (n > 0) out.push({ d0: 0, d1: n, title: 'Gieo ươm', keys: ['nursery.tray', 'temp.germ', 'germination.days', 'seed.per_g'], lines: [sh('nursery.days')] });
    if (n > 0 && h) out.push({ d0: n - h, d1: n, title: 'Luyện cây con', keys: ['nursery.hardening'], lines: [] });
    out.push({ d0: n, d1: n, title: n > 0 ? 'Làm đất, trồng cây con' : 'Làm đất, gieo thẳng', keys: ['soil.bed', 'soil.ph', 'spacing.in_row', 'spacing.row', 'spacing.rows_per_bed'], lines: [] });
    if (dat) out.push({ d0: n, d1: n + dat, title: 'Chăm sóc, tưới, theo dõi sâu bệnh', keys: ['water.daily', 'water.method', 'water.adjust', 'temp.day', 'pests.main'], lines: [] });
    if (dat) out.push({ d0: n + dat, d1: n + dat + (v('growth.harvest_span') || 0), title: 'Thu hoạch', keys: ['harvest.cycle', 'yield.kg_m2', 'product.spec'], lines: [] });
    out.push({ d0: n + (dat || 0), d1: n + (dat || 0) + S.harvest_to_delivery_days, title: 'Sơ chế, bảo quản, giao hàng', keys: ['storage.temp', 'storage.rh', 'storage.days'], lines: ['Từ thu đến giao: ' + S.harvest_to_delivery_days + ' ngày (CAI_DAT, giả định)'] });
    return out.map(s => Object.assign(s, { lines: s.lines.filter(Boolean).concat(s.keys.map(k => { const t = sh(k); return t ? { t, st: P[k].status } : null; }).filter(Boolean)) }));
  }
  function Timeline(crop, S, start) {
    return '<ol class="tl">' + stages(crop, S).map(s => {
      const dd = s.d0 === s.d1 ? 'Ngày ' + C.fmtN(s.d0, 0) : 'Ngày ' + C.fmtN(s.d0, 0) + ' → ' + C.fmtN(s.d1, 0);
      const dates = start ? ' · ' + C.dmy(C.addD(start, s.d0)) + (s.d0 !== s.d1 ? ' – ' + C.dmy(C.addD(start, s.d1)) : '') : '';
      return '<li><div class="d">' + esc(dd + dates) + '</div><h3>' + esc(s.title) + '</h3>' + (s.lines || []).map(l => typeof l === 'string' ? '<p>' + esc(l) + '</p>' : '<p>' + esc(l.t) + dot(l.st) + '</p>').join('') + '</li>';
    }).join('') + '</ol>';
  }
  function thumb(c) {
    const ini = (c.name_vi || '?').split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase();
    return c.thumb ? '<img class="th" src="' + esc(c.thumb) + '" alt="" loading="lazy" width="96" height="96" onerror="this.style.visibility=\'hidden\'">' : '<span class="th" aria-hidden="true">' + esc(ini) + '</span>';
  }
  function LibItem(c, fav) {
    return '<a class="item" href="#c-' + esc(c.variety_id) + '">' + thumb(c) + '<div><h3>' + esc(c.name_vi) + (fav ? ' <span class="fav" aria-label="Yêu thích">♥</span>' : '') + '</h3>' +
      '<p>' + esc(c.name_en || '') + (c.name_sci ? ' · <i>' + esc(c.name_sci) + '</i>' : '') + '</p><div class="meta"><span class="tg">Crop ID ' + esc(c.variety_id) + '</span>' + ((c.aliases || []).filter(a => a !== c.variety_id).map(a => '<span class="tg">Mã yêu cầu ' + esc(a) + '</span>').join('')) +
      (c.group ? '<span class="tg">' + esc(c.group) + '</span>' : '') + (c.condition ? '<span class="tg">' + esc(c.condition) + '</span>' : '') +
      (c.das ? '<span class="tg">' + C.fmtN(c.das, 0) + ' ngày</span>' : '') + '</div></div>' +
      '<div title="Mức đầy đủ dữ liệu"><div class="bar"><i style="width:' + Math.round((c.completeness || 0) * 100) + '%"></i></div><span class="small">' + Math.round((c.completeness || 0) * 100) + '%</span></div><span class="more">Xem chi tiết ›</span></a>';
  }
  window.UI = { setSchema: s => (SCHEMA = s), CATS, catOf, esc, icon, dot, badge, legend, label, stLabel, Hero, CultStrip, EnvCard, CultCard, ParamRows, Calendar, Timeline, stages, LibItem, srcLinks, NODATA };
})();
