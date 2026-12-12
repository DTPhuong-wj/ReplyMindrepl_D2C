# ReplyMind D2C — AI-Powered Customer Support & Helpdesk

> AI Copilot hỗ trợ chăm sóc khách hàng cho thương hiệu D2C: kết nối storefront, hội thoại và dữ liệu đơn hàng PostgreSQL với bàn làm việc ba cột cho nhân viên.

ReplyMind hỗ trợ phân loại yêu cầu, tra cứu đơn hàng, chuyển giao nhân viên và soạn bản nháp dựa trên chính sách cửa hàng. **Nhân viên xem xét và gửi phản hồi cho khách**; bản nháp AI không tự gửi.

## Video Demo

Video demo đã biên tập: [replymind-d2c-demo-edited.mp4](docs/demo/replymind-d2c-demo-edited.mp4), thời lượng **05:23**. Bản gốc có thuyết minh [replymind-d2c-demo-voiced.mp4](docs/demo/replymind-d2c-demo-voiced.mp4) dài 06:36 vẫn được giữ lại. [Script quay](scripts/record-demo.mjs) tạo `docs/demo/replymind-d2c-demo.webm`; [script thuyết minh](scripts/narrate-demo.ts) ghép bản MP4. Video được Git bỏ qua vì có thể chứa dữ liệu khách hàng và có kích thước lớn, nên liên kết chỉ hoạt động trên máy có tệp video. [Ảnh Chương 6](chapter-06-ai-for-software-development/evidence/README_EVIDENCE.md) là minh chứng lịch sử, không thay thế video hiện tại.

Trước khi quay, sử dụng dữ liệu thật đã được phép trình diễn: sản phẩm đang hoạt động, tài liệu chính sách, một đơn có mã và liên hệ khớp tài khoản khách, và tài khoản admin cùng thương hiệu. Cần cấu hình `DATABASE_URL`, `SUPABASE_DB_CA_CERT` nếu cần, một khóa AI, và các biến `DEMO_CUSTOMER_EMAIL`, `DEMO_CUSTOMER_PASSWORD`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PASSWORD`, `DEMO_ORDER_CODE`, `DEMO_ORDER_CONTACT`. Tùy chọn `DEMO_BASE_URL` mặc định là `http://127.0.0.1:3000`. Điền các biến vào môi trường cục bộ hoặc `.env.local` được Git bỏ qua; không đưa mật khẩu vào lệnh, ảnh chụp hoặc video. Script đăng nhập qua API trước khi ghi hình.

Nếu cần một bộ dữ liệu tổng hợp để quay, cấu hình mật khẩu `DEMO_ADMIN_PASSWORD` và `DEMO_CUSTOMER_PASSWORD` trong `.env.local`, sau đó chạy `npm run db:seed:demo`. Script lưu dữ liệu vào thương hiệu riêng trong PostgreSQL và điền các thông số demo còn lại vào `.env.local`; dữ liệu này là **minh họa được lưu trong database**, không phải khách hoặc đơn hàng thực. Tài khoản, mã đơn và nội dung chính sách chỉ dành cho trình diễn. Script không giả lập nhật ký AI gọi công cụ. Có thể chạy lại seed mà không ghi đè dữ liệu đã thay đổi.

`npm run db:clean:demo` dọn bộ khởi tạo. Nếu phát hiện hội thoại, đơn, phiếu hoặc dữ liệu khác phát sinh trong thương hiệu trình diễn, lệnh dừng để tránh xóa nhầm; hãy kiểm tra và xử lý các bản ghi đó trước. Sau khi dọn, `.env.local` vẫn giữ nguyên và cần đổi lại `REPLYMIND_BRAND_CODE` nếu sử dụng thương hiệu khác. Tránh dùng các tài khoản trình diễn với dữ liệu vận hành hoặc gửi email tới địa chỉ minh họa.

```powershell
# Cài trình duyệt một lần nếu cần
npx playwright install chromium
npm run demo:record
npm run demo:narrate
# Hoặc quay rồi ghép tiếng liên tiếp:
npm run demo:full
```

Với URL local, script tự mở server riêng trên một cổng trống; với URL triển khai, server phải có sẵn và được cấu hình tương ứng. Script ghi tin nhắn khách, ghi chú nội bộ và phản hồi của nhân viên vào database thật; chỉ dùng tài khoản và đơn được phép phục vụ demo. Nó kiểm tra dữ liệu, phiên đăng nhập, tra cứu, chuyển giao, bản nháp AI và mobile; sẽ dừng khi thiếu điều kiện hoặc gặp lỗi. Lệnh thuyết minh gửi lời thoại tới dịch vụ Microsoft Edge TTS qua mạng và dùng `ffmpeg-static` để ghép âm thanh. Mặc định giọng `vi-VN-HoaiMyNeural`; đặt `DEMO_TTS_VOICE=vi-VN-NamMinhNeural` để chọn giọng nam. Nếu lời thoại phải dời để tránh chồng tiếng, script cảnh báo cần kiểm tra lại đồng bộ hình. Luôn xem lại video để bảo đảm không lộ thông tin cá nhân ngoài phạm vi cho phép.

