# HƯỚNG DẪN CÀI ĐẶT & KHỞI CHẠY HỆ THỐNG REPLYMIND (SETUP GUIDE)

<!-- ==============================================================================
TÀI LIỆU HƯỚNG DẪN TRIỂN KHAI & CÀI ĐẶT
Dự án: ReplyMind - AI Co-pilot for D2C Customer Support
Phiên bản: 2.0.0
Ngày cập nhật: 2026-11-30
============================================================================== -->

Tài liệu này cung cấp hướng dẫn từng bước để thiết lập môi trường, cấu hình biến môi trường, cài đặt các gói phụ thuộc và khởi chạy ứng dụng **ReplyMind** trên máy tính cá nhân phục vụ học tập, phát triển và thử nghiệm.

---

## 1. Yêu Cầu Môi Trường (System Prerequisites)

Trước khi bắt đầu, hãy đảm bảo máy tính của bạn đã cài đặt các công cụ sau:
- **Node.js**: Phiên bản `18.18.0` trở lên hoặc `20.x` / `22.x` (Khuyến nghị bản LTS).
  ```bash
  node -v
  ```
- **NPM** (hoặc PNPM / Yarn): Thường đi kèm sẵn với Node.js.
  ```bash
  npm -v
  ```
- **Git**: Dùng để quản lý mã nguồn.
- **Khóa API Google Gemini** (Miễn phí qua Google AI Studio): Để kích hoạt tính năng phân tích ý định và sinh câu trả lời Co-pilot.

---

## 2. Các Bước Cài Đặt Từng Bước (Step-by-Step Setup)

### Bước 1: Sao chép Mã Nguồn & Truy cập Thư mục Dự án
```bash
git clone <URL_KHO_MA_NGUON> replymind
cd replymind
```

### Bước 2: Cài Đặt Các Thư Viện Phụ Thuộc (Dependencies)
Thực thi lệnh sau tại thư mục gốc của dự án:
```bash
npm install
```
*Ghi chú: Quá trình cài đặt sẽ kéo các thư viện chính: Next.js 14, React 18, Tailwind CSS, Lucide Icons, Prisma ORM, Zod, Vitest và Playwright.*

---

## 3. Cấu Hình Biến Môi Trường (Environment Variables)

1. Tạo tệp `.env.local` (hoặc chỉnh sửa trực tiếp tệp `.env` có sẵn):
   ```bash
   cp .env.example .env.local
   ```

2. Cập nhật các thông số quan trọng trong `.env.local`:
   ```env
   # Môi trường chạy
   NODE_ENV="development"
   PORT=3000
   NEXT_PUBLIC_APP_URL="http://localhost:3000"

   # Cơ sở dữ liệu (PostgreSQL hoặc SQLite cục bộ)
   DATABASE_URL="postgresql://postgres:postgres@localhost:5432/replymind?schema=public"

   # Khóa bí mật phiên làm việc
   NEXTAUTH_SECRET="replymind-super-secure-dev-secret-key-32-chars"
   JWT_SECRET="replymind-dev-jwt-secret-key-12345"

   # Khóa API AI (Google Gemini là nhà cung cấp mặc định đã chốt)
   GEMINI_API_KEY="AIzaSy..." # Thay bằng khóa API Gemini của bạn

   # Mô hình LLM mặc định
   DEFAULT_LLM_PROVIDER="gemini"
   DEFAULT_COMPLETION_MODEL="gemini-1.5-flash"
   ```

> **Mẹo hữu ích (Pro-tip)**: Nếu bạn chưa cài đặt PostgreSQL cục bộ, hệ thống ReplyMind đã được tích hợp sẵn tầng dữ liệu **Mock Data D2C** phong phú (`src/services/db/mock-data.ts`) tự động hoạt động mượt mà mà không làm gián đoạn trải nghiệm giao diện!

---

## 4. Hướng Dẫn Cài Đặt MySQL & Khởi Tạo Database (Chương 5)

Theo quyết định kiến trúc chính thức ở **Chương 5 (ADR-0003)**, ReplyMind sử dụng **MySQL 8.0** làm cơ sở dữ liệu quan hệ chính với mô hình Đa thuê bao (Multi-tenant) cách ly qua `brand_id`. Dưới đây là các bước thiết lập chi tiết để khởi tạo CSDL `replymind_db` và nạp dữ liệu Demo mẫu:

