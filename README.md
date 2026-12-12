# ReplyMind D2C — AI-Powered Customer Support & Helpdesk

> AI Copilot hỗ trợ chăm sóc khách hàng cho thương hiệu D2C: kết nối storefront, hội thoại và dữ liệu đơn hàng PostgreSQL với bàn làm việc ba cột cho nhân viên.

ReplyMind hỗ trợ phân loại yêu cầu, tra cứu đơn hàng, chuyển giao nhân viên và soạn bản nháp dựa trên chính sách cửa hàng. **Nhân viên xem xét và gửi phản hồi cho khách**; bản nháp AI không tự gửi.

## Video Demo

[![Xem video demo ReplyMind](docs/demo/replymind-demo-preview.jpg)](docs/demo/replymind-d2c-demo-edited.mp4)

Nhấp vào ảnh để xem video demo.

Video giới thiệu cửa hàng và đặt hàng, tra cứu và cập nhật đơn đủ điều kiện, chuyển yêu cầu cho nhân viên, bàn làm việc AI Copilot ba cột và giao diện trên điện thoại.

## 🏗️ Kiến trúc & luồng hoạt động

```mermaid
flowchart LR
    Customer[Khách hàng / Storefront] -->|Chat và đơn hàng| API[Next.js Route Handlers]
    API --> Chat[Dịch vụ hội thoại]
    Chat -->|Phân loại và chuyển giao| Inbox[Hàng đợi nhân viên]
    Chat -->|Tra cứu / đổi địa chỉ đủ điều kiện| Orders[Dịch vụ đơn hàng]
    Orders <--> DB[(PostgreSQL qua Prisma)]
    Chat <--> DB
    Admin[Admin ba cột] -->|Xem và phản hồi| API
    Admin -->|Yêu cầu bản nháp| Draft[Copilot]
    Draft -->|Truy xuất chính sách theo từ khóa| DB
    Draft --> LLM[OpenAI hoặc Gemini]
    Draft -->|Nhân viên xem xét| Admin
```

### Các phân hệ chính

- **Storefront & Chat Widget (`/store`)**: xem sản phẩm, tạo đơn hàng, tra cứu đơn và trao đổi với nhân viên. Danh sách đơn và tin nhắn lấy từ API kết nối PostgreSQL. Giao diện hiện hỗ trợ một sản phẩm với số lượng được chọn trong mỗi đơn.
- **Phân loại & chuyển giao**: backend dùng quy tắc và LLM để phân tích ý định, cảm xúc và ưu tiên; hội thoại cần hỗ trợ được chuyển sang `HUMAN_NEEDED`. Khi không thể phân tích, hệ thống chuyển cho nhân viên kiểm tra.
- **Tra cứu chính sách & Copilot**: chọn bài viết đang hoạt động trong PostgreSQL theo từ khóa, sau đó cung cấp ngữ cảnh cho LLM soạn bản nháp. Đây là truy xuất theo từ khóa, chưa phải tìm kiếm vector.
- **Xử lý đơn hàng**: đơn website và đơn nhập qua CSV được lưu trong PostgreSQL; nguồn sàn chỉ là nhãn dữ liệu, không đồng bộ API với sàn. Backend có thể nhận diện mã đơn và yêu cầu đổi địa chỉ, tạo phiếu hậu mãi khi cần nhân viên. Việc điều phối công cụ hiện dựa trên quy tắc backend; chưa triển khai giao thức function/tool calling của nhà cung cấp LLM. Đối chiếu mã đơn với liên hệ hiện chưa chứng minh quyền sở hữu bằng OTP; cần bổ sung xác thực mạnh trước khi dùng với dữ liệu nhạy cảm.
- **Agent Workspace (`/admin`)**: inbox, hội thoại và hồ sơ khách/đơn hàng theo bố cục ba cột; hỗ trợ tóm tắt, thông tin công cụ, ghi chú nội bộ và gửi phản hồi. Widget và workspace dùng polling để cập nhật tin nhắn.
- **Đăng ký & phân quyền**: khách đăng ký tại `/register`, đăng nhập tại `/login`; phiên cookie được lưu dạng hash trong PostgreSQL. API quản trị yêu cầu tài khoản `ADMIN`, còn khách chỉ truy cập hội thoại và đơn hàng gắn với tài khoản của mình.

## 🛠️ Công nghệ sử dụng

| Tầng hệ thống | Công nghệ |
| --- | --- |
| Frontend & UI | Next.js App Router, React, TypeScript, Tailwind CSS, Lucide |
| Backend & API | Next.js Route Handlers, Zod |
| Database & ORM | PostgreSQL / Supabase, Prisma |
| AI | OpenAI hoặc Gemini; truy xuất chính sách theo từ khóa |
| Kiểm thử | Playwright; TypeScript và Next.js build |

## 🚀 Cài đặt & chạy cục bộ

### 1. Yêu cầu

- Node.js 20 trở lên và npm.
- PostgreSQL / Supabase đang chạy, với database và tài khoản được cấp quyền.
- Khóa OpenAI hoặc Gemini để sử dụng các chức năng cần LLM. Khi nhà cung cấp không khả dụng, hệ thống không tạo bản nháp giả và chuyển tin nhắn cần phân tích cho nhân viên.

