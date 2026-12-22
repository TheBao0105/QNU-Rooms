let filters = {},
  matches = [],
  searchVersion = 0,
  displayMode = "cards",
  limit = 9;
const slots = Object.fromEntries(Array.from({ length: 12 }, (_, i) => [i + 1, "Tiết " + (i + 1)]));
const slotFields = (q) =>
  field("studyDate", "Ngày sử dụng", q.studyDate || D.today, "date", "required") +
  select("startSlot", "Từ tiết", slots, q.startSlot || 1) +
  select("endSlot", "Đến tiết", slots, q.endSlot || 3);
const typeIcon = (r) => icon(r.type === "LAB" ? "pc-display" : r.type === "HALL" ? "mic" : "easel2");
const at = (r) => h(building(r).code) + " · " + h(floor(r).label);
const assetNames = (r) =>
  [
    ...new Set([
      ...(r.amenities || "").split(",").map((x) => x.trim()),
      ...items(r)
        .filter((a) => a.state === "GOOD")
        .map((a) => a.kind),
    ]),
  ].filter(Boolean);
function availability(r, d = D.today, start = 1, end = 3) {
  if (r.state !== "OPEN") return status(r.state);
  const busy = D.calendar.find(
    (b) => b.roomId === r.id && b.studyDate === d && b.startSlot <= end && b.endSlot >= start,
  );
  return busy
    ? `<span class="tag red">${busy.purpose === "MAINTENANCE" ? "Bảo trì" : "Có lịch"}</span>`
    : '<span class="tag green">Còn trống</span>';
}
const roomLink = (r) => `<a class="code" href="#room/${r.id}">${h(r.code)}</a>`;
const roomOptions = () => dict(D.rooms);
const photo = (x) =>
  /^https?:\/\/[^ ]+$/i.test(x || "")
    ? `<img class="photo" alt="Ảnh minh họa" referrerpolicy="no-referrer" src="${h(x)}">`
    : "";
