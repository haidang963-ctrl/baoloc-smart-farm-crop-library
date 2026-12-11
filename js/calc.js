/* Tính toán dùng chung: định dạng số, kế hoạch tính ngược từ đơn hàng (giống sheet DON_HANG),
   giá thành/kg (giống sheet BAO_CAO). Mọi kết quả kế thừa nhãn GIẢ ĐỊNH nếu đầu vào là giả định. */
(function () {
  const nf = (d = 0) => new Intl.NumberFormat('vi-VN', { maximumFractionDigits: d, minimumFractionDigits: 0 });
  function fmtN(x, d) {
    if (x == null || !isFinite(x)) return '';
    if (d == null) d = Math.abs(x) >= 1000 ? 0 : Math.abs(x) >= 100 ? 1 : Math.abs(x) >= 10 ? 1 : Math.abs(x) >= 1 ? 2 : 3;
    return nf(d).format(x);
  }
  const money = x => (x == null || !isFinite(x)) ? '–' : nf(0).format(Math.round(x)) + ' đ';
  const pct = x => (x == null || !isFinite(x)) ? '–' : nf(0).format(x * 100) + '%';

  // Giá trị số dùng để tính: v, nếu không có thì trung bình lo–hi.
  function val(p) {
    if (!p || p.status === 'chua_co') return null;
    if (typeof p.v === 'number') return p.v;
    if (typeof p.lo === 'number' && typeof p.hi === 'number') return (p.lo + p.hi) / 2;
    if (typeof p.lo === 'number') return p.lo;
    if (typeof p.hi === 'number') return p.hi;
    return null;
  }
  // Hiển thị thông số; trả về {main, unit, extra} hoặc null nếu chưa có dữ liệu.
  function show(p) {
    if (!p || p.status === 'chua_co') return null;
    let u = p.unit || '';
    const isRate = u === 'tỷ lệ';
    const f = x => isRate ? fmtN(x * 100, 0) : fmtN(x);
    if (isRate) u = '%';
    if (p.text) return { main: p.text, unit: '', text: true };
    let main = '';
    if (typeof p.lo === 'number' && typeof p.hi === 'number') main = p.lo === p.hi ? f(p.lo) : f(p.lo) + ' – ' + f(p.hi);
    else if (typeof p.v === 'number') main = f(p.v);
    else if (typeof p.min === 'number' && typeof p.max === 'number') main = f(p.min) + ' – ' + f(p.max);
    let extra = '';
    if ((typeof p.v === 'number' || typeof p.lo === 'number') && (typeof p.min === 'number' || typeof p.max === 'number'))
      extra = 'tối thiểu ' + (p.min != null ? f(p.min) : '–') + ' · tối đa ' + (p.max != null ? f(p.max) : '–');
    if (!main) return null;
    return { main, unit: u, extra };
  }
  const worst = sts => ['chua_co', 'gia_dinh', 'tham_khao', 'da_xac_minh'].find(s => sts.includes(s)) || 'chua_co';

  // Ngày (chỉ ngày, giờ địa phương)
  const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
  const addD = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + Math.round(n));
  const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const parseD = s => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? new Date(+m[1], m[2] - 1, +m[3]) : null; };
  const dmy = d => d ? String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear() : '–';

  function inputs(crop, S) {
    const P = crop.params || {};
    const g = k => val(P[k]);
    return {
      ns: g('yield.kg_m2'), tp: g('yield.marketable') ?? S.marketable, reserve: g('seed.reserve') ?? S.reserve,
      dens: g('density.theory_m2'), germ: g('seed.germ_rate') ?? S.germ_rate, surv: g('seed.survival') ?? S.survival,
      perg: g('seed.per_g'), nursery: g('nursery.days') ?? 0, dat: g('growth.dat'), price: g('price.ref'),
      statuses: ['yield.kg_m2', 'density.theory_m2', 'growth.dat', 'price.ref'].map(k => (P[k] || {}).status || 'chua_co')
    };
  }

  // Giá thành/kg theo BAO_CAO: biến phí theo m² và theo kg + định phí phân bổ theo m² luống/năm.
  function cost(crop, S, scenarioKey) {
    const I = inputs(crop, S), N = crop.cost_norms || {};
    const hr = S.labor_day / S.labor_hours_per_day;
    const r = { hourly: hr, items: [], ok: true, missing: [] };
    if (!I.ns) { r.ok = false; r.missing.push('năng suất'); }
    let seed = 0;
    if (N.plant_material_m2 > 0) seed = N.plant_material_m2;
    else if (N.seed_price_g > 0 && I.dens && I.perg) seed = I.dens / (I.germ * I.surv) / I.perg * N.seed_price_g;
    r.items = [
      ['Hạt / cây giống', seed], ['Phân bón', N.fertilizer_m2 || 0], ['Thuốc BVTV', N.pesticide_m2 || 0],
      ['Nước, điện tưới', N.water_power_m2 || 0], ['Giá thể, khay', N.substrate_m2 || 0], ['Công chăm sóc', (N.care_h_m2 || 0) * hr]
    ];
    r.var_m2 = r.items.reduce((a, b) => a + b[1], 0);
    r.var_kg_direct = (N.harvest_h_kg || 0) * hr + (N.packaging_kg || 0);
    r.kgtp_m2 = I.ns ? I.ns * I.tp : null;
    r.var_kg = r.kgtp_m2 ? r.var_m2 / r.kgtp_m2 + r.var_kg_direct : null;
    const months = (crop.calendar || []).filter(x => x === 'T' || x === 'x').length;
    const dat = I.dat;
    r.cycles = dat ? (dat >= 120 ? Math.min(1, 365 / (dat + S.rest_days)) : 365 * (months / 12) / (dat + S.rest_days)) * S.bed_utilization : null;
    r.kg_m2_yr = r.kgtp_m2 && r.cycles ? r.kgtp_m2 * r.cycles : null;
    const sc = S.scenarios[scenarioKey] || S.scenarios.hien_tai;
    const veg = (S.veg_zones || []).includes(crop.zone);
    let fixed_m2 = 0;
    if (veg) {
      fixed_m2 = sc.general_fixed_year / sc.veg_area_m2;
      const zf = (sc.zone_fixed_year || {})[crop.zone], za = (sc.zone_area_m2 || {})[crop.zone];
      if (zf && za) fixed_m2 += zf / za;
    }
    r.fixed_m2_yr = fixed_m2; r.veg = veg; r.scenario = sc;
    r.fixed_kg = r.kg_m2_yr ? fixed_m2 / r.kg_m2_yr : null;
    r.full_kg = r.var_kg != null ? r.var_kg + (r.fixed_kg || 0) : null;
    r.price = I.price;
    r.profit_kg = r.full_kg != null && I.price ? I.price - r.full_kg : null;
    r.min_order = r.profit_kg > 0 ? Math.ceil(S.delivery_cost / r.profit_kg) : null;
    r.status = worst([N.status || 'gia_dinh', ...I.statuses.slice(0, 3), S.status]);
    return r;
  }

  // Kế hoạch tính ngược cho một dòng đơn (theo DON_HANG).
  function plan(crop, S, o, scenarioKey) {
    const I = inputs(crop, S), r = { warn: [] };
    r.kg = +o.kg || 0;
    r.area = I.ns ? r.kg / (I.ns * I.tp) * (1 + I.reserve) : null;
    r.beds = r.area != null ? Math.ceil(r.area / S.bed_area_m2) : null;
    r.plants = r.area != null && I.dens ? Math.ceil(r.area * I.dens) : null;
    r.seed_g = r.plants && I.perg ? r.plants / (I.germ * I.surv) / I.perg : null;
    // Ngày giao dự kiến = ngày xuống giống + ngày vườn ươm + ngày trồng→thu + ngày thu hoạch + ngày vận chuyển
    r.t_nursery = I.nursery || 0; r.t_field = I.dat;
    r.t_harvest = o.harvest_days === '' || o.harvest_days == null ? S.harvest_to_delivery_days : +o.harvest_days;
    r.t_transport = o.transport_days === '' || o.transport_days == null ? (S.transport_days ?? 1) : +o.transport_days;
    r.sow = parseD(o.sow) || today();
    if (I.dat) {
      r.t_total = r.t_nursery + r.t_field + r.t_harvest + r.t_transport;
      r.plant = addD(r.sow, r.t_nursery);
      r.harvest = addD(r.plant, r.t_field);
      r.delivery = addD(r.harvest, r.t_harvest + r.t_transport);
      const c = (crop.calendar || [])[r.sow.getMonth()];
      r.season = c === 'T' ? 'Tốt' : c === 'x' ? 'Được' : 'Ngoài thời vụ';
      if (r.season === 'Ngoài thời vụ') r.warn.push('Gieo ngoài thời vụ');
      if (r.sow < today()) r.warn.push('Ngày xuống giống đã qua');
      const need = parseD(o.need);
      if (need && r.delivery > need) {
        r.warn.push('Trễ ' + Math.round((r.delivery - need) / 864e5) + ' ngày so với ngày khách cần');
        r.latest_sow = addD(need, -r.t_total);
      }
    } else r.warn.push('Thiếu thời gian sinh trưởng, không tính được ngày giao');
    r.price = +o.price > 0 ? +o.price : I.price;
    r.price_src = +o.price > 0 ? 'Cố định theo đơn' : I.price ? 'Tham chiếu thư viện' : 'CHƯA CÓ GIÁ';
    r.revenue = r.price ? r.kg * r.price : null;
    const c = cost(crop, S, scenarioKey);
    r.cost_kg = c.full_kg;
    r.ship = o.ship === '' || o.ship == null ? S.delivery_cost : +o.ship;
    r.cost_total = c.full_kg != null ? c.full_kg * r.kg + r.ship : null;
    r.profit_kg = r.price && c.full_kg != null ? r.price - c.full_kg : null;
    r.profit = r.profit_kg != null ? r.profit_kg * r.kg - r.ship : null;
    r.margin = r.profit != null && r.revenue ? r.profit / r.revenue : null;
    r.min_order = r.profit_kg == null ? null : r.profit_kg <= 0 ? 'Lỗ mọi quy mô' : r.ship === 0 ? 0 : Math.ceil(r.ship / r.profit_kg);
    if (!I.ns) r.warn.push('Thiếu năng suất');
    if (!r.price) r.warn.push('Thiếu giá bán');
    if (r.profit_kg != null && r.profit_kg <= 0) r.warn.push('Lỗ trên mỗi kg');
    if (typeof r.min_order === 'number' && r.kg < r.min_order) r.warn.push('Dưới đơn tối thiểu');
    r.status = worst([...(+o.price > 0 ? I.statuses.slice(0, 3) : I.statuses), c.status]);
    return r;
  }

  window.Calc = { fmtN, money, pct, val, show, worst, today, addD, iso, parseD, dmy, cost, plan, inputs };
})();
