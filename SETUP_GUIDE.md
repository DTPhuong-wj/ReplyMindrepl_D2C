# Cài đặt và chạy ReplyMind

Thực hiện các lệnh npm và Prisma từ [app Chương 6](chapter-06-ai-for-software-development/replymind-app/). Thư mục này chứa App Router, lockfile, schema MySQL và seed. Dùng cơ sở dữ liệu MySQL dành riêng cho phát triển hoặc demo khi đẩy schema và nạp dữ liệu.

## 1. Cài đặt và cấu hình

```powershell
cd chapter-06-ai-for-software-development/replymind-app
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Trên macOS hoặc Linux, dùng `test -f .env || cp .env.example .env`.

| Biến | Công dụng |
|---|---|
| `DATABASE_URL` | Chuỗi kết nối MySQL của Prisma. Tạo cơ sở dữ liệu và điền thông tin kết nối của môi trường phát triển. |
| `OPENAI_API_KEY` | Tùy chọn. App dùng OpenAI khi có biến này. |
| `GEMINI_API_KEY` | Tùy chọn. App dùng Gemini khi chỉ có khóa Gemini. |

Khi cả hai khóa LLM để trống, app dùng phản hồi demo. Tra cứu đơn hàng và chính sách vẫn dùng MySQL. Git bỏ qua `.env` và theo dõi `.env.example`.

## 2. Khởi tạo MySQL và chạy app

```powershell
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

| Đường dẫn | Luồng |
|---|---|
| `/login` | Đăng nhập và chọn vai trò demo. |
| `/workspace` | Xử lý hội thoại, xem đơn hàng và phê duyệt bản nháp AI trước khi gửi. |
| `/customer` | Cửa hàng Lumina và chat widget. |
| `/kb` | Quản lý cơ sở tri thức. |
| `/dashboard` | Theo dõi hoạt động hỗ trợ khách hàng. |

Mở `http://localhost:3000` trên máy phát triển. Khi demo LAN, trên điện thoại cùng mạng mở `http://<IP-LAN-cua-may-phat-trien>:3000/customer`. Trên máy phát triển, dùng nút demo tại `/login` để vào `/workspace`. Hãy thử hỏi về một đơn đã seed, ví dụ `#ORD-102`, rồi xem kết quả tra cứu và bản nháp trong workspace.

Nếu Prisma báo lỗi kết nối, kiểm tra máy chủ MySQL, cổng và quyền của tài khoản trong `DATABASE_URL`. Nếu điện thoại không mở được demo, kiểm tra địa chỉ LAN, mạng Wi-Fi và quyền truy cập cổng của máy phát triển. Các bước demo và thiết kế lịch sử nằm trong tài liệu của [Chương 5](chapter-05-ai-for-software-design-architecture/docs/software-architecture.md) và [Chương 6](chapter-06-ai-for-software-development/docs/implementation-plan.md).

## 3. Kiểm tra mã nguồn

```powershell
npx prisma validate
npx tsc --noEmit
npm run build
npm run start
```

`prisma validate` xác nhận schema và cấu hình. Chạy luồng demo ở trên với MySQL đã seed để kiểm tra dữ liệu, AI Tool Calling và thao tác phê duyệt.
