# Kiểm thử – Demo 0.1.0

Chạy tự động bằng Chrome (Playwright), màn hình 440×956 @3x (giả định iPhone 18 Pro Max có cùng kích thước iPhone 17 Pro Max, vì Apple chưa công bố), 360×740 và 1366×768 (Windows).

| Hạng mục | Kết quả |
|---|---|
| Trang chủ hiện "Tổng số cây: 5" | Đạt |
| Tìm "BOK-001", "ngo ri", "TOM", "LET-ROM" → 1 kết quả; "xa lach" → 2 | Đạt |
| 5 ảnh tải đủ (1280 px), không tràn ngang | Đạt |
| Chuyển cây bằng dải chip | Đạt |
| 5 tab chi tiết điều hướng được; nút quay lại về thư viện | Đạt |
| Sửa năng suất trong Quản trị, tải lại trang vẫn giữ | Đạt |
| Xuất JSON (5 cây, 1 thông số sửa), xoá, nhập lại | Đạt |
| Service worker hoạt động; tắt mạng vẫn mở trang chủ, trang chi tiết, ảnh | Đạt |
| Lỗi console | Không có |

## Lỗi đã gặp và đã sửa
- Huy hiệu giỏ hàng hiện "0" khi rỗng.
- Nút "Xem chi tiết" trên thẻ thư viện không hiện.
- Ảnh Romaine cũ cắt từ poster: đã bỏ, thay ảnh gốc.
- Font tải từ Google Fonts không chạy offline: đã đóng gói font vào app.

## Chưa kiểm được
- Chưa thử trên iPhone thật: Safari iOS chỉ kiểm được trên máy thật. Màn hình chờ (splash) của iOS và vùng Dynamic Island cần anh xác nhận khi cài.
