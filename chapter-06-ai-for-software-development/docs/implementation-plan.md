# KẾ HOẠCH TRIỂN KHAI (IMPLEMENTATION PLAN) — REPLYMIND CHƯƠNG 6

<!-- ==============================================================================
TÀI LIỆU KẾ HOẠCH TRIỂN KHAI
Dự án: ReplyMind - AI Co-pilot for D2C Customer Support
Chương: 06 — AI for Software Development (Triển khai Mã nguồn Thực tế)
Ngày: 2026-11-30
Agent: Google Antigravity (Gemini)
============================================================================== -->

## 1. Tổng Quan Dự Án & Bộ Công Nghệ Chính (Tech Stack)

### 1.1. Mục Tiêu Chương 6

Chương 6 đánh dấu bước chuyển từ **thiết kế kiến trúc** (Chương 5) sang **triển khai mã nguồn thực tế** của hệ thống ReplyMind. Mục tiêu cốt lõi:

- Xây dựng ứng dụng **hoạt động hoàn chỉnh** (fully functional) có thể chạy demo trên mạng LAN cục bộ.
- Nhân viên hỗ trợ dùng **laptop** truy cập giao diện SaaS 3-cột tại `/workspace`.
- Khách hàng dùng **điện thoại** truy cập giao diện chat mobile-first tại `/customer`.
- Hệ thống AI Co-pilot phân tích hội thoại theo thời gian thực (Intent, Sentiment, Urgency) và đề xuất bản nháp phản hồi 1-click.
- Dữ liệu đồng bộ giữa hai thiết bị qua cơ chế **Short-Polling MySQL** (1.5 giây/lần).

### 1.2. Bộ Công Nghệ Chính

| Thành phần | Công nghệ | Phiên bản / Ghi chú |
|---|---|---|
| **Fullstack Framework** | Next.js (App Router) | 14.x, React 18, TypeScript Strict |
| **Styling & UI** | Tailwind CSS + Lucide Icons | Utility-first, responsive mobile/desktop |
| **ORM & Database** | Prisma ORM + MySQL 8.0 | 7 bảng quan hệ, Multi-tenant via `brand_id` |
| **AI / LLM Integration** | Multi-LLM Client | OpenAI GPT-4o, Anthropic Claude 3.5, Google Gemini 2.0 |
| **Realtime Sync** | Short-Polling qua MySQL | 1.5s interval, không cần WebSocket |
| **Authentication** | Session-based (Simplified) | Cookie + server-side session cho demo |
| **Deployment** | LAN Demo (0.0.0.0:3000) | Laptop + Phone cùng mạng WiFi |

---

## 2. Cấu Trúc Module Chi Tiết Trong `replymind-app/`