### 2. Clone & cài đặt

```bash
git clone https://github.com/DTPhuong-wj/ReplyMindrepl_D2C.git
cd ReplyMindrepl_D2C
npm install
```

### 3. Cấu hình môi trường

Sao chép `.env.example` thành `.env` ở thư mục gốc, rồi điền `DATABASE_URL` (pooler), `DIRECT_URL` (kết nối session cho Prisma schema) và ít nhất một trong `OPENAI_API_KEY` hoặc `GEMINI_API_KEY` nếu cần AI. `SUPABASE_DB_CA_CERT` chứa chứng chỉ CA PEM từ Dashboard khi pooler yêu cầu CA riêng; adapter không tắt kiểm tra TLS. URL-encode các ký tự đặc biệt trong tên người dùng và mật khẩu. Nếu có nhiều thương hiệu đang hoạt động, đặt `REPLYMIND_BRAND_CODE` để xác định thương hiệu dùng khi đăng ký. Các phiên đăng nhập hiện dùng cookie ngẫu nhiên lưu hash trong database; `AUTH_SECRET` không được ứng dụng sử dụng. Giữ `.env` và `.env.local` ngoài Git.

```bash
# macOS / Linux
cp .env.example .env
```

Trên PowerShell, dùng `Copy-Item .env.example .env`.

### 4. Đồng bộ schema & chuẩn bị dữ liệu

```bash
npx prisma generate
npx prisma db push
```

`prisma db push` thay đổi schema database được cấu hình: kiểm tra đúng database và thông báo của Prisma trước khi tiếp tục. Nhập dữ liệu cửa hàng được cấp quyền vào PostgreSQL. `npm run db:seed` hiện **chỉ kiểm tra số lượng bản ghi hiện có**, không tạo sản phẩm, khách hàng, đơn hàng hay chính sách mẫu. Trên Supabase, bật Row Level Security và kiểm tra quyền `anon`/`authenticated` cho các bảng mới; ứng dụng hiện truy cập database qua Prisma phía server.

Để tạo một admin và hai khách hàng kiểm thử bằng mật khẩu được cung cấp qua biến môi trường, xem [hướng dẫn khởi tạo tài khoản](SETUP_GUIDE.md#tài-khoản-và-hội-thoại). Script không ghi đè mật khẩu hoặc quyền của tài khoản đã tồn tại.

### 5. Khởi chạy

```bash
npm run dev
```

- Storefront & Chat Widget: [http://localhost:3000/store](http://localhost:3000/store)
- Đăng ký khách hàng: [http://localhost:3000/register](http://localhost:3000/register)
- Đăng nhập: [http://localhost:3000/login](http://localhost:3000/login)
- Agent Workspace: [http://localhost:3000/admin](http://localhost:3000/admin)

## ✅ Kiểm tra

```bash
npx tsc --noEmit
npm run build
npm run build:cf
```

`build:cf`, `preview` và `deploy` dùng OpenNext/Cloudflare. Cấu hình bí mật tương ứng trên Cloudflare trước khi triển khai; build thành công chưa chứng minh Worker truy cập được Supabase hoặc an toàn cho production. Trên Windows, OpenNext khuyến nghị WSL; nếu đường dẫn thư mục tạm chứa ký tự đặc biệt gây lỗi, đặt `TEMP` và `TMP` tới một thư mục cục bộ hợp lệ trước khi build.

[Hướng dẫn cài đặt](SETUP_GUIDE.md) có kịch bản đăng ký, chat hai chiều và câu lệnh kiểm tra PostgreSQL. Script `scripts/verify-auth-chat.mjs` chạy kiểm thử tích hợp với server, PostgreSQL và tài khoản kiểm thử đã cấu hình; script tạo bản ghi kiểm thử và không tự xóa chúng.

## 📁 Cấu trúc thư mục chính

```text
replymind/
├── prisma/
│   ├── schema.prisma             # Schema PostgreSQL
│   ├── seed.ts                   # Kiểm tra dữ liệu hiện có
│   └── bootstrap-accounts.ts     # Tạo tài khoản kiểm thử từ môi trường
├── src/
│   ├── app/                      # Storefront, admin và API routes
│   ├── components/               # Thành phần giao diện dùng chung
│   ├── lib/                      # Phiên đăng nhập, Prisma và AI
│   ├── services/                 # Dịch vụ hội thoại và đơn hàng
│   └── types/                    # Hợp đồng dữ liệu
├── scripts/                      # Kiểm tra điều kiện và tích hợp
├── docs/                         # Hướng dẫn và báo cáo kỹ thuật
├── chapter-*/                    # Tài liệu, thiết kế và minh chứng theo chương
└── prompts/                      # Prompt và nhật ký phát triển
```

Xem thêm [hướng dẫn sổ đơn hậu mãi](docs/post-purchase-registry.md), [báo cáo rà soát MySQL lịch sử](docs/mysql-real-data-audit.md) và [kho prompt](prompts/README.md).
