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
| `JWT_SECRET` | Chuỗi bí mật ngẫu nhiên ít nhất 32 ký tự cho phiên đăng nhập. Bắt buộc với `npm run start`. |
| `REPLYMIND_DEMO_MODE` | Mặc định bật khi chạy `npm run dev`. Đặt `false` để tắt đăng nhập nhanh. Chỉ bật trên MySQL demo. |
| `REPLYMIND_DEMO_PASSWORD` | Tùy chọn nếu cần đăng nhập tài khoản seed bằng mật khẩu. Nếu để trống, dùng nút đăng nhập nhanh trong môi trường demo. |

Khi cả hai khóa LLM để trống, app vẫn phân loại yêu cầu phổ biến, tra cứu đơn hàng và soạn bản nháp từ chính sách MySQL. Git bỏ qua `.env` và theo dõi `.env.example`.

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
| `/admin` | Xử lý ticket, quản lý đơn hàng và duyệt bản nháp trước khi gửi. |
| `/store` | Cửa hàng Lumina, tài khoản demo và chat widget. |
| `/kb` | Quản lý cơ sở tri thức. |
| `/dashboard` | Theo dõi hoạt động hỗ trợ khách hàng. |

Trên laptop, mở `http://localhost:3000/login`, chọn **Nhân viên** để vào `/admin`. Trên điện thoại cùng Wi-Fi, mở `http://<IP-LAN-laptop>:3000/store`. Widget kiểm tra tin nhắn mới mỗi 1,5 giây khi mở.

- Chọn **Khách Hàng Demo** rồi gửi “Đổi địa chỉ đơn #ORD-103 sang 123 Nguyễn Trãi, Quận 1, TP.HCM”. Tool chỉ cập nhật đơn của khách đang đăng nhập khi ticket còn do AI xử lý và đơn đang chờ xác nhận. Helpdesk hiển thị địa chỉ mới khi đồng bộ.
- Chọn **Nguyễn Văn An** rồi gửi “Tôi rất bức xúc, hãy hoàn tiền đơn #ORD-102”. Ticket được đưa vào nhóm **Cần nhân viên**. Nhân viên có thể bấm **Hoàn tiền** để tạo yêu cầu và gửi thông báo vào hội thoại.
- Trong helpdesk, bấm **Gợi ý AI** để điền bản nháp có nguồn. Nhân viên xem lại và bấm **Gửi**. Các đường dẫn cũ `/workspace` và `/customer` chuyển về trang tương ứng.

Nếu Prisma báo lỗi kết nối, kiểm tra máy chủ MySQL, cổng và quyền của tài khoản trong `DATABASE_URL`. Nếu điện thoại không mở được demo, kiểm tra địa chỉ LAN, mạng Wi-Fi và quyền truy cập cổng của máy phát triển. Các bước demo và thiết kế lịch sử nằm trong tài liệu của [Chương 5](chapter-05-ai-for-software-design-architecture/docs/software-architecture.md) và [Chương 6](chapter-06-ai-for-software-development/docs/implementation-plan.md).

## 3. Kiểm tra mã nguồn

```powershell
npx prisma validate
npx tsc --noEmit
npm run build
npm run start
```

`prisma validate` xác nhận schema và cấu hình. Chạy luồng demo ở trên với MySQL đã seed để kiểm tra dữ liệu, AI Tool Calling và thao tác phê duyệt.
