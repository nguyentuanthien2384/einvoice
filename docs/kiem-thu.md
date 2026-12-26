# Báo cáo kiểm thử E-Invoice ngày 26/12/2026

**66/66 bài kiểm thử tự động đạt.** Đã build 8 ứng dụng NestJS và web Next.js. Lần kiểm tra bổ sung dùng cấu hình trong `.env` đã xác nhận Stripe Sandbox, Cloudinary và Promtail hoạt động. Gmail từ chối đăng nhập SMTP nên chưa xác nhận được việc gửi thư ra ngoài.

## Kiểm tra với dịch vụ bên ngoài và Promtail

| Dịch vụ              | Kết quả quan sát                                                                                                                                                                                                                                                                                                                                                                                                                            |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Stripe Sandbox       | Thanh toán 5,50 USD bằng thẻ thử qua giao diện Checkout. Stripe trả `livemode=false`, trạng thái `complete` và `paid`. Web chuyển về đúng trang tra cứu. Hóa đơn chuyển sang `paid`, doanh thu tăng đúng 5,50 USD và hệ thống tạo biên lai.                                                                                                                                                                                                 |
| Webhook Stripe       | BFF trả 201 khi Stripe CLI chuyển tiếp sự kiện `checkout.session.completed` có chữ ký. Khóa ký của CLI khác khóa trong `.env`, nên tiến trình BFF thử dùng riêng khóa của CLI. Khi phát lại nội dung sự kiện với chữ ký tạo cục bộ bằng `STRIPE_WEBHOOK_SECRET` trong `.env`, BFF trả 201 và không ghi nhận doanh thu hay tạo biên lai lần hai. Chữ ký sai trả 400. Chưa xác nhận Stripe gửi trực tiếp từ endpoint cấu hình trên Dashboard. |
| Stripe và Cloudinary | Trước khi sửa, Stripe từ chối hóa đơn 0,10 USD, API trả 500 và để lại PDF trên Cloudinary. Sau khi sửa, API trả 400 trước khi tạo Checkout hoặc tải tệp, hóa đơn vẫn là nháp. Hóa đơn 0,50 USD phát hành thành công. Đổi liên kết làm phiên cũ hết hạn, hủy hóa đơn làm phiên mới hết hạn.                                                                                                                                                  |
| Cloudinary           | Tải lên và đọc lại PDF hóa đơn cùng biên lai qua CDN, HTTP 200. Mã QR của cả hai khớp với liên kết tra cứu. Sau khi sửa Media Service, log khi tải lên không còn chứa khóa API, chữ ký phản hồi hoặc URL tệp. Đã xóa 5 PDF của đợt thử, gồm tệp còn dư trước khi sửa, rồi xác minh qua API.                                                                                                                                                 |
| Promtail và Loki     | Hai endpoint `/ready` trả 200. Truy vấn LogQL theo nhãn container thử tìm thấy 100 dòng theo giới hạn truy vấn. Bộ đếm số dòng Promtail loại bỏ bằng 0. Nguồn log là container thử riêng, độc lập với đường gửi trực tiếp của ứng dụng.                                                                                                                                                                                                     |
| Gmail SMTP           | Kết nối STARTTLS tới `smtp.gmail.com:587` thành công. Gmail trả `535 BadCredentials` khi xác thực. Chưa gửi thư ra ngoài. Cần cập nhật `MAIL_PASS` bằng [mật khẩu ứng dụng Google](https://support.google.com/accounts/answer/185833?hl=vi) của tài khoản `MAIL_USER` rồi kiểm tra lại.                                                                                                                                                     |

Đợt kiểm tra dùng dữ liệu tổng hợp và các dịch vụ cơ sở dữ liệu, xác thực, hàng đợi chạy riêng. Cả 5 phiên Stripe đều ở chế độ thử, gồm 4 phiên hết hạn và 1 phiên hoàn tất. Lịch sử thanh toán thử vẫn còn trên Stripe Sandbox. Không phát sinh giao dịch tiền thật.

## Kết quả tự động

| Nhóm          |   Đạt | Nội dung                                                                                                                                             |
| ------------- | ----: | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Invoice       | 33/33 | Giá từ danh mục, VAT, vòng đời hóa đơn, mức tối thiểu của Checkout, xử lý lỗi khi tạo phiên và tải tệp, ghi nhận thanh toán, báo sai sót và đánh giá |
| Media         |   4/4 | URL an toàn, xử lý lỗi phản hồi và luồng tải lên, tránh ghi dữ liệu Cloudinary vào log                                                               |
| Product       | 16/16 | Nghiệp vụ và thao tác PostgreSQL qua Testcontainers                                                                                                  |
| BFF           |   4/4 | Chữ ký Stripe, sự kiện chưa trả tiền, trả ngay và trả chậm                                                                                           |
| Guards        |   2/2 | Thời hạn cache theo JWT và từ chối phiên đã hết hạn                                                                                                  |
| PDF Generator |   1/1 | QR và đường dẫn tra cứu                                                                                                                              |
| E2E HTTP      |   6/6 | Đăng ký, đăng nhập, phân quyền, làm mới token, health, proxy, CRUD, tạo đồng thời, phát hành, tra cứu và phản hồi                                    |

Nx lint chạy thành công trên 22 dự án. Còn 30 cảnh báo `no-explicit-any`. Đã chạy lại build và lint cho Invoice và Media sau khi sửa. Kiểm tra `git diff --check` không phát hiện lỗi khoảng trắng.

## Kiểm tra liên thông trong môi trường cục bộ

| Luồng                   | Kết quả quan sát                                                                                                                                                                                                                                 |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Đăng nhập và phân quyền | Kế toán bị từ chối khi tạo hoặc liệt kê người dùng. Tài khoản quản trị thử tạo được người dùng, xem danh sách và chi tiết. Đăng nhập sai và refresh token sai trả 401.                                                                           |
| Web Next.js             | Trình duyệt đăng ký, đăng nhập, xem tổng quan, tạo sản phẩm, tạo và sửa nháp, phát hành, mở tra cứu, làm mới liên kết, báo sai sót, đánh giá, xử lý sai sót, xem phản hồi và đăng xuất. Hai bảng hóa đơn và đánh giá giữ đúng trang 2.           |
| Phiên web               | Trong thử nghiệm giả lập HTTP, 3 yêu cầu đồng thời dùng chung một lần làm mới phiên. Đăng xuất không bị đảo ngược bởi phản hồi đến muộn.                                                                                                         |
| Số hóa đơn và ngày tạo  | 5 yêu cầu đồng thời nhận 5 mã riêng. Bộ lọc cùng ngày tìm thấy cả 5. Xóa hạn thanh toán của nháp được lưu đúng.                                                                                                                                  |
| Tiền và thuế            | Hai dòng 0,05 USD chịu VAT 10% cho tổng thuế 0,02 USD và tổng tiền 0,12 USD khi làm tròn theo dòng. API từ chối giá âm và VAT trên 100%.                                                                                                         |
| Phát hành               | PDF ghi đúng SENT hoặc OVERDUE. QR giải mã được và trùng URL tra cứu. Hóa đơn đã phát hành không thể gửi lần hai.                                                                                                                                |
| Stripe và dashboard     | Webhook sai chữ ký trả 400. Sự kiện chưa trả tiền, sai tiền tệ, sai số tiền hoặc gửi đến hóa đơn đã hủy không ghi nhận doanh thu. Ba sự kiện trả tiền đồng thời cho cùng hóa đơn chỉ làm doanh thu tăng 264 USD và công nợ giảm 264 USD một lần. |
| Biên lai và email       | Kafka chuyển sự kiện phát hành, báo sai sót và thanh toán đến Mail. Hộp thư SMTP cục bộ nhận đúng một thư biên lai cho 3 webhook trùng. Các tệp đính kèm đã kiểm tra trùng từng byte với PDF do dịch vụ tạo, gồm cả biên lai PAID.               |
| Tra cứu và phản hồi     | Cổng công khai không hiển thị nháp hoặc thông tin người phụ trách. Hóa đơn đã thanh toán hoặc đã hủy không còn trả link thanh toán. Chỉ 1 trong 3 đánh giá đồng thời được lưu.                                                                   |
| Giám sát                | Liveness, readiness và startup trả 200. Prometheus thu được metrics của BFF. Loki và Tempo nhận log và trace của BFF và Invoice. Grafana trả kết quả health thành công.                                                                          |

## Môi trường và giới hạn

- Đã chạy bản build với Node.js 24, pnpm 12, MongoDB 7, PostgreSQL 16, Redis 7, Kafka và Keycloak 25 trong môi trường Docker riêng. Dữ liệu thử không ghi vào cơ sở dữ liệu hiện có. Web và backend chạy trực tiếp trên máy Windows.
- Bộ E2E cục bộ giả lập Stripe Checkout và Cloudinary tại lớp SDK, dùng Stripe SDK để ký và xác minh sự kiện thử, thu thư bằng máy chủ SMTP cục bộ. Các kết quả với dịch vụ bên ngoài được ghi riêng ở đầu báo cáo. Chưa kiểm tra giao diện quản trị cơ sở dữ liệu.
- Chỉ liên kết Stripe mới có lưu mã phiên để đóng khi thay link hoặc hủy hóa đơn. Không cập nhật ngược chứng từ, ngày tạo hoặc phiên thanh toán cũ. Khi triển khai cần cập nhật BFF và Invoice cùng phiên bản vì dữ liệu webhook nội bộ đã bổ sung số tiền và tiền tệ.
- Môi trường kiểm thử đã được dừng sau khi xác minh. Không có thay đổi cơ sở dữ liệu thật hoặc giao dịch thật.

## Chạy lại

Chạy các lệnh sau ở thư mục gốc với Docker đang hoạt động. Bộ test Product tự khởi động PostgreSQL thử.

```powershell
pnpm exec nx run-many -t build --parallel=2 --skip-nx-cache
pnpm exec nx run-many -t test "--projects=product,invoice,media,pdf-generator,bff,guards" --parallel=1 --runInBand --skip-nx-cache
pnpm exec nx run-many -t lint --parallel=2 --skip-nx-cache
```

Để chạy E2E, dùng cấu hình thử riêng theo [README](../README.md). Lệnh `pnpm nx e2e einvoice-e2e` khởi động web và các dịch vụ. Khi đã chạy đủ ứng dụng, có thể chạy riêng bộ Jest bằng `pnpm exec jest -c apps/einvoice-e2e/jest.config.ts --runInBand`. Các lệnh E2E tạo dữ liệu và gọi dịch vụ theo cấu hình hiện hành. Chúng không tự thay Stripe, Cloudinary hay SMTP bằng bản giả lập.
