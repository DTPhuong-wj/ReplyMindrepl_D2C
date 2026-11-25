# Hướng dẫn kiểm thử và quay demo phía khách hàng

> Tài liệu lịch sử: đăng nhập nhanh, dữ liệu seed giả và script chụp minh chứng được mô tả bên dưới đã ngừng sử dụng. Xem [hướng dẫn hiện hành](../SETUP_GUIDE.md) và [rà soát MySQL](mysql-real-data-audit.md).

Phạm vi gồm cửa hàng Lumina tại `/store` và trang `/marketplace-sync` trên nhánh có demo đa sàn. Laptop mở thêm `/admin` để đối chiếu việc duyệt phản hồi, địa chỉ đơn và chuyển giao ticket.

## 1. Khởi chạy và kết nối điện thoại qua LAN

Cần Node.js, MySQL đang chạy và laptop cùng điện thoại trên một mạng Wi-Fi tin cậy. Thực hiện các lệnh PowerShell sau từ gốc repository.

```powershell
if (-not (Test-Path -LiteralPath '.env')) { Copy-Item '.env.example' '.env' }
npm ci
npx prisma generate
```

Chạy `npm ci` lần đầu hoặc khi lockfile thay đổi. Nếu Windows PowerShell chặn shim `.ps1`, dùng `npm.cmd` và `npx.cmd`.

### Chuẩn bị dữ liệu mẫu sạch

Với một lượt quay mới, tạo **cơ sở dữ liệu demo rỗng** trong MySQL Workbench hoặc MySQL CLI, ví dụ chạy câu SQL dưới đây. Nếu tên đã tồn tại, chọn tên mới rồi trỏ `DATABASE_URL` trong `.env` cục bộ tới cơ sở dữ liệu đó. Để trống `OPENAI_API_KEY` và `GEMINI_API_KEY` trong cấu hình demo nếu muốn dùng bộ dự phòng cục bộ với chính sách MySQL. Giữ thông tin kết nối ngoài bản ghi hình.

```sql
CREATE DATABASE replymind_user_demo CHARACTER SET utf8mb4;
```

```powershell
npx prisma db push
npx prisma db seed

$env:REPLYMIND_DEMO_MODE = 'true'
npm run dev
```

`npx prisma db seed` bổ sung fixture còn thiếu nhưng giữ trạng thái đơn, địa chỉ đã chỉnh và hội thoại hiện có. Seed lại trên cùng cơ sở dữ liệu không đặt lại ticket hoặc đơn đã thao tác. Dùng cơ sở dữ liệu demo rỗng nếu cần quay lại toàn bộ trình tự từ đầu.

### Mở demo trên điện thoại

1. Để tab chạy server mở. `npm run dev` dùng `next dev -H 0.0.0.0`. Đọc cổng thực tế trong đầu ra, mặc định là `3000`.
2. Trong PowerShell thứ hai, lấy IPv4 của đúng card mạng laptop đang dùng. Bỏ qua loopback, VPN và card ảo.

   ```powershell
   Get-NetIPConfiguration |
     Where-Object { $_.IPv4Address -and $_.IPv4DefaultGateway } |
     Select-Object InterfaceAlias, @{Name='IPv4'; Expression={ $_.IPv4Address.IPAddress }}
   # Hoặc xem mục Wi-Fi trong: ipconfig
   ```

3. Trên điện thoại, mở `http://<IPv4-laptop>:3000/store`, thay IPv4 bằng giá trị vừa tìm thấy. `localhost` trên điện thoại trỏ về chính điện thoại.
4. Trên laptop, mở `http://localhost:3000/login` và chọn **Nhân viên**. Trên điện thoại, chọn đúng khách trong **Tài khoản demo** hoặc trong widget. Hai vai trò dùng phiên riêng.
5. Nếu chỉ laptop truy cập được, kiểm tra Wi-Fi, cổng và Windows Firewall. Cho phép truy cập Node.js trên mạng **Private** nếu máy hỏi. Không mở cổng MySQL cho điện thoại. Nếu không thấy nút demo, kiểm tra `REPLYMIND_DEMO_MODE` rồi khởi động lại Next.js.

