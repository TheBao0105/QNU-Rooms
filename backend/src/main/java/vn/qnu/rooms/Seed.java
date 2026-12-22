package vn.qnu.rooms;

import static vn.qnu.rooms.Store.*;

import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

@Component
public class Seed implements CommandLineRunner {

  final Store s;

  @Value("${app.admin-password}")
  String password;

  Seed(Store s) {
    this.s = s;
  }

  Account user(String username, String role, String name) {
    Account a = new Account();
    a.name = name;
    a.username = username;
    a.role = role;
    s.password(a, s.demo() ? "Qnu@2026" : password);
    s.db().persist(a);
    return a;
  }

  @Override
  @Transactional
  public void run(String... args) {
    if (s.db().find(WriteGate.class, 1L) == null) s.db().persist(new WriteGate());
    if (s.demo() && s.all(Semester.class).isEmpty()) {
      var monday = LocalDate.now().with(java.time.DayOfWeek.MONDAY).minusWeeks(8);
      var year = monday.getYear() - (monday.getMonthValue() < 8 ? 1 : 0);
      for (int i = 0; i < 2; i++) {
        Semester term = new Semester();
        term.academicYear = year + "–" + (year + 1);
        term.label = "Học kỳ " + (i + 1);
        term.firstMonday = monday.plusWeeks(20 * i);
        term.weeks = 20;
        s.db().persist(term);
      }
    }
    if (s.users().count() > 0) return;
    require(
      s.demo() || password.length() >= 8,
      "Hãy cấu hình ADMIN_PASSWORD tối thiểu 8 ký tự để tạo tài khoản admin"
    );
    user("admin", "ADMIN", "Nguyễn Minh Anh");
    if (!s.demo()) return;
    var manager = user("quanly", "MANAGER", "Phạm Quốc Bảo");
    var teacher = user("giangvien", "LECTURER", "Trần Thanh Hà");
    var student = user("sinhvien", "STUDENT", "Lê Ngọc Hân");
    user("kythuat", "TECH", "Võ Minh Khoa");
    String[] codes = { "A1", "A2", "A6", "B1", "B2", "C1" };
    int[][] xy = {
      { 19, 26 },
      { 48, 24 },
      { 80, 28 },
      { 16, 70 },
      { 46, 76 },
      { 80, 69 },
    };
    var rooms = new ArrayList<Room>();
    for (int i = 0; i < codes.length; i++) {
      Building b = new Building();
      b.code = codes[i];
      b.name = (i == 2 ? "Khu thực hành " : "Giảng đường ") + b.code;
      b.location = i < 3 ? "Phía Bắc sân trung tâm" : "Phía Nam sân trung tâm";
      b.x = xy[i][0];
      b.y = xy[i][1];
      s.db().persist(b);
      for (int j = 1; j <= 2; j++) {
        FloorPlan f = new FloorPlan();
        f.levelNo = j;
        f.buildingId = b.id;
        f.label = "Tầng " + j;
        s.db().persist(f);
        for (int k = 1; k <= 3; k++) {
          boolean lab = i == 2 || (k == 2 && i == 0);
          Room r = new Room();
          r.floorId = f.id;
          r.code = b.code + "." + j + "0" + k;
          r.type = lab ? "LAB" : k == 3 && j == 1 ? "HALL" : "CLASS";
          r.name = lab
            ? "Phòng thực hành máy tính"
            : r.type.equals("HALL")
              ? "Hội trường"
              : "Phòng học lý thuyết";
          r.capacity = lab ? 40 + 5 * k : r.type.equals("HALL") ? 150 : k == 1 ? 60 : 80;
          r.area = r.capacity + 22;
          r.department = lab ? "Khoa Công nghệ thông tin" : "Phòng Đào tạo";
          r.positionNo = k;
          r.amenities = k == 2 ? "Điều hòa, Bảng trắng" : "Điều hòa, Bảng trắng, Micro";
          r.state = i == 4 && j == 1 && k == 3 ? "REPAIR" : "OPEN";
          s.db().persist(r);
          rooms.add(r);
          for (int m = 0; m <= (lab ? r.capacity : 0); m++) {
            Asset a = new Asset();
            a.roomId = r.id;
            a.code = r.code + (m == 0 ? "-MC" : "-PC" + String.format("%02d", m));
            a.kind = m == 0 ? "Máy chiếu" : "Máy tính";
            a.model = m == 0 ? "Epson EB" : "Dell OptiPlex";
            a.specs = m == 0 ? "Full HD" : "Core i5 · 16 GB · Windows 11";
            a.software = m == 0 ? "" : k == 1 ? "Python, JDK" : "SQL Server, Python, JDK, Visual Studio";
            a.state = m > 0 && m % 24 == 0 ? "BROKEN" : "GOOD";
            s.db().persist(a);
          }
        }
      }
    }
    for (int day = -6; day <= 12; day++) for (int i = 0; i < rooms.size(); i++) {
      if ((i + day) % 3 != 0 || !rooms.get(i).state.equals("OPEN")) continue;
      Booking b = new Booking();
      b.ownerId = manager.id;
      b.roomId = rooms.get(i).id;
      b.studyDate = LocalDate.now().plusDays(day);
      b.title = new String[] {
        "Cơ sở dữ liệu",
        "Lập trình Java",
        "Toán cao cấp",
        "Tiếng Anh",
        "Mạng máy tính",
      }[i % 5];
      b.teacher = "gv" + (100 + i);
      b.classCode = "K48-" + i;
      b.startSlot = 1 + 3 * Math.floorMod(i + day, 4);
      b.endSlot = b.startSlot + 2;
      b.size = 35;
      b.purpose = "STUDY";
      b.state = "APPROVED";
      s.db().persist(b);
    }
    Booking p = new Booking();
    p.ownerId = teacher.id;
    p.roomId = rooms.get(1).id;
    p.title = "Thực hành thiết kế web";
    p.teacher = teacher.username;
    p.classCode = "CNTT-K48";
    p.size = 36;
    p.pcs = 36;
    p.startSlot = 7;
    p.endSlot = 9;
    p.studyDate = LocalDate.now().plusDays(1);
    p.purpose = "EXTRA";
    p.state = "PENDING";
    s.db().persist(p);
    Ticket t = new Ticket();
    t.ownerId = student.id;
    t.roomId = rooms.get(0).id;
    t.priority = "Cao";
    t.state = "NEW";
    t.title = "Máy chiếu nhấp nháy";
    t.detail = "Kiểm tra cáp tín hiệu bàn giảng viên";
    t.assetId = 1L;
    s.db().persist(t);
    s.broadcast("MANAGER", "Có yêu cầu đặt phòng A1.102 chờ duyệt", "bookings");
    s.broadcast("TECH", "Máy chiếu A1.101 cần kiểm tra", "tickets");
    s.audit("system", "Khởi tạo", "Dữ liệu minh họa của hệ thống");
  }
}
