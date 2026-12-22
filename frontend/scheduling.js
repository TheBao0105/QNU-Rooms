const sortDate = (a, b) => a.studyDate.localeCompare(b.studyDate) || a.startSlot - b.startSlot;
const roomSelect = (id, attrs = "required") => select("roomId", "Phòng", roomOptions(), id, attrs);
const reasonField = () => field("reason", "Lý do", "", "text", 'required maxlength="200"');
function bookingForm(id, previousId = null, custom = null, direct = false, repair = false) {
  const old = by("bookings", previousId),
    q = old || custom || filters;
  let kinds = { ...purposes };
  if (!can("MANAGER", "TECH")) delete kinds.MAINTENANCE;
  if (D.me.role === "TECH") {
    kinds = { MAINTENANCE: "Bảo trì" };
    repair = true;
    direct = true;
  }
  if (repair) direct = true;
  let teaching = D.me.role === "LECTURER";
  modal(
    previousId
      ? "Yêu cầu đổi lịch #" + previousId
      : repair
        ? "Lên lịch bảo trì"
        : direct
          ? "Xếp lịch trực tiếp"
          : "Đăng ký sử dụng phòng",
    `<div class="form-grid">${roomSelect(id)}${select("purpose", "Mục đích", kinds, repair ? "MAINTENANCE" : q.purpose || "EXTRA")}
 ${field("title", "Tên hoạt động", q.title, "text", 'required maxlength="150"')}
 ${field("teacher", "Mã giảng viên", teaching ? D.me.username : q.teacher, "text", teaching ? "readonly" : repair ? "" : "required")}
 ${slotFields(q)}${field("classCode", "Mã lớp học phần", q.classCode)}
 ${num("size", "Số người", repair ? 0 : q.size || q.pcs || 1, repair ? 0 : 1)}${num("pcs", "Số máy cần dùng", repair ? 0 : q.pcs || 0)}
 ${field("software", "Phần mềm", q.software)}${field("needs", "Tiện nghi", q.needs)}
 ${direct && !old ? num("weeks", "Số tuần lặp lại", 1, 1, 20) : ""}
 </div><p class="mt-3">${old ? "Lịch cũ được giữ đến khi yêu cầu mới được duyệt." : direct ? "Lịch được xác nhận ngay. Nếu một tuần bị trùng, toàn bộ chuỗi sẽ được hoàn tác." : "Phòng chỉ được giữ sau khi cán bộ phê duyệt."}</p>
 <div class="mt-2">${btn("Gợi ý phòng khác", `alternatives(${previousId})`, "stars")}</div><div id="alternatives"></div>`,
    async (data) => {
      await change(
        "bookings?direct=" + direct + "&weeks=" + (data.weeks || 1),
        { ...data, previousId },
        direct ? "Đã xếp lịch" : "Đã gửi yêu cầu",
        "bookings",
      );
    },
    direct ? "Xếp lịch" : "Gửi yêu cầu",
    true,
  );
}
async function alternatives(previousId) {
  const q = Object.fromEntries(new FormData($("#editor")));
  let data = await api("suggest", { ...q, previousId });
  let list = data.filter((m) => !m.reasons.length).slice(0, 5);
  $("#alternatives").innerHTML = list.length
    ? `<div class="actions mt-3">${list.map((m) => btn(h(room(m.roomId).code) + " · " + m.score + " điểm", `$('#editor [name=roomId]').value=${m.roomId};this.closest('#alternatives').innerHTML=''`)).join("")}</div>`
    : empty("Không có phòng phù hợp. Kiểm tra cả lịch giảng viên và lớp.");
}
function bookingPage() {
  const pending = D.bookings.filter((b) => b.state === "PENDING").length;
  $("main").innerHTML =
    header(
      "Đăng ký phòng",
      pending + " yêu cầu chờ duyệt · " + D.bookings.length + " lượt đăng ký và xếp lịch",
      (can("MANAGER") ? btn("Xếp lịch trực tiếp", "bookingForm(null,null,{},true)", "calendar-plus") : "") +
        (can("LECTURER", "MANAGER")
          ? primary("Đăng ký phòng", "bookingForm(null,null,{})")
          : primary("Lịch bảo trì", "bookingForm(null,null,{},true,true)")),
    ) +
    `<div class="panel pad"><div class="actions mb-3">${select("state", "Trạng thái", { "": "Tất cả", PENDING: "Chờ duyệt", APPROVED: "Đã duyệt", IN_USE: "Đã nhận phòng", DONE: "Hoàn thành", CANCELLED: "Đã hủy", REPLACED: "Đã đổi", REJECTED: "Từ chối" }, "", 'onchange="bookingTable()"')}${searchBox("Tìm phòng, lớp, giảng viên…")}</div><div id="bookingTable"></div></div>`;
  bookingTable();
}
function bookingTable() {
  const state = $("[name=state]").value;
  let arr = D.bookings
    .filter((b) => !state || b.state === state)
    .sort((a, b) => (b.state === "PENDING") - (a.state === "PENDING") || b.id - a.id);
  $("#bookingTable").innerHTML = table(
    "Mã|Phòng|Hoạt động|Ngày sử dụng|Trạng thái|Thao tác",
    arr.map((b) => [
      "#" + b.id,
      roomLink(room(b.roomId)),
      `<strong>${h(b.title)}</strong><small>${h(b.classCode)} · ${h(b.teacher)} ${b.previousId ? "· Đổi #" + b.previousId : ""}</small>`,
      date(b.studyDate) + `<small>Tiết ${b.startSlot}–${b.endSlot}</small>`,
      status(b.state),
      btn("Chi tiết", `bookingDetail(${b.id})`, "eye"),
    ]),
  );
  filterRows($(".query"));
}
function bookingDetail(id) {
  const b = by("bookings", id),
    pending = b.state === "PENDING",
    approved = b.state === "APPROVED",
    future = b.studyDate >= D.today;
  const act = (key, text, style = "light") => btn(text, `doBooking(${id},'${key}')`, "", style);
  modal(
    "Đăng ký #" + id,
    table("Nội dung|Chi tiết", [
      ["Phòng", h(room(b.roomId).code)],
      ["Hoạt động", h(b.title)],
      ["Mục đích", h(purposes[b.purpose] || b.purpose)],
      ["Ngày và tiết", date(b.studyDate) + " · " + b.startSlot + "–" + b.endSlot],
      ["Giảng viên / lớp", h(b.teacher) + " / " + h(b.classCode)],
      ["Người / máy", b.size + " / " + b.pcs],
      ["Yêu cầu", h([b.software, b.needs].filter(Boolean).join(", "))],
      ["Trạng thái", status(b.state)],
      ["Xét duyệt", h(b.reviewer)],
      ["Lý do", h(b.reason)],
      ["Nhận / trả", time(b.checkedIn) + " / " + time(b.checkedOut)],
    ]) +
      `<div class="actions mt-3">
 ${pending && can("MANAGER") && b.ownerId !== D.me.id ? act("approve", "Phê duyệt", "primary") + act("reject", "Từ chối") : ""}
 ${pending || (approved && future) ? act("cancel", "Hủy lịch") : ""}
 ${approved && future ? btn("Đổi phòng / lịch", `bookingForm(${b.roomId},${b.id},null,${can("MANAGER", "TECH")},${b.purpose === "MAINTENANCE"})`, "arrow-repeat") : ""}
 ${approved && b.studyDate === D.today ? act("in", "Nhận phòng", "primary") : ""}
 ${b.state === "IN_USE" ? act("out", "Trả phòng", "primary") : ""}</div>`,
  );
}
function doBooking(id, action) {
  let save = (data) => change("bookings/" + id + "/" + action, data);
  if (["reject", "cancel"].includes(action))
    modal(action === "cancel" ? "Hủy lịch" : "Từ chối đăng ký", reasonField(), save, "Xác nhận");
  else return save({});
}
let weekDate;
function termForm(id) {
  const t = by("terms", id) || {};
  const monday = addDay(D.today, -((new Date(D.today).getUTCDay() + 6) % 7));
  modal(
    "Cấu hình học kỳ",
    grid(
      req("academicYear", "Năm học", t.academicYear) +
        req("label", "Tên học kỳ", t.label) +
        field("firstMonday", "Thứ Hai của tuần đầu tiên", t.firstMonday || monday, "date", "required") +
        num("weeks", "Số tuần", t.weeks || 20, 1, 53),
    ) +
      '<p class="mt-3">Học kỳ giúp định vị tuần trên lịch. Đổi mốc học kỳ không làm thay đổi ngày của các lịch đã xếp.</p>',
    (data) => change("terms", { ...data, id }),
  );
}
function academicWeeks() {
  const current = weekDate || D.today;
  const t = D.terms.find((t) => current >= t.firstMonday && current < addDay(t.firstMonday, 7 * t.weeks));
  const weeks = t
    ? Object.fromEntries(
        Array.from({ length: t.weeks }, (_, i) => [
          addDay(t.firstMonday, i * 7),
          "Tuần " + (i + 1) + " · " + date(addDay(t.firstMonday, 7 * i)),
        ]),
      )
    : {};
  const monday = addDay(current, -((new Date(current).getUTCDay() + 6) % 7));
  $("#term").innerHTML =
    select(
      "term",
      "Năm học và học kỳ",
      {
        "": "Chọn học kỳ",
        ...Object.fromEntries(D.terms.map((t) => [t.firstMonday, t.academicYear + " · " + t.label])),
      },
      t?.firstMonday || "",
      'onchange="if(this.value){weekDate=this.value;calendarPage()}"',
    ) +
    (t ? select("weekNo", "Tuần học", weeks, monday, 'onchange="weekDate=this.value;calendarPage()"') : "") +
    (can("MANAGER")
      ? (t ? editBtn("termForm(" + t.id + ")", "Sửa học kỳ") : "") + btn("Thêm học kỳ", "termForm()", "plus")
      : "");
}
function calendarPage() {
  let chosen = room(routeId).id || D.rooms[0]?.id;
  $("main").innerHTML =
    header(
      "Lịch sử dụng phòng",
      "Xem lịch theo tuần và chọn ô trống để đăng ký.",
      can("MANAGER") ? primary("Xếp lịch", "bookingForm(+$('[name=roomId]').value,null,{},true)") : "",
    ) +
    `<section class="panel pad"><div class="actions mb-3">${roomSelect(chosen, 'onchange="drawWeek()"')}${field("day", "Tuần chứa ngày", weekDate || D.today, "date", 'onchange="drawWeek()"')}
 ${field("teacher", "Mã giảng viên", "", "search", 'oninput="drawWeek()"') + field("classCode", "Mã lớp", "", "search", 'oninput="drawWeek()"')}
 ${btn("", "drawWeek(-7)", "chevron-left") + btn("Tuần này", "weekDate=null;calendarPage()") + btn("", "drawWeek(7)", "chevron-right")}</div>
 <div id="term" class="actions mb-3"></div><p>Nhập mã lớp hoặc giảng viên để tra cứu trên tất cả phòng.</p><div id="week"></div></section>`;
  drawWeek();
}
function drawWeek(move = 0) {
  let read = (k) =>
    $("[name=" + k + "]")
      .value.trim()
      .toLowerCase();
  weekDate = addDay(read("day") || D.today, move);
  $("[name=day]").value = weekDate;
  const start = addDay(weekDate, -((new Date(weekDate).getUTCDay() + 6) % 7));
  let dates = Array.from({ length: 7 }, (_, i) => addDay(start, i)),
    r = room(read("roomId")),
    t = read("teacher"),
    c = read("classCode");
  academicWeeks();
  let all = D.calendar.filter((x) =>
    t || c ? x.teacher.toLowerCase().includes(t) && x.classCode.toLowerCase().includes(c) : x.roomId === r.id,
  );
  $("#week").innerHTML = table(
    "Tiết|" +
      dates
        .map((d, i) => (i === 6 ? "CN" : "Thứ " + (i + 2)) + "<small>" + date(d).slice(0, 5) + "</small>")
        .join("|"),
    Object.keys(slots).map((k) => [
      k,
      ...dates.map((d) => {
        let busy = all.filter((x) => x.studyDate === d && x.startSlot <= k && x.endSlot >= k);
        if (busy.length)
          return busy
            .map(
              (x) =>
                `<div class="event ${x.purpose === "MAINTENANCE" ? "maintenance" : ""}">${h(x.title)}<small>${h(room(x.roomId).code)} · ${h(x.teacher)} ${h(x.classCode)}</small></div>`,
            )
            .join("");
        if (t || c) return "—";
        if (r.state !== "OPEN") return "Tạm đóng";
        return can("MANAGER", "LECTURER") && d >= D.today
          ? btn(
              "Trống",
              `bookingForm(${r.id},null,{studyDate:'${d}',startSlot:${k},endSlot:${k}})`,
              "plus",
              "link",
            )
          : "Trống";
      }),
    ]),
  );
}
