# TAP DMS

TAP DMS là hệ thống quản lý phân phối thiết bị công nghệ của TAP, tập trung vào hoạt động bán sỉ cho đại lý.

**Phase 01 – Project Foundation.** Ứng dụng hiện có trang khởi đầu bằng tiếng Việt. Chưa có đăng nhập, phân quyền, mô-đun nghiệp vụ hoặc tích hợp MISA.

## Công nghệ được phê duyệt

- Dự án sử dụng Next.js App Router, React, TypeScript ở chế độ strict, Tailwind CSS và shadcn/ui. ESLint kiểm tra mã nguồn.
- Supabase PostgreSQL, Supabase Auth, Supabase Storage, GitHub và Vercel đã được phê duyệt cho các bước tiếp theo.

## Chạy trên máy phát triển

Cần Node.js 24 LTS, npm, shell tương thích POSIX và cổng 3000 còn trống. Chạy các lệnh sau từ thư mục gốc của dự án.

```sh
npm ci
npm run dev
```

Mở [http://localhost:3000](http://localhost:3000). Máy chủ phát triển dùng Turbopack. Các lệnh phát triển, build và chạy bản production đặt múi giờ `Asia/Ho_Chi_Minh`. Nhấn `Ctrl+C` để dừng máy chủ.

## Kiểm tra chất lượng và build

Chạy `npm run check` sau mỗi thay đổi mã. Lệnh chạy ESLint trước, sau đó kiểm tra kiểu nếu lint thành công. Nếu bước nào thất bại, lệnh trả về mã lỗi khác 0. Sửa lỗi và chạy lại trước khi tiếp tục.

Trước mỗi mốc nghiệm thu lớn và trước khi triển khai, chạy `npm run check` rồi `npm run build`. Cả hai lệnh đều phải thành công.

| Mục đích | Lệnh |
| --- | --- |
| Kiểm tra mã bằng ESLint | `npm run lint` |
| Tạo khai báo kiểu Next.js cho route và layout rồi kiểm tra TypeScript với `--noEmit` | `npm run typecheck` |
| Chạy lần lượt lint và kiểm tra kiểu | `npm run check` |
| Tạo bản production | `npm run build` |
| Chạy bản production trên máy sau khi build thành công | `npm run start` |

Theo [mục 12 của AGENTS.md](./AGENTS.md#12-framework-compatibility-and-security-maintenance), khi được phép truy cập mạng, chạy riêng `npm audit` trong các tác vụ liên quan đến thư viện, khi nghiệm thu nền tảng và khi rà soát trước triển khai. Đối chiếu thêm các thông báo bảo mật chính thức. Chỉ nâng cấp thư viện khi được phê duyệt.

## Quy ước thư mục

Alias `@/*` trỏ đến `src/*`. Chỉ tạo thư mục khi có nội dung cần đặt vào đó.

| Thư mục | Mục đích | Hiện trạng |
| --- | --- | --- |
| `src/app/` | Định tuyến, trang, layout và route handler | Đã có trang chủ, layout gốc và CSS toàn cục |
| `src/components/` | Thành phần dùng chung trong ứng dụng | Đã có thư mục `ui/` |
| `src/components/ui/` | Thành phần shadcn/ui | Button, Input, Label, Card, Badge và Separator |
| `src/lib/` | Tiện ích dùng chung và tích hợp | Đã có `utils.ts` |
| `public/` | Tài nguyên tĩnh | Chưa tạo |
| `src/features/` | Mô-đun nghiệp vụ | Chỉ tạo khi phát sinh nhu cầu |

## Hướng dẫn và bảo trì

Đọc [AGENTS.md](./AGENTS.md) trước khi thay đổi dự án. Theo **TDR-001**, dự án đặt `agentRules: false` và `experimental.agentUpgrade: false` để giữ quyền quản lý tệp hướng dẫn và tắt lời nhắc nâng cấp tự động dành cho AI agent. Mục 12 của AGENTS.md quy định cách kiểm tra tài liệu theo phiên bản và rà soát bảo mật ít nhất hằng tuần trong giai đoạn phát triển, cũng như trước khi triển khai production.
