# Hướng dẫn kiểm thử Đồng bộ Đa sàn

Phạm vi gồm trang `/marketplace-sync` trên nhánh `feat/ch5-ecommerce-sync-design`. Shopee, Lazada và Tiki đều dùng dữ liệu giả lập. Có thể thực hiện toàn bộ bài kiểm thử bằng trình duyệt với server Next.js, không cần MySQL, seed hay tài khoản sàn thật.

## 1. Khởi chạy nhanh

Từ gốc repository, mở PowerShell và kiểm tra đúng nhánh.

```powershell
git status --short --branch
git branch --show-current
```

Kết quả nhánh phải là `feat/ch5-ecommerce-sync-design`. Nếu đang ở nhánh khác, dừng để kiểm tra workspace trước khi tiếp tục.

```powershell
Set-Location 'chapter-06-ai-for-software-development/replymind-app'
if (-not (Test-Path -LiteralPath 'node_modules/next/package.json')) { npm ci }
npm run dev -- --port 3000
```

Lệnh `dev` đã bật `next dev -H 0.0.0.0`, cho phép thiết bị cùng mạng truy cập. Giữ terminal này mở. Nếu cổng 3000 đã được đúng server ReplyMind sử dụng thì dùng server đang chạy. Nếu PowerShell chặn shim `.ps1`, dùng `npm.cmd` hoặc `npx.cmd` cho các lệnh tương ứng.

| Thiết bị | URL |
|---|---|
| Laptop chạy server | `http://localhost:3000/marketplace-sync` |
| Điện thoại cùng Wi-Fi | `http://<IPv4-laptop>:3000/marketplace-sync` |

Lấy IPv4 trong một cửa sổ PowerShell khác. Chọn địa chỉ của card **Wi-Fi** mà điện thoại đang dùng cùng mạng, bỏ qua địa chỉ loopback, VPN hoặc adapter ảo.

```powershell
Get-NetIPConfiguration |
  Where-Object { $_.IPv4DefaultGateway -and $_.IPv4Address } |
  Select-Object InterfaceAlias, @{Name='IPv4'; Expression={$_.IPv4Address.IPAddress}}
```

Nếu chỉ laptop truy cập được, kiểm tra lại IPv4, cổng hiển thị trong terminal, Wi-Fi và quyền truy cập Node.js trên mạng Private trong Windows Firewall. Dùng IPv4 của laptop khi mở trên điện thoại. Mở cửa sổ riêng tư để bắt đầu từ **0/3 sàn đã kết nối**, hoặc ngắt kết nối các sàn đang có trước khi chạy lại bài test.

## 2. Kiểm thử thủ công

### Bước 1 — Kết nối OAuth Mock và kiểm tra bảo mật

1. Trong **Kết nối tài khoản sàn**, kiểm tra ba thẻ **Shopee** cam, **Lazada** xanh tím/hồng và **Tiki** xanh ngọc. Lúc mới mở, cả ba hiện **Chưa kết nối** và chưa có sản phẩm hoặc đơn đã đồng bộ.
2. Bấm **Đăng nhập & Kết nối** trên thẻ Shopee. Popup **Ủy quyền demo cho Shopee** có năm dấu tích xanh gồm **Giỏ hàng**, **Đơn hàng**, **Trạng thái vận chuyển**, **Biến động giá** và **Lịch Flash Sale**.
3. Đọc cảnh báo đỏ “Không truy cập QR thanh toán, ví điện tử, mật khẩu hay thông tin cá nhân.” Mục thông tin cá nhân bao gồm CCCD và địa chỉ nhà chi tiết. Xác nhận popup không có ô nhập, mã QR hoặc màn hình đăng nhập của sàn. Bấm **Hủy** để kiểm tra Shopee vẫn chưa kết nối, dữ liệu chưa xuất hiện. Trên laptop có thể kiểm tra lại bằng **Esc**.
4. Mở popup lần nữa rồi bấm **Đồng ý ủy quyền**. Shopee hiện **Đã kết nối**, bí danh `demo-shopee`, giờ đồng bộ và 2 sản phẩm, 2 đơn mẫu. Lặp lại với Lazada và Tiki. Kết quả cuối là **3/3 sàn đã kết nối**, 6 sản phẩm và 6 đơn.
5. Nếu muốn kiểm tra request, mở DevTools → **Network** rồi lọc `marketplace-sync`. Hủy popup không tạo request. Khi đồng ý, trình duyệt gọi `POST /api/marketplace-sync/SHOPEE` hoặc đường dẫn tương ứng cho Lazada/Tiki trên chính ReplyMind. Response có `mode: MOCK` và đúng sàn đã chọn.

### Bước 2 — Giỏ hàng, biến động giá và đồng hồ Flash Sale

1. Cuộn đến **Giỏ hàng & canh mua**. So sánh giá hiện tại, giá trước và màu badge bằng các fixture sau.

   | Sản phẩm | Giá trước → giá hiện tại | Badge mong đợi |
   |---|---:|---|
   | Shopee · Tai nghe Bluetooth chống ồn | 1.049.000đ → 899.000đ | −150.000đ, xanh lá |
   | Lazada · Bàn phím cơ không dây | 650.000đ → 690.000đ | +40.000đ, đỏ |
   | Tiki · Sổ tay bìa vải A5 | 119.000đ → 119.000đ | Giá giữ nguyên |

