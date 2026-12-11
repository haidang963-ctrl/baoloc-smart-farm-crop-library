# Báo cáo thông số thiếu – Demo 0.1.0 (11/12/2026)

Trạng thái lấy trực tiếp từ `data/crops/*.json`. Không có thông số nào ở mức **Đã xác minh**, vì trại chưa có số đo thực tế. Mọi giá trị hiện có là Tham khảo (tài liệu) hoặc Giả định.

| Thông số | LET-ROM-001 | LET-LOL-001 | BRA-PAK-001 | COR-SAT-001 | SOL-LYC-001 |
|---|---|---|---|---|---|
| Ánh sáng – Lux | Giả định | Giả định | Giả định | **Chưa có** | **Chưa có** |
| Ánh sáng – PPFD | Tham khảo | Giả định | Giả định | **Chưa có** | **Chưa có** |
| Ánh sáng – DLI | Tham khảo | Giả định | Giả định | **Chưa có** | **Chưa có** |
| Ánh sáng – giờ chiếu | Giả định | Giả định | Giả định | **Chưa có** | **Chưa có** |
| Nhiệt độ tối ưu | Tham khảo | **Chưa có** | **Chưa có** | **Chưa có** | **Chưa có** |
| Nhiệt độ ngày | Tham khảo | Giả định | Giả định | Giả định | Giả định |
| Nhiệt độ đêm | Tham khảo | **Chưa có** | **Chưa có** | **Chưa có** | **Chưa có** |
| Nước L/m²/ngày | Giả định | Giả định | Giả định | **Chưa có** | **Chưa có** |
| Nước theo giai đoạn | **Chưa có** | **Chưa có** | **Chưa có** | **Chưa có** | **Chưa có** |
| Loại đất | **Chưa có** | **Chưa có** | **Chưa có** | **Chưa có** | **Chưa có** |
| pH | Tham khảo | Giả định | Giả định | Giả định | Giả định |
| EC | Tham khảo | Giả định | Giả định | **Chưa có** | **Chưa có** |
| Chất hữu cơ (OM) | **Chưa có** | **Chưa có** | **Chưa có** | **Chưa có** | **Chưa có** |
| Thời gian sinh trưởng | Tham khảo | Giả định | Giả định | Giả định | Giả định |
| Vườn ươm (ngày) | Tham khảo | Giả định | Giả định | Giả định | Giả định |
| Cây × cây | Tham khảo | Giả định | Giả định | Giả định | Giả định |
| Hàng × hàng | Tham khảo | Giả định | Giả định | Giả định | Giả định |
| Cây/ha | Tham khảo | Giả định | Giả định | Giả định | Giả định |
| Hạt/ha (kg) | Giả định | **Chưa có** | **Chưa có** | **Chưa có** | **Chưa có** |
| Năng suất kg/m² | Giả định | Giả định | Giả định | **Chưa có** | **Chưa có** |
| Năng suất tấn/ha | Giả định | Giả định | Giả định | **Chưa có** | **Chưa có** |
| **Số mục thiếu / 21** | 3 | 6 | 6 | 14 | 14 |
## Ưu tiên bổ sung
1. **Ngò rí (COR-SAT-001) và Cà chua (SOL-LYC-001)**: thiếu 14/21 mục, gồm ánh sáng, nước, năng suất. Cần tài liệu riêng cho từng cây (ngò rí hiện mượn số của nhóm rau thơm).
2. **Loại đất, chất hữu cơ, nước theo giai đoạn**: thiếu ở cả 5 cây. Cần kết quả phân tích đất tại trại (danh sách khảo sát K1–K17) và nhật ký tưới.
3. **Lượng hạt/ha**: chỉ Romaine có (giả định). Cần thông số từ nhà cung cấp giống (số hạt/g, tỉ lệ nảy mầm).
4. Chuyển dần từ Giả định sang Đã xác minh bằng số đo ở ô trồng thử.

## Ảnh
Từ 11/12/2026, 5 ảnh chính là **ảnh do chủ trang trại cung cấp** (trạng thái `chu_trai_cung_cap` trong `data/images.json`). Ảnh minh hoạ Wikimedia Commons dùng trước đó đã gỡ. Repo đang công khai, nên chủ trang trại cần chắc chắn có quyền dùng các ảnh này.

## Không tìm thấy trong dự án
- File IMAGE_MANIFEST, bản thiết kế PDF và hồ sơ Romaine riêng được nhắc trong yêu cầu không có trong thư mục dự án. App dùng ảnh mẫu Romaine đã duyệt làm chuẩn thiết kế và tự tạo `data/images.json` theo cấu trúc manifest.
