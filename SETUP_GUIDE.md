# Cài đặt và chạy ReplyMind

Thực hiện lệnh tại gốc repository với Node.js, PostgreSQL / Supabase và dữ liệu cửa hàng đã được cấp quyền.

```powershell
npm install
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Cấu hình DATABASE_URL, DIRECT_URL và nếu cần AI, một khóa nhà cung cấp.
npx prisma generate
npx prisma db push
npm run db:seed
npm run dev
```

`db push` cập nhật schema; kiểm tra bản sao lưu và thông báo của Prisma trước khi chấp nhận bất kỳ thay đổi mất dữ liệu nào. `db:seed` chỉ kiểm tra số lượng bản ghi hiện có, không tạo hoặc ghi đè khách hàng, sản phẩm, đơn hàng hoặc chính sách. Cần nhập dữ liệu thật từ nguồn được phép trước khi chạy. Sau khi thêm cột tồn kho, giá trị mặc định là 0; cập nhật bằng tồn kho thực tế trước khi nhận đơn. Với Supabase, bật Row Level Security và kiểm tra quyền `anon`/`authenticated` cho các bảng mới trước khi lưu dữ liệu.

Đăng nhập bằng email và mật khẩu của tài khoản đang hoạt động trong PostgreSQL. Khách truy cập `/store`; nhân viên dùng `/admin`. Tài khoản và phiên được phân tách theo vai trò. AI chỉ soạn bản nháp để nhân viên xem xét trước khi gửi. Khi nhà cung cấp AI không khả dụng, hệ thống chuyển tin nhắn cần phân tích cho nhân viên và hiển thị lỗi khi yêu cầu bản nháp.

## Tài khoản và hội thoại

- `/register` tạo tài khoản khách với mật khẩu tối thiểu 12 ký tự, tối đa 72 byte UTF-8. Khi có nhiều thương hiệu đang hoạt động, đặt `REPLYMIND_BRAND_CODE` để chọn thương hiệu đăng ký. `/login` điều hướng khách tới `/store` và admin tới `/admin`.
- Quyền trong database là `CUSTOMER` và `ADMIN`; API trả `user` và `admin` tương ứng. Các vai trò nhân viên cũ không tự có quyền admin. Mật khẩu được băm bằng bcrypt; phiên cookie ngẫu nhiên được lưu dưới dạng hash trong `auth_sessions`, kiểm tra trạng thái tài khoản ở mỗi yêu cầu và bị thu hồi khi đăng xuất. Khách đăng xuất qua `POST /api/auth/logout?audience=customer`; admin dùng `POST /api/auth/logout`.
- `GET /api/conversations?audience=customer` chỉ trả hội thoại gắn với tài khoản hiện tại. Chọn hội thoại qua nút lịch sử trong widget; tin nhắn đồng bộ theo chu kỳ polling. Admin xem inbox trong `/admin`. Hội thoại và đơn hàng cũ chưa có `customer_id` không tự gán cho khách theo email để tránh lộ dữ liệu; cần đối chiếu chủ sở hữu trước khi liên kết.
- Để tạo tài khoản kiểm thử, cung cấp các biến `SEED_BRAND_CODE`, `SEED_BRAND_NAME`, `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`, `SEED_USER1_EMAIL`, `SEED_USER1_PASSWORD`, `SEED_USER2_EMAIL`, `SEED_USER2_PASSWORD` trong tệp môi trường riêng rồi chạy:

  ```powershell
  node --env-file=.env --env-file=.env.accounts.local node_modules/tsx/dist/cli.mjs prisma/bootstrap-accounts.ts
  ```

  Script dùng upsert, không đổi mật khẩu hay quyền tài khoản sẵn có, và tạo hai hội thoại kiểm thử. `.env.accounts.local` phải được giữ riêng và không commit. Script không tạo đơn hàng hoặc sản phẩm giả.

Kiểm tra hai chiều: đăng ký tại `/register`; trên `/store` mở chat và gửi tin. Trong phiên trình duyệt riêng, đăng nhập admin tại `/login`, chọn ticket của khách tại `/admin` và gửi phản hồi. Quay lại widget khách để xem phản hồi. Kiểm thử tự động với tài khoản đã cấu hình:

```powershell
node --env-file=.env --env-file=.env.accounts.local scripts/verify-auth-chat.mjs
```

Script kiểm thử tạo một khách và các tin nhắn kiểm thử trong database, không xóa chúng. Kiểm tra dữ liệu bằng PostgreSQL:

```sql
SELECT id, email, role, status FROM users;
SELECT id, customer_id, status, last_message_at FROM conversations;
SELECT order_code, customer_id, status FROM orders;
SELECT conversation_id, sender_id, sender_type, content, sent_at FROM messages ORDER BY sent_at DESC;
SELECT user_id, expires_at FROM auth_sessions;
```

Quản lý kết nối tại `/admin/integrations`; chỉ Website có adapter hoạt động. Xem [hướng dẫn tích hợp nền tảng](docs/ecommerce-connectors.md) và [báo cáo rà soát MySQL lịch sử](docs/mysql-real-data-audit.md).
