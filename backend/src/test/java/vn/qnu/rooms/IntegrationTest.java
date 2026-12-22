package vn.qnu.rooms;

import static org.junit.jupiter.api.Assertions.*;

import java.time.*;
import java.util.*;
import java.util.concurrent.*;
import org.junit.jupiter.api.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;

@SpringBootTest(
  properties = {
    "spring.datasource.url=jdbc:h2:mem:test;MODE=MySQL;DB_CLOSE_DELAY=-1;DATABASE_TO_LOWER=TRUE",
    "spring.datasource.username=sa",
    "spring.datasource.password=",
    "spring.jpa.hibernate.ddl-auto=create-drop",
    "app.demo=true",
  }
)
class IntegrationTest {

  @Autowired
  Planning plan;

  @Autowired
  Store store;

  @Autowired
  Catalog catalog;

  @Autowired
  Api api;

  @Test
  void repeatingRequestKeepsItsFields() {
    login("quanly");
    Booking b = request(60);
    b.teacher = "gv-test";
    api.book(b, true, 3);
    for (int i = 0; i < 3; i++) {
      var day = store.bookings().findByStudyDateAndStateIn(b.studyDate.plusWeeks(i), Planning.ACTIVE);
      assertEquals(1, day.size());
      assertEquals(b.title, day.get(0).title);
      assertEquals(b.classCode, day.get(0).classCode);
    }
  }

  static void login(String username) {
    SecurityContextHolder.getContext().setAuthentication(
      new UsernamePasswordAuthenticationToken(username, null, List.of())
    );
  }

  @AfterEach
  void clear() {
    SecurityContextHolder.clearContext();
  }

  Booking request(int days) {
    Booking b = new Booking();
    b.studyDate = LocalDate.now().plusDays(days);
    b.roomId = 1L;
    b.startSlot = 1;
    b.endSlot = 3;
    b.purpose = "EXTRA";
    b.size = 30;
    b.classCode = "TEST";
    b.title = "Bài thực hành";
    return b;
  }

  @Test
  void studentCannotBook() {
    login("sinhvien");
    assertThrows(org.springframework.web.server.ResponseStatusException.class, () ->
      plan.create(request(30), false)
    );
  }

  @Test
  void concurrentApprovalConfirmsOnlyOne() throws Exception {
    login("giangvien");
    var x = plan.create(request(32), false);
    var y = plan.create(request(32), false);
    var gate = new CyclicBarrier(2);
    var pool = Executors.newFixedThreadPool(2);
    try {
      List<Callable<Boolean>> tasks = new ArrayList<>();
      for (Booking b : List.of(x, y))
        tasks.add(() -> {
          login("quanly");
          gate.await(5, TimeUnit.SECONDS);
          try {
            plan.transition(b.id, "approve", "");
            return true;
          } catch (IllegalArgumentException e) {
            assertTrue(e.getMessage().contains("Trùng lịch"));
            return false;
          } finally {
            SecurityContextHolder.clearContext();
          }
        });
      var result = pool.invokeAll(tasks);
      assertNotEquals(result.get(0).get(), result.get(1).get());
      assertEquals(1, store.bookings().findByStudyDateAndStateIn(x.studyDate, Planning.ACTIVE).size());
    } finally {
      pool.shutdownNow();
    }
  }

  @Test
  void failedChangePreservesOriginalBooking() {
    login("giangvien");
    Booking original = plan.create(request(35), false);
    login("quanly");
    plan.transition(original.id, "approve", "");
    login("giangvien");
    Booking move = request(36);
    move.previousId = original.id;
    var pending = plan.create(move, false);
    login("quanly");
    plan.transition(pending.id, "reject", "Không thể đổi");
    assertEquals("APPROVED", store.bookings().findById(original.id).orElseThrow().state);
  }
}
