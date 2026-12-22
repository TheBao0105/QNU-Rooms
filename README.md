# QNU Rooms — Hướng dẫn chạy trên Windows

Hệ thống quản lý và tra cứu phòng học, phòng thực hành tại Trường Đại học Quy Nhơn.

## Chạy từ mã nguồn sau khi clone

Cần JDK 17, Maven 3.9 và MySQL 8. Giữ hai thư mục `backend` và `frontend` cạnh nhau. Trên máy mới, làm theo mục 5.1 để tạo schema trống và tài khoản MySQL. Sau đó, từ thư mục gốc của dự án, chạy khối lệnh sau trong PowerShell.

```powershell
Set-Location backend
mvn clean package
if ($LASTEXITCODE -ne 0) { throw 'Build failed' }
New-Item -ItemType Directory -Force -Path .\dist | Out-Null
Copy-Item .\target\rooms-1.0.0.jar .\dist\qnu-rooms.jar -Force
$env:DB_USER = 'qnu'
$env:DB_URL = 'jdbc:mysql://127.0.0.1:3306/qnu_rooms?connectionTimeZone=Asia/Ho_Chi_Minh&characterEncoding=UTF-8'
$env:PORT = '8098'
$env:DEMO = 'true'
.\CHAY-MYSQL.ps1
```