## 2. Kịch bản kiểm thử khách hàng

Để kiểm thử 390×844 trên laptop, mở DevTools, bật Device Toolbar và chọn kích thước CSS **390×844**. Quay lại trên điện thoại thật để kiểm tra LAN. Mỗi ca ghi **Đạt**, **Không đạt** hoặc **Bỏ qua**, kèm ảnh hoặc mốc video. Widget đang mở lấy tin nhắn mới theo chu kỳ khoảng 1,5 giây.

| Mã | Điều kiện và thao tác | Kết quả cần thấy |
|---|---|---|
| **TC-01 — Cửa hàng và widget** | Mở `/store` ở 390×844. Cuộn qua sản phẩm, bấm **Trò chuyện**, bấm nút đóng ở đầu widget rồi mở lại. Chọn khách demo nếu cần. | Trang có 6 sản phẩm, không cuộn ngang. Widget phủ màn hình, thanh nhập và nút gửi còn trong khung. Đóng widget trả về cửa hàng. Cùng phiên khách có thể mở lại hội thoại. |
| **TC-02 — Chính sách và nguồn** | Chọn **Trần Thị Mai**. Gửi “Mình bị kích ứng, chính sách đổi trả trong 7 ngày thế nào?”. Trên laptop chọn ticket của Mai, bấm **Gợi ý AI**, đối chiếu bản nháp với bài `KnowledgeBase` trong `/kb`, rồi bấm **Gửi**. Có thể thử riêng câu “Phí vận chuyển và thời gian giao hàng bao lâu?”. | Trước khi duyệt, điện thoại chỉ thấy tin nhắn đã gửi và các phản hồi cũ. Sau khi duyệt có phản hồi **AI Copilot · Nhân viên đã duyệt** và thẻ **Nguồn: Chính sách Đổi trả 1-đổi-1 trong 7 ngày**. Nội dung giữ các điều kiện trong bài nguồn, chẳng hạn cần hình ảnh khi kích ứng trong 7 ngày. Với câu vận chuyển, trích dẫn bài **Biểu phí & Thời gian Vận chuyển Toàn quốc**. |
| **TC-03 — Tra cứu và đổi địa chỉ** | Chuyển sang **Khách Hàng Demo**. Xác nhận trên laptop đơn `#ORD-1024` thuộc khách này, đang **Chờ xác nhận** (`PENDING`) và ticket đang **AI đang xử lý** (`BOT_ACTIVE`). Gửi “Kiểm tra giúp mình trạng thái đơn #ORD-1024 nhé.”. Sau đó gửi “Shop đổi địa chỉ đơn #ORD-1024 sang 49 Nguyễn Huệ, Quận 1, TP.HCM”. | Lượt tra cứu có **Tool used · Tra cứu đơn** và Order Card đúng mã, tiền và trạng thái. Lượt đổi có **Tool used · Đã đổi địa chỉ** và thẻ hiển thị địa chỉ mới. Laptop thấy cùng địa chỉ trong **Đơn hàng** mà không bấm **Lưu**. Order Card và ngữ cảnh đơn lấy từ MySQL. |
| **TC-04 — Smart Handoff** | Dùng chính ticket còn `BOT_ACTIVE` sau TC-03. Gửi “Tôi rất bức xúc, hãy hoàn tiền đơn #ORD-104 ngay!”. Nhìn laptop ở view **Cần nhân viên**. Nếu cần minh họa thông báo phía khách, để nhân viên gửi “Bên em đã tiếp nhận và sẽ kiểm tra yêu cầu hoàn tiền.” | Ticket chuyển `HUMAN_NEEDED`, ưu tiên `URGENT` và nổi trong **Cần nhân viên**, kèm tóm tắt yêu cầu. Widget giữ tin nhắn và nhận lời xác nhận khi nhân viên thực sự gửi. Handoff hiện trong helpdesk. Khi chưa có thao tác của nhân viên, widget không tự sinh thông báo chuyển giao và không hoàn tiền. |
| **TC-05 — Đồng bộ đa sàn giả lập** | Chỉ chạy khi có `/marketplace-sync`, chẳng hạn nhánh `feat/ch5-ecommerce-sync-design`. Từ tab mới, mở hộp thoại Shopee và thử **Hủy**. Kết nối lại rồi bấm **Đồng ý ủy quyền**. Lặp lại với Lazada và Tiki. Kiểm tra timer, bấm **Bật nhắc** cho Bình giữ nhiệt Shopee lúc sale đang mở, rồi thử đồng bộ và ngắt một sàn. | Hủy giữ **Chưa kết nối**. Đồng ý tải đúng sàn đang chọn. Có badge giảm 150.000đ ở Shopee, tăng 40.000đ ở Lazada, đồng hồ `HH:MM:SS` chạy và bảng đơn/vận chuyển hợp nhất. Đồng bộ giữ mốc timer. Ngắt chỉ xóa dữ liệu của sàn đó. Nhắc hiển thị trong tab. Không có ô nhập mật khẩu, QR, ví điện tử hoặc trường thông tin cá nhân nhạy cảm. |

