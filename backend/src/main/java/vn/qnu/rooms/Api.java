package vn.qnu.rooms;

import static vn.qnu.rooms.Store.*;

import com.google.zxing.*;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import java.io.*;
import java.time.*;
import java.util.*;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api")
@Transactional
public class Api {

  final Store s;
  final Catalog c;
  final Planning plan;
  final Excel excel;

  @Value("${app.public-url}")
  String base;

  Api(Store s, Catalog c, Planning plan, Excel excel) {
    this.s = s;
    this.c = c;
    this.plan = plan;
    this.excel = excel;
  }

  @GetMapping("/session")
  public Object session(CsrfToken token) {
    return Map.of("csrf", token.getToken(), "demo", s.demo(), "base", base);
  }

  @GetMapping("/view")
  public Object view() {
    return s.view();
  }

  @PostMapping("/terms")
  public Object term(@RequestBody Semester term) {
    s.lock();
    Account a = s.me();
    allow(a, "MANAGER");
    term.label = valid(term.label, "học kỳ");
    term.academicYear = valid(term.academicYear, "năm học");
    require(
      term.firstMonday != null && term.firstMonday.getDayOfWeek() == DayOfWeek.MONDAY,
      "Ngày đầu tiên của tuần phải là thứ Hai"
    );
    require(term.weeks > 0 && term.weeks <= 53, "Số tuần phải từ 1 đến 53");
    if (term.id != null) s.get(Semester.class, term.id);
    for (var t : s.all(Semester.class)) {
      require(
        t.id.equals(term.id) ||
          !t.academicYear.equalsIgnoreCase(term.academicYear) ||
          !t.label.equalsIgnoreCase(term.label),
        "Học kỳ này đã tồn tại"
      );
    }
    s.audit(a.username, "Cấu hình học kỳ", term.academicYear + " · " + term.label);
    return s.db().merge(term);
  }

  @PostMapping("/buildings")
  public Object building(@RequestBody Building x) {
    return c.building(x);
  }

  @PostMapping("/floors")
  public Object floor(@RequestBody FloorPlan x) {
    return c.floor(x);
  }

  @PostMapping("/rooms")
  public Object room(@RequestBody Room x) {
    return c.room(x);
  }

  @PostMapping("/assets")
  public Object asset(@RequestBody Asset x) {
    return c.asset(x);
  }

  record UserForm(Account account, String password) {}

  @PostMapping("/users")
  public Object user(@RequestBody UserForm x) {
    return c.account(x.account, x.password);
  }

  @PostMapping("/profile")
  public void profile(@RequestBody Map<String, String> form) {
    s.lock();
    Account a = s.me();
    a.name = valid(form.get("name"), "họ tên");
    a.email = form.get("email");
    if (!form.getOrDefault("password", "").isBlank()) {
      require(s.encoder().matches(form.getOrDefault("current", ""), a.hash), "Sai mật khẩu hiện tại");
      s.password(a, form.get("password"));
    }
    s.audit(a.username, "Cập nhật hồ sơ", a.username);
  }

  @PostMapping("/suggest")
  public Object suggest(@RequestBody Booking q, @RequestParam(required = false) Long preferred) {
    return plan.suggest(q, preferred);
  }

  @PostMapping("/bookings")
  public Object book(
    @RequestBody Booking b,
    @RequestParam(defaultValue = "false") boolean direct,
    @RequestParam(defaultValue = "1") int weeks
  ) {
    require(weeks >= 1 && weeks <= 20, "Chọn 1–20 tuần");
    require(weeks == 1 || (direct && b.previousId == null), "Lặp tuần chỉ áp dụng cho lịch trực tiếp");
    var dates = new ArrayList<Long>();
    for (int i = 0; i < weeks; i++) {
      Booking item = new Booking();
      item.roomId = b.roomId;
      item.previousId = b.previousId;
      item.startSlot = b.startSlot;
      item.endSlot = b.endSlot;
      item.size = b.size;
      item.pcs = b.pcs;
      item.needs = b.needs;
      item.software = b.software;
      item.purpose = b.purpose;
      item.title = b.title;
      item.teacher = b.teacher;
      item.classCode = b.classCode;
      if (b.studyDate != null) item.studyDate = b.studyDate.plusWeeks(i);
      dates.add(plan.create(item, direct).id);
    }
    return dates;
  }

  @PostMapping("/bookings/{id}/{action}")
  public void action(
    @PathVariable Long id,
    @PathVariable String action,
    @RequestBody Map<String, String> input
  ) {
    plan.transition(id, action, input.get("reason"));
  }

  @PostMapping("/tickets")
  public Object report(@RequestBody Ticket t) {
    return c.report(t);
  }

  @PostMapping("/tickets/{id}")
  public void repair(@PathVariable Long id, @RequestBody Ticket t) {
    c.resolve(id, t);
  }

  @PostMapping("/seen/{id}")
  public void seen(@PathVariable Long id) {
    s.db()
      .createQuery("update Notice set seen=true where recipientId=:uid and (:id=0 or id=:id)")
      .setParameter("uid", s.me().id)
      .setParameter("id", id)
      .executeUpdate();
  }

  @GetMapping(value = "/qr/{id}", produces = "image/png")
  public byte[] qr(@PathVariable Long id) throws Exception {
    s.me();
    s.get(Room.class, id);
    var bits = new MultiFormatWriter().encode(base + "/#room/" + id, BarcodeFormat.QR_CODE, 360, 360);
    var out = new ByteArrayOutputStream();
    MatrixToImageWriter.writeToStream(bits, "PNG", out);
    return out.toByteArray();
  }

  @GetMapping("/excel/{type}")
  public ResponseEntity<byte[]> export(
    @PathVariable String type,
    @RequestParam(defaultValue = "false") boolean template
  ) throws IOException {
    byte[] data = excel.export(type, template);
    return ResponseEntity.ok()
      .header("Content-Disposition", "attachment; filename=QNU-" + type + ".xlsx")
      .contentType(
        MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
      )
      .body(data);
  }

  @PostMapping("/excel/{type}")
  public Object upload(@PathVariable String type, @RequestParam MultipartFile file) throws IOException {
    return Map.of("count", excel.upload(type, file.getBytes()));
  }
}

@RestControllerAdvice
class Errors {

  @ExceptionHandler(IllegalArgumentException.class)
  ResponseEntity<?> invalid(IllegalArgumentException ex) {
    return ResponseEntity.badRequest().body(
      Map.of("message", Objects.toString(ex.getMessage(), "Dữ liệu sai"))
    );
  }

  @ExceptionHandler(ResponseStatusException.class)
  ResponseEntity<?> status(ResponseStatusException ex) {
    return ResponseEntity.status(ex.getStatusCode()).body(Map.of("message", ex.getReason()));
  }

  @ExceptionHandler({
    org.springframework.dao.DataIntegrityViolationException.class,
    org.hibernate.exception.ConstraintViolationException.class,
  })
  ResponseEntity<?> duplicate() {
    return ResponseEntity.status(409).body(Map.of("message", "Mã đã tồn tại hoặc giá trị quá dài"));
  }
}
