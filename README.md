# BAO LOC SMART FARM – Crop Library Demo 0.1.0 (PWA)

App thư viện 5 cây trồng, cài được lên iPhone (Safari → Thêm vào MH chính) và Windows 11 (Edge/Chrome), chạy offline.

- Link: https://haidang963-ctrl.github.io/baoloc-smart-farm-crop-library/
- Hướng dẫn cài: [docs/HUONG_DAN_CAI_DAT.md](docs/HUONG_DAN_CAI_DAT.md)
- Đối chiếu mã: [docs/DOI_CHIEU_MA.md](docs/DOI_CHIEU_MA.md)
- Thông số thiếu: [docs/BAO_CAO_THIEU_DU_LIEU.md](docs/BAO_CAO_THIEU_DU_LIEU.md)
- Kiểm thử: [docs/KIEM_THU.md](docs/KIEM_THU.md)

## PWA
- `manifest.webmanifest`, `icons/`, `sw.js` (sinh bằng `python3 -I tools/build_sw.py .`, chạy lại sau mỗi lần sửa file).
- Dữ liệu sửa trên máy lưu ở IndexedDB (`baoloc-crop-library`), không ghi vào file gốc. Xuất/nhập JSON ở `#quan-tri`.
- Ảnh tách riêng ở `data/images.json` (nguồn, tác giả, giấy phép, trạng thái `demo`).

## Kiến trúc chung

Web app mobile-first, chạy bằng HTML/CSS/JS thuần, không cần build. Dữ liệu tách hoàn toàn khỏi giao diện.

## Cấu trúc
```
index.html            khung app, biểu tượng SVG, safe-area iOS
css/app.css           giao diện (xanh lá, trắng, màu đất; thẻ, dải vuốt ngang, tab bar, bản in A4)
js/data.js            DataSource: lớp dữ liệu duy nhất (đổi sang API/CSDL tại đây)
js/calc.js            định dạng số, giá thành/kg (như BAO_CAO), kế hoạch đơn hàng (như DON_HANG)
js/components.js      component dùng chung: Hero, EnvCard, CultCard, ParamRows, Calendar, Timeline, LibItem
js/app.js             điều hướng (#thu-vien, #c-<VarietyID>-<tab>, #in-<VarietyID>) và 6 tab
data/schema.json      danh mục thông số, nhãn tin cậy, bố cục thẻ (thêm thông số mới ở đây)
data/crops/*.json     mỗi file một hồ sơ (Variety ID); index.json để tìm kiếm/lọc
data/settings.json    tham số mặc định, khí hậu Bảo Lộc, định phí (từ Excel CAI_DAT, CHI_PHI_CO_DINH, DANH_MUC)
data/sources.json     mã nguồn S1..S14, TG
data/customers.json   mã khách hàng (DANH_MUC)
images/               ảnh webp theo Variety ID
tools/excel_to_json.py  Excel v2 -> JSON (không ghi đè hồ sơ "origin": "manual")
tools/build_pdf.py      xuất PDF Kỹ thuật + Quy trình cho mọi hồ sơ
pdf/                  PDF đã xuất
```

## Mã
- Crop ID: `LET-ROM` (3 chữ chi/nhóm + 3 chữ loại). Variety ID: `LET-ROM-001` (một giống × một điều kiện trồng).
- Mỗi hồ sơ giữ `excel.ma_ho_so` (ví dụ XL-CHE) để nối với sheet THU_VIEN, DON_HANG.

## Một thông số
`{"lo":13,"hi":17,"min":..,"max":..,"v":..,"text":..,"unit":"mol/m²/ngày","status":"tham_khao","src":["S2"],"updated":"2026-12-11","note":".."}`
Trạng thái: `da_xac_minh` (chỉ số đo tại trại), `tham_khao`, `gia_dinh`, `chua_co` (app hiện "Chưa có dữ liệu", không tự điền).
Loại nguồn nằm ở sources.json: tai_lieu, nha_cung_cap_giong, khao_nghiem_trai, gia_dinh.

## Thêm cây
1. Thêm dòng vào THU_VIEN rồi chạy `python3 -I tools/excel_to_json.py <file.xlsx> data`, hoặc
2. Chép một file trong data/crops/, đổi mã, đặt `"origin":"manual"`, chạy lại lệnh trên để dựng index.json.
Không cần sửa giao diện. Thông số không có trong schema sẽ hiện ở mục "Thông số khác".

## Chạy thử
`python3 -m http.server 8766` trong thư mục này rồi mở http://localhost:8766 (fetch JSON cần máy chủ, không mở trực tiếp file://).

## Giỏ hàng
Ngày giao = ngày xuống giống + ngày vườn ươm + ngày trồng→thu + ngày thu hoạch + ngày vận chuyển.
Diện tích = kg ÷ (năng suất × tỷ lệ đạt chuẩn) × (1 + dự phòng); luống, số cây, hạt, giá thành, lãi theo đúng công thức Excel v2.
Giỏ lưu localStorage trên máy (chạy thử). Nút "Sao chép sang Excel" xuất dòng tab theo cột DON_HANG.

## Dinh dưỡng
`data/nutrition_map.json` ghép Variety ID với mã FDC của USDA (SR Legacy 2018-04). Chạy
`python3 -I tools/fdc_import.py <thư mục CSV SR Legacy> data` để tạo `data/nutrition.json` (trên 100 g phần ăn được, tươi).
App gộp file này vào hồ sơ khi tải: thẻ "Dinh dưỡng" trong dải vuốt ngang, mục Dinh dưỡng ở tab Kỹ thuật và trong PDF.
Cây không có mục USDA tương ứng (cải ngọt, nghệ tươi, măng cụt tươi, rau thơm hỗn hợp, đinh lăng) để "Chưa có dữ liệu".
