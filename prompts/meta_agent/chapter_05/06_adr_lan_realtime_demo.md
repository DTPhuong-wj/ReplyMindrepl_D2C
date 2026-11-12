# Minh Chứng Kỹ Thuật: Quyết Định Kiến Trúc Đồng Bộ Thời Gian Thực Mạng LAN & Phân Tách Hai Luồng Giao Diện (ADR-0005)

<!-- ==============================================================================
HỒ SƠ QUYẾT ĐỊNH KIẾN TRÚC & KỊCH BẢN DEMO LAN (CLO2 & CLO3)
- Mã tiến trình: P5.6 - LAN Realtime Architecture & Dual-UI Split Decision
- Tệp minh chứng: 06_adr_lan_realtime_demo.md
- Thư mục lưu trữ: prompts/meta_agent/chapter_05/
- Quyết định kiến trúc liên quan: chapter-05-ai-for-software-design-architecture/docs/decisions/ADR-0005.md
- Tài liệu kiến trúc chính: chapter-05-ai-for-software-design-architecture/docs/software-architecture.md
- Dự án: ReplyMind - AI Co-pilot for D2C Customer Support
- Vai trò: Senior Software Architect & Fullstack Lead
- Kỹ năng áp dụng: $brainstorm, $code-review-excellence, $backend-expert, $frontend-expert
- Trạng thái: ĐÃ PHÊ DUYỆT & CẬP NHẬT ĐỒNG BỘ TOÀN DỰ ÁN (ACCEPTED)
- Ngày thực hiện: 17-11-2026
- Chuẩn đầu ra môn học:
  + CLO2: Thiết kế kiến trúc phân tách luồng người dùng đa thiết bị (Mobile vs Laptop) và cơ chế đồng bộ dữ liệu.
  + CLO3: Tài liệu hóa quyết định kiến trúc ADR-0005 và xây dựng kịch bản kiểm thử Demo thực tế trên mạng LAN.
============================================================================= -->

## 1. Câu Lệnh Điều Khiển Gốc (Original User Request)

```markdown
Hãy cập nhật bổ sung vào tài liệu kiến trúc Chương 5 (chapter-05-ai-for-software-design-architecture/docs/software-architecture.md) và tạo thêm ADR-0005.md trong docs/decisions/ cho tính năng Demo thực tế qua mạng nội bộ (LAN):

1. Bổ sung 2 luồng giao diện Web chính thức (Next.js App Router):
   - Giao diện Khách hàng (/customer hoặc /chat): Form nhập tên/email ngắn gọn (hoặc chọn tài khoản khách mẫu) -> Khung Chat tối giản tối ưu cho màn hình điện thoại (Mobile-first) để gửi tin nhắn hỏi đáp và nhận phản hồi từ nhân viên.
   - Giao diện Quản trị & Nhân viên (/login -> /dashboard & /workspace): Đăng nhập phân quyền (Admin/Manager/Agent) tối ưu cho Laptop để nhận tin nhắn khách hàng, xem AI phân tích (F02), bấm gợi ý trả lời AI (F04), duyệt gửi (1-Click Send) và đánh giá Feedback (F06).
2. Cơ chế đồng bộ tin nhắn thời gian thực giữa Điện thoại và Laptop:
   - Sử dụng cơ chế Short-Polling (tự động đồng bộ API mỗi 1.5 - 2 giây) hoặc Server-Sent Events (SSE) kết hợp MySQL để đảm bảo tính ổn định tuyệt đối khi chạy Next.js trên mạng LAN mà không cần cài thêm server Socket riêng biệt.
3. Lưu minh chứng cập nhật vào prompts/meta_agent/chapter_05/06_adr_lan_realtime_demo.md.
```

---

## 2. Tổng Hợp Kiến Trúc Hai Luồng Giao Diện Web (Dual-UI Architecture)

