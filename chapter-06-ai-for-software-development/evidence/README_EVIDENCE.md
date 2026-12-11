# HƯỚNG DẪN CHỤP ẢNH MINH CHỨNG DEMO — REPLYMIND CHƯƠNG 6

> Tài liệu lịch sử: script chụp ảnh dùng tài khoản demo cố định đã được gỡ. Xem [hướng dẫn hiện hành](../../SETUP_GUIDE.md).

<!-- ==============================================================================
TÀI LIỆU HƯỚNG DẪN THU THẬP MINH CHỨNG TRỰC QUAN
Dự án: ReplyMind - AI Co-pilot for D2C Customer Support
Chương: 06 — AI for Software Development
Ngày: 2026-11-30
============================================================================== -->

## Mục Đích

Thư mục `evidence/` lưu trữ toàn bộ ảnh chụp màn hình (screenshots) minh chứng cho việc hệ thống ReplyMind **hoạt động thực tế** trên mạng LAN cục bộ. Các ảnh minh chứng này phục vụ:

1. **Báo cáo học thuật**: Minh họa kết quả triển khai trong luận văn / báo cáo đồ án.
2. **Đánh giá chất lượng**: Chứng minh các tính năng AI Co-pilot (F02, F04, F05) hoạt động đúng theo thiết kế.
3. **Tài liệu kỹ thuật**: Lưu trữ trạng thái giao diện tại thời điểm demo cho việc tham chiếu sau này.

---

## Bộ ảnh Playwright của giao diện hiện tại

Chạy từ thư mục gốc repository với MySQL demo đã được khởi tạo và cổng 3000 đang trống.

```powershell
npm ci
npm run db:generate
npm run db:push
npm run db:seed
node scripts/capture-evidence.mjs
```

Script ưu tiên Microsoft Edge có sẵn trên Windows. Nếu thiếu trình duyệt tương thích, cài Chromium bằng `npx playwright install chromium`. Script tự chạy Next.js trên loopback, dùng riêng phiên demo nhân viên và khách hàng rồi tắt server. Kịch bản gửi tin nhắn mẫu và mở biểu mẫu đổi địa chỉ mà không bấm lưu.

| Ảnh | Luồng được chụp |
|---|---|
| [01_login_page.png](01_login_page.png) | Trang `/login` với các vai trò demo. |
| [02_admin_gorgias_3col.png](02_admin_gorgias_3col.png) | Danh sách ticket, luồng hội thoại và hồ sơ khách kèm đơn trong `/admin`. |
| [03_admin_order_action.png](03_admin_order_action.png) | Mở thao tác đổi địa chỉ đơn `#ORD-1024` ngay bên cạnh hội thoại. |
| [04_store_mobile_widget.png](04_store_mobile_widget.png) | Chat widget của `/store` trong viewport iPhone 14 giả lập, có phản hồi từ nhân viên. |
| [05_store_ai_order_card.png](05_store_ai_order_card.png) | Thẻ đơn `#ORD-1024` và nhãn công cụ từ kết quả tra cứu MySQL. |

Viewport là 1440×900 trên desktop và 390×844 trên mobile. Script chỉ ghi bộ ảnh khi cả năm PNG đều lớn hơn 20 KiB. Ảnh mobile là ảnh trình duyệt giả lập, còn checklist LAN bên dưới dành cho kiểm chứng trên hai thiết bị.

## Quy Ước Đặt Tên Tệp Cho Checklist Thủ Công

Các ảnh trong checklist thủ công đặt theo format:

```
[Nhóm][Số thứ tự]-[mô-tả-ngắn].png
```

**Ví dụ**: `A01-login-page.png`, `B03-customer-send-message.png`, `D01-f02-analysis-result.png`

---

## Danh Sách Ảnh Minh Chứng Cần Chụp

### Nhóm A — Giao Diện Laptop (Nhân viên CSKH)

Chụp trên trình duyệt **Desktop** (Chrome/Edge, viewport ≥ 1280px).