```
replymind-app/
├── prisma/
│   ├── schema.prisma          # Schema 7 bảng: Brand, User, BrandTone,
│   │                          # KnowledgeBase, Conversation, Message, AIFeedback
│   └── seed.ts                # Script nạp dữ liệu Demo D2C "Lumina Skincare"
│                              # (1 Brand, 3 Users RBAC, 4 KB articles, 3 Conversations)
├── src/
│   ├── lib/
│   │   ├── prisma.ts          # Prisma Client Singleton (tránh hot-reload leak)
│   │   ├── auth.ts            # Hàm xác thực session đơn giản (getSession, requireAuth)
│   │   ├── llm-client.ts      # Multi-LLM Router: OpenAI / Anthropic / Gemini
│   │   │                      # Chuẩn hóa interface: generateCompletion(prompt, options)
│   │   ├── ai-service.ts      # Orchestrator tổng hợp:
│   │   │                      # - analyzeConversation() → F02 (Intent+Sentiment+Urgency)
│   │   │                      # - generateDraftReply() → F04 (Brand Tone + KB RAG)
│   │   │                      # - searchKnowledgeBase() → Vector search / keyword fallback
│   │   └── utils.ts           # Helpers: formatDate, truncateText, classNames, etc.
│   │
│   ├── app/
│   │   ├── layout.tsx         # Root Layout: fonts, metadata, Tailwind globals
│   │   ├── page.tsx           # Landing redirect → /login
│   │   │
│   │   ├── api/               # ═══ 9 API Route Handlers ═══
│   │   │   ├── auth/
│   │   │   │   └── login/route.ts        # POST /api/auth/login
│   │   │   ├── conversations/
│   │   │   │   ├── route.ts              # GET  /api/conversations
│   │   │   │   └── [id]/
│   │   │   │       ├── route.ts          # GET  /api/conversations/:id
│   │   │   │       ├── messages/route.ts  # GET+POST /api/conversations/:id/messages
│   │   │   │       ├── analyze/route.ts   # POST /api/conversations/:id/analyze (F02)
│   │   │   │       └── draft/route.ts     # POST /api/conversations/:id/draft   (F04)
│   │   │   ├── knowledge-base/
│   │   │   │   └── route.ts              # GET+POST /api/knowledge-base
│   │   │   ├── feedback/
│   │   │   │   └── route.ts              # POST /api/feedback
│   │   │   └── dashboard/
│   │   │       └── route.ts              # GET  /api/dashboard
│   │   │
│   │   ├── login/             # ═══ Trang Đăng Nhập + Quick Demo ═══
│   │   │   └── page.tsx       # Form chọn vai trò (Admin/Manager/Agent)
│   │   │                      # + Nút "Quick Demo" tự động đăng nhập
│   │   │
│   │   ├── customer/          # ═══ Giao Diện Khách Hàng Mobile-First ═══
│   │   │   ├── page.tsx       # Trang nhập tên khách hàng
│   │   │   └── chat/
│   │   │       └── page.tsx   # Khung chat mobile: gửi tin nhắn, nhận phản hồi
│   │   │                      # Short-polling GET /api/conversations/:id/messages
│   │   │
│   │   ├── workspace/         # ═══ Bàn Làm Việc SaaS 3-Cột ═══
│   │   │   └── page.tsx       # Layout 3 cột:
│   │   │                      # [Cột 1] Danh sách hội thoại (Conversation List)
│   │   │                      # [Cột 2] Khung chat chi tiết (Chat Thread)
│   │   │                      # [Cột 3] Sidebar AI Analysis + Draft Reply
│   │   │                      # Tích hợp: F02 Analyze, F04 Draft, F05 Feedback
│   │   │
│   │   ├── kb/                # ═══ Quản Lý Cơ Sở Tri Thức (Knowledge Base) ═══
│   │   │   └── page.tsx       # CRUD bài viết: Tạo mới, Chỉnh sửa, Xóa
│   │   │                      # Hiển thị danh sách KB articles theo brand
│   │   │
│   │   └── dashboard/         # ═══ Bảng Phân Tích Hiệu Suất (Analytics) ═══
│   │       └── page.tsx       # Thống kê: Tổng hội thoại, Phân bố Intent,
│   │                          # Sentiment breakdown, AI Helpfulness Score,
│   │                          # Avg Response Time, Feedback positive/negative
│   │
│   └── types/
│       └── index.ts           # Kiểu dữ liệu toàn cục: User, Conversation,
│                              # Message, KBArticle, AIAnalysis, DraftReply, etc.
│
├── .env.example               # Template biến môi trường
├── next.config.js             # Cấu hình Next.js (hostname: '0.0.0.0' cho LAN)
├── tailwind.config.ts         # Design tokens Tailwind
├── tsconfig.json              # TypeScript strict mode + path aliases
└── package.json               # Dependencies + scripts (dev, build, seed)
```

---

## 3. Thiết Kế Luồng Demo Trên Mạng LAN Cục Bộ

### 3.1. Mô Hình Triển Khai LAN

Toàn bộ hệ thống chạy trên **một máy laptop duy nhất** phục vụ cả hai vai trò:

- **Laptop (Nhân viên CSKH)**: Truy cập `http://localhost:3000/login` → Đăng nhập → `/workspace` (giao diện SaaS 3 cột).
- **Điện thoại (Khách hàng)**: Kết nối cùng mạng WiFi, truy cập `http://<LAN_IP>:3000/customer` → Nhập tên → Chat.

