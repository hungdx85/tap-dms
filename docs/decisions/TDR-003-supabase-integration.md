# TDR-003 – Tích hợp Supabase vào TAP DMS

Ngày quyết định **2026-12-19** · Phase 01 – Project Foundation

## Quyết định

Application Integration Baseline v1.0 đã được duyệt cho Next.js App Router
với TypeScript strict. Dùng SDK chính thức `@supabase/supabase-js@2.120.1`
và `@supabase/ssr@0.12.7`, ghim chính xác phiên bản. Không thêm ORM hay
lớp trung gian. Giai đoạn này không dùng Admin Client hoặc Secret Key.

## Khởi tạo client

Cả hai factory `createClient` chỉ khởi tạo khi được gọi. Mỗi factory kiểm tra
`NEXT_PUBLIC_SUPABASE_URL` và `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`,
dùng Publishable Key và chỉ nêu tên biến nếu thiếu hoặc rỗng.

- `src/lib/supabase/client.ts` dùng `client-only` và `createBrowserClient<Database>`.
  SDK quản lý vòng đời và tái sử dụng client trong trình duyệt.
- `src/lib/supabase/server.ts` dùng `server-only`. Mỗi lần gọi đều lấy
  `await cookies()` của request hiện tại và tạo `createServerClient<Database>`.
  Không chia sẻ client toàn cục. Adapter đọc bằng `getAll`, ghi từng cookie
  cùng tùy chọn qua `setAll`. Chỉ bỏ qua lỗi giới hạn ghi của Server Component.

## Kiểu dữ liệu

Dùng Supabase CLI 3.7.0 cho dự án Development `tap-dms`, chỉ schema `public`.

```bash
supabase gen types --lang=typescript --remote=jwhekvsqnznlxrycoitk --schema public
```

PF-INT-003 ghi nguyên stdout đã kiểm tra vào `src/lib/supabase/database.types.ts`.
Hai lần sinh giống nhau từng byte. SHA-256 của phiên bản này là
`9b9f7d02a38da04bd6faf12f557cd4888d28d8b12bc2b1d0eab0ce200b014600`.

Metadata PostgREST là `17.2`. Trong kiểu đã sinh, `Tables`, `Views`, `Functions`,
`Enums` và `CompositeTypes` đều rỗng. TypeScript từ chối tên bảng không tồn tại
ở cả hai client (2/2). Sau mỗi migration ảnh hưởng đến `public`, sinh lại,
kiểm tra đầu ra trước khi thay tệp và chạy `npm run check`. Không sửa kiểu bằng tay.

## Bảo mật

Theo [TDR-002](TDR-002-database-security.md), phải cấp quyền bằng `GRANT`
tường minh, bật RLS và duyệt policy trước khi mở quyền truy cập. Chạy trên
server không cho phép bỏ qua RLS. Kiểu sinh tự động không cấp quyền runtime.
Không đưa bí mật hoặc thông tin xác thực vào Git. Không dùng dữ liệu nghiệp vụ
thật trên Development.

## Các bước còn lại

- Step 04.5 — Cấu hình môi trường.
- Step 04.6 — Rà soát bảo mật database. Giá trị tường minh của
  `auto_expose_new_tables` trên cloud vẫn **NOT VERIFIED**.
- Step 04.7 — Kiểm thử kết nối thực tế.
- Step 05 — Xác thực và làm mới phiên. Chưa có proxy làm mới phiên,
  chưa kiểm thử cookie ở runtime. Trước nghiệm thu phải xử lý hai mục sau.
  - WARN-INT-001 — Kiểm tra lại cách nhận diện lỗi ghi cookie theo thông báo
    của phiên bản Next.js đang dùng, nhất là khi nâng cấp.
  - WARN-INT-002 — Chuyển tiếp các header SDK cung cấp qua `setAll` vào
    response xác thực và kiểm tra cache headers để tránh lưu chung phiên.
- Step 06 — Phân quyền ứng dụng.

## Cảnh báo môi trường

- WARN-BUILD-001 — Từng xảy ra panic trong worker Turbopack.
- WARN-CLI-001 — Supabase CLI từng thiếu quyền ghi telemetry.
- WARN-DB-001 — Kiểm tra xung đột cổng 54321 trước khi chạy dịch vụ local.

## Nghiệm thu

PF-INT-001 đạt 8/8, PF-INT-002 đạt 12/12 kiểm tra tĩnh và PF-INT-003 đạt
12/12. Bản tích hợp hiện tại chờ Product Owner chạy production build trên
macOS (**PENDING PROJECT OWNER VERIFICATION**). Kết nối runtime và công bố
qua Git vẫn chờ nghiệm thu riêng.
