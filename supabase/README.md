# Supabase cho TAP DMS

Dự án dùng Supabase cloud cho môi trường Development. Quy trình hiện tại
không yêu cầu Docker hoặc PostgreSQL local. Chạy lệnh từ thư mục gốc của
repository với Supabase CLI **3.7.0**. Cấu hình local nằm trong
[`config.jsonc`](config.jsonc). Xem [TDR-002](../docs/decisions/TDR-002-database-security.md)
để biết chính sách, checksum và kết quả nghiệm thu.

## Xác minh trước khi làm việc

```sh
supabase --version
supabase config validate
supabase projects list
```

Đối chiếu dự án được đánh dấu liên kết với tổ chức TAP, tên `tap-dms` và
project ref `jwhekvsqnznlxrycoitk`. Dừng khi sai đích hoặc chưa liên kết.
Nhãn `production` của CLI ở đây vẫn chỉ dự án Development. Cần môi trường
Production riêng trước khi dùng dữ liệu nghiệp vụ thật.

## Tạo và kiểm tra migration

1. Khi được giao thay đổi schema, tạo tệp bằng `supabase migration new <ten_migration>`.
   CLI đặt timestamp trong [migrations/](migrations/). Kiểm tra thứ tự và chỉ
   thêm SQL thuộc phạm vi được duyệt.
2. Để đối chiếu lịch sử bằng phiên chỉ đọc, so sánh tên và version của từng
   tệp local với kết quả truy vấn sau.

   ```sh
   supabase db query --remote --read-only 'SELECT version, name FROM supabase_migrations.schema_migrations ORDER BY version'
   ```

   CLI cũng hỗ trợ `supabase migration list --remote` khi được phép dùng
   kết nối migration chuẩn. Nếu lịch sử lệch, dừng và báo Technical Lead.
3. Gửi SQL, SHA-256, phạm vi tác động và kế hoạch kiểm thử cho Technical Lead.
   Chỉ chạy dry run hoặc áp dụng khi được cho phép rõ ràng trên đúng dự án.
   Đối chiếu danh sách chờ với danh sách đã duyệt trước khi áp dụng.
4. Sau triển khai, kiểm tra lại lịch sử và catalog. Giữ nguyên mọi migration
   đã áp dụng. Nếu cần sửa, tạo migration mới sau khi được duyệt.

## Quyền và dữ liệu nhạy cảm

- Với mỗi bảng nghiệp vụ, bật RLS tường minh, kiểm tra `relrowsecurity`,
  duyệt policy và cấp `GRANT` theo từng role và thao tác. Kiểm tra quyền hiệu lực
  và cả trường hợp truy cập bị từ chối. `BYPASSRLS` không cấp quyền bảng.
- Xác minh riêng các creator khác `postgres`, schema ngoài `public` và phân
  vùng con. Không suy rộng kết quả thử SQL sang HTTP Data API.
- Giữ thông tin xác thực trong kho bí mật hoặc môi trường cục bộ. Không ghi
  mật khẩu, khóa, token hoặc chuỗi kết nối vào SQL, tài liệu hay log.
  Không đưa `.temp/`, `.branches/` hoặc `.env*` vào Git. Kiểm tra danh sách
  tệp và nội dung đã stage trước khi commit.
