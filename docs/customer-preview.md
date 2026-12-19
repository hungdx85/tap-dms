# TAP DMS – Triển khai Customer Preview v0.1

Chỉ triển khai sau khi Product Owner duyệt PR và cho phép triển khai. Dùng dữ liệu
minh họa của Development theo [TDR-002](decisions/TDR-002-database-security.md).

## Trước khi mở bản xem thử

1. Chọn repo private `hungdx85/tap-dms`, nhánh `main` sau merge, thư mục gốc,
   preset Next.js, [Node.js 24.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions),
   `npm ci`, `npm run build`, output mặc định và tên miền HTTPS do Vercel cấp.
   Không tạo deployment từ nhánh chưa duyệt với khóa của bản demo.
2. Trên Supabase Development `jwhekvsqnznlxrycoitk`, xác nhận migration đến
   `20261220040000`. Không chạy lại seed hoặc chạy migration trong build.
3. Vào **Authentication → Sign In / Providers**, tắt **Allow new users to sign up**
   và lưu. [Cài đặt này](https://supabase.com/docs/guides/auth/general-configuration)
   giữ đăng nhập của tài khoản có sẵn. Giữ anonymous sign-ins tắt.
4. Trong [Authentication → URL Configuration](https://supabase.com/docs/guides/auth/redirect-urls),
   đặt Site URL bằng địa chỉ HTTPS chính xác của bản demo. Chỉ cho phép URL chuyển
   hướng cần dùng, không cho phép wildcard toàn miền Vercel. Đăng nhập email
   và mật khẩu hiện tại không cần callback.
5. Chạy `npm run check`, `npm run build`, `npm audit` trước khi phát hành.

## Biến môi trường

- `NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` lấy từ
  cùng dự án Development. Hai biến được đóng gói khi build.
- `TAP_SESSION_KEY` chỉ ở máy chủ. Tạo 32 byte ngẫu nhiên, mã hóa thành 64 ký tự
  hex bằng trình quản lý bí mật. Lưu dưới dạng Sensitive trong Vercel, dùng chung
  giữa các instance của cùng môi trường. Tách biệt với local và môi trường khác.
  Không ghi vào Git, chat hay log. Đổi khóa sẽ buộc đăng nhập lại.
- Bật biến hệ thống Vercel để có `VERCEL`. Không cần UID cấu hình, Secret Key,
  `service_role` hay chuỗi kết nối PostgreSQL. Redeploy khi thay đổi biến.

## Phiên và giới hạn

Bản xem thử dùng SDK Supabase với Route Handler Node.js thay cho cookie SDK
đơn phiên của [TDR-003](decisions/TDR-003-supabase-integration.md). Mỗi tài khoản
đăng nhập độc lập. Cookie HttpOnly, SameSite Strict, Secure trên Vercel chỉ giữ
mã ngẫu nhiên. Máy chủ dẫn xuất riêng khóa AES-256-GCM và bằng chứng tra cứu.
Bảng riêng chỉ lưu bản mã và mã tra cứu đã băm. RPC tạo phiên đòi hỏi tài khoản
được duyệt. RPC đọc và làm mới cần bằng chứng ngay cả khi JWT hết hạn.
Khóa ghi 45 giây bảo vệ việc làm mới đồng thời. Chuyển tài khoản thay mã cookie.
Phiên hết hạn sau 8 giờ, bản ghi quá hạn bị dọn khi truy cập hoặc tạo phiên mới.

Không cache công khai trang và API có phiên. Không bật ghi log body, cookie,
header xác thực hay URL đã ký. Ảnh tối đa 5 MiB dùng PUT đã ký trực tiếp vào
bucket riêng để tránh [giới hạn Vercel Functions](https://vercel.com/docs/functions/limitations).
Excel và in PDF chạy trên trình duyệt. Chỉ dùng thiết bị tin cậy.

## Kiểm tra và khôi phục

- Đăng nhập, thêm đủ ba tài khoản, chuyển qua hai thẻ, thử tải lại và làm mới
  token. Kiểm tra Sales chỉ xem dữ liệu được phép. Gỡ một tài khoản, đăng xuất
  tất cả rồi thử nút quay lại và truy cập trực tiếp đường dẫn được bảo vệ.
- Kiểm tra sản phẩm, ảnh riêng, đại lý, Excel, bảng giá, duyệt chéo, báo giá
  và in PDF. Thử giữ hàng, nhập bù, xuất kho và đối chiếu dashboard trên dữ liệu mẫu.
- Nếu lỗi, ngừng chia sẻ URL. Chỉ rollback về deployment đã kiểm tra tương thích
  với schema và phiên hiện tại. Nếu chưa có bản phù hợp, giữ ứng dụng đóng đến khi
  sửa xong. Không reset DB. Khi nghi lộ phiên, thu hồi phiên Auth, thay khóa,
  vô hiệu hóa deployment cũ và kiểm tra lại trước khi mở.
