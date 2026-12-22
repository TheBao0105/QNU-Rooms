package vn.qnu.rooms;

import static org.junit.jupiter.api.Assertions.*;

import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;

class PlanningTest {

  private Booking sample(int start, int end) {
    Booking b = new Booking();
    b.startSlot = start;
    b.endSlot = end;
    b.studyDate = LocalDate.of(2027, 1, 10);
    return b;
  }

  @Test
  void inclusivePeriods() {
    Booking b = sample(3, 5);
    assertTrue(Planning.overlap(b, sample(1, 3)));
    assertTrue(Planning.overlap(b, sample(4, 6)));
    assertTrue(Planning.overlap(b, sample(1, 7)));
    assertFalse(Planning.overlap(b, sample(6, 7)));
    assertFalse(Planning.overlap(b, sample(1, 2)));
    Booking next = sample(3, 5);
    next.studyDate = b.studyDate.plusDays(1);
    assertFalse(Planning.overlap(b, next));
  }

  @Test
  void softwareMustBeOnSameWorkingMachine() {
    Planning p = new Planning(null);
    Room r = new Room();
    r.id = 1L;
    r.state = "OPEN";
    r.capacity = 45;
    Booking b = sample(1, 3);
    b.pcs = 1;
    b.software = "SQL Server, Python";
    Asset a = new Asset();
    a.state = "GOOD";
    a.software = "Python";
    a.kind = "Máy tính";
    Asset x = new Asset();
    x.state = "BROKEN";
    x.software = "SQL Server, Python";
    x.kind = "Máy tính";
    assertEquals(0, p.evaluate(r, b, List.of(a, x), List.of(), 0, true).computers());
    x.state = "GOOD";
    assertEquals(1, p.evaluate(r, b, List.of(a, x), List.of(), 0, true).computers());
    assertFalse(Planning.containsAll("JavaScript", "Java"));
  }

  @Test
  void rejectsInvalidRange() {
    assertThrows(IllegalArgumentException.class, () -> Planning.validate(sample(9, 2)));
    assertThrows(IllegalArgumentException.class, () -> Planning.validate(sample(1, 13)));
  }
}
