# Nhật ký chuyển ứng dụng ReplyMind lên root

Ngày: 2026-12-11. Nhánh: `feat/ch5-ecommerce-sync-design`.

Trước khi di chuyển, working tree có các thay đổi chưa commit trong schema, seed, các trang, API và service; thư mục API sản phẩm và script `demo-preflight.mjs` chưa được theo dõi. Không tạo commit hoặc thay đổi nội dung các file này. Đã kiểm tra trùng tên tại đích, di chuyển 47 file (kể cả `.env`, `.env.example` và `.npmrc`) và đối chiếu SHA-256 trước/sau di chuyển. `.env` vẫn được Git bỏ qua; không ghi thông tin bí mật vào nhật ký. `package-lock.json` có Git hash không đổi.

Mã Next.js, Prisma, cấu hình và script nằm tại root. Thư mục mã ứng dụng cũ trong Chương 6 đã được xóa sau khi chỉ còn dependency và build tạm. Tài liệu và minh chứng Chương 6 được giữ lại. Tài liệu cài đặt, đường dẫn đang sử dụng và đích ghi ảnh của `scripts/capture-evidence.mjs` được cập nhật. Các nhật ký học thuật cũ giữ nguyên đường dẫn lịch sử tại thời điểm ghi. `.gitignore` hiện có đã bao phủ `node_modules/`, `.next/`, `.env` và `*.log`.

## Kiểm chứng

- `npm install`: lần đầu thất bại với lỗi npm trong môi trường hạn chế mạng. `npm install --offline --no-audit --no-fund --cache "$env:USERPROFILE\AppData\Local\npm-cache"` thành công với cache máy.
- `npx prisma generate`: lần đầu không tải được engine do DNS; sau khi sao chép hai binary engine Windows cùng phiên bản 5.22.0 từ bản cài trước sang dependency tại root, chạy lại với `PRISMA_QUERY_ENGINE_LIBRARY` và `PRISMA_SCHEMA_ENGINE_BINARY` trỏ đến các binary đó đã thành công. Các biến này chỉ áp dụng cho tiến trình kiểm tra, không ghi vào `.env`.
- `npx tsc --noEmit`: thành công, không lỗi.
- `npm run build`: thành công, tạo 20 trang tĩnh và các route API.
- `npm run dev`: server báo sẵn sàng tại cổng 3000. Các yêu cầu HTTP thử từ tiến trình riêng không kết nối được trong môi trường thực thi; chưa xác nhận UI qua trình duyệt.
- `.env` có `DATABASE_URL` dạng `mysql:` nhưng MySQL tại localhost không kết nối được; chưa kiểm chứng truy vấn hay dữ liệu. Cả hai khóa nhà cung cấp LLM chưa được cấu hình, nên không thể xác minh API LLM.

Không chạy `db push` hay `db seed`, tránh thay đổi dữ liệu hiện hữu. Không xác nhận luồng E2E, kết nối MySQL hay AI khi các dịch vụ tương ứng chưa sẵn sàng.