Video này được quay với `DEMO_AI_FALLBACK=true`; trong lần chạy, nhà cung cấp trả lỗi 429 và có yêu cầu bị timeout. Khi gặp HTTP 429, 502, 503, 504 hoặc lỗi mạng, hệ thống dùng phân loại và bản nháp dự phòng dựa trên quy tắc và dữ liệu đã truy xuất, kèm nhãn `[Fallback Demo Mode: ...]`; đây không phải kết quả LLM. Trường hợp khóa sai hoặc phản hồi không hợp lệ vẫn báo lỗi. Các thao tác đơn hàng vẫn kiểm tra và ghi PostgreSQL thật, còn bản nháp luôn cần nhân viên duyệt. Sau khi quay, đặt `DEMO_AI_FALLBACK=false` hoặc xóa dòng này và khởi động lại server; mặc định cờ được tắt.

### Kịch bản Demo & Lời thoại Thuyết minh

Bản biên tập tăng tốc các đoạn chờ không có lời thuyết minh, căn giữa khung điện thoại và phóng lớn khu vực sản phẩm. Dữ liệu hiện chưa có ảnh sản phẩm thật nên video giữ khung thông báo thiếu ảnh. Có thể chạy `npm run demo:edit` để biên tập lại đúng bản quay gốc hiện tại; nếu quay lại, cần rà soát và cập nhật các mốc cắt trước khi dùng script.

Các mốc dưới đây tương ứng với bản biên tập:

| Thời lượng | Phân cảnh / Màn hình | Thao tác thực hiện | Lời thoại thuyết minh |
| --- | --- | --- | --- |
| 00:00 | Cửa hàng `/store` | Xem sản phẩm và đặt đơn website bằng phiên khách. | ReplyMind D2C hỗ trợ cửa hàng bán lẻ trực tiếp chăm sóc khách hàng sau mua. Khách xem sản phẩm trong cơ sở dữ liệu, đăng nhập và tạo đơn hàng ngay trên cửa hàng. |
| 00:35 | Đơn website | Gửi yêu cầu đổi địa chỉ và kiểm tra cập nhật trong database. | Với đơn website chưa xuất kho, hệ thống đối chiếu quyền truy cập và điều kiện đơn trước khi cập nhật địa chỉ. Thao tác được ghi vào cơ sở dữ liệu và lịch sử hội thoại; phản hồi dành cho khách cần nhân viên xem xét. |
| 01:45 | Đơn nhập | Đối chiếu mã đơn và liên hệ, rồi yêu cầu thay đổi đơn đang giao. | Đơn hàng nhập từ kênh khác có thể được tra cứu bằng mã đơn và thông tin liên hệ. Bước đối chiếu này chưa thay thế xác thực bằng mã một lần. Với đơn đang giao, yêu cầu thay đổi được chuyển cho nhân viên thay vì tự cập nhật trên sàn. |
| 03:03 | Inbox và Copilot | Lọc ticket cần xử lý, xem tóm tắt, tạo bản nháp và gửi phản hồi. | Trên bàn làm việc ba cột, nhân viên lọc hội thoại cần xử lý, xem tóm tắt cùng lịch sử, và yêu cầu bản nháp từ trợ lý. Nhân viên có thể ghi chú nội bộ, kiểm tra nội dung rồi gửi câu trả lời cho khách. |
| 04:15 | Hồ sơ và hậu mãi | Kiểm tra đơn, tạo phiếu và mở các tab quản trị. | Cột hồ sơ hiển thị thông tin khách và đơn hàng. Nhân viên có thể tạo phiếu hậu mãi trong cơ sở dữ liệu. Phiếu này không đồng nghĩa đã thay đổi hoặc hoàn tiền trên sàn bán hàng. |
| 04:56 | Chat khách | Xem phản hồi từ nhân viên trong widget. | Tin nhắn do nhân viên gửi được lưu lại và cập nhật về khung chat của khách theo chu kỳ. Hai phía cùng theo dõi một cuộc hội thoại được lưu trong cơ sở dữ liệu. |
| 05:06 | Mobile | Chuyển viewport `390×844`, xem cửa hàng và admin. | Cuối cùng, giao diện cửa hàng và bàn làm việc có bố cục cho màn hình điện thoại. Dự án có cấu hình build cho Cloudflare, còn việc triển khai cần được kiểm thử trên môi trường thực tế. |

Lời thoại được điều chỉnh để phản ánh đúng tình trạng hiện tại: đối chiếu liên hệ chưa phải OTP, hệ thống dùng polling và chưa kiểm thử vận hành Cloudflare. Mốc bản quay gốc nằm trong `docs/demo/timestamps.json`; mốc bản biên tập nằm trong `docs/demo/replymind-d2c-demo-edited-timestamps.json`. Thời lượng bản quay mới có thể thay đổi nếu API phản hồi chậm.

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
