/* Cấu hình kết nối Supabase (không bắt buộc).
   Để trống: app chạy như bản 0.1.0, dữ liệu nằm trên máy này.
   Khi cần nhiều người dùng chung: điền 2 dòng dưới, lấy ở Supabase › Project Settings › API.
   Khóa "anon" là khóa công khai, được phép nằm trong mã web; dữ liệu được bảo vệ bằng phân quyền (RLS).
   TUYỆT ĐỐI KHÔNG dán khóa "service_role" hay mật khẩu CSDL vào đây hay vào bất kỳ file nào của web. */
window.APP_CONFIG = {
  SUPABASE_URL: '',
  SUPABASE_ANON_KEY: ''
};