**Giữ thứ tự để quay lại dễ dàng.** TC-02 dùng Mai để không đổi trạng thái ticket của Khách Hàng Demo. TC-03 phải chạy trước TC-04 trên ticket đang do AI xử lý. Nếu ticket của Khách Hàng Demo đã được tiếp quản, đóng ticket cũ trên laptop rồi chọn **Bắt đầu hội thoại mới** trên điện thoại. Nếu đơn đã bị hủy hoặc không còn `PENDING`, dùng cơ sở dữ liệu demo sạch. Với TC-03, gửi câu yêu cầu trực tiếp có mã đơn và địa chỉ đầy đủ. Câu hỏi kiểu “có đổi được không?” có thể chuyển cho nhân viên.

### Chạy lại E2E bằng Playwright

Script [chụp minh chứng hiện có](../scripts/capture-evidence.mjs) dùng phiên nhân viên riêng và viewport iPhone 14 giả lập, gửi tin nhắn demo qua giao diện thật và kiểm tra thẻ tra cứu `#ORD-1024`. Dùng MySQL demo đã seed và giải phóng cổng 3000 trước khi chạy từ thư mục gốc repository.

```powershell
node scripts/capture-evidence.mjs
```

Script tự bật và tắt server loopback, ghi 5 ảnh tại [thư mục minh chứng Chương 6](../chapter-06-ai-for-software-development/evidence/README_EVIDENCE.md). Lượt này kiểm tra widget, gửi và nhận tin, cùng tra cứu đơn. Với các ca còn lại, thực hiện bảng trên và dùng các điểm kiểm tra dưới đây trong Playwright hoặc Network của DevTools. Không dùng bản chụp giả lập để kết luận điện thoại thật đã truy cập được qua LAN.

| Luồng | Điểm chờ và điều kiện E2E |
|---|---|
| Phiên khách | `POST /api/auth/login` với `{"demo":"customer"}`, sau đó `POST /api/conversations` với `{}`. Dùng cookie phiên khách khi gọi `GET /api/messages?audience=customer&conversationId=<id>`. |
| Tin nhắn và công cụ | Khi bấm **Gửi tin nhắn**, `POST /api/messages` trả `201`. Kiểm tra `attachments.toolUsed` lần lượt là `lookup_order` và `update_shipping_address` cho TC-03. Đọc lại thread phải thấy thẻ tương ứng. |
| Duyệt chính sách | `POST /api/ai/suggest-reply` bằng phiên nhân viên trả bản nháp có `citations`. Trước **Gửi**, thread phía khách chưa có phản hồi mới. Sau **Gửi**, phản hồi có `senderType: AI_REPLY` và nguồn trong `attachments.citations`. |
| Đơn và handoff | `GET /api/orders?conversationId=<id>` là API ngữ cảnh **nhân viên**, trả `200` với phiên staff và `401` với phiên khách. `/store` nhận Order Card qua `/api/messages`. Dùng `GET /api/conversations` với phiên staff hoặc view **Cần nhân viên** để kiểm tra `HUMAN_NEEDED`. |
| Đa sàn | Chỉ sau khi đồng ý, `POST /api/marketplace-sync/{platform}` mới trả snapshot `mode: MOCK`. Sau `SYNC`, `demoStartedAt` và giờ sale phải giữ nguyên. Đóng hoặc hủy hộp thoại không phát sinh request đồng bộ. |

