# TAP DMS – Triển khai Customer Preview v0.1.0

Chỉ triển khai sau khi Product Owner duyệt PR và cho phép triển khai. Dùng dữ liệu
minh họa của Development theo [TDR-002](decisions/TDR-002-database-security.md).

## Trước khi mở bản xem thử

1. Chọn repo private `hungdx85/tap-dms`, nhánh `main` sau merge, thư mục gốc,
   preset Next.js, [Node.js 24.x](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions),
   `npm ci`, `npm run build`, output mặc định và tên miền HTTPS do Vercel cấp.
   Không tạo deployment từ nhánh chưa duyệt với khóa của bản demo.
2. Trên Supabase Development `jwhekvsqnznlxrycoitk`, xác nhận migration đến
   `20261220050100`. Không chạy lại seed hoặc chạy migration trong build.
3. Vào **Authentication → Sign In / Providers**, tắt **Allow new users to sign up**
   và lưu. [Cài đặt này](https://supabase.com/docs/guides/auth/general-configuration)
   giữ đăng nhập của tài khoản có sẵn. Giữ anonymous sign-ins tắt.
4. Trong [Authentication → URL Configuration](https://supabase.com/docs/guides/auth/redirect-urls),
   đặt Site URL bằng địa chỉ HTTPS chính xác của bản demo. Chỉ cho phép URL chuyển
   hướng cần dùng, không cho phép wildcard toàn miền Vercel. Đăng nhập email
   và mật khẩu hiện tại không cần callback.
5. Chạy `npm run check`, `npm run build`, `npm audit` trước khi phát hành.

## Hai giao diện và năm tài khoản

| Tài khoản | Điểm vào | Phạm vi kiểm tra |
| --- | --- | --- |
| Admin | `/login` | Quản lý liên kết Auth trong Đại lý → Chi tiết → Cổng đại lý, kích hoạt và thu hồi |
| Manager | `/login` | Duyệt giá, xử lý đơn và kho, không quản lý tài khoản đại lý |
| Sales | `/login` | Đơn được giao, xác nhận hoặc từ chối đơn online, không duyệt giá |
| Dealer A | `/portal/login` | DEMO-DL-01, giá riêng cho đại lý |
| Dealer B | `/portal/login` | DEMO-DL-06, giá nhóm |

Dùng các tài khoản đã liên kết. Không đăng ký công khai hoặc tạo lại dữ liệu.
Back Office dùng bộ chuyển ba tài khoản nội bộ. Portal có cookie riêng, mỗi
hồ sơ trình duyệt giữ một đại lý. Dùng hai hồ sơ trình duyệt để đối chiếu song song.
Giữ phiên bản khóa phiên giống nhau giữa các instance của cả hai giao diện.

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
Portal kiểm tra phiên và quyền Storage mỗi lần đọc ảnh qua `/auth/portal/image`.
Khi bổ sung ảnh lớn, kiểm tra [giới hạn phản hồi Vercel](https://vercel.com/docs/functions/limitations)
trên URL thật, nhất là ảnh trên 4,5 MB. Không chuyển bucket thành public.
Excel và in PDF chạy trên trình duyệt. Chỉ dùng thiết bị tin cậy.

## Kiểm tra và khôi phục

- Đăng nhập, thêm đủ ba tài khoản, chuyển qua hai thẻ, thử tải lại và làm mới
  token. Kiểm tra Sales chỉ xem dữ liệu được phép. Gỡ một tài khoản, đăng xuất
  tất cả rồi thử nút quay lại và truy cập trực tiếp đường dẫn được bảo vệ.
- Kiểm tra sản phẩm, ảnh riêng, đại lý, Excel, bảng giá, duyệt chéo, báo giá
  và in PDF. Thử giữ hàng, nhập bù, xuất kho và đối chiếu dashboard trên dữ liệu mẫu.
- Mở `/portal/san-pham`, so sánh giá SKU `DEMO-LAP-ASUS-03` ở số lượng 1 và 10
  giữa hai đại lý. Kiểm tra ảnh riêng, trạng thái còn/hết hàng, giỏ hàng độc lập
  tại `/portal/gio-hang`, địa chỉ và giá tại `/portal/dat-hang`. VAT 10% là
  giả định của bản xem thử, chưa phải chính sách thuế sản xuất.
- Kiểm tra lịch sử tại `/portal/don-hang` và hồ sơ tại `/portal/tai-khoan`.
  Đối chiếu đơn hiện có với `/don-hang` nội bộ. Đơn chờ Sales chưa giữ kho.
  Khi xác nhận, hệ thống phân bổ hàng và ghi nhận phần thiếu. Nếu giá thay đổi,
  từ chối có lý do và yêu cầu đại lý đặt lại. Không tự tạo đơn để thử trên dữ liệu đã duyệt.
- Thử mở đường dẫn nội bộ bằng hồ sơ chỉ đăng nhập đại lý và ngược lại.
  Kiểm tra đăng xuất, đổi phiên, nút quay lại, không lộ giá hoặc giỏ chéo tài khoản.
- Nếu lỗi, ngừng chia sẻ URL. Chỉ rollback về deployment đã kiểm tra tương thích
  với schema và phiên hiện tại. Nếu chưa có bản phù hợp, giữ ứng dụng đóng đến khi
  sửa xong. Không reset DB. Khi nghi lộ phiên, thu hồi phiên Auth, thay khóa,
  vô hiệu hóa deployment cũ và kiểm tra lại trước khi mở.