### 4.1. Chuẩn Bị & Cài Đặt MySQL 8.0

Bạn có thể lựa chọn 1 trong 2 cách sau:

#### Cách 1: Khởi chạy nhanh qua Docker (Khuyến nghị)
Khởi chạy container MySQL 8.0 với tên database `replymind_db`:
```bash
docker run --name replymind-mysql -e MYSQL_ROOT_PASSWORD=RootPassword@123 -e MYSQL_DATABASE=replymind_db -p 3306:3306 -d mysql:8.0 --character-set-server=utf8mb4 --collation-server=utf8mb4_unicode_ci
```

#### Cách 2: Cài Đặt MySQL Server Cục Bộ (Windows / XAMPP / MySQL Workbench)
1. Cài đặt **MySQL Community Server 8.0** hoặc khởi động dịch vụ MySQL trong XAMPP/Laragon.
2. Mở MySQL Command Line Client hoặc MySQL Workbench, đăng nhập với tài khoản `root` và tạo cơ sở dữ liệu `replymind_db`:
   ```sql
   CREATE DATABASE IF NOT EXISTS replymind_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```

---

### 4.2. Cấu Hình Chuỗi Kết Nối DATABASE_URL

Mở tệp `.env.local` (hoặc `.env`) và cập nhật thông số `DATABASE_URL` theo đúng định dạng MySQL:
```env
# Cấu hình Cơ sở dữ liệu MySQL 8.0 cho kiến trúc Đa thuê bao (Chương 5)
DATABASE_URL="mysql://root:RootPassword@123@localhost:3306/replymind_db"
```
*(Lưu ý: Nếu dùng tài khoản root không có mật khẩu cục bộ, đặt `DATABASE_URL="mysql://root:@localhost:3306/replymind_db"`).*

---

### 4.3. Đẩy Cấu Trúc Bảng Lên MySQL (`npx prisma db push`)

Hệ thống quản lý 7 bảng dữ liệu quan hệ (`Brand`, `User`, `BrandTone`, `KnowledgeBase`, `Conversation`, `Message`, `AIFeedback`). Đồng bộ cấu trúc bảng tự động:
```bash
npx prisma db push
```
*(Lệnh này đọc trực tiếp `prisma/schema.prisma` và tự động tạo 7 bảng quan hệ, các khóa ngoại và chỉ mục Composite Index trên MySQL `replymind_db`).*

Đồng thời cập nhật Prisma Client cho TypeScript:
```bash
npx prisma generate
```

---

### 4.4. Nạp Dữ Liệu Demo Mẫu D2C (`npx prisma db seed`)

Chạy kịch bản nạp sẵn dữ liệu Demo cho thương hiệu D2C **"Lumina Skincare"** (1 Brand, 3 tài khoản RBAC Admin/Manager/Agent, 1 BrandTone, 4 bài viết Knowledge Base và 3 Hội thoại mẫu có phân loại AI Intent/Sentiment/Urgency):
```bash
# Cách 1: Sử dụng npx tsx thông qua Prisma (Khuyến nghị cho ESM)
npx prisma db seed

# Cách 2: Thông qua npm script
npm run db:seed

# Cách 3: Chạy trực tiếp bằng Node.js v22+ (Native Type Stripping, không cần thêm tool)
npm run db:seed:node
```

---

### 4.5. Mở Trình Quản Trị Dữ Liệu Trực Quan (`npx prisma studio`)

