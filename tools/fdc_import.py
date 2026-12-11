#!/usr/bin/env python3
"""Nạp giá trị dinh dưỡng (trên 100 g phần ăn được, tươi) từ USDA FoodData Central SR Legacy.
Tải bộ CSV: https://fdc.nal.usda.gov/fdc-datasets/FoodData_Central_sr_legacy_food_csv_2018-04.zip
Cách dùng: python3 -I tools/fdc_import.py <thư mục CSV đã giải nén> data
Đọc data/nutrition_map.json, ghi data/nutrition.json. App gộp vào hồ sơ khi tải, nên chạy lại
excel_to_json.py không làm mất số dinh dưỡng."""
import csv, json, os, sys
NUTS = [("nutri.energy", "1008", "kcal"), ("nutri.protein", "1003", "g"), ("nutri.fiber", "1079", "g"),
        ("nutri.calcium", "1087", "mg"), ("nutri.iron", "1089", "mg"), ("nutri.potassium", "1092", "mg"),
        ("nutri.vit_a", "1106", "µg RAE"), ("nutri.vit_c", "1162", "mg"), ("nutri.vit_k", "1185", "µg"), ("nutri.folate", "1177", "µg")]
UPDATED = "2026-12-11"
def main(src, data):
    mp = json.load(open(os.path.join(data, "nutrition_map.json"), encoding="utf-8"))
    ids = {str(v["fdc_id"]) for k, v in mp.items() if not k.startswith("_") and v.get("fdc_id")}
    desc = {r["fdc_id"]: r["description"] for r in csv.DictReader(open(os.path.join(src, "food.csv"), encoding="utf-8")) if r["fdc_id"] in ids}
    want = {n[1] for n in NUTS}; amt = {}
    for r in csv.DictReader(open(os.path.join(src, "food_nutrient.csv"), encoding="utf-8")):
        if r["fdc_id"] in ids and r["nutrient_id"] in want:
            amt[(r["fdc_id"], r["nutrient_id"])] = float(r["amount"])
    out = {"_source": "S15", "_basis": "100 g phần ăn được, tươi", "_updated": UPDATED}
    for vid, m in mp.items():
        if vid.startswith("_"): continue
        f = str(m.get("fdc_id") or "")
        rec = {}
        for key, nid, unit in NUTS:
            if f and (f, nid) in amt:
                rec[key] = {"v": amt[(f, nid)], "unit": unit + "/100 g", "status": "tham_khao", "src": ["S15"], "updated": UPDATED,
                            "note": "USDA FDC %s: %s." % (f, desc.get(f, "")) + (" " + m["note"] if m.get("note") else "")}
            else:
                rec[key] = {"status": "chua_co", "src": [], "updated": UPDATED, "note": m.get("note") or ("USDA không có chỉ số này cho FDC %s." % f if f else "Chưa có nguồn.")}
        out[vid] = rec
    json.dump(out, open(os.path.join(data, "nutrition.json"), "w", encoding="utf-8"), ensure_ascii=False, indent=1)
    print("nutrition.json:", sum(1 for k, v in out.items() if not k.startswith("_") and any(x["status"] != "chua_co" for x in v.values())), "hồ sơ có số")
if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