Nhập mật khẩu MySQL khi được hỏi. Mở [localhost:8098](http://localhost:8098/) và chọn một vai trò mẫu. Mã nguồn có sẵn bộ dữ liệu minh họa cho lần chạy đầu trên schema trống. Chỉ dùng chế độ demo khi thử nghiệm trên máy cá nhân. Để tạo dữ liệu riêng, xem mục 5.2.

Git không lưu JAR, bản sao cơ sở dữ liệu và thông tin xác thực MySQL của máy đã cấu hình. Các hướng dẫn dùng `CHAY-MYSQL.cmd` bên dưới áp dụng cho máy Windows đã có tệp cấu hình cục bộ.

**Muốn mở ngay bản đã chạy thử?** Vào [QNU Rooms trên cổng 8098](http://localhost:8098/). Nếu thấy trang đăng nhập hoặc trang tra cứu, máy chủ đã chạy. Không mở thêm một bản nữa.

| Bạn muốn làm gì? | Bắt đầu ở đâu? |
|---|---|
| Chạy web với MySQL và dữ liệu đã chuyển trên máy này | Mục 1 và 2 |
| Sửa giao diện hoặc Java bằng VS Code | Mục 3 và 4 |
| Dùng máy khác hoặc cấu hình máy chủ MySQL khác | Mục 5 |
| Tắt, mở lại, xử lý lỗi | Mục 6 và 7 |
| Xem 17 chức năng, cách tính điểm, kịch bản bảo vệ | [Tài liệu backend](backend/README.md) |
| Tìm tệp giao diện cần sửa | [Tài liệu frontend](frontend/README.md) |

## 1. Chạy MySQL và web bằng chuột

Trên máy này, QNU Rooms sử dụng **MySQL Server 8.0.46** đã cài bằng MySQL Installer. Windows quản lý dịch vụ `MySQL80`. Chỉ cần dịch vụ đang chạy và Java 17. Tệp `CHAY-MYSQL.cmd` tự lấy mật khẩu ứng dụng từ bản lưu mã hóa của tài khoản Windows. Tệp `CHAY-DEMO.cmd` cũng gọi cùng bản này.

| Thành phần | Giá trị |
|---|---|
| Web | [http://localhost:8098/](http://localhost:8098/) |
| Kết nối MySQL | `127.0.0.1:3306`, schema `qnu_rooms` |
| Dịch vụ Windows | `MySQL80` |
| Thư mục dự án | `Documents\L\QNU-Rooms` |
| Cấu hình kết nối trên máy này | `%LOCALAPPDATA%\QNU-Rooms\mysql80.json` và tệp .sec của tài khoản ứng dụng |
| Bản sao trước khi kết nối MySQL80 | `%LOCALAPPDATA%\QNU-Rooms\before-MySQL80` |
| Bản sao SQL mới | `%LOCALAPPDATA%\QNU-Rooms\backups\mysql80-*.sql` |

1. Nhấn **Windows + E** để mở File Explorer.
2. Nhấn **Ctrl + L**, dán đường dẫn sau rồi nhấn **Enter**.

   ```text
   %USERPROFILE%\OneDrive\Documents\L\QNU-Rooms
   ```

3. Vào thư mục **backend**. Nhấp đúp **CHAY-MYSQL.cmd**. Nếu Windows ẩn phần mở rộng, tên hiển thị có thể là **CHAY-MYSQL**.
4. Giữ cửa sổ lệnh mở. Đợi dòng `Started RoomsApplication` và chờ thêm vài giây ở lần đầu để chương trình tạo dữ liệu mẫu.
5. Mở Chrome hoặc Edge, nhập [http://localhost:8098/](http://localhost:8098/) rồi nhấn **Enter**.
6. Chọn **Quản trị viên** trong phần **Trải nghiệm với dữ liệu mẫu**. Bạn sẽ thấy trang **Tra cứu phòng**. Khi khởi tạo lần đầu, hệ thống có 6 tòa nhà, 36 phòng và 436 thiết bị.

**Chỉ chạy một máy chủ cho cả hai thư mục.** Spring Boot phục vụ giao diện và API trên cùng cổng. Mở trực tiếp `frontend\index.html` sẽ không tạo phiên đăng nhập cho ứng dụng.

Dữ liệu mẫu được chuyển từ cơ sở dữ liệu riêng trước đây sang MySQL80. Các chỉnh sửa sau khi chuyển chỉ lưu vào schema trên cổng 3306. Dòng “Dữ liệu mẫu” chỉ việc bật các vai trò mẫu. Không cần khởi động MySQL cũ trên cổng 33398, XAMPP hay Live Server.

### Xem dữ liệu trong MySQL Workbench

1. Mở **MySQL Workbench**. Chọn **Local instance MySQL80** nếu đã có kết nối tới cổng 3306. Nếu chưa có, bấm **+** bên cạnh **MySQL Connections**, chọn **Standard (TCP/IP)**, nhập Hostname `127.0.0.1`, Port `3306` và Username `root`. Bấm **Test Connection** và nhập mật khẩu bạn đặt khi cài MySQL Server.
2. Mở kết nối. Chọn **Schemas**, nhấn biểu tượng làm mới rồi mở **qnu_rooms → Tables**. Tài khoản web `admin` chỉ dùng trong trang web. Ứng dụng dùng tài khoản MySQL riêng, không lưu mật khẩu root.
3. Mở một tab SQL, dán các câu lệnh sau rồi chọn biểu tượng tia sét để xem dữ liệu.

```sql
USE qnu_rooms;
SELECT VERSION() AS mysql_version, @@port AS mysql_port, DATABASE() AS current_schema;
SHOW TABLES;
SELECT COUNT(*) AS so_phong FROM room;
SELECT COUNT(*) AS so_thiet_bi FROM asset;
SELECT COUNT(*) AS so_lich FROM booking;
SELECT code, name, capacity FROM room ORDER BY code;
```

Tại thời điểm chuyển, schema có 11 bảng, 36 phòng, 436 thiết bị và 223 bản ghi lịch. Các số này thay đổi khi thao tác trên web.

## 2. Đăng nhập và thử một quy trình hoàn chỉnh

Mật khẩu ban đầu của cả năm tài khoản mẫu là **`Qnu@2026`**. Bạn có thể bấm nút theo vai trò hoặc nhập thủ công. Sau khi đổi mật khẩu, hãy nhập mật khẩu mới.

| Vai trò | Tài khoản | Nên thử |
|---|---|---|
| Quản trị viên | `admin` | Toàn bộ hệ thống, tài khoản, nhật ký |
| Cán bộ quản lý | `quanly` | Duyệt phiếu, xếp lịch, quản lý phòng |
| Giảng viên | `giangvien` | Tìm phòng, gửi yêu cầu, đổi lịch |
| Sinh viên | `sinhvien` | Tra cứu phòng, xem lịch, báo hỏng |
| Kỹ thuật viên | `kythuat` | Tiếp nhận, sửa thiết bị, lên lịch bảo trì |

### Thử đăng ký và duyệt phòng

1. Trong cửa sổ trình duyệt thường, đăng nhập **Giảng viên**. Nếu đang dùng tài khoản khác, bấm biểu tượng đăng xuất cạnh tên người dùng trước.
2. Chọn **Tra cứu phòng**, ngày trong tương lai, tiết 7 đến 9 và loại **Phòng thực hành**. Mở **Bộ lọc nâng cao**, nhập 45 người, 45 máy và `SQL Server`. Chọn **Tìm phòng**.
3. Chọn **Chi tiết** ở một phòng phù hợp rồi chọn **Đăng ký phòng**. Nhập tên hoạt động và mã lớp, kiểm tra lại ngày, tiết và bấm **Gửi yêu cầu**.
4. Nhấn **Ctrl + Shift + N** trong Chrome hoặc Edge để mở cửa sổ ẩn danh. Vào cùng địa chỉ [localhost:8098](http://localhost:8098/) và đăng nhập **Cán bộ quản lý**. Hai cửa sổ sẽ có hai phiên đăng nhập riêng.
5. Mở **Đăng ký phòng**, chọn **Chờ duyệt**, tìm đúng phiếu vừa tạo rồi bấm **Chi tiết → Phê duyệt**.
6. Trở lại cửa sổ giảng viên, nhấn **F5**. Phiếu phải chuyển sang **Đã duyệt**. Mở **Lịch sử dụng** để xem phòng và ngày vừa đặt.

Phiếu chờ duyệt chưa giữ chỗ. Máy chủ kiểm tra trùng lịch khi duyệt. Muốn thử xung đột, gửi hai yêu cầu cùng phòng, cùng tiết trước khi duyệt yêu cầu đầu tiên.

## 3. Mở dự án trong VS Code và chạy từ Terminal

1. Mở **VS Code → File → Open Folder** rồi chọn cả thư mục **QNU-Rooms**.
2. Chọn **Terminal → New Terminal**. Chọn **PowerShell** nếu cửa sổ đang dùng loại terminal khác.
3. Dán lệnh sau. Lệnh tìm thư mục Documents của Windows kể cả khi Documents nằm trong OneDrive.

```powershell
$project = Join-Path ([Environment]::GetFolderPath('MyDocuments')) 'L\QNU-Rooms'
Set-Location -LiteralPath (Join-Path $project 'backend')
Get-Location
Test-Path .\pom.xml
Test-Path .\dist\qnu-rooms.jar
java -version
```

Kết quả mong đợi là đường dẫn kết thúc bằng `QNU-Rooms\backend`, hai dòng `True` và Java 17. Nếu thiếu JAR, xem mục 4. Nếu bạn lưu dự án ở nơi khác, sửa giá trị `$project` cho đúng.

**Cách chạy từ Terminal tương đương với nhấp đúp**. Chỉ chạy khi cổng 8098 đang trống và bản demo cũ đã dừng.

```powershell
.\CHAY-MYSQL.cmd
```

Mỗi khi hướng dẫn bên dưới ghi “tại backend”, hãy dùng một cửa sổ PowerShell có đường dẫn kết thúc bằng `QNU-Rooms\backend`. Nếu vừa mở Terminal mới, chạy lại khối lệnh định vị ở trên.

## 4. Sửa mã và chạy bản mới

### Nếu chỉ sửa giao diện

Sửa và lưu tệp trong `frontend`, ví dụ `style.css` hoặc `rooms.js`, rồi nhấn **Ctrl + F5** trên trang web. Khi chạy từ thư mục backend, Spring Boot ưu tiên đọc `..\frontend` trên đĩa. Nếu gửi riêng JAR cho máy khác, hãy đóng gói lại để giao diện mới nằm trong JAR.

### Nếu sửa Java hoặc cấu hình Spring Boot

Cần **JDK 17** có `javac` và **Maven 3.9**. Maven có thể cần Internet để tải thư viện lần đầu. Tại backend, kiểm tra các phiên bản.

```powershell
java -version
javac -version
mvn -v
```

Nếu `javac -version` là 17 nhưng `mvn -v` báo Java 25 hoặc phiên bản khác, chạy hai lệnh sau. Biến `JAVA_HOME` chỉ thay đổi trong cửa sổ PowerShell này.

```powershell
$env:JAVA_HOME = Split-Path -Parent (Split-Path -Parent (Get-Command javac.exe).Source)
mvn -v
```

Kiểm tra dòng `Java version` của Maven đã là 17. Nếu `javac` không phải phiên bản 17, hãy đặt `JAVA_HOME` trỏ đến thư mục gốc của JDK 17 đã cài, không thêm `\bin`.

**Trong lúc lập trình**, dừng web đang dùng cổng 8098. Trong VS Code, mở thư mục QNU-Rooms rồi chọn **Terminal → Run Task → QNU Rooms - MySQL80 (source)**. Hoặc tại backend, dùng lệnh dưới đây. Cả hai cách đều nạp tài khoản kết nối đã lưu. Nút Run Java mặc định sẽ không tự nạp mật khẩu này.

```powershell
.\MYSQL-LOCAL.ps1 -FromSource
```

Mở [localhost:8098](http://localhost:8098/). Sau khi sửa Java, nhấn **Ctrl + C** rồi chạy lại lệnh trên. Chạy từ mã nguồn không tự cập nhật JAR trong `dist`.

**Để lần sau nhấp đúp CHAY-MYSQL.cmd cũng chạy mã mới**, dừng chương trình rồi chạy tại backend.

```powershell
mvn clean package
if ($LASTEXITCODE -ne 0) { throw 'Dong goi that bai. Giu nguyen JAR cu.' }
New-Item -ItemType Directory -Path .\dist -Force | Out-Null
Copy-Item -LiteralPath .\target\rooms-1.0.0.jar -Destination .\dist\qnu-rooms.jar -Force
.\CHAY-MYSQL.cmd
```

Chỉ thay JAR sau khi Maven báo `BUILD SUCCESS`. Lệnh `mvn clean package` đã chạy kiểm thử. Nếu chỉ muốn kiểm thử, dùng `mvn test`. Các bài kiểm thử dùng H2 trong bộ nhớ riêng.

## 5. Cấu hình trên máy khác hoặc máy chủ MySQL khác

**Trên máy đã cài MySQL80, bỏ qua mục 5.** Các tệp .sec được Windows mã hóa cho tài khoản hiện tại. Không chia sẻ tệp này. Sao chép mã nguồn không tự chuyển dữ liệu MySQL sang máy khác.

Muốn mang nguyên dữ liệu sang máy khác, xuất SQL theo mục 6, tạo schema trống theo mục 5.1, rồi dùng MySQL Workbench nhập tệp SQL vào đúng schema trước khi chạy web. Chỉ nhập vào schema trống. Đặt `$env:DEMO = 'true'` trong mục 5.2 để phục hồi các nút đăng nhập mẫu. Khi đã có tài khoản, mật khẩu là mật khẩu từ bản sao lưu.

### 5.1. Chuẩn bị một lần

1. Khởi động MySQL Server 8. Dùng MySQL Workbench hoặc MySQL Client kết nối đến máy chủ bằng tài khoản có quyền tạo cơ sở dữ liệu và tài khoản.
2. Trong cửa sổ truy vấn SQL, thay `THAY_MAT_KHAU_MYSQL` bằng mật khẩu riêng. Chỉ chạy đoạn này khi chưa có cơ sở dữ liệu và tài khoản tương ứng. Nếu có sẵn, dùng thông tin đang có.

```sql
CREATE DATABASE qnu_rooms CHARACTER SET utf8mb4;
CREATE USER 'qnu'@'127.0.0.1' IDENTIFIED BY 'THAY_MAT_KHAU_MYSQL';
GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES
  ON qnu_rooms.* TO 'qnu'@'127.0.0.1';
```

Spring Boot tự tạo các bảng khi kết nối thành công. Không cần nhập tệp SQL chứa bảng.

### 5.2. Khởi động trong PowerShell tại backend

Dùng cửa sổ PowerShell mới. Nếu có bản khác dùng cổng 8096, đổi `$env:PORT` sang `8099` trước khi chạy lệnh đặt `PUBLIC_URL`. Sửa `3306` nếu MySQL của bạn dùng cổng khác.

```powershell
$env:DB_USER = 'qnu'
$env:DB_URL = 'jdbc:mysql://127.0.0.1:3306/qnu_rooms?connectionTimeZone=Asia/Ho_Chi_Minh&characterEncoding=UTF-8'
$env:DEMO = 'false'
$env:PORT = '8096'
$env:PUBLIC_URL = "http://localhost:$($env:PORT)"
.\CHAY-MYSQL.ps1
```

- **Lần hỏi đầu** nhập mật khẩu của tài khoản MySQL `qnu` vừa tạo. Nhấn Enter.
- **Lần hỏi tiếp theo** nhập mật khẩu khởi tạo tài khoản web `admin` khi cơ sở dữ liệu chưa có người dùng. Mật khẩu từ 8 ký tự đến 72 byte. Nếu đã có người dùng, nhấn Enter để bỏ qua. Bước này không đặt lại mật khẩu cũ.
- Chờ `Started RoomsApplication`. Mở [localhost:8096](http://localhost:8096/) hoặc [localhost:8099](http://localhost:8099/) theo cổng đã chọn. Đăng nhập `admin` bằng mật khẩu web.
- Với cơ sở dữ liệu mới và `DEMO=false`, hãy tạo lần lượt tài khoản, tòa nhà, tầng, phòng, thiết bị, học kỳ và lịch. Có thể tải mẫu tại **Nhập xuất Excel**.

Muốn tạo dữ liệu mẫu trên MySQL, dùng một cơ sở dữ liệu thử nghiệm **trống, riêng biệt**, cấp quyền cho tài khoản kết nối và đặt `$env:DEMO = 'true'` trước lần khởi động đầu. Tắt DEMO về sau không xóa các tài khoản mẫu. Không ghi mật khẩu cá nhân vào README hoặc mã nguồn.

## 6. Dừng và mở lại

- **Tự mở bằng CMD hoặc Terminal**. Chọn cửa sổ đang chạy Spring Boot, nhấn **Ctrl + C**. Nếu được hỏi `Terminate batch job (Y/N)?`, nhập `Y` rồi Enter.
- **Đã có bản chạy nền**. Nếu [localhost:8098](http://localhost:8098/) mở được, dùng ngay bản này. Đóng tab trình duyệt không dừng máy chủ. Nếu bản do Codex mở không có cửa sổ lệnh, bạn có thể yêu cầu “Dừng riêng bản QNU Rooms ở cổng 8098”. Tránh tắt tất cả tiến trình Java vì máy có thể đang chạy các dự án khác.
- **Lần dùng tiếp theo**. Trên máy này mở `backend\CHAY-MYSQL.cmd`. Tắt web không dừng tiến trình MySQL riêng. Lần chạy sau, tệp lệnh dùng lại máy chủ nếu nó đang hoạt động.
- **Sao lưu SQL**. Mở PowerShell trong backend và chạy lệnh sau.

```powershell
.\MYSQL-LOCAL.ps1 -BackupOnly
```

Tệp SQL mới có dấu thời gian nằm trong `%LOCALAPPDATA%\QNU-Rooms\backups`. Có thể dán đường dẫn này vào thanh địa chỉ của File Explorer. Bản sao có cả dữ liệu tài khoản, mật khẩu đã băm và nhật ký. Không đưa tệp này vào Git hoặc chia sẻ công khai.

## 7. Khắc phục lỗi thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Không có lệnh `java` hoặc `javac` | Cài JDK 17, thêm thư mục `bin` vào PATH và mở lại Terminal. |
| Không có lệnh `mvn` | Kiểm tra Maven trong PATH. Bản demo đã có JAR vẫn chạy được bằng Java. |
| Không tìm thấy `pom.xml` hoặc `CHAY-MYSQL.cmd` | Chạy lệnh định vị trong mục 3 để vào đúng thư mục backend. |
| `Port 8098 was already in use` | Mở địa chỉ 8098 để kiểm tra bản đang chạy. Không khởi động thêm nếu đó là QNU Rooms. |
| MySQL80 chưa chạy | Nhấn Windows + R, gõ `services.msc`, chọn MySQL80 → Start. Kiểm tra cổng 3306. |
| Không khớp máy chủ hoặc không đọc được .sec | Dùng đúng tài khoản Windows đã kết nối. Nếu đã cài lại máy chủ hoặc chuyển máy, thực hiện mục 5. |
| `Connection refused` khi mở web | Kiểm tra máy chủ đã chạy xong, còn mở và đúng cổng. Xem dòng `Tomcat started on port`. |
| MySQL báo `Communications link failure` | Kiểm tra MySQL Server, địa chỉ và cổng trong DB_URL. |
| MySQL báo `Access denied` | Kiểm tra DB_USER, mật khẩu MySQL và quyền truy cập từ 127.0.0.1. |
| PowerShell chặn tệp PS1 | Dùng cách chạy JAR bằng biến môi trường trong [README backend](backend/README.md) hoặc dùng bản demo CMD. |
| Đăng nhập nhầm tài khoản hoặc bị thoát khi đổi cổng | Dùng cửa sổ ẩn danh riêng cho bản thứ hai. Hai cổng trên localhost có thể dùng chung cookie phiên. |
| Sửa Java nhưng web vẫn như cũ | Kiểm tra đúng cổng, dừng bản cũ và cập nhật JAR trong `dist` theo mục 4. |

Để kiểm tra máy chủ demo mà không đăng nhập, mở một Terminal PowerShell khác và chạy lệnh sau.

```powershell
Invoke-RestMethod 'http://localhost:8098/api/session' | Select-Object base, demo
```

Thuộc tính `demo` cho biết có bật chế độ dữ liệu mẫu. Để xác minh kết nối MySQL, tìm dòng `com.mysql.cj.jdbc.ConnectionImpl` trong nhật ký Spring Boot. Nếu kết quả có `http://localhost:8098` và `True`, máy chủ demo đã phản hồi. Mở trình duyệt và thử đăng nhập để kiểm tra thêm dữ liệu.