### 3.2. Cơ Chế Đồng Bộ Dữ Liệu Thời Gian Thực

Do yêu cầu **không phụ thuộc dịch vụ bên ngoài** (không WebSocket server, không Pusher/Ably), hệ thống sử dụng cơ chế **Short-Polling qua MySQL**:

1. Phía **Khách hàng** (Phone) gửi tin nhắn → `POST /api/conversations/:id/messages` → Lưu vào bảng `messages` MySQL.
2. Phía **Nhân viên** (Laptop) polling `GET /api/conversations/:id/messages` mỗi **1.5 giây** → Phát hiện tin nhắn mới → Hiển thị trong khung chat.
3. Nhân viên nhấn nút **"Phân tích AI"** → `POST /api/conversations/:id/analyze` → Kết quả F02 hiển thị ở Cột 3 sidebar.
4. Nhân viên nhấn nút **"Gợi ý phản hồi"** → `POST /api/conversations/:id/draft` → Bản nháp F04 hiển thị kèm trích dẫn KB → Nhân viên chỉnh sửa và gửi.
5. Phía Khách hàng polling → Nhận được phản hồi từ nhân viên → Hiển thị trong chat.

### 3.3. Sơ Đồ Luồng Demo LAN

```mermaid
flowchart TD
    subgraph LAPTOP["🖥️ LAPTOP — Nhân viên CSKH"]
        L1["Mở trình duyệt<br/>localhost:3000/login"]
        L2["Chọn vai trò Agent<br/>+ Quick Demo Login"]
        L3["Workspace 3 cột<br/>Danh sách | Chat | AI Sidebar"]
        L4["Nhận tin nhắn mới<br/>từ khách hàng"]
        L5["Nhấn 'Phân tích AI'<br/>→ POST /analyze (F02)"]
        L6["Xem kết quả AI:<br/>Intent • Sentiment • Urgency"]
        L7["Nhấn 'Gợi ý phản hồi'<br/>→ POST /draft (F04)"]
        L8["Chỉnh sửa bản nháp<br/>+ Gửi phản hồi"]
        L9["Nhấn 👍/👎 Feedback<br/>→ POST /feedback (F05)"]
    end

    subgraph PHONE["📱 ĐIỆN THOẠI — Khách hàng D2C"]
        P1["Kết nối cùng WiFi<br/>Mở http://LAN_IP:3000/customer"]
        P2["Nhập tên khách hàng<br/>Bắt đầu hội thoại"]
        P3["Gửi tin nhắn<br/>POST /messages"]
        P4["Chờ phản hồi...<br/>Polling GET /messages mỗi 1.5s"]
        P5["Nhận phản hồi<br/>từ nhân viên"]
    end

    subgraph SERVER["⚙️ NEXT.JS SERVER (0.0.0.0:3000)"]
        S1[("MySQL 8.0<br/>replymind_db")]
        S2["API Route Handlers<br/>9 endpoints"]
        S3["AI Service<br/>Multi-LLM Router"]
    end

    L1 --> L2 --> L3
    P1 --> P2 --> P3

    P3 -->|"POST /messages"| S2
    S2 -->|"INSERT INTO messages"| S1

    L3 -->|"Polling GET /messages<br/>mỗi 1.5s"| S2
    S2 -->|"SELECT FROM messages"| S1
    S1 -->|"Tin nhắn mới"| L4

    L4 --> L5
    L5 -->|"POST /analyze"| S3
    S3 -->|"LLM: GPT-4o / Gemini"| L6

    L6 --> L7
    L7 -->|"POST /draft"| S3
    S3 -->|"RAG + Brand Tone"| L8

    L8 -->|"POST /messages (agent reply)"| S2
    S2 -->|"INSERT INTO messages"| S1

    P4 -->|"Polling GET /messages"| S2
    S1 -->|"Phản hồi agent"| P5

    L8 --> L9
    L9 -->|"POST /feedback"| S2

    style LAPTOP fill:#e8f4fd,stroke:#2196F3,stroke-width:2px
    style PHONE fill:#fff3e0,stroke:#FF9800,stroke-width:2px
    style SERVER fill:#e8f5e9,stroke:#4CAF50,stroke-width:2px
```

