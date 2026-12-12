# Sổ đơn hậu mãi

Trang `/admin/integrations` cung cấp tra cứu chính xác và nhập CSV cho quản trị viên đã đăng nhập. Các nhãn SHOPEE, LAZADA, TIKI và OFFLINE chỉ mô tả nguồn dữ liệu do quản trị viên cung cấp; hệ thống không tự kết nối hay đồng bộ với sàn.

CSV UTF-8 có hàng tiêu đề `orderCode,platform,customerName,customerIdentifier,items,totalAmount,status`; các cột tùy chọn là `customerPhone,customerEmail,shippingAddress,trackingNumber,warrantyUntil`. `items` là mảng JSON gồm `name`, `qty`, `price`; khi đặt JSON trong CSV phải dùng dấu nháy kép và nhân đôi dấu nháy bên trong. `warrantyUntil` là ngày giờ ISO 8601 có múi giờ. Tối đa 500 đơn và 1 MB mỗi lần nhập. Lệnh nhập cập nhật đơn đã tồn tại cùng thương hiệu và nguồn; không ghi đè đơn website hay đơn của thương hiệu khác.

Các trạng thái hiện hỗ trợ: PENDING, PAID, PROCESSING, SHIPPED, OUT_FOR_DELIVERY, SHIPPING (dữ liệu cũ), DELIVERED, CANCELLED, REFUNDED. Đơn website mới cho phép xét điều kiện tự thay đổi; đơn nhập từ nguồn ngoài không được thay đổi trên sàn qua ReplyMind.

API import nhận JSON `{ "orders": [...] }`, `text/csv`, hoặc multipart có trường `file`; yêu cầu phiên admin. API `/api/orders/lookup?query=...` yêu cầu phiên đăng nhập: admin chỉ xem thương hiệu của mình; khách chỉ xem đơn đã liên kết với tài khoản. Đơn nhập không tự liên kết với tài khoản qua email hoặc số điện thoại, vì thông tin liên hệ chưa chứng minh quyền sở hữu.

Các API `/api/orders/:id/address`, `/cancel`, `/rma` yêu cầu `conversationId` gắn với khách hàng của đơn. Khi không thể thực hiện trực tiếp, hệ thống ghi phiếu hậu mãi và chuyển hội thoại sang nhân viên; phiếu không có nghĩa đã thay đổi đơn trên sàn hoặc hoàn tiền.

Việc triển khai Cloudflare, xác minh quyền sở hữu đơn đã nhập, kiểm thử với dữ liệu thực và luồng AI bảo hành đầy đủ chưa được xác nhận. Không đưa dữ liệu thử nghiệm vào cơ sở dữ liệu vận hành mà không phân biệt rõ nguồn gốc.
