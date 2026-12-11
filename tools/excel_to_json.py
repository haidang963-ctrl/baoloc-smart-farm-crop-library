#!/usr/bin/env python3
"""Chuyển file Excel thư viện cây trồng HUESA (v2) sang dữ liệu JSON cho app Crop Profile.

Cách dùng:
    python3 -I tools/excel_to_json.py <file.xlsx> <thư mục data>

- Mỗi dòng sheet THU_VIEN (một cây × một điều kiện trồng) -> data/crops/<variety_id>.json
- Hồ sơ nhập tay (không có trong Excel, ví dụ LET-ROM-001) có "origin": "manual" và KHÔNG bị ghi đè.
- data/crops/index.json được dựng lại từ mọi file hồ sơ (cả Excel lẫn nhập tay).
- CAI_DAT, CHI_PHI_CO_DINH, DANH_MUC -> data/settings.json, data/sources.json, data/customers.json

Quy ước nhãn (Excel -> app):
    THỰC TẾ        -> tham_khao  (có nguồn tài liệu, CHƯA khảo nghiệm tại trại)
    GIẢ ĐỊNH       -> gia_dinh
    Hỗn hợp        -> gia_dinh   (một phần có nguồn, chưa tách từng ô: xem ghi chú)
    CẦN KHẢO SÁT/ô trống -> chua_co
    "da_xac_minh" chỉ dùng cho số đo khảo nghiệm tại trại (nhập sau).
"""
import json, os, re, sys, glob, datetime
import openpyxl

UPDATED = "2026-12-11"
CODE_MAP = {  # Mã cây Excel -> Crop ID
    "XL": "LET-LOL", "CN": "BRA-CNG", "CT": "BRA-PAK", "KL": "BRA-KAL", "GU": "ZIN-GIN",
    "NG": "CUR-TUR", "SR": "DUR-ZIB", "MC": "GAR-MAN", "CH": "MUS-BAN", "RT": "HRB-MIX",
    "DQ": "PHA-VUL", "DLE": "CUC-SAT", "SA": "CYM-CIT", "BX": "SPI-OLE", "BCA": "BRA-CAB",
    "CC": "SOL-LYC", "DLA": "POL-FRU",
}
NAME_EN = {
    "XL": "Butterhead / Lollo lettuce", "CN": "Choy sum", "CT": "Pak choi", "KL": "Kale",
    "GU": "Ginger", "NG": "Turmeric", "SR": "Durian", "MC": "Mangosteen", "CH": "Banana",
    "RT": "Culinary herbs", "DQ": "Green bean", "DLE": "Cucumber", "SA": "Lemongrass",
    "BX": "Spinach", "BCA": "Cabbage, Napa cabbage", "CC": "Tomato", "DLA": "Ming aralia",
}


def lab(s):
    s = (s or "").strip().upper()
    if s.startswith("THỰC TẾ"):
        return "tham_khao"
    if s.startswith("GIẢ ĐỊNH") or s.startswith("HỖN HỢP"):
        return "gia_dinh"
    return "chua_co"


def num(v):
    if isinstance(v, (int, float)) and not isinstance(v, bool):
        return v
    return None


def P(status, src, note=None, **kw):
    """Một thông số: v (giá trị), lo/hi (khoảng tối ưu), min/max, unit, text."""
    d = {k: v for k, v in kw.items() if v is not None}
    has = any(k in d for k in ("v", "lo", "hi", "min", "max", "text"))
    d["status"] = status if has else "chua_co"
    d["src"] = src if has else []
    d["updated"] = UPDATED
    if note:
        d["note"] = note
    return d


def src_list(s):
    return [x.strip() for x in re.split(r"[,;]", s or "") if x.strip()]