2. Giữ tab ở phía trước và nhìn timer của tai nghe Shopee trong 3 giây. Kết quả đạt khi đồng hồ có dạng `HH:MM:SS` và giảm từng giây. Ngay sau khi kết nối Shopee, món này bắt đầu ở khoảng 2 phút 5 giây với nhãn **Mở bán sau**. Đến mốc mở, nhãn đổi thành **Flash Sale kết thúc sau**. Khi hết sale, đồng hồ dừng ở `00:00:00`.
3. Ngay sau khi kết nối Shopee, tìm **Bình giữ nhiệt 550 ml**, món đã vào khung sale. Bấm **Bật nhắc**. Nút đổi thành **Đã bật nhắc**, và dòng **Flash Sale đang mở cho Bình giữ nhiệt 550 ml** xuất hiện phía trên giỏ. Bấm lần nữa để tắt và xác nhận dòng nhắc biến mất. Nhắc nhở chỉ hiện trong tab demo.
4. Nhấn **Đồng bộ** trên thẻ Shopee. Giờ đồng bộ cập nhật, số sản phẩm không tăng và timer tiếp tục từ lịch cũ. Bật nhắc lại rồi tải lại cùng tab. Kết nối được giữ và nút vẫn hiện **Đã bật nhắc**. Để đặt lại bài kiểm thử của một sàn, bấm **Ngắt kết nối** rồi kết nối lại.

### Bước 3 — Đơn hàng và vận chuyển hợp nhất

1. Cuộn tới **Đơn hàng & vận chuyển** khi cả ba sàn đã kết nối. Xác nhận có 6 đơn, 2 đơn mỗi sàn. Mỗi dòng có mã đơn, sàn, trạng thái, hãng vận chuyển giả lập, tổng tiền và khoản tiết kiệm.

   | Sàn | Mã đơn | Vận chuyển | Tiết kiệm |
   |---|---|---|---:|
   | Shopee | SP-DEMO-1042 | Đang lấy hàng | 80.000đ |
   | Shopee | SP-DEMO-1038 | Giao thành công | 40.000đ |
   | Lazada | LZ-DEMO-2084 | Đang trung chuyển | 120.000đ |
   | Lazada | LZ-DEMO-2079 | Đang lấy hàng | 60.000đ |
   | Tiki | TK-DEMO-3091 | Giao thành công | 51.000đ |
   | Tiki | TK-DEMO-3086 | Đang trung chuyển | 20.000đ |

2. Xem các dòng trên UI và phần **Response** của request mock nếu mở DevTools. Kết quả đạt khi không thấy QR thanh toán, CCCD, ví điện tử, số tài khoản, mật khẩu, token sàn, thông tin người nhận hoặc địa chỉ nhà chi tiết.
3. Bấm **Ngắt kết nối** trên Tiki. Kết quả đạt khi trạng thái chung về **2/3**, đúng hai sản phẩm và hai đơn Tiki biến mất, các dữ liệu Shopee/Lazada còn nguyên. Kết nối lại Tiki để chụp ảnh bảng đủ ba sàn.

### Bước 4 — Responsive trên điện thoại

1. Trên laptop, mở DevTools bằng **F12**, bật **Toggle Device Toolbar** và chọn viewport **390×844**. Có thể thực hiện trực tiếp bằng URL LAN trên điện thoại.
2. Từ đầu trang, mở popup của một sàn chưa kết nối. Kiểm tra tiêu đề, vùng quyền, cảnh báo và hai nút **Hủy** / **Đồng ý ủy quyền** nằm trong màn hình hoặc có thể cuộn tới.
3. Kết nối sàn, cuộn qua giỏ hàng và vận chuyển. Kết quả đạt khi thẻ kết nối và sản phẩm xếp dọc, các đơn chuyển thành dòng nhiều hàng dễ đọc, timer và nút nhắc vẫn bấm được, trang không cuộn ngang hoặc cắt nội dung.
4. Thử **Đồng bộ** và **Ngắt kết nối** bằng thao tác chạm. Phiên trên điện thoại độc lập với phiên laptop, nên có thể cần xác nhận kết nối lại trên điện thoại.

## 3. Checklist ảnh minh chứng

Lưu đúng 5 ảnh vào thư mục `chapter-05-ai-for-software-design-architecture/evidence/`.

| Tên tệp | Khung hình cần thấy |
|---|---|
| `07_marketplace_oauth_consent.png` | Popup ủy quyền với năm dấu tích và cảnh báo đỏ về dữ liệu nhạy cảm. |
| `08_marketplace_connected.png` | Ba thẻ Shopee, Lazada, Tiki hiện **Đã kết nối** cùng bộ đếm 3/3. |
| `09_marketplace_price_timer.png` | Badge giảm giá Shopee, tăng giá Lazada, timer và ít nhất một nút **Đã bật nhắc**. |
| `10_marketplace_orders_tracking.png` | Bảng 6 đơn, đủ ba sàn, trạng thái vận chuyển và cột tiết kiệm. |
| `11_marketplace_mobile_390x844.png` | Viewport 390×844 ở khu vực giỏ hàng, thấy rõ giá, timer và nút nhắc không bị cắt. |

## 4. Pre-flight Check

Từ `replymind-app/`, chạy kiểm tra kiểu. Mở terminal riêng khi server còn chạy và kiểm tra route.

```powershell
npx tsc --noEmit
(Invoke-WebRequest -UseBasicParsing 'http://localhost:3000/marketplace-sync').StatusCode
```

Kết quả mong đợi là TypeScript thoát với mã 0, route trả **HTTP 200** và trình duyệt hiển thị tiêu đề **Đồng bộ sàn thương mại**. Lượt kiểm tra ngày **01/12/2026** đã đạt cả hai điều kiện, xác nhận IPv4 Wi-Fi truy cập được route từ laptop và API mock Shopee trả 2 sản phẩm, 2 đơn. Truy cập bằng điện thoại thật là bước xác nhận LAN cuối cùng.
