package vn.qnu.rooms;

import static vn.qnu.rooms.Store.*;

import java.time.*;
import java.util.*;
import java.util.stream.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@Transactional
public class Planning {

  static final Set<String> ACTIVE = Set.of("APPROVED", "IN_USE", "DONE");
  final Store s;

  Planning(Store s) {
    this.s = s;
  }

  static boolean containsAll(String text, String csv) {
    if (csv == null || csv.isBlank()) return true;
    Set<String> tokens = Arrays.stream(Objects.toString(text, "").toLowerCase(Locale.ROOT).split("[,;]"))
      .map(String::strip)
      .collect(Collectors.toSet());
    return Arrays.stream(csv.toLowerCase(Locale.ROOT).split("[,;]"))
      .map(String::strip)
      .filter(v -> !v.isEmpty())
      .allMatch(tokens::contains);
  }

  static boolean overlap(Booking a, Booking b) {
    return a.studyDate.equals(b.studyDate) && a.startSlot <= b.endSlot && a.endSlot >= b.startSlot;
  }

  static void validate(Booking b) {
    require(
      b.studyDate != null && b.startSlot >= 1 && b.endSlot <= 12 && b.startSlot <= b.endSlot,
      "Chọn ngày và khoảng tiết hợp lệ từ 1 đến 12"
    );
    require(b.size >= 0 && b.pcs >= 0, "Số người và số máy không được âm");
  }

  record Match(Long roomId, int score, int computers, List<String> reasons, Map<String, Integer> points) {}

  Match evaluate(Room room, Booking b, List<Asset> equipment, List<Booking> day, int used, boolean near) {
    List<String> reasons = new ArrayList<>();
    boolean maintenance = "MAINTENANCE".equals(b.purpose);
    if (!"OPEN".equals(room.state) && !maintenance) reasons.add("Phòng tạm đóng");
    if (room.capacity < b.size) reasons.add("Thiếu chỗ ngồi");
    int working = 0,
      pc = 0;
    StringJoiner available = new StringJoiner(",");
    available.add(Objects.toString(room.amenities, ""));
    for (Asset a : equipment)
      if (a.state.equals("GOOD")) {
        working++;
        available.add(a.kind);
        if (a.kind.equals("Máy tính") && containsAll(a.software, b.software)) pc++;
      }
    if (pc < Math.max(b.pcs, b.software != null && !b.software.isBlank() ? 1 : 0)) reasons.add(
      "Thiếu máy hoạt động hoặc phần mềm"
    );
    if (!containsAll(available.toString(), b.needs)) reasons.add("Thiếu tiện nghi");
    for (Booking x : day) {
      if (x.id.equals(b.id) || x.id.equals(b.previousId) || !overlap(x, b)) continue;
      if (x.roomId.equals(room.id)) reasons.add(
        "MAINTENANCE".equals(x.purpose) ? "Đang bảo trì" : "Trùng lịch phòng"
      );
      if (!maintenance && !"MAINTENANCE".equals(x.purpose)) {
        if (b.teacher != null && !b.teacher.isBlank() && b.teacher.equalsIgnoreCase(x.teacher)) reasons.add(
          "Trùng lịch giảng viên"
        );
        if (
          b.classCode != null && !b.classCode.isBlank() && b.classCode.equalsIgnoreCase(x.classCode)
        ) reasons.add("Trùng lịch lớp");
      }
    }
    Map<String, Integer> pts = new LinkedHashMap<>();
    pts.put("Sức chứa", b.size == 0 ? 35 : Math.min(35, Math.round((35f * b.size) / room.capacity)));
    pts.put(
      "Tiện nghi",
      Math.min(
        25,
        5 *
          (int) Arrays.stream(available.toString().split(","))
            .map(String::strip)
            .filter(t -> !t.isEmpty())
            .distinct()
            .count()
      )
    );
    pts.put("Tòa nhà ưu tiên", near ? 20 : 0);
    pts.put("Thiết bị", equipment.isEmpty() ? 0 : Math.round((10f * working) / equipment.size()));
    pts.put("Cân bằng lịch", Math.max(0, Math.round((10f * (12 - used)) / 12)));
    return new Match(
      room.id,
      reasons.isEmpty()
        ? pts
            .values()
            .stream()
            .mapToInt(i -> i)
            .sum()
        : 0,
      pc,
      reasons,
      pts
    );
  }

  public List<Match> suggest(Booking q, Long preferred) {
    Account a = s.me();
    validate(q);
    q.id = null;
    q.purpose = "STUDY";
    if (q.previousId != null) owned(a, q.previousId);
    var day = s.bookings().findByStudyDateAndStateIn(q.studyDate, ACTIVE);
    var assets = s
      .all(Asset.class)
      .stream()
      .collect(Collectors.groupingBy(x -> x.roomId));
    Map<Long, Long> floors = s
      .all(FloorPlan.class)
      .stream()
      .collect(Collectors.toMap(f -> f.id, f -> f.buildingId));
    return s
      .all(Room.class)
      .stream()
      .map(r ->
        evaluate(
          r,
          q,
          assets.getOrDefault(r.id, List.of()),
          day,
          day
            .stream()
            .filter(x -> x.roomId.equals(r.id))
            .mapToInt(x -> x.endSlot - x.startSlot + 1)
            .sum(),
          preferred == null || preferred.equals(floors.get(r.floorId))
        )
      )
      .sorted(Comparator.comparingInt(Match::score).reversed())
      .toList();
  }

