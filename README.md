# ReplyMind

AI Co-pilot chăm sóc khách hàng D2C. ReplyMind phân loại hội thoại, tra cứu đơn hàng và chính sách, rồi gợi ý bản nháp để nhân viên xem xét trước khi gửi.

Ứng dụng chạy tại `chapter-06-ai-for-software-development/replymind-app/`. Đây là app Next.js App Router duy nhất, gồm UI Tailwind, API, tích hợp LLM và schema Prisma MySQL.

## Chạy cục bộ

Cần Node.js và MySQL với một cơ sở dữ liệu phát triển riêng.

```powershell
cd chapter-06-ai-for-software-development/replymind-app
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
# Điền DATABASE_URL trong .env. Khóa LLM có thể để trống để chạy demo.
npm ci
npm run db:generate
npm run db:push
npm run db:seed
npm run dev
```

Trên laptop, mở `/login`, chọn **Nhân viên** để vào `/admin`. Trên điện thoại cùng Wi-Fi, mở `http://<IP-LAN-laptop>:3000/store` và chọn một khách demo. Cửa hàng và helpdesk dùng chung MySQL. Chi tiết cấu hình và kịch bản demo nằm trong [hướng dẫn cài đặt](SETUP_GUIDE.md).

Xem [hướng dẫn kiểm thử và kịch bản demo phía khách hàng](docs/user-test-and-demo-guide.md).

Các thư mục `chapter-01-*` đến `chapter-06-*` lưu tài liệu, thiết kế và minh chứng theo chương. Kho [prompts](prompts/README.md) lưu prompt và nhật ký phát triển.
