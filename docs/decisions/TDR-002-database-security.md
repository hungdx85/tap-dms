# TDR-002 – Bảo mật cơ sở dữ liệu TAP DMS

Ngày quyết định **2026-12-18** · Phase 01 – Project Foundation

Hai migration dưới đây đã được áp dụng và kiểm chứng trên Development.
Phạm vi nghiệm thu chỉ bao gồm nền tảng migration và các kiểm soát đã thử.

| Migration trong `supabase/migrations/` | SHA-256 | Trạng thái |
|---|---|---|
| `20261218071725_enable_rls_trigger.sql` | `b1eecdbc5a19a1dbbf215f0876db8c7f1eee01965218b718160f688a32b79327` | APPLIED AND VERIFIED |
| `20261218081201_restrict_default_table_privileges.sql` | `6f8feb97281566c8ff078db53e96ef6bd7175fba2ddaad8233b130196e3e4fd8` | APPLIED AND VERIFIED |

## Chính sách đã duyệt

- **Môi trường.** Dự án Supabase `tap-dms` thuộc TAP được phân loại Development
  dù CLI hiển thị nhãn `production`. Kiểm tra đúng dự án trước mỗi lần triển khai.
  PostgreSQL dùng UTC, ứng dụng dùng `Asia/Ho_Chi_Minh`.
- **Kết nối.** Duy trì SSL enforcement. Kiểm tra cả cấu hình bắt buộc SSL
  và trạng thái mã hóa của kết nối kiểm tra.
- **Data API.** Chỉ công khai schema `public`. Local dùng `api.schemas` =
  `["public"]` và `api.auto_expose_new_tables` = `false`.
  Cấp quyền rõ ràng cho từng bảng, thao tác và role theo nhu cầu đã duyệt.
- **Quyền mặc định.** Bảng nghiệp vụ mới không tự cấp quyền cho `PUBLIC`,
  `anon`, `authenticated` hay `service_role`. Kiểm tra cả quyền ngoài CRUD,
  đặc biệt là `TRUNCATE`, vì RLS không kiểm soát thao tác này.
  Xác định role thực sự tạo đối tượng và kiểm tra cả ACL toàn cục lẫn ACL
  theo schema. Thu hồi theo schema không loại bỏ quyền cấp toàn cục.
- **Role do Supabase quản lý.** Giữ nguyên quyền của `supabase_admin` và
  các role hệ thống. Không thay đổi thành viên role, chủ sở hữu schema
  hoặc quyền trên đối tượng hệ thống.
- **RLS.** Mọi migration tạo bảng nghiệp vụ phải tự bật RLS tường minh
  và xác minh kết quả. Chỉ cấp quyền truy cập khi đã xét duyệt policy
  cho từng role và thao tác. Kiểm tra điều kiện đọc, sửa và dữ liệu ghi mới
  bằng `USING` và `WITH CHECK` khi phù hợp. Kiểm thử cả trường hợp được phép
  và bị từ chối. Không dựa vào RLS để giới hạn role có `BYPASSRLS`.

## RLS đã triển khai và kiểm thử

PF-DB-004 đã áp dụng `20261218071725_enable_rls_trigger.sql`. Event trigger
`ensure_rls` gọi `public.rls_auto_enable()` tại `ddl_command_end`. Cả hai thuộc
`postgres`. Hàm dùng `SECURITY DEFINER`, giới hạn `search_path` ở `pg_catalog, pg_temp`
và chỉ cấp `EXECUTE` trực tiếp cho `postgres`. Lỗi bật RLS được truyền ra ngoài
để dừng tạo bảng. Chưa cố tình gây lỗi để kiểm thử nhánh này.

PF-DB-005 và PF-DB-005-R1 đã nghiệm thu **8/8**, gồm **6/6** ca kiểm thử RLS. Các phiên kiểm thử DDL có
`current_user` và `session_user` là `postgres`. RLS tự bật trên bảng thường,
`CREATE TABLE AS`, `SELECT INTO` và bảng cha phân vùng trong `public`.
Bảng ngoài `public` không tự bật RLS. Bật RLS tường minh vẫn thành công.
Đã xác minh rollback và tính toàn vẹn sau thử nghiệm.

