# P5.7 — Thiết kế và demo đồng bộ sàn thương mại điện tử

- Dự án **ReplyMind**
- Ngày **01/12/2026**
- Vai trò **Principal Software Architect & Product Designer**
- Nhánh **`feat/ch5-ecommerce-sync-design`**, xuất phát từ `main` tại `6ab9108`

## Nhật ký thiết kế

| Quyết định | Kết quả |
|---|---|
| Platform Adapter Pattern | Định nghĩa hợp đồng DTO chặt, chọn adapter bằng platform và dùng fixture riêng cho Shopee, Lazada, Tiki. |
| Phạm vi dữ liệu | Giỏ hàng, đơn hàng, vận chuyển, biến động giá và Flash Sale. Bí danh cửa hàng trong demo là định danh tổng hợp. |
| Ủy quyền | Hộp thoại mô phỏng có năm mục chỉ đọc. Hủy không gửi request. Đồng ý tải snapshot, ngắt kết nối bỏ snapshot và nhắc của sàn tương ứng. |
| Phiên và đồng hồ | Lưu tạm trong `sessionStorage` của tab. Đồng bộ thay snapshot theo platform và giữ lịch sale. Nhắc nhở chỉ hiện trong tab. |
| Ranh giới kỹ thuật | API mock nội bộ, không gọi API sàn, không scraping, không nhập thông tin đăng nhập và không thay đổi schema Prisma/MySQL. |
| Bàn giao | Commit trên nhánh tính năng. Không push. |

## Tài liệu và demo

- [ADR-0007](../../../chapter-05-ai-for-software-design-architecture/docs/decisions/ADR-0007-ecommerce-connector-architecture.md)
- [ERD logic](../../../chapter-05-ai-for-software-design-architecture/design/data-model.mmd)
- [OpenAPI](../../../chapter-05-ai-for-software-design-architecture/design/openapi.yaml)
- [Trang demo](../../../chapter-06-ai-for-software-development/replymind-app/src/app/marketplace-sync/page.tsx)

Từ `replymind-app/`, chạy `npm run dev` và mở `/marketplace-sync`. Demo chạy trực tiếp với fixture và không cần dữ liệu MySQL. Chọn Shopee để xem mức giảm 150.000đ, Lazada để xem mức tăng 40.000đ, rồi kết nối Tiki để xem bảng vận chuyển hợp nhất. Sản phẩm Bình giữ nhiệt có sale đã mở ngay sau khi kết nối Shopee, phù hợp để kiểm tra thông báo trong tab.

## Kiểm chứng

- `npx tsc --noEmit` và `npm run build` hoàn thành. Khoản bổ sung OpenAPI hợp lệ về cú pháp YAML, các tham chiếu nội bộ phân giải được và ERD có đủ ba thực thể mới.
- Playwright kiểm tra viewport 1440×900 và 390×844. Đã thử hủy ủy quyền trước khi tải dữ liệu, kết nối đủ ba sàn, biến động giá, timer, nhắc nhở, tải lại phiên, đồng bộ và ngắt kết nối. Không phát hiện request trình duyệt ra ngoài localhost.
- API từ chối trường ngoài schema, thiếu scope và mốc phiên đã hết hạn. Bản demo dùng snapshot đóng và đánh dấu `Cache-Control: no-store`.

## Prompt giao việc

