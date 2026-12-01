# ADR-0007 — Platform Adapter cho đồng bộ sàn thương mại điện tử

- Trạng thái **Chấp thuận cho bản demo Chương 5**
- Ngày quyết định **01/12/2026**
- Phạm vi **Shopee, Lazada và Tiki**

## Bối cảnh

ReplyMind cần một nơi để theo dõi giỏ hàng, đơn hàng, trạng thái vận chuyển, biến động giá và lịch Flash Sale. Các sàn có mô hình quyền và dữ liệu khác nhau. Màn hình cần dùng chung hợp đồng dữ liệu, còn cách đọc từng nguồn phải thay thế độc lập được.

## Quyết định

Áp dụng **Platform Adapter Pattern**. UI `/marketplace-sync` gọi route nội bộ `POST /api/marketplace-sync/{platform}`. Route kiểm định sàn, quyền và hành động, chọn adapter trong registry, rồi kiểm định lại DTO đầu ra trước khi trả về. `PlatformAdapter.readSnapshot()` nhận mốc bắt đầu và thời điểm đồng bộ. Ba mock adapter đọc fixture đóng gói với app. Không có HTTP tới sàn, scraping, hàng đợi nền hoặc ghi Prisma/MySQL.

```mermaid
flowchart LR
    UI["Trang đồng bộ và hộp thoại đồng ý"] --> API["API mock nội bộ"]
    API --> Registry["Registry PlatformAdapter"]
    Registry --> Shopee["Fixture Shopee"]
    Registry --> Lazada["Fixture Lazada"]
    Registry --> Tiki["Fixture Tiki"]
    Shopee --> DTO["Kiểm định DTO theo allowlist"]
    Lazada --> DTO
    Tiki --> DTO
    DTO --> Tab["Giỏ hàng, đồng hồ, đơn hàng trong tab"]
```

### Mô phỏng ủy quyền và vòng đời

1. Người dùng chọn một sàn và xem năm quyền chỉ đọc cùng danh sách dữ liệu bị loại trừ. Đóng hoặc hủy hộp thoại không tải dữ liệu.
2. Đồng ý gửi `CONNECT` và năm scope đã định nghĩa. API trả bí danh giả, trạng thái `CONNECTED`, mốc phiên và snapshot. Hành động này mô phỏng bước đồng ý OAuth. Nó không khởi tạo phiên ở sàn, không tạo access token và không nhận thông tin đăng nhập.
3. `SYNC` thay snapshot của đúng sàn và cập nhật `lastSyncedAt`. Giữ `demoStartedAt` để đồng hồ không đặt lại. API từ chối mốc tương lai hoặc mốc cách hiện tại từ 24 giờ trở lên. Mốc là dữ liệu mô phỏng do client gửi, không dùng để chứng minh quyền truy cập.
4. Hiện trạng kết nối, snapshot hợp lệ và nút nhắc được giữ ở `sessionStorage` của tab. Khi tải lại, bỏ snapshot hết hạn. Ngắt kết nối xóa snapshot và nhắc của sàn đó khỏi phiên. Không dùng bộ nhớ chung giữa các tài khoản hoặc máy.
5. Timer tự tính từ giờ hiện tại và UTC seed. Countdown đếm tới giờ mở rồi tới giờ đóng sale, dừng ở 0 khi hết hạn. Nhắc nhở hiện trong tab khi sale đang mở. Không có thông báo đẩy, tác vụ nền hoặc tự mua hàng.

### Privacy by Design

| Nhóm được phép | Trường nghiệp vụ |
|---|---|
| Giỏ hàng | ID dòng giỏ giả, tên sản phẩm công khai, sàn, số lượng |
| Đơn hàng | Mã đơn giả, sàn, trạng thái, tổng tiền, khoản giảm giá |
| Vận chuyển | Tên hãng giả và trạng thái chuẩn hóa. Không có số vận đơn hay tọa độ nhận hàng |
| Biến động giá | Giá hiện tại, giá trước, chênh lệch tiền và tỷ lệ. Chênh lệch bằng giá hiện tại trừ giá trước |
| Flash Sale | Mốc bắt đầu, kết thúc theo UTC. Đồng hồ được tính trên thiết bị |

Metadata cần thiết chỉ gồm sàn, bí danh cửa hàng mô phỏng, trạng thái kết nối và các mốc thời gian. DTO và request schema đều đóng. Adapter dựng DTO theo từng trường, không chuyển tiếp payload gốc. Bị loại trừ ở mọi tầng của phân hệ này gồm QR thanh toán, ví điện tử, CCCD, tài khoản ngân hàng, mật khẩu thô, token, địa chỉ nhà chi tiết, tên hoặc liên hệ của người nhận. Không ghi request body vào log.

### Ranh giới nếu triển khai thật sau này

Mọi adapter thật cần quyết định kiến trúc và đánh giá riêng về quyền được sàn cấp. Nếu có luồng ủy quyền chính thức phù hợp, ReplyMind sẽ xác thực phiên người dùng, ràng buộc chủ sở hữu với thương hiệu và kiểm tra callback chống giả mạo trước khi truy cập. Không lưu mật khẩu hoặc token trong `MarketplaceAccount`. Phần quản lý thông tin ủy quyền ở dịch vụ chuyên trách, cô lập và giới hạn thời gian, nếu được duyệt sau này. Không suy diễn rằng cả ba nhà cung cấp đều hỗ trợ cùng scope hoặc giao thức.

[ERD logic](../../design/data-model.mmd) chỉ định quan hệ theo tài khoản và thương hiệu. [Hợp đồng API](../../design/openapi.yaml) ghi rõ endpoint hiện tại là mock. Snapshot dùng phép thay thế theo nguồn, nên đồng bộ lặp không nhân bản giỏ hàng hoặc đơn. Khóa truy vấn khi có lưu trữ thật cần kèm ID kết nối, đặc biệt với mã đơn có thể trùng giữa các sàn.

## Phương án và hệ quả

Gắn logic riêng từng sàn vào UI sẽ làm lặp kiểm định và trạng thái. Mô hình bảng riêng theo sàn sẽ buộc UI biết cấu trúc từng nguồn. Adapter chung giữ phần đó ở ranh giới tích hợp và cho phép kiểm thử độc lập. Đổi lại, cần định nghĩa ánh xạ trạng thái và rà soát allowlist khi thêm mỗi adapter. Số liệu và timer của demo chỉ minh họa trải nghiệm, không chứng minh quyền truy cập hay dữ liệu hiện hành từ sàn.
