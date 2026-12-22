# QNU Rooms · Giao diện

**[Hướng dẫn mở web trên Windows và chạy trong VS Code](../README.md)**. Khi máy chủ demo đã chạy, vào [localhost:8098](http://localhost:8098/). Sau khi lưu thay đổi HTML, CSS hoặc JavaScript, nhấn **Ctrl + F5** để tải lại giao diện.

Ứng dụng dùng HTML, CSS, Bootstrap 5 và JavaScript thuần. Font Be Vietnam Pro, Bootstrap và Bootstrap Icons được lưu tại vendor cùng tệp giấy phép. Hình minh họa khuôn viên được dựng bằng SVG. Các tòa nhà trên hình không biểu diễn vị trí thật.

Chạy máy chủ trong thư mục [backend](../backend/README.md). Không cần Node.js hay mở riêng index.html. Spring Boot phục vụ giao diện cùng địa chỉ với API để dùng phiên đăng nhập và mã CSRF. Khi chạy từ backend, máy chủ ưu tiên nội dung ../frontend trên đĩa. Maven cũng sao chép thư mục này vào JAR lúc đóng gói.

| Tệp | Nội dung |
|---|---|
| index.html | Trang gốc, nạp thư viện và mã giao diện |
| core.js | Phiên đăng nhập, menu theo quyền, hộp thoại, gửi yêu cầu API |
| rooms.js | Tra cứu, điểm gợi ý, phòng, sơ đồ, QR |
| scheduling.js | Đăng ký, duyệt, đổi, hủy, nhận và trả phòng, lịch tuần, học kỳ |
| management.js | Quản lý danh mục, sự cố, tài khoản, nhật ký và thông báo |
| reports.js | Thống kê, bản đồ nhiệt và Excel |
| style.css | Bố cục máy tính và di động |

Trạng thái “Còn trống” dựa trên lịch và tình trạng phòng. Kết quả gợi ý phản ánh thời điểm truy vấn. Máy chủ kiểm tra điều kiện một lần nữa khi tạo và khi duyệt lịch. Các nút đăng nhập nhanh chỉ hiện khi máy chủ trả về chế độ dữ liệu mẫu.