> Hãy đóng vai Principal Software Architect & Product Designer. Chúng ta mở rộng kiến trúc dự án theo chuẩn **Chương 5 (AI for Software Design)** để hỗ trợ người dùng kết nối và đồng bộ dữ liệu từ các sàn thương mại điện tử (Shopee, Lazada, Tiki).
>
> QUY TẮC BẮT BUỘC VỀ GIT & PHẠM VI (ĐỌC KỸ TRƯỚC KHI LÀM):
>
> 1. **TẠO NHÁNH GIT MỚI TRƯỚC TIÊN:** Chạy lệnh `git checkout -b feat/ch5-ecommerce-sync-design` để làm việc hoàn toàn trên nhánh mới, tuyệt đối KHÔNG chỉnh sửa trực tiếp lên nhánh `main`.
> 2. **NGUYÊN TẮC BẢO MẬT DỮ LIỆU (PRIVACY BY DESIGN):**
>    - Chỉ thiết kế và hiển thị đúng 5 nhóm dữ liệu công khai/giao dịch cơ bản: **(1) Giỏ hàng (Cart items)**, **(2) Đơn hàng (Orders)**, **(3) Trạng thái vận chuyển (Shipping tracking)**, **(4) Biến động giá tăng/giảm (Price delta/discount)**, và **(5) Đồng hồ đếm ngược săn sale/canh mua (Flash sale / Deal countdown timer)**.
>    - Tuyệt đối KHÔNG thu thập, lưu trữ hay hiển thị mã QR thanh toán, CCCD, số tài khoản ngân hàng, mật khẩu thô hoặc địa chỉ nhà chi tiết nhạy cảm.
> 3. **CHƯA KÉO DỮ LIỆU THẬT:** Ở giai đoạn Chương 5 này, chưa gọi API thật hay cào dữ liệu từ Shopee/Lazada/Tiki. Toàn bộ luồng đăng nhập sàn và đồng bộ dữ liệu phải dùng **Mock Adapter + Dữ liệu giả lập (Seed/Mock Data)** để dựng giao diện Demo trực quan.
>
> Hãy thực hiện lần lượt 3 đầu ra chuẩn của Chương 5 sau đây:
>
> ### 1. CẬP NHẬT TÀI LIỆU KIẾN TRÚC CHƯƠNG 5 (`chapter-05-ai-for-software-design-architecture/`)
>
> - Tạo `docs/decisions/ADR-0007-ecommerce-connector-architecture.md` trình bày quyết định kiến trúc **Platform Adapter Pattern** cho phép mở rộng kết nối Shopee, Lazada, Tiki qua cơ chế OAuth/Session ủy quyền giả lập và chính sách lọc bỏ dữ liệu nhạy cảm.
> - Cập nhật `design/data-model.mmd` và `design/openapi.yaml` bổ sung các thực thể/endpoint phục vụ đồng bộ đa sàn:
>   - `MarketplaceAccount` (platform: `SHOPEE` | `LAZADA` | `TIKI`, shopUsername, connectionStatus, lastSyncedAt — không lưu mật khẩu hay token nhạy cảm).
>   - `SyncedCartItem` (platform, productName, currentPrice, previousPrice, priceChangeAmount, priceChangePercent, saleStartTime, saleEndTime).
>   - `SyncedOrder` (platform, orderCode, status, shippingCarrier, trackingStatus, totalAmount, discountAmount).
>
> ### 2. DỰNG GIAO DIỆN DEMO ĐA SÀN & ĐỒNG HỒ CANH MUA (MOCK UI DEMO)
>
> Tạo trang giao diện Demo trực quan (ví dụ: `/marketplace-sync` hoặc tab tích hợp trên giao diện hiện tại, tối ưu cả Laptop và Điện thoại) gồm 3 khu vực rõ ràng:
>
> - **Khu vực 1 — Cổng kết nối tài khoản Sàn (OAuth Mock Modal):**
>   - Hiển thị 3 thẻ kết nối: **Shopee** (màu cam), **Lazada** (màu xanh dương/hồng), **Tiki** (màu xanh ngọc).
>   - Khi bấm "Đăng nhập & Kết nối", mở popup xác nhận quyền truy cập minh bạch (hiển thị rõ dấu tích xanh: *Chỉ đọc Giỏ hàng, Đơn hàng, Vận chuyển, Biến động giá* và cảnh báo đỏ: *Không truy cập QR, Ví điện tử, Thông tin cá nhân*) → Bấm "Đồng ý ủy quyền" sẽ kích hoạt trạng thái **Đã kết nối** và đổ dữ liệu mẫu của sàn đó ra màn hình.
> - **Khu vực 2 — Bảng theo dõi Giỏ hàng, Biến động Giá & Đồng hồ Canh Mua (Deal Sniper Timer):**
>   - Hiển thị danh sách sản phẩm trong giỏ từ Shopee/Lazada/Tiki kèm badge **Giảm giá (màu xanh lá: `-150.000đ`)** hoặc **Tăng giá (màu đỏ: `+40.000đ`)**.
>   - Tích hợp **Đồng hồ bấm giờ đếm ngược thời gian thực (`HH:MM:SS`)** cho từng món hàng sắp mở bán Flash Sale / khung giờ săn mã giảm giá, kèm nút bật/tắt nhắc nhở canh mua.
> - **Khu vực 3 — Theo dõi Đơn hàng & Vận chuyển hợp nhất:**
>   - Bảng/thẻ hiển thị đơn hàng từ cả 3 sàn trên cùng một nơi: Mã đơn, Sàn nguồn, Trạng thái vận chuyển (Đang lấy hàng / Đang trung chuyển / Giao thành công) và Số tiền đã tiết kiệm được.
>
> ### 3. LƯU MINH CHỨNG & COMMIT LÊN NHÁNH MỚI
>
> - Lưu nhật ký thiết kế và prompt này vào `prompts/meta_agent/chapter_05/07_ecommerce_sync_design_demo.md`.
> - Chạy `npx tsc --noEmit` để đảm bảo không có lỗi biên dịch.
> - Không tự ý push code (phần này tôi tự làm)
>
> Hãy bắt đầu bằng việc kiểm tra nhánh Git hiện tại, tạo nhánh `feat/ch5-ecommerce-sync-design` và báo cáo cho tôi!