Để kiểm tra trực quan các bản ghi đã nạp vào 7 bảng dữ liệu trên trình duyệt web:
```bash
npx prisma studio
```
Truy cập: 👉 **[http://localhost:5555](http://localhost:5555)**
Tại đây bạn có thể duyệt qua bảng `brands`, `users`, `conversations`, `messages`, `knowledge_base`, `brand_tones`, `ai_feedbacks` một cách trực quan.

> **Mẹo linh hoạt**: Nếu bạn đang trong môi trường chưa cài đặt MySQL, ứng dụng vẫn có tầng dự phòng **Mock Data D2C** (`src/services/db/mock-data.ts`) tự động hoạt động mượt mà cho giao diện Prototype và các bài kiểm thử tự động!

---

## 5. Khởi Chạy Máy Chủ Phát Triển (Development Server)

Khởi động ứng dụng Next.js:
```bash
npm run dev
```

Mở trình duyệt web và truy cập địa chỉ:
👉 **[http://localhost:3000](http://localhost:3000)**

---

## 6. Chạy Bộ Kiểm Thử Tự Động (Testing)

### 6.1. Kiểm thử Đơn vị & Dịch vụ (Unit Tests với Vitest)
```bash
# Chạy một lần
npm run test

# Chạy chế độ theo dõi thay đổi (Watch mode)
npm run test:watch
```

### 6.2. Kiểm thử Đầu-Cuối (End-to-End Tests với Playwright)
```bash
# Chạy toàn bộ kịch bản E2E
npm run test:e2e
```

---

## 7. Hướng Dẫn Mở Xem Trước (Preview) Sơ Đồ Mermaid (.mmd) & Hợp Đồng OpenAPI (.yaml) Trong VS Code / Cursor

Hệ thống tài liệu thiết kế kiến trúc và hợp đồng API của ReplyMind tại thư mục `chapter-05-ai-for-software-design-architecture/design/` có thể được mở xem trực quan nhanh chóng bằng các extension phổ biến hoặc trình duyệt web:

### 7.1. Mở Xem Trước Sơ Đồ Mermaid (`system-context.mmd` & `data-model.mmd`)

- **Vị trí tệp**:
  - `chapter-05-ai-for-software-design-architecture/design/system-context.mmd` (Sơ đồ Ngữ cảnh Hệ thống C4)
  - `chapter-05-ai-for-software-design-architecture/design/data-model.mmd` (Sơ đồ ERD 7 bảng CSDL MySQL)

- **Cách 1: Sử dụng Extension trong VS Code / Cursor (Khuyến nghị)**:
  1. Mở mục Extensions (`Ctrl + Shift + X`), tìm và cài đặt:
     - **Mermaid Preview** (của *vstirbu*) HOẶC **Markdown Preview Mermaid Support** (của *Matt Bierner*).
  2. Mở tệp `.mmd` cần xem trong cửa sổ soạn thảo.
  3. Nhấn tổ hợp phím `Ctrl + Shift + V` (hoặc nhấp chuột vào biểu tượng kính lúp / nút **Open Preview to the Side** ở góc trên cùng bên phải thanh công cụ).
  4. Sơ đồ C4 hoặc ERD sẽ được render trực quan song song cạnh mã nguồn.

- **Cách 2: Sử dụng Mermaid Live Editor trên Trình Duyệt Web**:
  1. Truy cập: 👉 **[https://mermaid.live](https://mermaid.live)**
  2. Mở tệp `system-context.mmd` hoặc `data-model.mmd`, sao chép toàn bộ nội dung mã.
  3. Dán vào khung soạn thảo bên trái màn hình của Mermaid Live.
  4. Khung xem trước bên phải sẽ tự động hiển thị sơ đồ và cho phép tải ảnh minh chứng định dạng PNG / SVG (`01-system-context-diagram.png`, `02-mysql-erd-diagram.png`).

---

### 7.2. Mở Xem Trước Hợp Đồng API OpenAPI 3.0 (`openapi.yaml`)

- **Vị trí tệp**:
  - `chapter-05-ai-for-software-design-architecture/design/openapi.yaml` (Hợp đồng API chuẩn OpenAPI 3.0.3)

- **Cách 1: Sử dụng Extension trong VS Code / Cursor (Khuyến nghị)**:
  1. Mở mục Extensions (`Ctrl + Shift + X`), tìm và cài đặt:
     - **Swagger Viewer** (của *Arjun*) HOẶC **OpenAPI (Swagger) Editor** (của *42Crunch*).
  2. Mở tệp `openapi.yaml`.
  3. Nhấn tổ hợp phím `Shift + Alt + E` (hoặc mở Command Palette `Ctrl + Shift + P` → gõ `Swagger: Open Preview to the Side`).
  4. Toàn bộ tài liệu API tương tác với giao diện Swagger UI chuyên nghiệp (các nhóm endpoint Auth, Conversations, AI Co-pilot F02/F04, KB, Tone, Feedback, Dashboard) sẽ hiển thị trực quan.

- **Cách 2: Sử dụng Swagger Editor trên Trình Duyệt Web**:
  1. Truy cập: 👉 **[https://editor.swagger.io/](https://editor.swagger.io/)**
  2. Nhấp vào menu **File** → **Import file** → Chọn tệp `chapter-05-ai-for-software-design-architecture/design/openapi.yaml` (hoặc dán trực tiếp nội dung YAML).
  3. Giao diện Swagger UI bên phải sẽ tự động kiểm tra cú pháp và hiển thị đầy đủ tài liệu API phục vụ việc chụp ảnh minh chứng (`03-openapi-swagger-preview.png`).

---

## 8. Chương 6 — Hướng Dẫn Chạy Code & Demo LAN (ReplyMind App)

Chương 6 triển khai ứng dụng **ReplyMind Full-stack chạy thực tế** tại `chapter-06-ai-for-software-development/replymind-app/` với giao diện SaaS 3-cột cho nhân viên (laptop) và giao diện chat mobile-first cho khách hàng (điện thoại), đồng bộ thời gian thực qua MySQL 8.0 và mạng LAN cục bộ.

### 8.0. Tóm Tắt Lệnh Chạy Nhanh (Quick Start)

Nếu bạn đã cài sẵn MySQL và tạo database `replymind_db`, chỉ cần chạy các lệnh sau:

**Windows (PowerShell):**
```powershell
cd chapter-06-ai-for-software-development/replymind-app
npm install
Copy-Item .env.example .env
# Mở .env để kiểm tra DATABASE_URL và điền OPENAI_API_KEY hoặc GEMINI_API_KEY (tùy chọn)
npx prisma generate
npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

**macOS / Linux (Bash):**
```bash
cd chapter-06-ai-for-software-development/replymind-app
npm install
cp .env.example .env
npx prisma generate && npx prisma db push
npx tsx prisma/seed.ts
npm run dev
```

> **Chế độ Production (tùy chọn kiểm tra build):**
> ```bash
> npm run build
> npm run start
> ```

---

### 8.1. Cài Đặt Thư Viện Phụ Thuộc

```bash
# Di chuyển vào thư mục ứng dụng Chương 6
cd chapter-06-ai-for-software-development/replymind-app

# Cài đặt các thư viện phụ thuộc (Next.js 14, Prisma, Tailwind, bcryptjs, zod...)
npm install
```

### 8.2. Cấu Hình Biến Môi Trường (`.env`)

Tạo tệp `.env` từ tệp mẫu `.env.example`:

- **Windows (PowerShell):** `Copy-Item .env.example .env`
- **macOS / Linux:** `cp .env.example .env`

Mở tệp `.env` và điền các giá trị phù hợp với máy của bạn:

```env
# ═══ CƠ SỞ DỮ LIỆU MySQL 8.0 ═══
# Nếu dùng Docker (theo mục 4.1):
DATABASE_URL="mysql://root:RootPassword@123@localhost:3306/replymind_db"
# Nếu dùng MySQL cục bộ (XAMPP, Laragon) không có mật khẩu root:
# DATABASE_URL="mysql://root:@localhost:3306/replymind_db"

# ═══ KHÓA API AI (Hệ thống ưu tiên OpenAI -> Gemini -> Mock fallback) ═══
# OpenAI (dùng model gpt-4o-mini)
OPENAI_API_KEY="sk-..."

# Google Gemini (dùng model gemini-1.5-flash nếu không có OPENAI_API_KEY)
GEMINI_API_KEY="AIzaSy..."

DEFAULT_LLM_PROVIDER="openai"
JWT_SECRET="replymind-demo-secret-change-in-production"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
```

> **Lưu ý**: Nếu chưa điền `OPENAI_API_KEY` hay `GEMINI_API_KEY` (hoặc để trống), hệ thống (`src/lib/llm-client.ts`) tự động dùng **Mock AI fallback** để mọi chức năng giao diện và API vẫn chạy mượt mà phục vụ demo.

### 8.3. Khởi Tạo Cơ Sở Dữ Liệu & Nạp Dữ Liệu Demo

Đảm bảo MySQL đang chạy và đã có database `replymind_db`, sau đó thực thi:

```bash
# Sinh Prisma Client & Đẩy schema lên MySQL (tạo 7 bảng tự động)
npx prisma generate
npx prisma db push

# Nạp dữ liệu Demo D2C "Lumina Skincare"
# (1 Brand, 4 Users gồm Admin/Manager/Agent/Customer, 1 BrandTone, 4 bài KB, 2 Hội thoại mẫu)
npx tsx prisma/seed.ts
```

*(Hoặc dùng script rút gọn trong `package.json`: `npm run db:generate`, `npm run db:push`, `npm run db:seed`).*

> **Mẹo**: Kiểm tra dữ liệu đã nạp bằng `npx prisma studio` (hoặc `npm run db:studio`) → Truy cập `http://localhost:5555` để xem trực quan các bảng.

### 8.4. Khởi Chạy Máy Chủ Phát Triển (LAN Mode)

```bash
# Khởi chạy server lắng nghe trên 0.0.0.0:3000 (cho phép thiết bị trong LAN truy cập)
npm run dev
```

Lệnh `npm run dev` trong `replymind-app/package.json` đã được cấu hình sẵn `next dev -H 0.0.0.0`, cho phép **laptop và điện thoại cùng mạng Wi-Fi** truy cập đồng thời.

### 8.5. Tìm Địa Chỉ IP LAN

Mở Terminal / PowerShell trên laptop và chạy:

**Windows:**
```powershell
ipconfig
```
Tìm dòng **IPv4 Address** trong mục **Wireless LAN adapter Wi-Fi** (ví dụ: `192.168.1.105`).

**macOS / Linux:**
```bash
ifconfig | grep "inet " | grep -v 127.0.0.1
```

### 8.6. Danh Sách Tài Khoản Demo & Truy Cập Trên Hai Thiết Bị

Trang `/login` có sẵn **4 nút chọn nhanh tài khoản Demo** (mật khẩu mặc định đều là `demo123`):

| Vai trò | Email | Mật khẩu | Điều hướng sau đăng nhập |
|---------|-------|----------|--------------------------|
| **Admin** | `admin@lumina.vn` | `demo123` | `/workspace` |
| **Manager** | `manager@lumina.vn` | `demo123` | `/workspace` |
| **Agent** | `agent@lumina.vn` | `demo123` | `/workspace` |
| **Customer** | `customer@lumina.vn` | `demo123` | `/customer` |

#### 🖥️ Trên Laptop (Nhân viên CSKH)

1. Mở trình duyệt Chrome/Edge.
2. Truy cập: 👉 **http://localhost:3000/login**
3. Nhấn chọn nhanh **Admin**, **Manager**, hoặc **Agent** để đăng nhập vào **`/workspace`**.
4. Giao diện SaaS 3 cột hiển thị đầy đủ:
   - **Cột trái**: Danh sách hội thoại (lọc Tất cả / Đang mở / 🔥 Khẩn, nổi bật badge `URGENT`).
   - **Cột giữa**: Khung chat thời gian thực (tự làm mới mỗi 2 giây) + ô nhập phản hồi thủ công.
   - **Cột phải**: AI Co-pilot (Phân tích Intent/Sentiment/Priority, nút **"✨ Gợi ý câu trả lời AI (F04)"**, **"📤 1-Click Gửi"**, và đánh giá **👍 Hữu ích / 👎 Không hữu ích**).

#### 📱 Trên Điện Thoại (Khách Hàng D2C)

1. Đảm bảo điện thoại **kết nối cùng mạng Wi-Fi** với laptop.
2. Mở trình duyệt Safari/Chrome trên điện thoại.
3. Truy cập: 👉 **http://[LAN_IP]:3000/customer** (ví dụ: `http://192.168.1.105:3000/customer`).
   *(Hoặc vào `/login` trên điện thoại và bấm nút **🛒 Khách hàng**).*
4. Nhập tên khách hàng (nếu chưa đăng nhập) → Bắt đầu chat.
5. Gửi tin nhắn → Tin nhắn lưu vào MySQL, tự động phân tích AI (F02) và xuất hiện trên laptop; phản hồi từ laptop sẽ hiển thị lại trên điện thoại sau mỗi **1.5 giây** (short-polling).

### 8.7. Luồng Demo Hoàn Chỉnh

```
📱 Khách hàng (Phone)                    🖥️ Nhân viên (Laptop)
─────────────────────                    ─────────────────────
1. Mở /customer (nhập tên hoặc           1. Mở /login → chọn Demo Agent
   đăng nhập customer@lumina.vn)         2. Vào /workspace (3 cột)
2. Gửi: "Tôi muốn đổi trả                3. Thấy tin nhắn mới (polling 2s)
   sản phẩm serum vitamin C"                + AI tự phân tích Intent/Sentiment/Priority (F02)
                                         4. Nhấn "✨ Gợi ý câu trả lời AI (F04)"
                                            → Bản nháp + trích dẫn KB + Brand Tone
                                         5. Nhấn "📤 1-Click Gửi" (hoặc chỉnh sửa rồi gửi)
3. Nhận phản hồi sau 1.5s polling
                                         6. Nhấn 👍 Hữu ích / 👎 Không hữu ích (F06)
```

### 8.8. Các Trang Quản Trị Khác Trong Ứng Dụng

| Trang | URL | Mô tả |
|-------|-----|--------|
| **Đăng nhập** | `http://localhost:3000/login` | Đăng nhập & nút Demo 1-click |
| **Workspace** | `http://localhost:3000/workspace` | Bàn làm việc CSKH 3 cột + AI Co-pilot |
| **Customer Chat** | `http://localhost:3000/customer` | Giao diện chat mobile cho khách hàng |
| **Knowledge Base** | `http://localhost:3000/kb` | Quản lý & thêm mới bài viết chính sách |
| **Dashboard** | `http://localhost:3000/dashboard` | Thống kê hội thoại, phân bố Intent/Sentiment, tỷ lệ AI hữu ích |

---

## 9. Cấu Trúc Các Thư Mục Quan Trọng

- `src/components/agent/`: Bàn làm việc của nhân viên CSKH (Hộp thư, Khung chat, Phân tích AI, Nút 1-Click).
- `src/components/knowledge-base/`: Giao diện quản lý bài viết chính sách và FAQ.
- `src/components/admin/`: Bảng điều khiển cấu hình văn phong thương hiệu (Brand Tone).
- `src/components/dashboard/`: Biểu đồ thống kê và Tiện ích điểm hữu ích của AI.
- `src/services/ai/`: Bộ điều phối AI (Gemini Client, Context Builder, RAG search, Intent Classifier).
- `src/services/db/`: Tầng truy xuất CSDL Prisma kèm Mock Data D2C dự phòng.
- `chapter-05-ai-for-software-design-architecture/`: Bộ tài liệu thiết kế kiến trúc, quyết định ADRs, sơ đồ Mermaid và đặc tả OpenAPI.
- `chapter-06-ai-for-software-development/`: Mã nguồn triển khai thực tế ứng dụng ReplyMind (Chương 6).
- `prompts/`: Kho lưu trữ quản lý phiên bản các câu lệnh hệ thống.

---

## 10. Xử Lý Sự Cố Thường Gặp (Troubleshooting)

### 10.1. Lỗi `EPERM: operation not permitted` (Khóa tệp trên Windows)
- **Triệu chứng**: `npm error code EPERM`, không thể xóa hoặc ghi đè thư mục `node_modules` (như `fast-glob`, `next`).
- **Nguyên nhân**: Hệ điều hành Windows, phần mềm diệt virus (Windows Defender) hoặc IDE (VS Code) đang giữ khóa độc quyền (file lock) đối với các tệp tin trong `node_modules`.
- **Cách khắc phục triệt để**:
  1. Tắt các tiến trình Node.js đang chạy ngầm:
     ```powershell
     Stop-Process -Name node -Force -ErrorAction SilentlyContinue
     ```
  2. Xóa sạch thư mục cache và `node_modules`:
     ```powershell
     Remove-Item -Recurse -Force node_modules, package-lock.json -ErrorAction SilentlyContinue
     npm cache clean --force
     ```
  3. Cài đặt lại với quyền Admin hoặc chạy PowerShell/Terminal ở chế độ thông thường sau khi đã giải phóng khóa tệp.

### 10.2. Lỗi `ECONNRESET` / Thất bại tại `node scripts/postinstall.js` của `@prisma/engines`
- **Triệu chứng**: Quá trình cài đặt bị treo hoặc văng lỗi `Error: aborted`, `ECONNRESET` khi đang tải binary Prisma (`query-engine-windows.exe`).
- **Nguyên nhân**: Mạng internet chập chờn hoặc tường lửa/proxy ngắt kết nối giữa chừng khi tải tệp binary dung lượng lớn (> 40MB) từ CDN GitHub của Prisma.
- **Cách khắc phục**:
  1. Sử dụng tệp cấu hình `.npmrc` đã được tạo sẵn ở thư mục gốc (tăng timeout lên 5 phút và tự động retry 5 lần).
  2. Bỏ qua bước postinstall tự động tải binary khi chạy `npm install`:
     ```powershell
     $env:PRISMA_ENGINES_CHECKSUM_IGNORE_MISSING="1"
     npm install --ignore-scripts
     ```
  3. Sau khi cài xong toàn bộ dependencies, chạy riêng lệnh sinh Prisma Client:
     ```powershell
     npx prisma generate
     ```

### 10.3. Lỗi `GEMINI_API_KEY is not defined`
- Kiểm tra tệp `.env.local` đã có giá trị `GEMINI_API_KEY` hợp lệ chưa và khởi động lại máy chủ `npm run dev`.

### 10.4. Lỗi kết nối PostgreSQL
- Nếu không có PostgreSQL cục bộ, hệ thống tự động kích hoạt chế độ **Mock Data D2C** dự phòng (`src/services/db/mock-data.ts`), giao diện vẫn tải đầy đủ 4 cuộc hội thoại mẫu và 5 bài viết chính sách để kiểm thử bình thường.

### 10.5. Cổng 3000 bị chiếm dụng (Port in use)
- Chạy với cổng khác: `PORT=3001 npm run dev` hoặc tắt tiến trình chiếm cổng:
  ```powershell
  Get-Process -Id (Get-NetTCPConnection -LocalPort 3000).OwningProcess | Stop-Process -Force
  ```

### 10.6. Lỗi Xung Đột ES Module (ESM) Khi Chạy `npx prisma db seed` với `ts-node`
- **Triệu chứng**:
  - `TypeError [ERR_UNKNOWN_FILE_EXTENSION]: Unknown file extension ".ts" for prisma/seed.ts`
  - Hoặc `SyntaxError: Cannot use import statement outside a module`
- **Nguyên nhân**:
  - Dự án ReplyMind cấu hình TypeScript hiện đại với `moduleResolution: "bundler"` và cú pháp ES Module (`import/export`).
  - Bộ công cụ `ts-node` mặc định chạy ở chế độ CommonJS và thường xung đột với cơ chế tải module trên Node.js v18/v20/v22+ nếu thiếu cờ loader hoặc cấu hình tsconfig phức tạp.
- **Cách khắc phục triệt để**:
  1. **Giải pháp 1 (Khuyến nghị chuẩn của Prisma)**: Thay thế `ts-node` bằng công cụ hiện đại `tsx` (dựa trên esbuild, hỗ trợ ESM và TypeScript out-of-the-box):
     - Trong `package.json`:
       ```json
       "prisma": {
         "seed": "npx tsx prisma/seed.ts"
       }
       ```
     - Chạy lệnh nạp dữ liệu:
       ```bash
       npx prisma db seed
       ```
  2. **Giải pháp 2 (Sử dụng Node.js v22+ Native Type Stripping - Không phụ thuộc tool bên ngoài)**:
     - Chạy trực tiếp bằng script đã cấu hình sẵn trong `package.json`:
       ```bash
       npm run db:seed:node
       ```
     *(Lệnh tương đương: `node --experimental-strip-types prisma/seed.ts`).*

### 10.7. Điện Thoại Không Truy Cập Được Địa Chỉ LAN (Chương 6)
- **Triệu chứng**: Trình duyệt điện thoại hiển thị "Không thể truy cập trang web" khi mở `http://192.168.x.x:3000/customer`.
- **Nguyên nhân**: Windows Firewall chặn kết nối đến cổng 3000 từ thiết bị khác trong mạng LAN.
- **Cách khắc phục**:
  1. Đảm bảo laptop và điện thoại **kết nối cùng mạng WiFi** (cùng router/access point).
  2. Kiểm tra IP LAN bằng `ipconfig` → Tìm địa chỉ IPv4 trong mục **Wi-Fi**.
  3. Tạm thời tắt Windows Firewall cho mạng Private:
     ```powershell
     Set-NetFirewallProfile -Profile Private -Enabled False
     ```
     *(Hoặc thêm rule cho phép cổng 3000):*
     ```powershell
     New-NetFirewallRule -DisplayName "ReplyMind LAN Demo" -Direction Inbound -LocalPort 3000 -Protocol TCP -Action Allow
     ```
  4. Thử ping từ điện thoại tới laptop (nếu hỗ trợ) để xác nhận kết nối mạng.
  5. Nếu dùng VPN, tạm thời ngắt VPN vì nó có thể chuyển hướng traffic ra khỏi mạng LAN cục bộ.
