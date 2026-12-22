package vn.qnu.rooms;

import static vn.qnu.rooms.Store.*;

import java.io.*;
import java.time.*;
import java.util.*;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class Excel {

  final Store s;
  final Catalog c;
  final Planning plan;

  Excel(Store s, Catalog c, Planning plan) {
    this.s = s;
    this.c = c;
    this.plan = plan;
  }

  static final Map<String, String> columns = Map.of(
    "rooms",
    "Mã phòng|Tên phòng|Tòa|Tầng|Loại|Sức chứa|Diện tích|Tiện nghi|Đơn vị|Trạng thái|Vị trí",
    "assets",
    "Mã thiết bị|Mã phòng|Loại|Mẫu|Cấu hình|Phần mềm|Trạng thái",
    "users",
    "Tên đăng nhập|Họ tên|Vai trò|Email|Mật khẩu khởi tạo",
    "schedule",
    "Mã phòng|Ngày (yyyy-MM-dd)|Từ tiết|Đến tiết|Hoạt động|Mã GV|Lớp|Sĩ số|Máy|Phần mềm|Tiện nghi|Loại lịch",
    "report",
    "Phòng|Số chỗ|Số thiết bị|Máy tốt|Tiết có lịch|Sự cố|Chi phí sửa chữa"
  );

  void permission(String type) {
    require(columns.containsKey(type), "Sai loại tệp");
    Account me = s.me();
    if (type.equals("users")) allow(me);
    else if (type.equals("assets")) allow(me, "MANAGER", "TECH");
    else allow(me, "MANAGER");
  }

  void row(Sheet sh, Object... cells) {
    var row = sh.createRow(sh.getPhysicalNumberOfRows());
    for (int i = 0; i < cells.length; i++) {
      var cell = row.createCell(i);
      if (cells[i] instanceof Number n) cell.setCellValue(n.doubleValue());
      else cell.setCellValue(Objects.toString(cells[i], ""));
    }
  }

  public byte[] export(String type, boolean template) throws IOException {
    permission(type);
    try (var wb = new XSSFWorkbook(); var out = new ByteArrayOutputStream()) {
      var sh = wb.createSheet(type);
      row(sh, (Object[]) columns.get(type).split("[|]"));
      sh.createFreezePane(0, 1);
      sh.setDefaultColumnWidth(23);
      var style = wb.createCellStyle();
      style.setFillForegroundColor(IndexedColors.DARK_BLUE.getIndex());
      style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
      var font = wb.createFont();
      font.setBold(true);
      font.setColor(IndexedColors.WHITE.getIndex());
      style.setFont(font);
      sh.getRow(0).forEach(cell -> cell.setCellStyle(style));
      if (!template) switch (type) {
        case "rooms" -> {
          for (Room r : s.all(Room.class)) {
            var f = s.get(FloorPlan.class, r.floorId);
            row(
              sh,
              r.code,
              r.name,
              s.get(Building.class, f.buildingId).code,
              f.levelNo,
              r.type,
              r.capacity,
              r.area,
              r.amenities,
              r.department,
              r.state,
              r.positionNo
            );
          }
        }
        case "assets" -> {
          for (Asset a : s.all(Asset.class))
            row(sh, a.code, s.get(Room.class, a.roomId).code, a.kind, a.model, a.specs, a.software, a.state);
        }
        case "users" -> {
          for (Account u : s.users().findAll()) row(sh, u.username, u.name, u.role, u.email, "");
        }
        case "schedule" -> {
          for (Booking b : s.all(Booking.class))
            if (Planning.ACTIVE.contains(b.state)) row(
              sh,
              s.get(Room.class, b.roomId).code,
              b.studyDate,
              b.startSlot,
              b.endSlot,
              b.title,
              b.teacher,
              b.classCode,
              b.size,
              b.pcs,
              b.software,
              b.needs,
              b.purpose
            );
        }
        case "report" -> {
          var tickets = s.all(Ticket.class);
          var bookings = s.all(Booking.class);
          var assets = s.all(Asset.class);
          for (Room r : s.all(Room.class)) {
            var items = assets
              .stream()
              .filter(x -> x.roomId.equals(r.id))
              .toList();
            var issues = tickets
              .stream()
              .filter(x -> x.roomId.equals(r.id))
              .toList();
            row(
              sh,
              r.code,
              r.capacity,
              items.size(),
              items
                .stream()
                .filter(x -> x.kind.equals("Máy tính") && x.state.equals("GOOD"))
                .count(),
              bookings
                .stream()
                .filter(
                  x ->
                    x.roomId.equals(r.id) &&
                    Planning.ACTIVE.contains(x.state) &&
                    !"MAINTENANCE".equals(x.purpose)
                )
                .mapToInt(x -> x.endSlot - x.startSlot + 1)
                .sum(),
              issues.size(),
              issues
                .stream()
                .mapToLong(x -> x.cost)
                .sum()
            );
          }
        }
      }
      wb.write(out);
      return out.toByteArray();
    }
  }

  int num(String s) {
    return s.isBlank() ? 0 : Integer.parseInt(s);
  }

  Long roomId(String code) {
    return s
      .db()
      .createQuery("select id from Room where code=:c", Long.class)
      .setParameter("c", Catalog.code(code))
      .getResultStream()
      .findFirst()
      .orElseThrow(() -> new IllegalArgumentException("Không có phòng " + code));
  }

  void insert(String type, String[] v) {
    switch (type) {
      case "rooms" -> {
        Room r = new Room();
        r.code = v[0];
        r.name = v[1];
        r.floorId = s
          .all(FloorPlan.class)
          .stream()
          .filter(
            f -> s.get(Building.class, f.buildingId).code.equalsIgnoreCase(v[2]) && f.levelNo == num(v[3])
          )
          .findFirst()
          .orElseThrow(() -> new IllegalArgumentException("Sai tòa hoặc tầng"))
          .id;
        r.type = v[4];
        r.capacity = num(v[5]);
        r.area = num(v[6]);
        r.amenities = v[7];
        r.department = v[8];
        r.state = v[9].isEmpty() ? "OPEN" : v[9];
        r.positionNo = num(v[10]);
        c.room(r);
      }
      case "assets" -> {
        Asset a = new Asset();
        a.code = v[0];
        a.roomId = roomId(v[1]);
        a.kind = v[2];
        a.model = v[3];
        a.specs = v[4];
        a.software = v[5];
        a.state = v[6].isEmpty() ? "GOOD" : v[6];
        c.asset(a);
      }
      case "users" -> {
        Account a = new Account();
        a.username = v[0];
        a.name = v[1];
        a.role = v[2];
        a.email = v[3];
        c.account(a, v[4]);
      }
      case "schedule" -> {
        Booking b = new Booking();
        b.roomId = roomId(v[0]);
        b.studyDate = LocalDate.parse(v[1]);
        b.startSlot = num(v[2]);
        b.endSlot = num(v[3]);
        b.title = v[4];
        b.teacher = v[5];
        b.classCode = v[6];
        b.size = num(v[7]);
        b.pcs = num(v[8]);
        b.software = v[9];
        b.needs = v[10];
        b.purpose = v[11].isBlank() ? "STUDY" : v[11];
        plan.create(b, true);
      }
    }
  }

  public int upload(String type, byte[] bytes) {
    s.lock();
    permission(type);
    require(!type.equals("report"), "Chỉ xuất báo cáo");
    int line = 0,
      count = 0;
    try (var wb = new XSSFWorkbook(new ByteArrayInputStream(bytes))) {
      var sheet = wb.getSheetAt(0);
      var fmt = new DataFormatter(Locale.US);
      require(sheet.getLastRowNum() <= 1000, "Tối đa 1000 dòng");
      for (var row : sheet) {
        line = row.getRowNum() + 1;
        if (line == 1) continue;
        var fields = new String[columns.get(type).split("[|]").length];
        for (int i = 0; i < fields.length; i++) {
          var cell = row.getCell(i);
          fields[i] =
            cell != null && cell.getCellType() == CellType.NUMERIC && DateUtil.isCellDateFormatted(cell)
              ? cell.getLocalDateTimeCellValue().toLocalDate().toString()
              : fmt.formatCellValue(cell).strip();
        }
        if (Arrays.stream(fields).allMatch(String::isEmpty)) continue;
        insert(type, fields);
        s.db().flush();
        count++;
      }
      require(count > 0, "Tệp trống");
      return count;
    } catch (Exception ex) {
      throw new IllegalArgumentException(
        "Dòng " +
          line +
          " • " +
          (ex instanceof IllegalArgumentException ? ex.getMessage() : "Sai định dạng, ngày hoặc trùng mã") +
          ". Chưa lưu dòng nào."
      );
    }
  }
}