---

## 4. Thiết Kế API (9 Endpoints)

### 4.1. Bảng Tổng Hợp Các Endpoint

| # | Method | Endpoint | Mô tả | Input chính | Output chính |
|---|--------|----------|--------|-------------|--------------|
| 1 | `POST` | `/api/auth/login` | Xác thực & tạo session | `{ email, password }` hoặc `{ role: "agent" }` (Quick Demo) | `{ user, sessionToken }` |
| 2 | `GET` | `/api/conversations` | Lấy danh sách hội thoại | Query: `?brand_id=&status=&page=` | `{ conversations[], total, page }` |
| 3 | `GET` | `/api/conversations/:id` | Chi tiết 1 hội thoại | Path: `id` | `{ conversation, messages[] }` |
| 4 | `GET` | `/api/conversations/:id/messages` | Lấy tin nhắn (polling) | Query: `?after=<timestamp>` | `{ messages[] }` |
| 5 | `POST` | `/api/conversations/:id/messages` | Gửi tin nhắn mới | `{ content, sender_type }` | `{ message }` |
| 6 | `POST` | `/api/conversations/:id/analyze` | **F02**: Phân tích AI | `{ conversation_id }` | `{ intent, sentiment, urgency, summary, entities[] }` |
| 7 | `POST` | `/api/conversations/:id/draft` | **F04**: Gợi ý phản hồi | `{ conversation_id, tone_style? }` | `{ draft_reply, citations[], confidence }` |
| 8 | `GET+POST` | `/api/knowledge-base` | CRUD bài viết KB | GET: `?brand_id=` / POST: `{ title, content, category }` | `{ articles[] }` hoặc `{ article }` |
| 9 | `POST` | `/api/feedback` | **F05**: Ghi nhận đánh giá | `{ message_id, rating, comment? }` | `{ feedback }` |
| 10 | `GET` | `/api/dashboard` | Thống kê tổng hợp | Query: `?brand_id=&range=` | `{ stats: { total_conversations, intent_distribution, sentiment_breakdown, ai_helpfulness, avg_response_time } }` |

### 4.2. Chi Tiết Luồng Xử Lý Các Endpoint AI Cốt Lõi

#### Endpoint F02: `POST /api/conversations/:id/analyze`

```
Request → Lấy conversation + messages từ MySQL
        → Xây dựng context (last 20 messages + brand info)
        → Gọi LLM với System Prompt intent_classifier.txt
        → Parse JSON response (Structured Output)
        → Trả về { intent, sentiment, urgency, summary, entities }
```

#### Endpoint F04: `POST /api/conversations/:id/draft`

```
Request → Lấy conversation + messages từ MySQL
        → Truy xuất BrandTone settings
        → RAG: searchKnowledgeBase(query) → top-3 articles
        → Xây dựng context (messages + tone + KB citations)
        → Gọi LLM với System Prompt reply_generator.txt
        → Parse JSON response
        → Trả về { draft_reply, citations[], confidence }
```

---

## 5. Sơ Đồ Kiến Trúc Tổng Thể Hệ Thống

