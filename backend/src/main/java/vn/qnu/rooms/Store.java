package vn.qnu.rooms;

import jakarta.persistence.*;
import java.time.*;
import java.util.*;
import java.util.stream.*;
import org.springframework.beans.factory.annotation.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
@Transactional
public class Store {

  @PersistenceContext
  EntityManager db;

  @Autowired
  Accounts users;

  @Autowired
  Bookings bookings;

  @Autowired
  BCryptPasswordEncoder encoder;

  @Value("${app.demo}")
  boolean demo;

  EntityManager db() {
    return db;
  }

  Accounts users() {
    return users;
  }

  Bookings bookings() {
    return bookings;
  }

  BCryptPasswordEncoder encoder() {
    return encoder;
  }

  boolean demo() {
    return demo;
  }

  static void require(boolean ok, String message) {
    if (!ok) throw new IllegalArgumentException(message);
  }

  static String valid(String s, String field) {
    require(s != null && !s.isBlank() && s.length() <= 250, "Kiểm tra " + field);
    return s.trim();
  }

  <T> T get(Class<T> type, Long id) {
    require(id != null, "Thiếu mã dữ liệu");
    T obj = db.find(type, id);
    require(obj != null, "Không tìm thấy dữ liệu " + id);
    return obj;
  }

  <T> List<T> all(Class<T> type) {
    return db.createQuery("from " + type.getSimpleName() + " order by id", type).getResultList();
  }

  // Dùng cùng một khóa cho cả nhập Excel, duyệt lịch và cập nhật tài sản.
  // Khóa phải được lấy trước khi đọc dữ liệu nghiệp vụ ở READ COMMITTED.
  void lock() {
    db.find(WriteGate.class, 1L, LockModeType.PESSIMISTIC_WRITE);
  }

  Account me() {
    String name = SecurityContextHolder.getContext().getAuthentication().getName();
    return users
      .findByUsername(name)
      .filter(a -> a.enabled)
      .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Phiên đã hết hạn"));
  }

  static boolean is(Account a, String... roles) {
    return a.role.equals("ADMIN") || Arrays.asList(roles).contains(a.role);
  }

  static void allow(Account a, String... roles) {
    if (!is(a, roles)) throw new ResponseStatusException(
      HttpStatus.FORBIDDEN,
      "Bạn không có quyền thực hiện thao tác này"
    );
  }

  public void logLogin(String actor, String op) {
    audit(actor, op, "Phiên làm việc");
  }

  void audit(String actor, String op, String detail) {
    Audit a = new Audit();
    a.actor = actor;
    a.operation = op;
    a.detail = detail;
    db.persist(a);
  }

  void notify(Long id, String msg, String page) {
    Notice n = new Notice();
    n.recipientId = id;
    n.message = msg.substring(0, Math.min(250, msg.length()));
    n.page = page;
    db.persist(n);
  }

  void broadcast(String role, String msg, String page) {
    users
      .findAll()
      .stream()
      .filter(a -> a.enabled && is(a, role))
      .forEach(a -> notify(a.id, msg, page));
  }

  void password(Account a, String pwd) {
    require(
      pwd != null && pwd.length() >= 8 && pwd.getBytes(java.nio.charset.StandardCharsets.UTF_8).length <= 72,
      "Mật khẩu từ 8 ký tự đến 72 byte"
    );
    a.hash = encoder.encode(pwd);
  }

  public Map<String, Object> view() {
    Account a = me();
    Map<String, Object> out = new LinkedHashMap<>();
    out.put("terms", all(Semester.class));
    out.put("me", a);
    out.put("today", LocalDate.now());
    out.put("demo", demo);
    out.put("buildings", all(Building.class));
    out.put("floors", all(FloorPlan.class));
    out.put("rooms", all(Room.class));
    out.put("assets", all(Asset.class));
    out.put("users", is(a) ? users.findAll() : List.of());
    out.put(
      "technicians",
      users
        .findAll()
        .stream()
        .filter(u -> u.role.equals("TECH") && u.enabled)
        .map(u -> Map.of("id", u.id, "name", u.name))
        .toList()
    );
    List<Booking> list = all(Booking.class);
    out.put(
      "bookings",
      list
        .stream()
        .filter(b -> is(a, "MANAGER") || b.ownerId.equals(a.id))
        .toList()
    );
    out.put(
      "calendar",
      list
        .stream()
        .filter(b -> Planning.ACTIVE.contains(b.state))
        .map(b ->
          Map.of(
            "id",
            b.id,
            "roomId",
            b.roomId,
            "studyDate",
            b.studyDate,
            "title",
            b.title,
            "teacher",
            b.teacher,
            "classCode",
            b.classCode,
            "purpose",
            b.purpose,
            "startSlot",
            b.startSlot,
            "endSlot",
            b.endSlot,
            "state",
            b.state
          )
        )
        .toList()
    );
    out.put(
      "tickets",
      all(Ticket.class)
        .stream()
        .filter(t -> is(a, "TECH", "MANAGER") || a.id.equals(t.ownerId))
        .toList()
    );
    out.put(
      "notices",
      db
        .createQuery("from Notice where recipientId=:id order by id desc", Notice.class)
        .setParameter("id", a.id)
        .setMaxResults(200)
        .getResultList()
    );
    out.put(
      "audit",
      is(a)
        ? db.createQuery("from Audit order by id desc", Audit.class).setMaxResults(1000).getResultList()
        : List.of()
    );
    return out;
  }
}