| Mã | Tên tệp | Mô tả chi tiết | Trang / URL |
|----|----------|-----------------|-------------|
| A01 | `A01-login-page.png` | Trang đăng nhập với form chọn vai trò (Admin/Manager/Agent) và nút "Quick Demo" | `/login` |
| A02 | `A02-workspace-3-columns.png` | Giao diện Workspace đầy đủ 3 cột: Danh sách hội thoại \| Khung chat \| AI Sidebar | `/workspace` |
| A03 | `A03-conversation-list.png` | Cột 1 — Danh sách hội thoại với badge trạng thái (Open/Pending/Resolved), avatar khách hàng, timestamp | `/workspace` (focus cột trái) |
| A04 | `A04-chat-thread.png` | Cột 2 — Khung chat chi tiết hiển thị luồng tin nhắn giữa khách hàng và nhân viên, có phân biệt bong bóng trái/phải | `/workspace` (focus cột giữa) |
| A05 | `A05-ai-sidebar-analysis.png` | Cột 3 — Sidebar hiển thị kết quả phân tích AI (F02): Intent badge, Sentiment meter, Urgency level, Summary | `/workspace` (focus cột phải, sau khi nhấn "Phân tích AI") |
| A06 | `A06-ai-draft-reply.png` | Cột 3 — Bản nháp phản hồi AI (F04): Nội dung gợi ý, trích dẫn KB sources, nút "Chấp nhận & Gửi" | `/workspace` (focus cột phải, sau khi nhấn "Gợi ý phản hồi") |
| A07 | `A07-feedback-buttons.png` | Các nút đánh giá 👍 Hữu ích / 👎 Không hữu ích (F05) hiển thị bên dưới bản nháp AI | `/workspace` (focus nút feedback) |
| A08 | `A08-knowledge-base-page.png` | Trang quản lý Knowledge Base: Danh sách bài viết, nút Tạo mới, Form chỉnh sửa | `/kb` |
| A09 | `A09-dashboard-analytics.png` | Trang Dashboard: Các widget thống kê (Tổng hội thoại, Phân bố Intent, Sentiment, AI Helpfulness Score, Avg Response Time) | `/dashboard` |

---

### Nhóm B — Giao Diện Điện Thoại (Khách Hàng D2C)

Chụp trên **điện thoại thật** hoặc Chrome DevTools Mobile Emulator (iPhone SE / Samsung Galaxy S8).

| Mã | Tên tệp | Mô tả chi tiết | Trang / URL |
|----|----------|-----------------|-------------|
| B01 | `B01-customer-login.png` | Trang nhập tên khách hàng trên giao diện mobile-first | `http://<LAN_IP>:3000/customer` |
| B02 | `B02-customer-chat.png` | Giao diện chat mobile: Header thương hiệu, khu vực tin nhắn, ô nhập liệu cố định ở đáy | `/customer/chat` |
| B03 | `B03-customer-send-message.png` | Khách hàng đang gõ và gửi tin nhắn (hiển thị bong bóng chat bên phải) | `/customer/chat` (sau khi gửi tin) |
| B04 | `B04-customer-receive-response.png` | Khách hàng nhận được phản hồi từ nhân viên (bong bóng chat bên trái, có avatar agent) | `/customer/chat` (sau khi nhận phản hồi) |

---

### Nhóm C — Minh Chứng Demo LAN (Mạng Nội Bộ)

Chụp để chứng minh hệ thống chạy trên mạng LAN cục bộ và **hai thiết bị đồng bộ realtime**.

| Mã | Tên tệp | Mô tả chi tiết | Cách chụp |
|----|----------|-----------------|-----------|
| C01 | `C01-ipconfig-lan-ip.png` | Kết quả lệnh `ipconfig` (Windows) hoặc `ifconfig` (Mac) hiển thị địa chỉ IPv4 LAN (ví dụ: `192.168.1.xxx`) | Chụp terminal/PowerShell |
| C02 | `C02-phone-browser-access.png` | Trình duyệt điện thoại hiển thị URL `http://192.168.1.xxx:3000/customer` và trang đã tải thành công | Chụp màn hình điện thoại |
| C03 | `C03-realtime-sync-proof.png` | **Ảnh chụp song song** (side-by-side) hoặc **ảnh ghép** cho thấy: Điện thoại vừa gửi tin nhắn ↔ Laptop Workspace hiển thị tin nhắn tương ứng trong cùng hội thoại | Chụp cả hai thiết bị cùng lúc hoặc ghép 2 ảnh |

