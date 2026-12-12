# Kết nối nền tảng thương mại điện tử

## Phạm vi hiện có

Ứng dụng hiện dùng PostgreSQL / Supabase. `platform_integrations` lưu trạng thái quản lý theo thương hiệu và nền tảng; bảng không lưu API key hoặc token. `orders` và `conversations` có trường nguồn nullable. Dữ liệu cũ chưa được phân loại giữ `platform = NULL`; không tự suy đoán nguồn hay gán khách hàng qua email/số điện thoại. `external_customer_identities` dành cho ánh xạ định danh theo gian hàng khi có adapter được xác minh.

Chỉ **Website Storefront** có adapter hoạt động. Đơn website mới được ghi trực tiếp vào database với `platform = WEBSITE`. Kết nối Website trong `/admin/integrations` là kết nối quản lý nội bộ; `Sync Now` đếm đơn đã gắn nguồn, trả `synced = 0` vì không nhập bản ghi ngoài, và ghi thời gian kiểm tra. Ngắt kết nối quản lý không tắt storefront.

Thao tác đổi địa chỉ và hủy đơn đi qua dịch vụ đơn hàng có kiểm tra quyền và trạng thái. Đơn có nguồn chưa xác định hoặc không phải website bị từ chối thao tác cục bộ để tránh báo thành công khi chưa cập nhật trên sàn. Nếu khách yêu cầu đổi địa chỉ cho đơn như vậy, hệ thống chuyển nhân viên và ghi chú nội bộ khi xác định được mã đơn.

Với đơn cũ chưa có nguồn, admin có thể xác minh thủ công và dùng **Xác nhận nguồn Website** trong hồ sơ đơn. Thao tác yêu cầu xác nhận, chỉ áp dụng nếu đơn thuộc hội thoại, chưa có nguồn và không có mã shop/đơn ngoài sàn; không tự phân loại dữ liệu cũ.

## Shopee, Lazada và Tiki

Chưa có adapter đối tác được xác minh, chưa lưu token và chưa hỗ trợ đồng bộ hoặc thay đổi đơn ngoài sàn. Các thao tác `connect`, `disconnect`, `sync` của ba sàn trả HTTP 501; webhook cũng trả 501 và không xử lý payload. Không cấu hình các webhook thật trỏ vào endpoint này cho tới khi hoàn thành xác thực chữ ký, chống phát lại, xử lý trùng lặp và đối chiếu API.

Một tài khoản người mua thông thường không đủ để chứng minh quyền truy cập API gian hàng. Cần ứng dụng/đối tác được phê duyệt, quyền tương ứng và sự ủy quyền của gian hàng. Tham khảo [Shopee Open Platform](https://open.shopee.com/) và [hướng dẫn ủy quyền người bán Lazada](https://open.lazada.com/apps/doc/doc?docId=108260&nodeId=10777). Cần xác minh riêng quyền API và tài liệu hiện hành của Tiki trước khi triển khai. Không gửi thông tin bí mật trong yêu cầu hỗ trợ hay lưu vào client.

## Kiểm tra

1. Đăng nhập admin, mở `/admin/integrations`, kết nối Website và nhấn **Sync Now**. Kiểm tra số đơn và thời gian kiểm tra.
2. Khi đăng nhập với vai trò admin, `GET /api/integrations` trả trạng thái theo thương hiệu. `POST /api/integrations/website/connect`, `/sync`, `/disconnect` nhận JSON `{}`. Ngắt kết nối từ giao diện yêu cầu xác nhận.
3. Các lệnh tương ứng cho `shopee`, `lazada`, `tiki` sẽ trả HTTP 501 cho đến khi adapter thực và ủy quyền được triển khai; không có lệnh đồng bộ sàn thật để chạy ở thời điểm này.
4. Trong `/admin`, lọc inbox theo nguồn đã ghi và xem badge trên thẻ đơn. Bản ghi cũ chưa có nguồn không tự xuất hiện dưới bộ lọc website.

Hai bảng Supabase mới cần bật RLS và không cấp quyền trực tiếp cho `anon` hoặc `authenticated`; ứng dụng truy cập qua Prisma phía server. Khi thêm bảng mới trong tương lai cần kiểm tra lại quyền và chính sách trước khi lưu dữ liệu.