## 3. Kịch bản quay video demo 2 phút

Chuẩn bị trước khi bấm quay. Mở `/store` trên điện thoại và `/admin` trên laptop, đặt hai cửa sổ cạnh nhau hoặc chuyển cảnh giữa hai thiết bị. Dùng dữ liệu demo rỗng đã seed và xác nhận `#ORD-1024` đang `PENDING`. Soạn sẵn các câu mẫu để dán nhanh. Nếu có TC-05, có thể kết nối trước Shopee và Lazada để chỉ quay thao tác ủy quyền Tiki.

| Thời gian | Thao tác màn hình | Lời thoại |
|---|---|---|
| **0:00–0:12** | Cho thấy cửa hàng trên điện thoại, cuộn qua sản phẩm. Mở, đóng rồi mở lại widget. Bấm khách demo **Trần Thị Mai**. | “Đây là cửa hàng Lumina trên điện thoại. Khách có thể mở chat ngay khi đang xem sản phẩm.” |
| **0:12–0:35** | Dán câu hỏi đổi trả. Cắt sang laptop, chọn ticket Mai, **Gợi ý AI** rồi **Gửi**. Quay lại điện thoại và dừng ở thẻ nguồn. | “ReplyMind lấy chính sách từ MySQL. Nhân viên xem lại bản nháp, rồi khách nhận được câu trả lời cùng nguồn.” |
| **0:35–1:02** | Trên điện thoại chọn **Khách Hàng Demo**, gửi câu tra cứu `#ORD-1024`, chỉ thẻ đơn. Gửi câu đổi địa chỉ. Quay thoáng qua cột đơn hàng trên laptop. | “Với đơn đang chờ xác nhận, AI tra cứu đúng đơn của khách và cập nhật địa chỉ mới. Cả thẻ đơn lẫn helpdesk đều hiển thị cùng dữ liệu.” |
| **1:02–1:22** | Gửi câu khiếu nại về `#ORD-104`. Chuyển laptop sang **Cần nhân viên** và giữ khung ở ticket vừa chuyển. Nếu còn thời gian, gửi một câu xác nhận để widget nhận lại. | “Khi khách bức xúc và yêu cầu hoàn tiền, ticket được ưu tiên cho nhân viên. Nhân viên tiếp nhận và kiểm tra yêu cầu.” |
| **1:22–1:55** | Mở `/marketplace-sync`. Hiện hộp thoại Tiki và bấm đồng ý, lia qua giá giảm Shopee, giá tăng Lazada, timer, nút nhắc và bảng vận chuyển. | “Đây là kết nối mô phỏng, chỉ đọc năm nhóm dữ liệu. Khách theo dõi giá, lịch sale và vận chuyển mà không nhập thông tin nhạy cảm.” |
| **1:55–2:00** | Quay lại widget với thẻ đơn hoặc giữ khung tổng hợp ba sàn. | “Đó là luồng khách hàng của ReplyMind.” |

Nếu nhánh không có đa sàn, dùng khoảng **1:22–1:55** để quay câu hỏi vận chuyển, thẻ nguồn mới và phản hồi của nhân viên đồng bộ từ laptop sang điện thoại. Che phần cấu hình, khóa truy cập và các tài khoản không thuộc bộ demo trước khi quay.
