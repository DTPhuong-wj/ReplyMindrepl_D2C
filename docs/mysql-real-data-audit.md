# Rà soát dữ liệu MySQL

## Các nguồn dữ liệu giả đã xác định

- `src/services/marketplace/mock-adapter.ts`, `src/types/marketplace.ts` và API/trang `marketplace-sync`: fixture đa sàn. Đã loại bỏ adapter và trả trạng thái chưa cấu hình cho đến khi có kết nối thật.
- `src/types/chat.ts`, `src/app/store/page.tsx`, `src/app/login/page.tsx`, `src/app/api/auth/login/route.ts`: danh sách khách và tài khoản đăng nhập nhanh cố định. Đã loại bỏ; đăng nhập dùng tài khoản MySQL và mật khẩu.
- `src/lib/llm-client.ts`, `src/lib/ai-service.ts`: nội dung phân loại và bản nháp dự phòng khi LLM lỗi. Đã bỏ nhánh dự phòng; lỗi phân tích dẫn tới chuyển nhân viên, lỗi soạn thảo trả lỗi.
- `prisma/seed.ts`: dữ liệu khách, đơn, sản phẩm và chính sách tổng hợp. Đã thay bằng kiểm tra chỉ đọc dữ liệu hiện có vì nguồn được chọn là MySQL thật. Script không tự tạo dữ liệu.
- `scripts/capture-evidence.mjs`: phụ thuộc tài khoản và mã đơn demo cố định; đã gỡ vì không còn tương thích luồng thật.
- `src/app/admin/page.tsx` và `src/app/store/page.tsx`: macro và câu gợi ý cố định; đã gỡ.

Các mảng còn lại dùng cho điều khiển giao diện, enum, hay giới hạn nghiệp vụ, không phải bản ghi khách hàng hoặc đơn hàng. Tài liệu và nguyên mẫu trong `chapter-*` là hiện vật lịch sử, không được ứng dụng Next.js import.

## Kiểm chứng

Schema bổ sung tồn kho, mô tả và URL ảnh cho sản phẩm. `POST /api/orders` đọc giá từ MySQL, trừ tồn kho và tạo đơn trong cùng transaction; thao tác hủy của nhân viên giới hạn ở `PENDING` và khôi phục tồn kho đối với đơn mới có mã sản phẩm. Yêu cầu hủy của khách được chuyển nhân viên để người thật xác nhận. Tin nhắn, thông tin công cụ và handoff dùng các bảng hiện có. Bản nháp chỉ được gửi sau thao tác nhân viên.

MySQL tại `localhost:3306` hiện không kết nối được. `prisma db push` và `npm run db:seed` đã thử nhưng thất bại; chưa áp dụng schema hoặc xác minh giao dịch trên database. Cần khởi động dịch vụ, kiểm tra `DATABASE_URL`, áp dụng schema, nhập dữ liệu được ủy quyền và chạy lại. Tồn kho mặc định 0 cho đến khi được cập nhật từ nguồn thật. Không có khóa LLM nên chưa kiểm tra được nhà cung cấp AI. Kết nối LLM hiện chưa triển khai giao thức tool calling của nhà cung cấp; việc nhận diện và thực thi công cụ vẫn do backend điều phối theo quy tắc. Các bản ghi đã tồn tại trong database chưa được kiểm định là dữ liệu thật.

## SQL kiểm tra sau khi chạy UI

Chạy trên đúng database được cấu hình, với quyền đọc phù hợp; thay mã đơn bằng giá trị vừa nhận trên UI:

```sql
SELECT id, name, price, stock, is_active FROM products ORDER BY created_at DESC;
SELECT id, full_name, email, phone FROM users WHERE role = 'CUSTOMER';
SELECT order_code, customer_identifier, status, shipping_address, items, total_amount, updated_at
FROM orders WHERE order_code = 'ORD-<MA_DON>';
SELECT id, customer_identifier, status, priority, latest_intent, latest_sentiment, ai_summary
FROM conversations ORDER BY updated_at DESC LIMIT 10;
SELECT conversation_id, sender_type, content, intent, sentiment, attachments, sent_at
FROM messages WHERE conversation_id = '<MA_HOI_THOAI>' ORDER BY sent_at;
SELECT id, category, title, is_active FROM knowledge_base WHERE is_active = TRUE;
```

Kiểm tra tồn kho trước và sau đặt hàng/hủy, đồng thời đối chiếu đơn mới trong widget. Không đưa kết quả chứa thông tin cá nhân vào log hoặc video công khai.