def main(xlsx, out):
    wb = openpyxl.load_workbook(xlsx)
    os.makedirs(os.path.join(out, "crops"), exist_ok=True)
    ws = wb["THU_VIEN"]
    hdr = [c.value for c in ws[4]]
    col = {h: i for i, h in enumerate(hdr) if h}
    months = ["T%d" % i for i in range(1, 13)]
    seq = {}
    written = []
    for row in ws.iter_rows(min_row=5, values_only=True):
        if not row[0]:
            continue
        g = lambda h: row[col[h]]
        code = g("Mã cây *")
        crop_id = CODE_MAP.get(code, "XXX-" + code)
        seq[crop_id] = seq.get(crop_id, 0) + 1
        vid = "%s-%03d" % (crop_id, seq[crop_id])
        srcs = src_list(g("Nguồn"))
        tech = lab(g("Nhãn thông số kỹ thuật"))
        ylab = lab(g("Nhãn NS"))
        plab = lab(g("Nhãn giá"))
        nlab = lab(g("Nhãn định mức"))
        hang, cay = num(g("Hàng (cm) *")), num(g("Cây (cm) *"))
        dens = round(10000 / (hang * cay), 2) if hang and cay else None
        dli_o, hours = num(g("DLI tối ưu")), num(g("Giờ sáng (h)"))
        ppfd = round(dli_o * 1e6 / (hours * 3600)) if dli_o and hours else None
        ns = num(g("Năng suất (kg/m²/vụ) *"))
        tp = num(g("Tỷ lệ thương phẩm *"))
        mixed = "Nhãn Excel 'Hỗn hợp': một phần có nguồn, xem ghi chú hồ sơ." if (g("Nhãn thông số kỹ thuật") or "").startswith("Hỗn") else None
        hum = g("Chịu ẩm / úng / hạn")
        nursery, dth = num(g("Ngày ươm *")), num(g("Ngày trồng → thu *"))
        params = {
            "light.dli": P(tech, srcs, mixed, lo=num(g("DLI min")), hi=dli_o, unit="mol/m²/ngày"),
            "light.ppfd": P(tech, srcs, "Tính từ DLI tối ưu ÷ giờ chiếu sáng.", v=ppfd, unit="µmol/m²/s"),
            "light.photoperiod": P(tech, srcs, mixed, v=num(g("Giờ sáng (h)")), unit="giờ/ngày"),
            "light.lux": P("gia_dinh", ["CAI_DAT"], "PPFD × 54 lux (hệ số ánh nắng GIẢ ĐỊNH); chỉ tham khảo.", v=round(ppfd * 54, -2) if ppfd else None, unit="lux"),
            "light.shade_max": P(tech, srcs, mixed, v=num(g("Che bóng tối đa (%)")), unit="%"),
            "temp.day": P(tech, srcs, mixed, min=num(g("T ngày min °C")), v=num(g("T tối ưu °C")), max=num(g("T ngày max °C")), unit="°C"),
            "temp.night_min": P(tech, srcs, mixed, v=num(g("T đêm min °C")), unit="°C"),
            "water.daily": P(tech, srcs, mixed, v=num(g("Nước (L/m²/ngày)")), unit="L/m²/ngày"),
            "water.tolerance": P(tech, srcs, mixed, text=hum),
            "soil.ph": P(tech, srcs, mixed, lo=num(g("pH min")), hi=num(g("pH max")), unit="pH"),
            "soil.ec": P(tech, srcs, mixed, lo=num(g("EC min (mS/cm)")), hi=num(g("EC max (mS/cm)")), unit="mS/cm"),
            "growth.dat": P(tech, srcs, mixed, v=dth, unit="ngày"),
            "growth.das": P(tech, srcs, "Ngày ươm + ngày trồng→thu.", v=(nursery or 0) + dth if dth else None, unit="ngày"),
            "growth.harvest_span": P(tech, srcs, None, v=num(g("Ngày thu kéo dài")), unit="ngày"),
            "nursery.days": P(tech, srcs, mixed, v=nursery, unit="ngày"),
            "spacing.in_row": P(tech, srcs, mixed, v=cay, unit="cm"),
            "spacing.row": P(tech, srcs, mixed, v=hang, unit="cm"),
            "density.theory_m2": P(tech, srcs, "10.000 ÷ (hàng × cây), tính trên mặt luống.", v=dens, unit="cây/m²"),
            "density.theory_ha": P(tech, srcs, "Quy đổi từ cây/m² mặt luống, chưa trừ rãnh.", v=round(dens * 10000) if dens else None, unit="cây/ha"),
            "yield.kg_m2": P(ylab, srcs, "Dùng để lập kế hoạch; thay bằng số ô thử." if ns else None, v=ns, unit="kg/m²/vụ"),
            "yield.t_ha": P(ylab, srcs, "Quy đổi từ kg/m² mặt luống.", v=ns * 10 if ns else None, unit="tấn/ha/vụ"),
            "yield.marketable": P("gia_dinh", ["CAI_DAT"], None, v=tp, unit="tỷ lệ"),
            "seed.germ_rate": P("gia_dinh", ["CAI_DAT"], None, v=num(g("Nảy mầm")), unit="tỷ lệ"),
            "seed.per_g": P(tech, srcs, mixed, v=num(g("Hạt/gram")), unit="hạt/g"),
            "seed.survival": P("gia_dinh", ["CAI_DAT"], None, v=num(g("Sống khi trồng")), unit="tỷ lệ"),
            "seed.reserve": P("gia_dinh", ["CAI_DAT"], None, v=num(g("Dự phòng")), unit="tỷ lệ"),
            "pests.main": P(tech, srcs, mixed, text=g("Sâu bệnh chính")),
            "companion": P(tech, srcs, mixed, text=g("Cây xen hợp")),
            "price.ref": P(plab, src_list(g("Nguồn giá")), "Giá chợ/sỉ, chưa phải giá tại vườn.", v=num(g("Giá bán tham chiếu (đ/kg) *")), unit="đ/kg"),
        }
        cost = {
            "seed_price_g": num(g("Giá hạt (đ/g)")), "plant_material_m2": num(g("Giống mua cây/củ (đ/m²/vụ)")),
            "fertilizer_m2": num(g("Phân bón (đ/m²/vụ)")), "pesticide_m2": num(g("Thuốc BVTV (đ/m²/vụ)")),
            "water_power_m2": num(g("Nước, điện tưới (đ/m²/vụ)")), "substrate_m2": num(g("Giá thể, khay (đ/m²/vụ)")),
            "care_h_m2": num(g("Công chăm sóc (giờ/m²/vụ)")), "harvest_h_kg": num(g("Công thu, sơ chế (giờ/kg)")),
            "packaging_kg": num(g("Bao bì, tem (đ/kg)")),
        }
        crop = {
            "schema_version": 1, "origin": "excel_v2",
            "crop_id": crop_id, "variety_id": vid, "variety_name": None,
            "excel": {"ma_ho_so": row[0], "ma_cay": code},
            "name_vi": g("Tên Việt *"), "name_en": NAME_EN.get(code), "name_sci": g("Tên khoa học"),
            "family": g("Họ (luân canh) *"), "group": g("Nhóm"), "condition": g("Điều kiện trồng *"),
            "zone": g("Mã khu sản xuất chính *"), "suitability": str(g("Mức phù hợp") or ""),
            "list": g("Danh sách"), "commercial_value": g("Giá trị thương mại"),
            "images": [],
            "calendar": [(g(m) or "") for m in months],
            "params": params,
            "cost_norms": {"status": nlab, "src": ["THU_VIEN"], "updated": UPDATED, **{k: v for k, v in cost.items() if v is not None}},
            "notes": g("Ghi chú"),
            "data_origin": {"tai_lieu": [s for s in srcs if s != "TG"], "nha_cung_cap_giong": [], "khao_nghiem_trai": [], "gia_dinh": ["TG", "CAI_DAT"]},
        }
        fn = os.path.join(out, "crops", vid + ".json")
        if os.path.exists(fn) and json.load(open(fn, encoding="utf-8")).get("origin") == "manual":
            continue
        json.dump(crop, open(fn, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
        written.append(vid)

    # index
    sch = os.path.join(out, "schema.json")
    nfields = len(json.load(open(sch, encoding="utf-8"))["fields"]) if os.path.exists(sch) else None
    idx = []
    for fn in sorted(glob.glob(os.path.join(out, "crops", "*.json"))):
        if fn.endswith("index.json"):
            continue
        c = json.load(open(fn, encoding="utf-8"))
        p = c["params"]
        idx.append({
            "variety_id": c["variety_id"], "crop_id": c["crop_id"], "name_vi": c["name_vi"], "name_en": c.get("name_en"),
            "name_sci": c.get("name_sci"), "family": c.get("family"), "group": c.get("group"), "condition": c.get("condition"),
            "list": c.get("list"), "excel_code": (c.get("excel") or {}).get("ma_ho_so"),
            "das": (p.get("growth.das") or {}).get("v") or (p.get("growth.das") or {}).get("hi"),
            "calendar": c.get("calendar"), "thumb": c.get("thumb") or ((c.get("images") or [{}])[0].get("src") if c.get("images") else None),
            "completeness": round(min(1, sum(1 for v in p.values() if v.get("status") != "chua_co") / max(1, nfields or len(p))), 2),
            "file": "crops/%s.json" % c["variety_id"], "origin": c.get("origin"),
        })
    idx.sort(key=lambda x: (x["list"] or 9, x.get("origin") != "manual", x["variety_id"]))
    json.dump({"generated": UPDATED, "count": len(idx), "crops": idx}, open(os.path.join(out, "crops", "index.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)

    # settings & sources
    ws = wb["CAI_DAT"]
    par = {}
    sources = {}
    climate = []
    for r in ws.iter_rows(min_row=5, values_only=True):
        if r[0] and r[1] is not None and not str(r[0]).startswith(("S", "TG", "NGUỒN", "Nguồn")):
            par[r[0]] = r[1]
        if isinstance(r[4], int) and r[5] is not None:
            climate.append({"month": r[4], "t_high": r[5], "t_mean": r[6], "t_low": r[7], "rain_mm": r[8], "rain_days": r[9], "rh": r[10], "sun_h": r[11]})
        m = re.match(r"^(S\d+|TG) – (.*)$", str(r[0] or ""))
        if m:
            sources[m.group(1)] = {"title": m.group(2), "url": r[1] if isinstance(r[1], str) and r[1].startswith("http") else None, "type": "gia_dinh" if m.group(1) == "TG" else "tai_lieu"}
    wsf = wb["CHI_PHI_CO_DINH"]
    zone_cost, general = {}, 0.0
    for r in wsf.iter_rows(min_row=5, max_row=60, values_only=True):
        if not r[0] or r[10] != "Có":
            continue
        per_month = (num(r[4]) or 0) / r[5] / 12 if r[1] == "Tài sản khấu hao" and num(r[5]) else (num(r[6]) or 0)
        per_year = per_month * 12 * (r[7] if num(r[7]) else 1)
        if r[3] == "CHUNG":
            general += per_year
        else:
            zone_cost[r[3]] = zone_cost.get(r[3], 0) + per_year
    wsd = wb["DANH_MUC"]
    beds = {}
    veg_zone = {}
    for r in wsd.iter_rows(min_row=5, max_row=14, max_col=8, values_only=True):
        if r[0]:
            veg_zone[r[0]] = r[5] == "Có"
    for r in wsd.iter_rows(min_row=5, max_row=400, min_col=10, max_col=13, values_only=True):
        if r[0] and num(r[2]) and num(r[3]):
            beds[r[1]] = beds.get(r[1], 0) + r[2] * r[3]
    veg_area = sum(a for z, a in beds.items() if veg_zone.get(z))
    customers = []
    for r in wsd.iter_rows(min_row=5, max_row=100, min_col=17, max_col=21, values_only=True):
        if r[0]:
            customers.append({"code": r[0], "name": r[1], "channel": r[2], "spec": r[3], "example": "VÍ DỤ" in str(r[1])})
    settings = {
        "updated": UPDATED, "status": "gia_dinh", "src": ["CAI_DAT", "CHI_PHI_CO_DINH", "DANH_MUC"],
        "lux_per_umol": par.get("Lux cho 1 µmol/m²/s (ánh nắng)", 54),
        "reserve": par.get("Hệ số dự phòng diện tích mặc định", 0.15),
        "bed_area_m2": par.get("Diện tích 1 luống chuẩn (m²)", 24),
        "harvest_to_delivery_days": par.get("Số ngày từ thu đến giao", 1),
        "germ_rate": par.get("Tỷ lệ nảy mầm mặc định", 0.85),
        "survival": par.get("Tỷ lệ sống khi trồng mặc định", 0.9),
        "marketable": par.get("Tỷ lệ thương phẩm mặc định", 0.85),
        "labor_day": par.get("Đơn giá công lao động (đ/ngày)", 300000),
        "labor_hours_per_day": par.get("Số giờ một ngày công", 8),
        "rest_days": par.get("Số ngày nghỉ luống giữa hai vụ", 5),
        "bed_utilization": par.get("Hiệu suất sử dụng luống", 0.8),
        "transport_days": 1,
        "transport_note": "GIẢ ĐỊNH: 1 ngày vận chuyển nội vùng/TP.HCM; Excel v2 chưa có cột này.",
        "delivery_cost": par.get("Chi phí một chuyến giao hàng (đ)", 300000),
        "scenarios": {
            "hien_tai": {"label": "Quy mô hiện tại (PA1)", "veg_area_m2": veg_area, "general_fixed_year": round(general), "zone_fixed_year": {k: round(v) for k, v in zone_cost.items()}, "zone_area_m2": beds},
            "mo_rong": {"label": "Mô phỏng mở rộng (PA2)", "veg_area_m2": par.get("Mô phỏng mở rộng: tổng mặt luống rau (m²)", 1838), "general_fixed_year": round(general + sum(zone_cost.values()) + (par.get("Mô phỏng mở rộng: khấu hao thêm (đ/năm)", 24000000) or 0)), "zone_fixed_year": {}, "zone_area_m2": {}},
        },
        "veg_zones": [z for z, v in veg_zone.items() if v],
        "climate_bao_loc": {"src": ["S1"], "status": "tham_khao", "months": climate},
    }
    json.dump(settings, open(os.path.join(out, "settings.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    sfile = os.path.join(out, "sources.json")
    old = json.load(open(sfile, encoding="utf-8")) if os.path.exists(sfile) else {}
    sources.update({"CAI_DAT": {"title": "Excel v2, sheet CAI_DAT – tham số mặc định (GIẢ ĐỊNH)", "url": None, "type": "gia_dinh"},
                    "THU_VIEN": {"title": "Excel v2, sheet THU_VIEN – định mức chi phí (GIẢ ĐỊNH)", "url": None, "type": "gia_dinh"},
                    "CHI_PHI_CO_DINH": {"title": "Excel v2, sheet CHI_PHI_CO_DINH – khấu hao, định phí (GIẢ ĐỊNH)", "url": None, "type": "gia_dinh"},
                    "DANH_MUC": {"title": "Excel v2, sheet DANH_MUC – khu, luống, khách hàng", "url": None, "type": "gia_dinh"}})
    old.update(sources)
    json.dump(old, open(sfile, "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    json.dump({"updated": UPDATED, "customers": customers}, open(os.path.join(out, "customers.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("Excel ->", len(written), "hồ sơ; index", len(idx), "; khu rau", veg_area, "m²; định phí chung", round(general), zone_cost)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