Trigger không sửa bảng cũ, không cấp quyền, không tạo policy và không ngăn
việc tắt RLS sau đó. Phải kiểm tra riêng từng phân vùng con và các role
ngoài phạm vi đã thử. Mọi migration bảng nghiệp vụ vẫn phải bật RLS tường minh,
kiểm tra policy và dùng `GRANT` tường minh theo nhu cầu đã duyệt.

## DEC-DB-012 – IMPLEMENTED AND VERIFIED

PF-DB-007 đạt **8/8**. Migration thứ hai chỉ thu hồi quyền mặc định trên bảng
tương lai do `postgres` tạo trong `public`. Mỗi role `anon`, `authenticated` và
`service_role` mất bốn quyền trực tiếp gồm `TRUNCATE`, `REFERENCES`, `TRIGGER`
và `MAINTAIN`. So sánh từng quyền bằng `aclexplode()` xác nhận đã loại bỏ
đúng **12/12** mục tiêu, không thêm quyền và không thay đổi quyền ngoài phạm vi.

| Chỉ số | Trước | Sau |
|---|---:|---:|
| Bản ghi trong `pg_default_acl` | 24 | 24 |
| Quyền sau khi phân rã toàn bộ ACL mặc định | 276 | 264 |
| ACL mặc định toàn cục tùy chỉnh | 0 | 0 |
| Quyền TABLE trong `public` của creator `postgres` | 20 | 8 |
| Trong đó, quyền cấp cho ba API role | 12 | 0 |
| Quyền TABLE trong `public` của creator `supabase_admin` | 32 | 32 |
| Trong đó, quyền cấp cho ba API role | 24 | 24 |

Tám quyền còn lại của creator `postgres` thuộc chính `postgres`. Quyền trên
đối tượng hiện hữu, ACL và chủ sở hữu schema, thuộc tính và thành viên các
role do Supabase quản lý, hàm RLS và event trigger đều giữ nguyên.

Bảng thử do `postgres` tạo tự bật RLS, có một dòng giả và không có quyền cấp
riêng trên bảng hoặc cột. Với từng API role, kiểm tra riêng `SELECT`, `INSERT`,
`UPDATE`, `DELETE`, `TRUNCATE`, `REFERENCES`, `TRIGGER` và `MAINTAIN` bằng
`has_table_privilege()` cho **24/24** kết quả `false`. Ba lần `SELECT` thực tế
đều bị từ chối với SQLSTATE `42501`, kể cả `service_role` có `BYPASSRLS`.
Phiên thử khôi phục `postgres` sau mỗi lần và kết thúc bằng `ROLLBACK`.
Phiên chỉ đọc độc lập xác nhận không còn bảng, schema, kiểu dữ liệu hay
giao dịch thử. Số bảng nghiệp vụ trong `public` vẫn bằng 0.

## Điều kiện cho bảng nghiệp vụ và giới hạn

- Trước khi cho phép truy cập, bật RLS tường minh, duyệt policy và cấp
  `GRANT` cụ thể. Kiểm tra quyền hiệu lực, gồm quyền cột, `PUBLIC` và quyền
  kế thừa. Với đối tượng do role khác tạo hoặc nằm ngoài `public`, phải kiểm
  tra riêng owner, ACL mặc định, RLS và quyền truy cập thực tế.
- Giá trị tường minh của `auto_expose_new_tables` trên cloud là **NOT VERIFIED**.
  Kiểm thử SQL không xác minh kết nối hoặc phân quyền qua HTTP Data API.
  Chưa triển khai policy RLS nghiệp vụ.
- Chưa kiểm thử riêng phân vùng con hoặc cố tình gây lỗi để kiểm tra hành vi
  dừng tạo bảng khi bật RLS thất bại (fail-closed).
- WARN-DB-001 vẫn mở. Kiểm tra xung đột cổng local 54321 trước khi chạy dịch vụ.
- Dự án cloud hiện tại chỉ dùng cho Development dù CLI hiển thị `production`.
  Phải có môi trường Production riêng trước khi đưa dữ liệu nghiệp vụ thật vào.

## Tài liệu tham chiếu

- [Supabase – Event Triggers](https://supabase.com/docs/guides/database/postgres/event-triggers)
- [PostgreSQL 17 – ALTER DEFAULT PRIVILEGES](https://www.postgresql.org/docs/17/sql-alterdefaultprivileges.html)
