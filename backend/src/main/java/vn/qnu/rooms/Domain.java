package vn.qnu.rooms;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.*;
import java.util.*;
import org.springframework.data.jpa.repository.JpaRepository;

// Các quan hệ được biểu diễn bằng id để trả dữ liệu phẳng cho giao diện.
@MappedSuperclass
abstract class Row {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  public Long id;
}

@Entity
class Account extends Row {

  @Column(unique = true, nullable = false)
  public String username;

  public String name, role, email;

  @JsonIgnore
  public String hash;

  public boolean enabled = true;
}

interface Accounts extends JpaRepository<Account, Long> {
  Optional<Account> findByUsername(String username);
}

@Entity
class Semester extends Row {

  public String academicYear, label;
  public LocalDate firstMonday;
  public int weeks;
}

@Entity
class Building extends Row {

  @Column(unique = true)
  public String code;

  public String name, location;
  public int x, y;
}

@Entity
@Table(uniqueConstraints = @UniqueConstraint(columnNames = { "building_id", "level_no" }))
class FloorPlan extends Row {

  @Column(name = "building_id")
  public Long buildingId;

  @Column(name = "level_no")
  public int levelNo;

  public String label;
}

@Entity
class Room extends Row {

  @Column(unique = true)
  public String code;

  public String name, type, department, amenities, state, notes, photo;
  public Long floorId;
  public int capacity, area, positionNo;
}

@Entity
class Asset extends Row {

  @Column(unique = true)
  public String code;

  public String kind, model, specs, software, state;
  public Long roomId;
  public LocalDate purchaseDate, warranty;
}

@Entity
class Booking extends Row {

  public Long roomId, ownerId, previousId;
  public LocalDate studyDate;
  public int startSlot, endSlot, size, pcs;
  public String title, classCode, teacher, purpose, state, software, needs, reason, reviewer;
  public LocalDateTime createdAt = LocalDateTime.now(),
    checkedIn,
    checkedOut;
}

interface Bookings extends JpaRepository<Booking, Long> {
  List<Booking> findByStudyDateAndStateIn(LocalDate date, Collection<String> states);
}

@Entity
class Ticket extends Row {

  public Long roomId, assetId, ownerId, technicianId;
  public String title, priority, detail, state, solution, photo;
  public LocalDateTime createdAt = LocalDateTime.now(),
    finishedAt;
  public long cost;
}

@Entity
class Notice extends Row {

  public Long recipientId;
  public String message, page;
  public boolean seen;
  public LocalDateTime createdAt = LocalDateTime.now();
}

@Entity
class Audit extends Row {

  public String actor, operation;

  @Column(length = 1000)
  public String detail;

  public LocalDateTime createdAt = LocalDateTime.now();
}

@Entity
class WriteGate {

  @Id
  public Long id = 1L;
}