  Booking owned(Account a, Long id) {
    Booking b = s.get(Booking.class, id);
    if (!b.ownerId.equals(a.id)) allow(a, "MANAGER");
    return b;
  }

  void check(Booking b) {
    validate(b);
    Room r = s.get(Room.class, b.roomId);
    var match = evaluate(
      r,
      b,
      s
        .db()
        .createQuery("from Asset where roomId=:room", Asset.class)
        .setParameter("room", r.id)
        .getResultList(),
      s.bookings().findByStudyDateAndStateIn(b.studyDate, ACTIVE),
      0,
      true
    );
    require(match.reasons.isEmpty(), r.code + " • " + b.studyDate + " • " + String.join(", ", match.reasons));
  }

  public Booking create(Booking b, boolean direct) {
    s.lock();
    Account a = s.me();
    boolean repair = "MAINTENANCE".equals(b.purpose);
    if (repair) {
      allow(a, "TECH", "MANAGER");
      direct = true;
    } else if (direct) allow(a, "MANAGER");
    else allow(a, "MANAGER", "LECTURER");
    b.id = null;
    b.ownerId = a.id;
    b.createdAt = LocalDateTime.now();
    b.checkedIn = b.checkedOut = null;
    b.reason = null;
    b.reviewer = null;
    b.title = valid(b.title, "tên hoạt động");
    b.purpose = valid(b.purpose, "loại lịch");
    require(
      Set.of("STUDY", "EXTRA", "EXAM", "EVENT", "MAINTENANCE").contains(b.purpose),
      "Loại lịch không hợp lệ"
    );
    b.teacher = repair
      ? ""
      : a.role.equals("LECTURER")
        ? a.username
        : valid(b.teacher, "mã giảng viên").toLowerCase(Locale.ROOT);
    b.classCode = Objects.toString(b.classCode, "").strip().toUpperCase(Locale.ROOT);
    require(repair || b.size > 0, "Nhập sĩ số lớp");
    require(
      b.studyDate != null && !b.studyDate.isBefore(LocalDate.now()),
      "Không thể đăng ký lịch trong quá khứ"
    );
    if (b.previousId != null) {
      Booking old = owned(a, b.previousId);
      require(
        "APPROVED".equals(old.state) && !old.studyDate.isBefore(LocalDate.now()),
        "Chỉ đổi lịch đã duyệt còn hiệu lực"
      );
      b.ownerId = old.ownerId;
    }
    check(b);
    b.state = direct ? "APPROVED" : "PENDING";
    if (direct) confirm(b, a);
    s.db().persist(b);
    if (!direct) s.broadcast("MANAGER", "Yêu cầu #" + b.id + " · " + b.title, "bookings");
    record(b, a, direct ? "Xếp lịch" : "Đăng ký");
    return b;
  }

  void confirm(Booking b, Account a) {
    if (b.previousId != null) {
      Booking old = owned(a, b.previousId);
      require("APPROVED".equals(old.state), "Lịch gốc đã thay đổi");
      old.state = "REPLACED";
      record(old, a, "Đổi lịch");
    }
    b.state = "APPROVED";
    b.reviewer = a.username;
  }

  void record(Booking b, Account a, String op) {
    String msg =
      op +
      " #" +
      b.id +
      " · " +
      s.get(Room.class, b.roomId).code +
      " · " +
      b.studyDate +
      " tiết " +
      b.startSlot +
      "–" +
      b.endSlot;
    s.audit(a.username, op, msg + " " + Objects.toString(b.reason, ""));
    s.notify(b.ownerId, msg, "bookings");
    s.users()
      .findByUsername(b.teacher)
      .filter(t -> !t.id.equals(b.ownerId))
      .ifPresent(t -> s.notify(t.id, msg, "calendar"));
  }

  public void transition(Long id, String action, String reason) {
    s.lock();
    Account a = s.me();
    Booking b = owned(a, id);
    String op;
    switch (action) {
      case "approve", "reject" -> {
        allow(a, "MANAGER");
        require("PENDING".equals(b.state), "Yêu cầu đã được xử lý");
        require(!a.id.equals(b.ownerId), "Không thể tự duyệt yêu cầu của mình");
        if (action.equals("approve")) {
          require(!b.studyDate.isBefore(LocalDate.now()), "Ngày sử dụng đã qua");
          check(b);
          confirm(b, a);
          op = "Duyệt lịch";
        } else {
          b.state = "REJECTED";
          b.reason = valid(reason, "lý do từ chối");
          b.reviewer = a.username;
          op = "Từ chối";
        }
      }
      case "cancel" -> {
        require(
          "PENDING".equals(b.state) || ("APPROVED".equals(b.state) && !b.studyDate.isBefore(LocalDate.now())),
          "Không thể hủy lịch"
        );
        b.state = "CANCELLED";
        b.reason = valid(reason, "lý do hủy");
        op = "Hủy lịch";
      }
      case "in" -> {
        require(
          "APPROVED".equals(b.state) && b.studyDate.equals(LocalDate.now()),
          "Chỉ nhận phòng đúng ngày đã duyệt"
        );
        check(b);
        b.state = "IN_USE";
        b.checkedIn = LocalDateTime.now();
        op = "Nhận phòng";
      }
      case "out" -> {
        require("IN_USE".equals(b.state), "Chưa nhận phòng");
        b.state = "DONE";
        b.checkedOut = LocalDateTime.now();
        op = "Trả phòng";
      }
      default -> throw new IllegalArgumentException("Thao tác không hợp lệ");
    }
    record(b, a, op);
  }
}
