# QNU Rooms

**Lần đầu chạy dự án?** Xem [hướng dẫn từng bước trên Windows và VS Code](../README.md). Để mở bản demo, nhấp đúp `CHAY-MYSQL.cmd` rồi truy cập [localhost:8098](http://localhost:8098/). Nếu trang đang mở được thì dùng ngay phiên đang chạy.

**Đề tài cá nhân** — Xây dựng hệ thống Web quản lý và tra cứu phòng học, phòng thực hành tại Trường Đại học Quy Nhơn.

Mục tiêu là tìm phòng đủ chỗ và thiết bị theo lịch, xử lý yêu cầu đặt phòng và giảm nguy cơ xếp lịch trùng. Dữ liệu khởi tạo, tên người dùng, lịch, hình vẽ và vị trí đều dùng để trình diễn. Đây là phần mềm thử nghiệm độc lập, chưa kết nối cổng đào tạo QNU.

## Chạy nhanh trên Windows

1. Dùng Java 17. Mở **CHAY-MYSQL.cmd** trong thư mục này. Không cần cài Node.js.
2. Chờ dòng **Started RoomsApplication** và mở [http://localhost:8098/](http://localhost:8098/).
3. Chọn một nút đăng nhập mẫu. Dùng hai cửa sổ trình duyệt thường và ẩn danh để thử giảng viên và cán bộ cùng lúc. Dùng Ctrl+C để dừng.

Bản này chạy `dist\qnu-rooms.jar` với dịch vụ MySQL80 của Windows tại `127.0.0.1:3306/qnu_rooms`. Nhãn demo biểu thị dữ liệu mẫu. H2 chỉ dùng trong các kiểm thử tự động. `CHAY-DEMO.cmd` gọi cùng bản MySQL. Mở MySQL Workbench → Local instance MySQL80 → Schemas → qnu_rooms để xem 11 bảng. Xem [hướng dẫn chính](../README.md) để khởi động, sao lưu và phục hồi dữ liệu.

| Tên đăng nhập mẫu | Vai trò | Có thể thử |
|---|---|---|
| admin | Quản trị viên | Tất cả phân hệ, tài khoản, nhật ký |
| quanly | Cán bộ quản lý | Phê duyệt, xếp lịch, danh mục, báo cáo |
| giangvien | Giảng viên | Tra cứu, yêu cầu, đổi phòng, nhận và trả phòng |
| sinhvien | Sinh viên | Xem lịch, sơ đồ và báo sự cố |
| kythuat | Kỹ thuật viên | Thiết bị, bảo trì và sửa chữa |

Mật khẩu chung **Qnu@2026** chỉ dành cho dữ liệu mẫu. Mật khẩu được lưu dạng BCrypt. Nút đăng nhập mẫu chỉ hoạt động khi mật khẩu chưa đổi. Không đưa dữ liệu thật vào môi trường demo.

## Cấu hình MySQL thủ công cho máy khác

Trên máy đã chuyển dữ liệu, dùng `CHAY-MYSQL.cmd` ở mục trên. Hướng dẫn dưới đây áp dụng khi cấu hình máy chủ khác. Tạo một schema dành riêng cho hệ thống. Trong MySQL, dùng tài khoản có quyền thiết lập cơ sở dữ liệu và thay chuỗi mật khẩu bên dưới trước khi chạy.

```sql
CREATE DATABASE qnu_rooms CHARACTER SET utf8mb4;
CREATE USER 'qnu'@'127.0.0.1' IDENTIFIED BY 'THAY_BANG_MAT_KHAU_RIENG';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
  ON qnu_rooms.* TO 'qnu'@'127.0.0.1';
```

Chạy các lệnh sau trong PowerShell từ thư mục backend. Kịch bản sẽ hỏi mật khẩu MySQL và mật khẩu khởi tạo tài khoản admin nếu cần. Khi chưa có người dùng, ứng dụng yêu cầu mật khẩu admin tối thiểu 8 ký tự, tối đa 72 byte.

```powershell
$env:DB_USER = 'qnu'
$env:DB_URL = 'jdbc:mysql://127.0.0.1:3306/qnu_rooms?connectionTimeZone=Asia/Ho_Chi_Minh&characterEncoding=UTF-8'
$env:DEMO = 'false'
$env:PORT = '8096'
.\CHAY-MYSQL.ps1
```

Mở [http://localhost:8096/](http://localhost:8096/). Đăng nhập bằng admin. Tạo tài khoản, tòa nhà, tầng, phòng, thiết bị rồi thêm học kỳ và lịch. Tài khoản có thể được quản trị viên đặt lại mật khẩu. Môi trường MySQL mặc định không tự thêm phòng giả.

Để thử năm vai trò trên MySQL, dùng schema thử nghiệm trống và đặt biến DEMO thành true trước lần chạy đầu. Tắt DEMO chỉ ẩn các nút dùng thử, các tài khoản đã tạo vẫn tồn tại. Không dùng lại schema đã tạo dữ liệu mẫu để triển khai thật.

Nếu không dùng PowerShell, đặt DB_URL, DB_USER, DB_PASSWORD, ADMIN_PASSWORD, PORT và DEMO qua biến môi trường hoặc cấu hình IDE. Chạy `java -jar dist/qnu-rooms.jar`. Địa chỉ lắng nghe mặc định là 127.0.0.1. Cấu hình ở src/main/resources/application.properties. Không lưu mật khẩu vào Git.

## Sửa mã và đóng gói lại

Giữ hai thư mục backend và frontend cạnh nhau. Dùng JDK 17 và Maven 3.9. Thư mục [frontend](../frontend/README.md) chứa HTML, CSS, Bootstrap và JavaScript. Spring Boot phục vụ giao diện cùng nguồn với API. Không mở index.html bằng file://.

```powershell
mvn clean package
if ($LASTEXITCODE -ne 0) { throw 'Dong goi that bai. Giu nguyen JAR cu.' }
New-Item -ItemType Directory -Path .\dist -Force | Out-Null
Copy-Item -LiteralPath .\target\rooms-1.0.0.jar -Destination .\dist\qnu-rooms.jar -Force
```

Dừng web trước khi thay thế tệp JAR. Dùng `.\CHAY-MYSQL.cmd` để chạy bản mới. Để chạy trực tiếp từ mã nguồn trên máy đã chuyển dữ liệu, mở PowerShell tại backend và dùng lệnh sau.

```powershell
.\MYSQL-LOCAL.ps1 -FromSource
```

Xem thêm [cách chọn JDK 17 và khắc phục lỗi](../README.md).

## 17 nhóm chức năng và vị trí mã nguồn

| # | Chức năng | Tệp xử lý chính |
|---|---|---|
| 1 | Đăng nhập, hồ sơ, tài khoản và 5 vai trò | RoomsApplication.java, Catalog.java, core.js |
| 2 | Tòa nhà, tọa độ và tầng | Catalog.java, management.js |
| 3 | Phòng học, sức chứa, tiện nghi, tình trạng | Catalog.java, management.js |
| 4 | Phòng thực hành, sơ đồ máy và số máy tốt | rooms.js, Planning.java |
| 5 | Thiết bị, điều chuyển, cấu hình, bảo hành và phần mềm | Catalog.java, management.js |
| 6 | Tra cứu theo thời gian, vị trí, sĩ số và yêu cầu | Planning.java, rooms.js |
| 7 | Thời khóa biểu, học kỳ, tuần, lớp, giảng viên, lịch lặp | Api.java, scheduling.js |
| 8 | Đăng ký, duyệt, từ chối, đổi, hủy, nhận, trả | Planning.java, scheduling.js |
| 9 | Kiểm tra trùng phòng, giảng viên và lớp | Planning.java, Store.java |
| 10 | Lọc ràng buộc và chấm điểm đa tiêu chí | Planning.java, rooms.js |
| 11 | Sơ đồ tương tác trường và từng tầng | rooms.js, style.css |
| 12 | Sự cố, phân công, sửa chữa, chi phí, bảo trì | Catalog.java, management.js |
| 13 | Tạo, tải QR bằng ZXing và mở phòng theo liên kết | Api.java, rooms.js |
| 14 | Thông báo trong ứng dụng và đánh dấu đã đọc | Store.java, management.js |
| 15 | Thống kê tuần, tòa, phòng, bản đồ nhiệt | reports.js |
| 16 | Nhập và xuất XLSX bằng Apache POI | Excel.java, reports.js |
| 17 | Nhật ký đăng nhập và thao tác nghiệp vụ | Store.java, management.js |

Mã Java ở src/main/java/vn/qnu/rooms. Domain.java định nghĩa các thực thể JPA và repository Spring Data. Seed.java tạo dữ liệu mẫu. Hệ thống dùng ID để tham chiếu giữa các bảng và kiểm tra quan hệ ở lớp nghiệp vụ. Các đối tượng đã có lịch sử được khóa, ngừng hoạt động hoặc hủy thay vì xóa dữ liệu.

## Kịch bản bảo vệ

1. **Tra cứu**. Đăng nhập giangvien, chọn ngày tương lai, tiết 7–9. Mở bộ lọc nâng cao, nhập 45 người, 45 máy và SQL Server. Đánh dấu chỉ hiện phòng phù hợp. Bấm số điểm để xem thành phần.
2. **Đăng ký**. Mở một phòng còn trống, chọn đăng ký, đặt tên hoạt động, nhập lớp rồi gửi. Cán bộ quanly tải lại trang, mở Đăng ký phòng, lọc chờ duyệt và bấm Chi tiết.
3. **Xung đột**. Thử gửi hai yêu cầu cùng khung giờ trước khi duyệt. Sau khi yêu cầu đầu được duyệt, yêu cầu thứ hai không thể duyệt trùng. Có thể từ chối với lý do. Thử đổi sang phòng khác, kiểm tra lịch cũ chỉ đổi sau khi chấp thuận.
4. **Sự cố**. Từ chi tiết A1.102, chọn một máy đang hoạt động. Dùng sinhvien báo sự cố, kythuat tiếp nhận và tự phân công. Xác minh số máy khả dụng giảm một. Bắt đầu sửa, ghi chi phí và hoàn tất. Kiểm tra số máy và dùng người báo xác nhận kết quả.
5. **Báo cáo**. Xem thống kê tuần, nhật ký, tải mẫu Excel. Nhập thử hai dòng lịch trùng nhau để kiểm tra giao dịch được hoàn tác.

## Quy tắc nghiệp vụ

- Ngày theo múi giờ Việt Nam, 12 tiết/ngày. Tiết đầu và cuối đều được tính. Lịch 3–5 giao lịch 5–7 nhưng không giao lịch 6–8.
- Lịch chờ chưa giữ chỗ. Khi duyệt, máy chủ kiểm tra lại phòng, lớp, giảng viên, số người, thiết bị và phần mềm. Giảng viên dùng tên đăng nhập làm mã. Cán bộ cần dùng cùng mã khi nhập hoặc xếp lịch. Người tạo phiếu không tự duyệt phiếu đó. Cán bộ được xếp lịch trực tiếp.
- Lệnh ghi lịch, thay đổi vật tư và nhập Excel dùng cùng khóa ghi trên một hàng WriteGate trong giao dịch READ COMMITTED. Cách này đơn giản để kiểm chứng tính nhất quán nhưng giới hạn số thao tác ghi đồng thời khi mở rộng quy mô.
- Lọc phòng không thỏa điều kiện trước khi xếp hạng. Phần mềm phải cùng có trên từng máy hoạt động. Chuỗi tiêu chí cách nhau bởi dấu phẩy, đối chiếu tên chính xác không phân biệt hoa thường. Không khai báo thiết bị có thể hỏng trong cả tiện nghi cố định và danh sách thiết bị.
- Điểm tối đa 100. Sức chứa 35 nhân tỷ lệ sĩ số/sức chứa. Tiện nghi có 5 điểm mỗi loại, tối đa 25. Tòa ưu tiên 20. Tỷ lệ thiết bị hoạt động tối đa 10. Số tiết còn lại trong ngày chia 12 rồi nhân 10. Các tiêu chí làm tròn riêng. Nếu không đặt sĩ số hoặc tòa ưu tiên thì tiêu chí tương ứng đạt điểm tối đa. Đây là trọng số đề xuất, chưa được hiệu chỉnh bằng khảo sát.
- Phòng đang ngừng hoạt động bị loại khỏi thống kê khả dụng. Mỗi phòng đang mở có tối đa 84 tiết/tuần, trừ các tiết bảo trì. Thống kê dùng lịch đã xác nhận và trạng thái phòng hiện tại, không đo hiện diện thực tế. Nhận phòng được xác nhận theo ngày.
- Nhập Excel chỉ tạo mới theo mẫu .xlsx, tối đa 1.000 dòng và 4 MB. Sai một dòng sẽ hoàn tác cả tệp. Tệp tổng hợp Excel tính trên toàn bộ dữ liệu, còn biểu đồ lọc theo tuần. Tệp tài khoản không xuất mật khẩu hoặc mã băm.
- QR chứa PUBLIC_URL và đường dẫn #room/{id}. Mặc định localhost chỉ mở trên cùng máy. Để quét từ điện thoại, cần URL máy chủ truy cập được, HTTPS, cấu hình địa chỉ lắng nghe BIND_ADDRESS phù hợp và PUBLIC_URL trỏ tới máy chủ (không có dấu / cuối). Người dùng vẫn phải đăng nhập.
- Thông báo nội bộ cập nhật khi tải dữ liệu và kiểm tra định kỳ 45 giây khi trang đang hiển thị. Hình ảnh nhập bằng URL. Sơ đồ tầng dựa trên thứ tự phòng, sơ đồ máy theo mã thiết bị.

## Kiểm thử và giới hạn

Chạy `mvn test` để chạy 7 kiểm thử JUnit gồm biên tiết, phần mềm trên máy khả dụng, khoảng thời gian không hợp lệ, quyền sinh viên, duyệt đồng thời, đổi lịch bị từ chối và sao chép lịch lặp. Kiểm thử tự động dùng H2 trong bộ nhớ, độc lập với MySQL.

Chưa tích hợp đăng nhập, lịch và dữ liệu thật của trường. Thông báo qua email, tải ảnh trực tiếp và cảm biến hiện diện nằm ngoài bản này. API /api/view trả dữ liệu tổng hợp và giao diện giới hạn 200 thông báo, 1.000 dòng nhật ký gần nhất. Trước khi triển khai toàn trường cần xác nhận quyền, sơ đồ, lịch tiết, nguồn dữ liệu, thay cơ chế tự cập nhật schema bằng migration có phiên bản, phân trang, sao lưu, kiểm thử tải và rà soát bảo mật.
