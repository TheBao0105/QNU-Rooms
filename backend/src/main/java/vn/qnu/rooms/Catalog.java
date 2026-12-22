package vn.qnu.rooms;

import static vn.qnu.rooms.Store.*;

import java.time.*;
import java.util.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class Catalog {

  final Store s;

  Catalog(Store s) {
    this.s = s;
  }

  private <T extends Row> T save(T row, String label) {
    if (row.id != null) s.get(row.getClass(), row.id);
    boolean fresh = row.id == null;
    T saved = s.db().merge(row);
    s.audit(s.me().username, fresh ? "Thêm" : "Cập nhật", label + " #" + saved.id);
    return saved;
  }

  static String code(String c) {
    return valid(c, "mã").toUpperCase(Locale.ROOT);
  }

  public Building building(Building b) {
    s.lock();
    allow(s.me(), "MANAGER");
    b.code = code(b.code);
    b.name = valid(b.name, "tòa nhà");
    require(b.x >= 0 && b.x <= 100 && b.y >= 0 && b.y <= 100, "Tọa độ từ 0 đến 100");
    return save(b, "Tòa " + b.code);
  }

  public FloorPlan floor(FloorPlan f) {
    s.lock();
    allow(s.me(), "MANAGER");
    Building b = s.get(Building.class, f.buildingId);
    f.label = valid(f.label, "tên tầng");
    return save(f, b.code + " " + f.label);
  }

  public Room room(Room r) {
    s.lock();
    allow(s.me(), "MANAGER");
    s.get(FloorPlan.class, r.floorId);
    r.code = code(r.code);
    r.name = valid(r.name, "tên phòng");
    require(List.of("LAB", "CLASS", "HALL").contains(r.type), "Sai loại phòng");
    require(
      r.capacity > 0 && r.area >= 0 && Set.of("OPEN", "REPAIR", "CLOSED").contains(r.state),
      "Kiểm tra sức chứa, diện tích và trạng thái"
    );
    if (r.id != null) {
      Room old = s.get(Room.class, r.id);
      if (!old.state.equals(r.state) || r.capacity < old.capacity) warn(
        r.id,
        "Phòng " + r.code + " đổi trạng thái hoặc giảm sức chứa"
      );
    }
    return save(r, "Phòng " + r.code);
  }

  public Asset asset(Asset x) {
    s.lock();
    allow(s.me(), "MANAGER", "TECH");
    Room r = s.get(Room.class, x.roomId);
    x.code = code(x.code);
    x.kind = valid(x.kind, "loại thiết bị");
    require(Set.of("GOOD", "BROKEN", "REPAIR", "RETIRED").contains(x.state), "Kiểm tra trạng thái thiết bị");
    String label = x.code + " → " + r.code + " · " + x.state;
    if (x.id != null) {
      Asset old = s.get(Asset.class, x.id);
      if (
        !x.roomId.equals(old.roomId) ||
        !x.state.equals(old.state) ||
        !Objects.equals(old.software, x.software)
      ) {
        require(
          s
            .all(Ticket.class)
            .stream()
            .noneMatch(t -> x.id.equals(t.assetId) && Set.of("ASSIGNED", "REPAIR").contains(t.state)),
          "Hãy xử lý phiếu sửa chữa đang mở trước"
        );
        label = s.get(Room.class, old.roomId).code + " · " + old.state + " → " + label;
        warn(old.roomId, "Thay đổi thiết bị " + x.code);
      }
    }
    return save(x, label);
  }

  void warn(Long id, String message) {
    for (Booking b : s.all(Booking.class))
      if (id.equals(b.roomId) && !b.studyDate.isBefore(LocalDate.now()) && "APPROVED".equals(b.state)) {
        s.notify(b.ownerId, message + " · Kiểm tra lịch #" + b.id, "bookings");
        s.users()
          .findByUsername(b.teacher)
          .filter(u -> !u.id.equals(b.ownerId))
          .ifPresent(u -> s.notify(u.id, message, "calendar"));
      }
  }

  public Account account(Account x, String password) {
    s.lock();
    Account me = s.me();
    allow(me);
    require(
      x.username != null && x.username.matches("[a-z0-9._-]{3,60}"),
      "Tên đăng nhập gồm 3–60 ký tự thường, số, dấu . _ -"
    );
    require(
      Set.of("ADMIN", "MANAGER", "LECTURER", "STUDENT", "TECH").contains(x.role),
      "Vai trò không hợp lệ"
    );
    x.name = valid(x.name, "họ tên");
    if (x.id != null) {
      Account old = s.get(Account.class, x.id);
      require(old.username.equals(x.username), "Không được thay tên đăng nhập");
      require(
        !x.id.equals(me.id) || (x.enabled && x.role.equals("ADMIN")),
        "Không thể tự khóa hoặc hạ quyền"
      );
      x.hash = old.hash;
    }
    if (x.id == null || (password != null && !password.isBlank())) s.password(x, password);
    return save(
      x,
      "Tài khoản " + x.username + " · " + x.role + " · " + (x.enabled ? "Hoạt động" : "Đã khóa")
    );
  }

  public Ticket report(Ticket t) {
    s.lock();
    Account a = s.me();
    Room r = s.get(Room.class, t.roomId);
    if (t.assetId != null) require(
      s.get(Asset.class, t.assetId).roomId.equals(r.id),
      "Thiết bị không thuộc phòng"
    );
    t.id = null;
    t.ownerId = a.id;
    t.state = "NEW";
    t.technicianId = null;
    t.cost = 0;
    t.solution = null;
    t.createdAt = LocalDateTime.now();
    t.finishedAt = null;
    t.title = valid(t.title, "tiêu đề");
    s.db().persist(t);
    s.broadcast("TECH", r.code + " • " + t.title, "tickets");
    s.audit(a.username, "Báo sự cố", r.code + " #" + t.id + " " + t.title);
    return t;
  }

  public void resolve(Long id, Ticket input) {
    s.lock();
    Account a = s.me();
    Ticket t = s.get(Ticket.class, id);
    Asset asset = t.assetId == null ? null : s.get(Asset.class, t.assetId);
    switch (input.state) {
      case "ASSIGNED" -> {
        allow(a, "TECH", "MANAGER");
        require(t.state.equals("NEW"), "Phiếu đã tiếp nhận");
        Account tech = s.get(Account.class, input.technicianId);
        require(tech.enabled && tech.role.equals("TECH"), "Chọn nhân viên kỹ thuật");
        t.technicianId = tech.id;
        if (asset != null) {
          require(asset.roomId.equals(t.roomId), "Thiết bị đã đổi vị trí");
          require(
            s
              .all(Ticket.class)
              .stream()
              .noneMatch(x -> asset.id.equals(x.assetId) && Set.of("ASSIGNED", "REPAIR").contains(x.state)),
            "Thiết bị đang có phiếu xử lý"
          );
          asset.state = "BROKEN";
          warn(t.roomId, "Thiết bị hỏng " + asset.code);
        }
        s.notify(tech.id, "Được giao xử lý phiếu #" + id, "tickets");
      }
      case "REPAIR", "FIXED" -> {
        allow(a, "TECH");
        require(is(a) || a.id.equals(t.technicianId), "Bạn chưa được giao phiếu này");
        if (input.state.equals("REPAIR")) {
          require(t.state.equals("ASSIGNED"), "Chưa phân công");
          if (asset != null) asset.state = "REPAIR";
        } else {
          require(t.state.equals("REPAIR") && input.cost >= 0, "Kiểm tra tiến độ và chi phí");
          t.solution = valid(input.solution, "kết quả sửa chữa");
          t.cost = input.cost;
          t.finishedAt = LocalDateTime.now();
          if (asset != null) asset.state = "GOOD";
        }
      }
      case "CLOSED" -> {
        require(
          t.state.equals("FIXED") && (a.id.equals(t.ownerId) || is(a, "MANAGER")),
          "Chưa đủ điều kiện xác nhận"
        );
      }
      case "DISMISSED" -> {
        allow(a, "TECH", "MANAGER");
        require(t.state.equals("NEW"), "Phiếu đã tiếp nhận");
        t.solution = valid(input.solution, "lý do");
      }
      default -> throw new IllegalArgumentException("Trạng thái không hợp lệ");
    }
    t.state = input.state;
    s.audit(a.username, "Xử lý sự cố", "#" + t.id + " · " + t.state);
    s.notify(t.ownerId, "Phiếu #" + id + " vừa cập nhật tiến độ", "tickets");
  }
}