---

### Nhóm D — Minh Chứng Kết Quả AI (F02 + F04)

Chụp **chi tiết kết quả** trả về từ các tính năng AI cốt lõi.

| Mã | Tên tệp | Mô tả chi tiết | Cách chụp |
|----|----------|-----------------|-----------|
| D01 | `D01-f02-analysis-result.png` | Kết quả phân tích AI (F02) đầy đủ cho một hội thoại thực: **Intent** (ví dụ: "Product Inquiry"), **Sentiment** (ví dụ: "Neutral" / "Frustrated"), **Urgency** (ví dụ: "Medium"), **Summary** (tóm tắt 2-3 câu), **Entities** (sản phẩm, SKU được nhắc đến) | Chụp Cột 3 Sidebar sau khi nhấn "Phân tích AI" |
| D02 | `D02-f04-draft-reply-with-citations.png` | Bản nháp phản hồi AI (F04) với: **Nội dung phản hồi** tuân thủ Brand Tone, **Trích dẫn KB** (ví dụ: "[Nguồn: Chính sách đổi trả - KB#003]"), **Confidence Score** (ví dụ: 0.85) | Chụp Cột 3 Sidebar sau khi nhấn "Gợi ý phản hồi" |

---

## Hướng Dẫn Kỹ Thuật Chụp Ảnh

### Trên Laptop (Windows)

1. **Snipping Tool** (Win + Shift + S): Chụp vùng chọn → Lưu trực tiếp vào `evidence/`.
2. **Full-page screenshot** trong Chrome: `Ctrl + Shift + I` → `Ctrl + Shift + P` → Gõ "Capture full size screenshot".
3. **Độ phân giải khuyến nghị**: 1920×1080 hoặc cao hơn.

### Trên Điện Thoại

1. **Android**: Nhấn đồng thời Power + Volume Down.
2. **iPhone**: Nhấn đồng thời Side Button + Volume Up.
3. Chuyển ảnh vào máy tính qua AirDrop, cáp USB, hoặc Google Photos.

### Chrome DevTools Mobile Emulator (Thay thế điện thoại thật)

1. Mở Chrome → `F12` → Nhấn biểu tượng **Toggle Device Toolbar** (📱) ở góc trên trái.
2. Chọn thiết bị: **iPhone SE** (375×667) hoặc **Samsung Galaxy S8** (360×740).
3. Truy cập `http://localhost:3000/customer` trên emulator.
4. Chụp bằng Snipping Tool hoặc lệnh "Capture screenshot" trong DevTools.

---

## Checklist Hoàn Thành

Đánh dấu ✅ khi đã chụp xong từng ảnh:

- [ ] **Nhóm A**: A01 → A09 (9 ảnh Laptop)
- [ ] **Nhóm B**: B01 → B04 (4 ảnh Phone)
- [ ] **Nhóm C**: C01 → C03 (3 ảnh LAN Demo)
- [ ] **Nhóm D**: D01 → D02 (2 ảnh AI Results)

**Tổng cộng: 18 ảnh minh chứng**

---

## Cấu Trúc Thư Mục Sau Khi Hoàn Thành

```
evidence/
├── README_EVIDENCE.md          # Tài liệu này
├── A01-login-page.png
├── A02-workspace-3-columns.png
├── A03-conversation-list.png
├── A04-chat-thread.png
├── A05-ai-sidebar-analysis.png
├── A06-ai-draft-reply.png
├── A07-feedback-buttons.png
├── A08-knowledge-base-page.png
├── A09-dashboard-analytics.png
├── B01-customer-login.png
├── B02-customer-chat.png
├── B03-customer-send-message.png
├── B04-customer-receive-response.png
├── C01-ipconfig-lan-ip.png
├── C02-phone-browser-access.png
├── C03-realtime-sync-proof.png
├── D01-f02-analysis-result.png
└── D02-f04-draft-reply-with-citations.png
```