Hệ thống ReplyMind trong phiên bản phát triển Next.js App Router được phân chia thành hai không gian giao diện biệt lập, phục vụ hai đối tượng và kích thước màn hình riêng biệt:

```
                                  REPLYMIND SYSTEM (NEXT.JS 15)
                                                |
                 +------------------------------+------------------------------+
                 |                                                             |
                 v                                                             v
    LUỒNG 1: KHÁCH HÀNG (MOBILE)                                  LUỒNG 2: NHÂN VIÊN & QUẢN TRỊ (LAPTOP)
    Route: src/app/(customer)/                                    Route: src/app/(dashboard)/
    - Tối ưu Mobile-first cho Smartphone                          - Tối ưu Desktop/Laptop màn hình rộng
    - URL: /customer hoặc /chat                                   - URL: /login -> /workspace & /dashboard
    - Nhập thông tin nhanh / Chọn khách mẫu                       - Đăng nhập RBAC (Admin, Manager, Agent)
    - Bong bóng chat gửi thắc mắc / khiếu nại                     - Bàn làm việc 3 cột: Hộp thư, Chat, Copilot
    - Nhận tin phản hồi chính thức từ Shop                        - AI F02 (Phân loại), F04 (Gợi ý), 1-Click Send
```

---

## 3. Cơ Chế Đồng Bộ Thời Gian Thực Mạng LAN (Realtime Sync Protocol)

Tuân thủ **ADR-0005**, hệ thống loại bỏ hoàn toàn sự phức tạp của máy chủ Socket.io độc lập, thay thế bằng giải pháp **Smart Short-Polling (1.5s - 2.0s) kết hợp Server-Sent Events (SSE)** qua HTTP Route Handlers chuẩn:

### Luồng Trao Đổi Dữ Liệu Thực Tế:
1. **Khách nhắn tin (Smartphone)**:
   - Khách hàng bấm gửi tin nhắn trên điện thoại $\rightarrow$ Gửi `POST /api/conversations/:id/messages`.
   - Backend Next.js lưu bản ghi vào bảng `Messages` trên MySQL 8.0 với timestamp `sent_at`.
2. **Laptop CSKH nhận tin**:
   - Trình duyệt trên Laptop của Agent duy trì polling mỗi **1.5 giây**: `GET /api/conversations/:id/sync?since=<last_timestamp>`.
   - Nhờ Composite Index `(conversation_id, sent_at DESC)` trên MySQL, truy vấn chỉ mất $< 5$ms.
   - Tin nhắn mới xuất hiện ngay trên khung chat của Agent; đồng thời kích hoạt động cơ AI F02 gắn nhãn `URGENT` / `HIGH` / `COMPLAINT`.
3. **Agent duyệt gửi 1-Click Send**:
   - Agent đọc gợi ý F04 của AI, bấm **1-Click Send** $\rightarrow$ Lưu phản hồi của Agent vào MySQL.
4. **Khách nhận phản hồi (Smartphone)**:
   - Điện thoại của khách hàng đang duy trì polling mỗi **1.5 giây** $\rightarrow$ Nhận được tin nhắn trả lời của Shop trong vòng dưới 2 giây.

---

## 4. Kịch Bản Hướng Dẫn Chạy Live Demo Giữa Điện Thoại & Laptop Qua Mạng LAN

Để thực hiện buổi Live Demo hoàn hảo, kỹ sư thực hiện theo các bước sau:

### Bước 1: Khởi động Máy chủ Next.js Lắng nghe Toàn bộ Card Mạng LAN
Mở Terminal trên Laptop và chạy lệnh:
```bash
npm run dev -- -H 0.0.0.0
```
*Lưu ý: Cờ `-H 0.0.0.0` cho phép Next.js chấp nhận kết nối từ mọi thiết bị khác trong cùng mạng Wi-Fi cục bộ.*

### Bước 2: Xác định Địa chỉ IP Mạng LAN của Laptop
Trên Windows PowerShell:
```powershell
ipconfig
# Tìm dòng IPv4 Address (ví dụ: 192.168.1.15)
```