```mermaid
flowchart TB
    subgraph CLIENT_LAYER["Tầng Giao Diện (Client Layer)"]
        direction LR
        UI_LOGIN["🔐 /login<br/>Đăng nhập + Quick Demo"]
        UI_WORKSPACE["🖥️ /workspace<br/>SaaS 3-Cột<br/>(Nhân viên CSKH)"]
        UI_CUSTOMER["📱 /customer<br/>Mobile Chat<br/>(Khách hàng D2C)"]
        UI_KB["📚 /kb<br/>Knowledge Base<br/>CRUD"]
        UI_DASHBOARD["📊 /dashboard<br/>Analytics &<br/>AI Helpfulness"]
    end

    subgraph API_LAYER["Tầng API (Next.js Route Handlers)"]
        direction LR
        API_AUTH["POST /api/auth/login"]
        API_CONV["GET /api/conversations<br/>GET /api/conversations/:id"]
        API_MSG["GET+POST<br/>/api/conversations/:id/messages"]
        API_F02["POST /api/.../analyze<br/>🧠 F02: AI Analysis"]
        API_F04["POST /api/.../draft<br/>✍️ F04: Draft Reply"]
        API_KB_API["GET+POST<br/>/api/knowledge-base"]
        API_FB["POST /api/feedback<br/>👍👎 F05"]
        API_DASH["GET /api/dashboard"]
    end

    subgraph SERVICE_LAYER["Tầng Nghiệp Vụ (Service Layer)"]
        direction LR
        SVC_AUTH["auth.ts<br/>Session Manager"]
        SVC_AI["ai-service.ts<br/>AI Orchestrator"]
        SVC_LLM["llm-client.ts<br/>Multi-LLM Router"]
        SVC_PRISMA["prisma.ts<br/>DB Singleton"]
    end

    subgraph DATA_LAYER["Tầng Dữ Liệu (Data Layer)"]
        DB[("MySQL 8.0<br/>replymind_db<br/>7 bảng quan hệ")]
    end

    subgraph LLM_PROVIDERS["Nhà Cung Cấp LLM Bên Ngoài"]
        direction LR
        OPENAI["OpenAI<br/>GPT-4o"]
        ANTHROPIC["Anthropic<br/>Claude 3.5"]
        GEMINI["Google<br/>Gemini 2.0"]
    end

    %% Client → API connections
    UI_LOGIN --> API_AUTH
    UI_WORKSPACE --> API_CONV
    UI_WORKSPACE --> API_MSG
    UI_WORKSPACE --> API_F02
    UI_WORKSPACE --> API_F04
    UI_WORKSPACE --> API_FB
    UI_CUSTOMER --> API_MSG
    UI_KB --> API_KB_API
    UI_DASHBOARD --> API_DASH

    %% API → Service connections
    API_AUTH --> SVC_AUTH
    API_CONV --> SVC_PRISMA
    API_MSG --> SVC_PRISMA
    API_F02 --> SVC_AI
    API_F04 --> SVC_AI
    API_KB_API --> SVC_PRISMA
    API_FB --> SVC_PRISMA
    API_DASH --> SVC_PRISMA

    %% Service internal connections
    SVC_AI --> SVC_LLM
    SVC_AI --> SVC_PRISMA
    SVC_AUTH --> SVC_PRISMA

    %% Service → External
    SVC_LLM --> OPENAI
    SVC_LLM --> ANTHROPIC
    SVC_LLM --> GEMINI
    SVC_PRISMA --> DB

    style CLIENT_LAYER fill:#e3f2fd,stroke:#1565C0,stroke-width:2px
    style API_LAYER fill:#fff8e1,stroke:#F9A825,stroke-width:2px
    style SERVICE_LAYER fill:#f3e5f5,stroke:#7B1FA2,stroke-width:2px
    style DATA_LAYER fill:#e8f5e9,stroke:#2E7D32,stroke-width:2px
    style LLM_PROVIDERS fill:#fce4ec,stroke:#C62828,stroke-width:2px
```

---

## 6. Quy Trình Triển Khai 13 Bước

| Bước | Mô tả | Sản phẩm đầu ra |
|------|--------|------------------|
| 1 | Khởi tạo dự án Next.js 14 + TypeScript Strict | `package.json`, `tsconfig.json`, `next.config.js` |
| 2 | Cấu hình Tailwind CSS + Design Tokens | `tailwind.config.ts`, `globals.css` |
| 3 | Viết Prisma Schema 7 bảng | `prisma/schema.prisma` |
| 4 | Viết Seed Script dữ liệu D2C | `prisma/seed.ts` |
| 5 | Tạo Prisma Singleton + Auth helpers | `src/lib/prisma.ts`, `src/lib/auth.ts` |
| 6 | Xây dựng Multi-LLM Client | `src/lib/llm-client.ts` |
| 7 | Xây dựng AI Service (F02 + F04 + RAG) | `src/lib/ai-service.ts` |
| 8 | Triển khai 9 API Route Handlers | `src/app/api/...` (9 route files) |
| 9 | Xây dựng trang Login + Quick Demo | `src/app/login/page.tsx` |
| 10 | Xây dựng giao diện Customer Mobile Chat | `src/app/customer/page.tsx`, `chat/page.tsx` |
| 11 | Xây dựng Workspace SaaS 3-cột | `src/app/workspace/page.tsx` |
| 12 | Xây dựng Knowledge Base CRUD + Dashboard | `src/app/kb/page.tsx`, `src/app/dashboard/page.tsx` |
| 13 | Kiểm thử LAN Demo + Chụp ảnh minh chứng | Screenshots cho evidence/ |