function searchPage() {
  let q = filters;
  $("main").innerHTML =
    header(
      "Tra cứu phòng",
      "Tìm phòng học và phòng thực hành phù hợp với lịch của bạn.",
      btn("Xem sơ đồ", "go('map')", "map"),
    ) +
    `<form class="panel filters" id="filters"><div class="quick">
 ${field("keyword", "Từ khóa", q.keyword, "search", 'placeholder="Mã phòng, tên phòng…"')}
 ${select("type", "Loại phòng", { "": "Tất cả loại phòng", ...types }, q.type)}
 ${slotFields(q)}
 <button class="btn btn-primary">${icon("search")} Tìm phòng</button></div>
 <div class="advanced" ${q.open ? "" : "hidden"}>
 ${select("building", "Tòa nhà", { ...dict(D.buildings), all: "Tất cả tòa nhà" }, q.building || "all")}
 ${field("level", "Tầng", q.level, "number", 'placeholder="Mọi tầng"')}
 ${field("size", "Số người", q.size, "number", 'min="0" placeholder="Sĩ số"')}
 ${field("pcs", "Số máy tối thiểu", q.pcs, "number", 'min="0" placeholder="0"')}
 ${field("software", "Phần mềm", q.software, "text", 'placeholder="SQL Server, Python"')}
 ${field("needs", "Tiện nghi", q.needs, "text", 'placeholder="Máy chiếu, Micro"')}
 ${field("department", "Đơn vị quản lý", q.department)}
 ${select("preferred", "Ưu tiên tòa nhà", { ...dict(D.buildings), all: "Không ưu tiên" }, q.preferred || "all")}
 ${field("teacher", "Mã giảng viên", q.teacher)}${field("classCode", "Lớp học phần", q.classCode)}
 </div>
 <div class="filter-foot"><button class="link" type="button" onclick="let a=$('.advanced');a.hidden=!a.hidden;this.lastElementChild.classList.toggle('bi-chevron-up')">${icon("sliders")} Bộ lọc nâng cao ${icon("chevron-down")}</button>
 <label class="form-check form-switch"><input type="checkbox" name="only" class="form-check-input" ${q.only ? "checked" : ""} onchange="findRooms()">Chỉ hiện phòng phù hợp</label>
 <button class="link muted" type="button" onclick="filters={};searchPage()">${icon("arrow-counterclockwise")} Đặt lại</button></div></form>
 <div id="results"></div>`;
  $("#filters").onsubmit = (e) => {
    e.preventDefault();
    findRooms();
  };
  findRooms();
}
async function findRooms() {
  const v = ++searchVersion;
  let q = Object.fromEntries(new FormData($("#filters")));
  q.open = !$(".advanced").hidden;
  if (+q.startSlot > +q.endSlot) {
    flash("Tiết bắt đầu phải trước hoặc bằng tiết kết thúc");
    return;
  }
  let data = await api("suggest" + (q.preferred !== "all" ? "?preferred=" + q.preferred : ""), {
    studyDate: q.studyDate,
    startSlot: q.startSlot,
    endSlot: q.endSlot,
    size: +q.size,
    pcs: +q.pcs,
    software: q.software,
    needs: q.needs,
    classCode: q.classCode,
    teacher: q.teacher,
  });
  if (!$("#results") || v !== searchVersion) return;
  filters = q;
  limit = 9;
  matches = data.filter((m) => {
    let r = room(m.roomId);
    return (
      (!q.type || q.type === r.type) &&
      (q.building === "all" || building(r).id == q.building) &&
      (!q.level || floor(r).levelNo == q.level) &&
      [r.code, r.name].join(" ").toLowerCase().includes(q.keyword.trim().toLowerCase()) &&
      (r.department || "").toLowerCase().includes(q.department.toLowerCase())
    );
  });
  drawMatches();
}
function drawMatches() {
  const q = filters,
    good = matches.filter((m) => !m.reasons.length),
    list = q.only ? good : matches;
  $("#results").innerHTML =
    `<div class="resulthead"><div><h2>Danh sách phòng <span>${list.length}</span></h2><p>${good.length} phòng phù hợp · ${date(q.studyDate)} · Tiết ${q.startSlot}–${q.endSlot}</p></div>
 <div class="actions"><span class="order">${icon("sort-down")} Phù hợp nhất</span><div class="switch"><button title="Dạng thẻ" class="${displayMode === "cards" ? "on" : ""}" onclick="displayMode='cards';drawMatches()">${icon("grid")}</button><button title="Dạng bảng" class="${displayMode === "list" ? "on" : ""}" onclick="displayMode='list';drawMatches()">${icon("list-ul")}</button></div></div></div>` +
    (!list.length
      ? empty("Không tìm thấy phòng. Thử thay đổi bộ lọc.")
      : displayMode === "cards"
        ? `<div class="room-grid">${list
            .slice(0, limit)
            .map((m) => {
              let r = room(m.roomId);
              return `<article class="panel room-card"><div class="line"><div class="symbol ${r.type}">${typeIcon(r)}</div><div><h3>${roomLink(r)}</h3><span>${types[r.type]}</span></div>${availability(r, q.studyDate, +q.startSlot, +q.endSlot)}</div>
 <div class="facts"><span>${icon("geo-alt")} ${at(r)}</span><span>${icon("people")} ${r.capacity} chỗ</span>${r.type === "LAB" ? `<span>${icon("pc-display")} ${m.computers} máy</span>` : ""}</div>
 <div class="facilities">${assetNames(r)
   .slice(0, 3)
   .map((x) => `<span>${h(x)}</span>`)
   .join("")}</div>
 <div class="cardfoot"><button class="link score" onclick="explain(${r.id})">${m.reasons.length ? h(m.reasons[0]) : icon("stars") + " " + m.score + " điểm"}</button>
 <a href="#room/${r.id}">Chi tiết ${icon("arrow-right")}</a></div></article>`;
            })
            .join("")}</div>` +
          (limit < list.length
            ? `<div class="text-center mt-4">${btn("Xem thêm phòng", "limit+=9;drawMatches()", "chevron-down")}</div>`
            : "")
        : table(
            "Phòng|Loại|Vị trí|Chỗ|Máy phù hợp|Tình trạng|Đánh giá",
            list.map((m) => {
              let r = room(m.roomId);
              return [
                roomLink(r),
                types[r.type],
                at(r),
                r.capacity,
                m.computers,
                availability(r, q.studyDate, +q.startSlot, +q.endSlot),
                btn(m.reasons.length ? h(m.reasons[0]) : m.score + " điểm", `explain(${r.id})`),
              ];
            }),
          ));
}
function explain(id) {
  const m = matches.find((x) => x.roomId === id);
  modal(
    "Đánh giá " + h(room(id).code),
    m.reasons.length
      ? `<p>Phòng chưa phù hợp</p><ul>${m.reasons.map((x) => "<li>" + h(x) + "</li>").join("")}</ul>`
      : table(
          "Tiêu chí|Điểm",
          Object.entries(m.points).map(([k, v], i) => [k, v + " / " + [35, 25, 20, 10, 10][i]]),
        ) +
          `<h3 class="mt-3">Tổng điểm ${m.score}/100</h3><p>Điểm cân bằng ưu tiên phòng còn nhiều tiết trống trong ngày. Điểm thiết bị dựa vào tỷ lệ thiết bị hoạt động.</p>` +
          bookButton(id),
  );
}
function bookButton(id) {
  return can("LECTURER", "MANAGER") ? primary("Đăng ký phòng", `bookingForm(${id})`, "calendar-plus") : "";
}
function detailPage() {
  let r = room(routeId);
  if (!r.id) {
    $("main").innerHTML = empty("Không tìm thấy phòng");
    return;
  }
  const computers = pcs(r),
    next = D.calendar.filter((b) => b.roomId === r.id && b.studyDate >= D.today).sort(sortDate);
  $("main").innerHTML =
    `<a class="back" href="#search">${icon("arrow-left")} Tra cứu phòng</a>` +
    header(
      h(r.code) + " · " + h(r.name),
      at(r) + " · " + h(r.department),
      btn("Mã QR", `qr(${r.id})`, "qr-code") +
        btn("Báo sự cố", `ticketForm(${r.id})`, "tools") +
        bookButton(r.id),
    ) +
    `<div class="split"><section class="panel pad"><h2>Thông tin phòng</h2>${photo(r.photo)}
 ${table("Thuộc tính|Chi tiết", [
   ["Trạng thái", status(r.state)],
   ["Loại phòng", types[r.type]],
   ["Sức chứa", r.capacity + " người"],
   ["Diện tích", r.area + " m²"],
   ["Tiện nghi", h(assetNames(r).join(", "))],
   ["Nội quy", h(r.notes) || "—"],
 ])}
 ${btn("Xem sơ đồ tầng", `go('map/${r.id}')`, "map")}</section>
 <section class="panel pad"><h2>Lịch sắp tới</h2>${table(
   "Ngày|Tiết|Hoạt động",
   next.slice(0, 6).map((b) => [date(b.studyDate), b.startSlot + "–" + b.endSlot, h(b.title)]),
 )}
 ${btn("Xem lịch tuần", `go('calendar/${r.id}')`, "calendar-week")}</section></div>
 ${
   computers.length
     ? `<section class="panel pad mt-3"><h2>Sơ đồ máy tính · ${computers.filter((a) => a.state === "GOOD").length}/${computers.length} máy hoạt động</h2>
 <p>Chọn một máy để xem cấu hình hoặc báo sự cố. Thứ tự theo mã máy.</p><div class="board">Bảng giảng dạy</div>
 <div class="computers">${computers
   .sort((a, b) => a.code.localeCompare(b.code))
   .map(
     (x) =>
       `<button title="${h(x.code)}" class="${x.state}" onclick="assetInfo(${x.id})">${icon("pc-display-horizontal")} ${h(x.code.split("-").pop())}</button>`,
   )
   .join("")}</div></section>`
     : ""
 }
 <section class="panel pad mt-3"><h2>Thiết bị trong phòng</h2>${assetTable(items(r))}</section>`;
}
function qr(id) {
  modal(
    "Mã QR · " + h(room(id).code),
    `<div class="text-center"><img width="270" class="mw-100" src="/api/qr/${id}" alt="Mã QR"><p>${h(S.base)}/#room/${id}</p><a class="btn btn-primary" download="QNU-${id}.png" href="/api/qr/${id}">${icon("download")} Tải mã QR</a>${/localhost|127\.0\.0\.1/.test(S.base) ? '<p class="mt-3">Địa chỉ nội bộ chỉ dùng trên máy này. Cần cấu hình PUBLIC_URL cho điện thoại.</p>' : ""}</div>`,
  );
}
function mapPage() {
  let r = room(routeId);
  let b = building(r).id || D.buildings[0]?.id;
  $("main").innerHTML =
    header("Sơ đồ trường", "Sơ đồ 2D minh họa · Chọn tòa nhà để xem các tầng và phòng.") +
    `<div class="campus">${D.buildings.map((x) => `<button id="pin${x.id}" style="left:${x.x}%;top:${x.y}%" onclick="floorMap(${x.id})">${icon("buildings")} ${h(x.code)}</button>`).join("")}<span>Sân trung tâm</span></div>
 <div class="panel pad mt-3"><div class="actions">${select("buildingId", "Tòa nhà", dict(D.buildings, "name"), b, 'onchange="floorMap(+this.value)"')}<div id="floorSelect"></div></div><div id="plan"></div></div>`;
  if (b) floorMap(b, r.floorId);
}
function floorMap(b, f) {
  const list = D.floors.filter((x) => x.buildingId == b).sort((x, y) => x.levelNo - y.levelNo);
  f = f || list[0]?.id;
  document
    .querySelectorAll(".campus button")
    .forEach((x) => x.classList.toggle("active", x.id === "pin" + b));
  $("[name=buildingId]").value = b;
  $("#floorSelect").innerHTML = select(
    "floor",
    "Tầng",
    dict(list, "label"),
    f,
    `onchange="floorMap(${b},+this.value)"`,
  );
  let rooms = D.rooms.filter((r) => r.floorId == f).sort((x, y) => x.positionNo - y.positionNo);
  $("#plan").innerHTML =
    `<p class="mt-3">${h(by("buildings", b).location)} · ${rooms.length} phòng · Hôm nay, tiết 1–3</p><div class="floor-grid">${rooms.map((r) => `<a class="${r.id == routeId ? "highlight" : ""}" href="#room/${r.id}">${typeIcon(r)} <strong>${h(r.code)}</strong><small>${r.capacity} chỗ</small>${availability(r)}</a>`).join("")}</div><div class="board">Hành lang · Lối vào ${icon("arrow-up")}</div>`;
}