### Bước 3: Kết nối & Thực hiện Kịch bản Demo
1. **Trên Điện thoại (Đóng vai Khách hàng)**:
   - Mở trình duyệt điện thoại (Safari / Chrome) truy cập: `http://192.168.1.15:3000/customer`
   - Chọn khách hàng mẫu: **Nguyễn Văn An** (hoặc nhập tên bất kỳ).
   - Gõ tin nhắn khiếu nại: *"Shop ơi đơn serum đặt từ thứ 2 sao nay 4 ngày chưa thấy giao? Giao gấp trước 17h hôm nay giúp em với!"*
   - Bấm **Gửi**.
2. **Trên Laptop (Đóng vai Nhân viên CSKH)**:
   - Mở trình duyệt truy cập: `http://localhost:3000/workspace`
   - Quan sát hội thoại của khách hàng *Nguyễn Văn An* xuất hiện tức thì kèm huy hiệu đỏ **`URGENT`** và nhãn **`COMPLAINT`**.
   - Nhấp vào hội thoại: Khung chat hiển thị tin nhắn; Sidebar bên phải hiển thị phân tích AI F02 và bản nháp phản hồi F04 kèm trích dẫn chính sách giao hàng.
   - Bấm nút **1-Click Send**.
3. **Quan sát kết quả trên Điện thoại**:
   - Màn hình điện thoại của khách hàng nhận ngay tin nhắn phản hồi của Shop sau $\approx 1.5$ giây, chứng minh tính năng đồng bộ hai chiều mượt mà.

---

## 5. Danh Mục Các Tệp Đã Được Cập Nhật Đồng Bộ

| STT | Tệp Tin | Loại Cập Nhật | Nội Dung Chính |
| :---: | :--- | :---: | :--- |
| 1 | [ADR-0005.md](file:///d:/Code/replymind/chapter-05-ai-for-software-design-architecture/docs/decisions/ADR-0005.md) | **Tạo Mới** | Quyết định chính thức về cơ chế đồng bộ thời gian thực qua LAN (Short-Polling 1.5s - 2s vs Socket) và phân tách 2 luồng Web UI. |
| 2 | [software-architecture.md](file:///d:/Code/replymind/chapter-05-ai-for-software-design-architecture/docs/software-architecture.md#L60-L75) | **Cập Nhật** | Bổ sung sơ đồ cấu trúc thư mục App Router (`(customer)` vs `(dashboard)`) và Mục 7: Kiến trúc Trình diễn Đa thiết bị Mạng LAN. |
| 3 | [06_adr_lan_realtime_demo.md](file:///d:/Code/replymind/prompts/meta_agent/chapter_05/06_adr_lan_realtime_demo.md) | **Tạo Mới** | Báo cáo minh chứng kỹ thuật, chi tiết giao thức đồng bộ và hướng dẫn từng bước chạy Demo LAN thực tế. |

---

## 6. Bảng Kiểm Tra Hoàn Thành & Nghiệm Thu (Checklist)

- [x] Đã cập nhật tệp kiến trúc chính `software-architecture.md` (Mục 2 và Mục 7).
- [x] Đã khởi tạo quyết định kiến trúc chính thức `docs/decisions/ADR-0005.md`.
- [x] Đã phân tách rõ ràng 2 luồng Web UI: Khách hàng (Mobile-first `/customer` hoặc `/chat`) và Nhân viên/Quản trị (Desktop `/workspace` & `/dashboard`).
- [x] Đã thiết lập giải pháp đồng bộ thời gian thực Smart Short-Polling (1.5 - 2s) trên nền tảng Next.js HTTP Route Handlers kết hợp MySQL Composite Index mà không cần socket server độc lập.
- [x] Đã lưu tệp minh chứng đầy đủ tại `prompts/meta_agent/chapter_05/06_adr_lan_realtime_demo.md`.