---

## 7. Tiêu Chí Hoàn Thành (Definition of Done)

- [ ] Tất cả 20+ tệp TypeScript biên dịch thành công (`npm run build` không lỗi).
- [ ] 9 API endpoints phản hồi đúng theo hợp đồng đã thiết kế.
- [ ] Giao diện `/workspace` hiển thị đầy đủ 3 cột trên màn hình laptop (≥1024px).
- [ ] Giao diện `/customer` hiển thị đẹp trên màn hình điện thoại (≤480px).
- [ ] Demo LAN thành công: Khách hàng gửi tin từ điện thoại → Nhân viên nhận được trên laptop trong vòng 2 giây.
- [ ] AI F02 trả về kết quả phân tích JSON hợp lệ (intent, sentiment, urgency).
- [ ] AI F04 trả về bản nháp phản hồi kèm trích dẫn từ Knowledge Base.
- [ ] Nút Feedback 👍/👎 ghi nhận thành công vào bảng `ai_feedbacks`.
- [ ] Toàn bộ ảnh minh chứng (Groups A–D) đã được chụp và lưu vào `evidence/`.

---

## Nâng cấp Kiến trúc 3 Thành phần Chuẩn SaaS (P6.2 — 2026-11-30)

Bám sát quyết định kiến trúc **ADR-0006** (`chapter-05-ai-for-software-design-architecture/docs/decisions/ADR-0006.md`), hệ thống được mở rộng thêm:

1. **Mở rộng CSDL MySQL (`Order` & `RefundTicket`)**:
   - `Order`: Lưu mã đơn hàng (`ORD-101` → `ORD-104`), mã vận đơn, sản phẩm JSON, tổng tiền, trạng thái (`PENDING`, `SHIPPING`, `DELIVERED`, `CANCELLED`, `REFUNDED`).
   - `RefundTicket`: Lưu phiếu hoàn tiền liên kết `orderId` và `conversationId`.
2. **AI & Automation Engine (`src/lib/ai-service.ts`)**:
   - **RAG (`retrieveRelevantKB`)**: Truy xuất chính xác đoạn chính sách liên quan từ `KnowledgeBase` MySQL và trả kèm `citations`.
   - **Tool Calling (`extractOrderCode`, `lookupOrderByCode`)**: Tự động nhận diện mã đơn hàng (`#ORD-xxx`) trong tin nhắn khách, truy vấn bảng `Order` trong MySQL và trả về `orderCard` trực quan.
3. **API Mới & Nâng cấp**:
   - `GET/PATCH /api/orders`: Tra cứu lịch sử đơn và cập nhật hủy đơn (`CANCELLED`).
   - `GET/POST /api/refunds`: Tạo phiếu hoàn tiền (`RefundTicket`) và cập nhật trạng thái `REFUNDED`.
   - `POST /api/ai/suggest` & `POST /api/ai/suggest-reply`: Hỗ trợ RAG + Tool Calling.
   - `POST /api/messages`: Tự động gắn `orderCard` vào `attachments` khi khách nhắc mã đơn hàng.
4. **Giao diện Nâng cấp**:
   - `/customer`: Trang bán hàng D2C giả lập (**Lumina Store**) tích hợp **Chat Widget bong bóng**, hiển thị **Order Card** và **Citation Badges**.
   - `/workspace`: Cột phải chia 2 tab **AI Co-pilot (Zendesk AI)** và **Hồ sơ & Đơn hàng (Gorgias Style)** với nút **Hủy đơn hàng** & **Phiếu hoàn tiền** trực tiếp.
