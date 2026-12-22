const req = (key, title, v = "") => field(key, title, v, "text", 'required maxlength="200"');
const grid = (html) => '<div class="form-grid">' + html + "</div>";
const stateSet = (...keys) => Object.fromEntries(keys.map((k) => [k, states[k]]));
const lookup = (list, id) => by(list, id) || {};
const genericSave = (key, id) => (data) => change(key, { ...lookup(key, id), ...data });
function buildingPage() {
  $("main").innerHTML =
    header(
      "Tòa nhà & tầng",
      "Tọa độ tòa nhà được tính theo phần trăm trên sơ đồ.",
      btn("Xem sơ đồ", "go('map')", "map") + primary("Thêm tòa nhà", "buildingForm()"),
    ) +
    `<div class="room-grid">${D.buildings
      .map(
        (b) => `<div class="panel pad"><h2>${h(b.name)}</h2><p>${h(b.location)}</p>
 ${table(
   "Tầng|Phòng|",
   D.floors
     .filter((f) => f.buildingId === b.id)
     .map((f) => [
       h(f.label),
       D.rooms.filter((r) => r.floorId === f.id).length,
       editBtn(`floorForm(${b.id},${f.id})`),
     ]),
 )}
 <div class="actions mt-3">${editBtn(`buildingForm(${b.id})`, "Sửa tòa") + btn("Thêm tầng", `floorForm(${b.id})`, "plus")}</div></div>`,
      )
      .join("")}</div>`;
}
function buildingForm(id) {
  let x = lookup("buildings", id);
  modal(
    id ? "Sửa tòa nhà" : "Thêm tòa nhà",
    grid(
      req("code", "Mã tòa", x.code) +
        req("name", "Tên tòa", x.name) +
        field("location", "Vị trí", x.location) +
        num("x", "Vị trí ngang (%)", x.x ?? 50, 0, 100) +
        num("y", "Vị trí dọc (%)", x.y ?? 50, 0, 100),
    ),
    genericSave("buildings", id),
  );
}
function floorForm(buildingId, id) {
  let f = lookup("floors", id);
  modal(
    "Thông tin tầng",
    grid(num("levelNo", "Số tầng", f.levelNo ?? 1, -5, 100) + req("label", "Tên hiển thị", f.label)),
    (data) => change("floors", { ...f, ...data, buildingId }),
  );
}
function roomAdmin() {
  $("main").innerHTML =
    header(
      "Quản lý phòng học",
      D.rooms.length + " phòng · " + D.rooms.filter((r) => r.type === "LAB").length + " phòng thực hành",
      primary("Thêm phòng", "roomForm()"),
    ) +
    `<section class="panel pad">${searchBox("Tìm phòng, tòa, loại phòng…")}${table(
      "Phòng|Vị trí|Loại phòng|Sức chứa|Trạng thái|Thao tác",
      D.rooms.map((r) => [
        roomLink(r),
        at(r),
        types[r.type],
        r.capacity,
        status(r.state),
        editBtn(`roomForm(${r.id})`) + btn("QR", `qr(${r.id})`, "qr-code"),
      ]),
    )}</section>`;
}
function roomForm(id) {
  const x = room(id);
  modal(
    id ? "Chỉnh sửa phòng" : "Thêm phòng",
    grid(
      req("code", "Mã phòng", x.code) +
        req("name", "Tên phòng", x.name) +
        select(
          "floorId",
          "Tòa nhà · Tầng",
          dict(D.floors, (f) => by("buildings", f.buildingId).code + " · " + f.label),
          x.floorId,
          "required",
        ) +
        select("type", "Loại phòng", types, x.type) +
        num("capacity", "Sức chứa", x.capacity || 40, 1) +
        num("area", "Diện tích (m²)", x.area || 60) +
        field("department", "Đơn vị quản lý", x.department) +
        field("amenities", "Tiện nghi cố định (cách bằng dấu phẩy)", x.amenities) +
        num("positionNo", "Thứ tự trên sơ đồ", x.positionNo || 1) +
        select(
          "state",
          "Trạng thái",
          { OPEN: "Hoạt động", REPAIR: "Bảo trì", CLOSED: "Ngừng hoạt động" },
          x.state,
        ) +
        field("notes", "Nội quy", x.notes) +
        field("photo", "Đường dẫn ảnh", x.photo, "url"),
    ),
    genericSave("rooms", id),
    "Lưu phòng",
    true,
  );
}
function assetTable(arr) {
  return table(
    "Mã thiết bị|Loại|Phòng|Mẫu|Trạng thái|",
    arr.map((a) => [
      h(a.code),
      h(a.kind),
      roomLink(room(a.roomId)),
      h(a.model),
      status(a.state),
      btn("Chi tiết", `assetInfo(${a.id})`),
    ]),
  );
}
function assetPage() {
  $("main").innerHTML =
    header(
      "Thiết bị",
      D.assets.length +
        " thiết bị · " +
        D.assets.filter((x) => x.state === "BROKEN").length +
        " thiết bị hư hỏng",
      primary("Thêm thiết bị", "assetForm()"),
    ) +
    `<div class="panel pad"><div class="actions mb-3">${select("assetRoom", "Phòng", { all: "Mọi phòng", ...roomOptions() }, "all", 'onchange="drawAssets()"')}
 ${select("assetState", "Trạng thái", { all: "Mọi trạng thái", ...stateSet("GOOD", "BROKEN", "REPAIR", "RETIRED") }, "all", 'onchange="drawAssets()"')}${searchBox("Tìm mã, loại thiết bị…")}</div><div id="assetTable"></div></div>`;
  drawAssets();
}
function drawAssets() {
  const r = $("[name=assetRoom]").value,
    s = $("[name=assetState]").value;
  $("#assetTable").innerHTML = assetTable(
    D.assets.filter((a) => (r === "all" || r == a.roomId) && (s === "all" || s === a.state)),
  );
  filterRows($(".query"));
}
function assetInfo(id) {
  const x = by("assets", id);
  modal(
    "Thiết bị " + h(x.code),
    table("Thông tin|Chi tiết", [
      ["Phòng", h(room(x.roomId).code)],
      ["Loại", h(x.kind)],
      ["Model", h(x.model)],
      ["Cấu hình / Hệ điều hành", h(x.specs)],
      ["Phần mềm", h(x.software)],
      ["Trạng thái", status(x.state)],
      ["Đưa vào sử dụng", date(x.purchaseDate)],
      ["Hạn bảo hành", date(x.warranty)],
    ]) +
      `<div class="actions my-3">${can("TECH", "MANAGER") ? editBtn(`assetForm(${id})`) : ""}${btn("Báo sự cố", `ticketForm(${x.roomId},${id})`, "tools")}</div>` +
      table(
        "Sự cố đã ghi nhận|Trạng thái",
        D.tickets.filter((t) => t.assetId === id).map((t) => [h(t.title), status(t.state)]),
      ),
  );
}
function assetForm(id) {
  let x = lookup("assets", id);
  modal(
    "Thông tin thiết bị",
    grid(
      req("code", "Mã tài sản", x.code) +
        roomSelect(x.roomId) +
        field("kind", "Loại thiết bị", x.kind, "text", 'list="kinds" required') +
        '<datalist id="kinds"><option>Máy tính</option><option>Máy chiếu</option><option>Điều hòa</option><option>Micro</option></datalist>' +
        field("model", "Mẫu thiết bị", x.model) +
        field("specs", "Cấu hình / Hệ điều hành", x.specs) +
        field("software", "Phần mềm (cách bằng dấu phẩy)", x.software) +
        field("purchaseDate", "Ngày sử dụng", x.purchaseDate, "date") +
        field("warranty", "Hạn bảo hành", x.warranty, "date") +
        select("state", "Tình trạng", stateSet("GOOD", "BROKEN", "REPAIR", "RETIRED"), x.state),
    ) + '<p class="mt-2">Dùng loại “Máy tính” để thiết bị được tính vào số máy khả dụng.</p>',
    genericSave("assets", id),
    "Lưu thiết bị",
    true,
  );
}
function ticketPage() {
  $("main").innerHTML =
    header(
      "Sự cố & bảo trì",
      "Theo dõi tiến độ sửa chữa và tình trạng thiết bị.",
      (can("TECH", "MANAGER")
        ? btn("Lên lịch bảo trì", "bookingForm(null,null,{},true,true)", "calendar-plus")
        : "") + primary("Báo sự cố", "ticketForm()"),
    ) +
    `<section class="panel pad">${searchBox()}${table(
      "Mã|Phòng|Sự cố|Ưu tiên|Thời gian|Trạng thái|",
      D.tickets
        .slice()
        .reverse()
        .map((t) => [
          "#" + t.id,
          roomLink(room(t.roomId)),
          h(t.title),
          h(t.priority),
          time(t.createdAt),
          status(t.state),
          btn("Chi tiết", `ticketDetail(${t.id})`),
        ]),
    )}</section>`;
}
function updateTicketAssets(id) {
  let r = room($("#editor [name=roomId]").value);
  $("#editor [name=assetId]").innerHTML = options(
    { none: "Sự cố chung", ...dict(items(r), (x) => x.code + " · " + x.kind) },
    id || "none",
  );
}
function ticketForm(r, a) {
  modal(
    "Báo sự cố",
    grid(
      roomSelect(r, 'required onchange="updateTicketAssets()"') +
        select("assetId", "Thiết bị", {}) +
        req("title", "Tiêu đề") +
        select("priority", "Mức ưu tiên", {
          "Bình thường": "Bình thường",
          Cao: "Cao",
          "Khẩn cấp": "Khẩn cấp",
        }) +
        req("detail", "Mô tả") +
        field("photo", "Đường dẫn ảnh minh chứng", "", "url"),
    ),
    (data) =>
      change(
        "tickets",
        { ...data, assetId: data.assetId === "none" ? null : data.assetId },
        "Đã gửi báo cáo",
        "tickets",
      ),
    "Gửi báo cáo",
  );
  updateTicketAssets(a);
}
function ticketDetail(id) {
  let t = by("tickets", id),
    manager = can("TECH", "MANAGER"),
    tech = can() || D.me.id === t.technicianId,
    html = "",
    next = "",
    label = "";
  if (t.state === "NEW" && manager) {
    html =
      select("technicianId", "Phân công kỹ thuật viên", dict(D.technicians, "name"), D.me.id, "required") +
      btn("Bỏ qua phiếu", `dismissTicket(${id})`);
    next = "ASSIGNED";
    label = "Tiếp nhận và phân công";
  } else if (t.state === "ASSIGNED" && tech) {
    next = "REPAIR";
    label = "Bắt đầu sửa";
  } else if (t.state === "REPAIR" && tech) {
    next = "FIXED";
    label = "Hoàn tất sửa chữa";
    html = req("solution", "Kết quả") + num("cost", "Chi phí (đồng)", 0, 0, 100000000000);
  } else if (t.state === "FIXED" && (t.ownerId === D.me.id || can("MANAGER"))) {
    next = "CLOSED";
    label = "Xác nhận hoàn thành";
  }
  modal(
    "Sự cố #" + id,
    table("Nội dung|Chi tiết", [
      ["Tiêu đề", h(t.title)],
      ["Phòng", h(room(t.roomId).code)],
      ["Thiết bị", h(by("assets", t.assetId)?.code)],
      ["Mô tả", h(t.detail)],
      ["Tiến độ", status(t.state)],
      ["Kỹ thuật viên", h(by("technicians", t.technicianId)?.name)],
      ["Kết quả", h(t.solution)],
      ["Chi phí", money(t.cost)],
    ]) +
      photo(t.photo) +
      '<div class="mt-3">' +
      html +
      "</div>",
    next ? (data) => change("tickets/" + id, { ...data, state: next }) : null,
    label,
  );
}
function dismissTicket(id) {
  modal("Bỏ qua phiếu", req("solution", "Lý do"), (d) =>
    change("tickets/" + id, { ...d, state: "DISMISSED" }),
  );
}
function userPage() {
  $("main").innerHTML =
    header("Tài khoản", "Quản lý thành viên và quyền truy cập.", primary("Thêm tài khoản", "accountForm()")) +
    `<section class="panel pad">${searchBox()}${table(
      "Tên đăng nhập|Họ tên|Vai trò|Email|Trạng thái|",
      D.users.map((u) => [
        h(u.username),
        h(u.name),
        roles[u.role],
        h(u.email),
        u.enabled ? status("OPEN") : "Đã khóa",
        editBtn(`accountForm(${u.id})`),
      ]),
    )}</section>`;
}
function accountForm(id) {
  let u = lookup("users", id);
  modal(
    "Tài khoản",
    grid(
      field("username", "Tên đăng nhập", u.username, "text", id ? "readonly" : "required") +
        req("name", "Họ tên", u.name) +
        field("email", "Email", u.email, "email") +
        select("role", "Vai trò", roles, u.role || "STUDENT") +
        select("enabled", "Trạng thái", { true: "Hoạt động", false: "Đã khóa" }, u.enabled ?? true) +
        field(
          "password",
          id ? "Đặt lại mật khẩu (tùy chọn)" : "Mật khẩu",
          "",
          "password",
          'autocomplete="new-password" minlength="8" ' + (id ? "" : "required"),
        ),
    ),
    (data) => {
      let { password, ...account } = data;
      return change("users", { account: { ...account, id }, password });
    },
  );
}
function profilePage() {
  $("main").innerHTML =
    header(
      "Hồ sơ cá nhân",
      h(D.me.username) + " · " + roles[D.me.role],
      btn("Đăng xuất", "logout()", "box-arrow-right"),
    ) +
    `<form class="panel pad" id="profile">${grid(req("name", "Họ tên", D.me.name) + field("email", "Email", D.me.email, "email") + field("current", "Mật khẩu hiện tại", "", "password") + field("password", "Mật khẩu mới (tùy chọn)", "", "password", 'minlength="8" autocomplete="new-password"'))}<button class="btn btn-primary mt-4">Cập nhật hồ sơ</button></form>`;
  $("#profile").onsubmit = (e) => {
    e.preventDefault();
    return change("profile", Object.fromEntries(new FormData(e.target)));
  };
}
function noticePage() {
  $("main").innerHTML =
    header(
      "Thông báo",
      "200 thông báo gần nhất",
      btn("Đánh dấu đã đọc", "change('seen/0',{})", "check2-all"),
    ) +
    '<section class="panel">' +
    (D.notices
      .map(
        (n) =>
          `<button class="notice ${n.seen ? "" : "unread"}" onclick="readNotice(${n.id})">${icon(n.seen ? "envelope-open" : "envelope")} <div>${h(n.message)}<small>${time(n.createdAt)}</small></div></button>`,
      )
      .join("") || empty()) +
    "</section>";
}
function readNotice(id) {
  let dest = by("notices", id).page;
  return change("seen/" + id, {}, "Đã đọc", allowed(dest) ? dest : "calendar");
}
function auditPage() {
  $("main").innerHTML =
    header("Nhật ký hoạt động", "1.000 hoạt động gần nhất trong hệ thống.") +
    `<section class="panel pad">${searchBox()}${table(
      "Thời gian|Tài khoản|Thao tác|Chi tiết",
      D.audit.map((a) => [time(a.createdAt), h(a.actor), h(a.operation), h(a.detail)]),
    )}</section>`;
}
