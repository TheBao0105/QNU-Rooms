function excelPage() {
  const groups = can("MANAGER")
    ? {
        rooms: "Phòng học",
        schedule: "Thời khóa biểu",
        assets: "Thiết bị",
        ...(can() ? { users: "Tài khoản" } : {}),
        report: "Báo cáo tổng hợp",
      }
    : { assets: "Thiết bị" };
  $("main").innerHTML =
    header("Nhập xuất Excel", "Tệp .xlsx tối đa 4 MB và 1.000 dòng. Tải mẫu và giữ nguyên thứ tự cột.") +
    `<div class="panel pad">${table(
      "Dữ liệu|Tải xuống|Thêm từ Excel",
      Object.entries(groups).map(([k, v]) => [
        v,
        `<a class="btn btn-light" href="/api/excel/${k}">${icon("download")} Xuất Excel</a>`,
        k === "report"
          ? "—"
          : `<a class="btn btn-light" href="/api/excel/${k}?template=true">Tải mẫu</a> ${primary("Nhập tệp", `uploadForm('${k}')`, "upload")}`,
      ]),
    )}
 <h3 class="mt-4">Quy ước nhập dữ liệu</h3><ul>
 <li>Chỉ thêm bản ghi mới. Nếu có lỗi, toàn bộ tệp sẽ được hoàn tác.</li>
 <li>Phòng thuộc tòa và tầng đã tạo. Loại CLASS, LAB hoặc HALL. Trạng thái OPEN, REPAIR hoặc CLOSED.</li>
 <li>Thiết bị dùng GOOD, BROKEN, REPAIR hoặc RETIRED. Viết đúng “Máy tính” cho máy thực hành.</li>
 <li>Lịch dùng ngày yyyy-MM-dd, tiết 1 đến 12. Loại STUDY, EXTRA, EXAM, EVENT hoặc MAINTENANCE. Lịch nhập được duyệt trực tiếp.</li>
 <li>Tên phần mềm và tiện nghi cách nhau bằng dấu phẩy.</li>
 ${can() ? "<li>Vai trò ADMIN, MANAGER, LECTURER, STUDENT, TECH. Mật khẩu khởi tạo từ 8 ký tự, không xuất mật khẩu.</li>" : ""}
 </ul></div>`;
}
function uploadForm(key) {
  modal(
    "Nhập tệp Excel",
    field("file", "Chọn tệp .xlsx", "", "file", 'required accept=".xlsx"'),
    async (data) => {
      const form = new FormData();
      form.append("file", data.file);
      let res = await change("excel/" + key, form);
      flash("Đã thêm " + res.count + " dòng");
    },
    "Nhập dữ liệu",
  );
}
function dashboardPage() {
  $("main").innerHTML =
    header(
      "Thống kê sử dụng",
      "Tỷ lệ lấp lịch theo tuần, không tính các tiết bảo trì.",
      btn("Báo cáo Excel", "go('excel')", "download"),
    ) +
    `<div class="actions mb-3">${field("statsDate", "Tuần chứa ngày", D.today, "date", 'onchange="stats()"')}${select("statsBuilding", "Tòa nhà", { all: "Toàn trường", ...dict(D.buildings) }, "all", 'onchange="stats()"')}</div><div id="stats"></div>`;
  stats();
}
function stats() {
  const d = $("[name=statsDate]").value || D.today,
    b = $("[name=statsBuilding]").value;
  const start = addDay(d, -((new Date(d).getUTCDay() + 6) % 7)),
    end = addDay(start, 6);
  let rooms = D.rooms.filter((r) => b === "all" || building(r).id == b),
    ids = new Set(rooms.map((r) => r.id));
  let active = new Set(rooms.filter((r) => r.state === "OPEN").map((r) => r.id));
  let events = D.calendar.filter((x) => active.has(x.roomId) && x.studyDate >= start && x.studyDate <= end);
  let total = (arr) => arr.reduce((n, x) => n + x.endSlot - x.startSlot + 1, 0);
  let study = events.filter((x) => x.purpose !== "MAINTENANCE"),
    usable = 84 * active.size - total(events.filter((x) => x.purpose === "MAINTENANCE"));
  let tickets = D.tickets.filter(
    (t) => ids.has(t.roomId) && t.createdAt.slice(0, 10) >= start && t.createdAt.slice(0, 10) <= end,
  );
  const metrics = [
    ["Phòng hoạt động", active.size + " / " + rooms.length, "door-open"],
    ["Tỷ lệ lấp lịch", usable ? Math.round((total(study) * 1000) / usable) / 10 + "%" : "—", "pie-chart"],
    ["Sự cố mới", tickets.length, "tools"],
    ["Máy tính tốt", rooms.flatMap(pcs).filter((x) => x.state === "GOOD").length, "pc-display"],
  ];
  const ranked = rooms
    .map((r) => [r, total(study.filter((x) => x.roomId === r.id))])
    .sort((a, b) => b[1] - a[1]);
  const bars = (rows) =>
    rows
      .map(
        ([k, n]) =>
          `<div class="bar"><span>${h(k)}</span><div><i style="width:${(n * 100) / Math.max(1, ...rows.map((a) => a[1]))}%"></i></div><strong>${n}</strong></div>`,
      )
      .join("");
  $("#stats").innerHTML =
    `<p>${date(start)} – ${date(end)} · ${total(study)} / ${usable} tiết khả dụng · Chi phí các phiếu mở trong tuần ${money(tickets.reduce((n, t) => n + t.cost, 0))}</p>
 <div class="metrics">${metrics.map(([k, v, i]) => `<div class="panel pad"><div class="symbol">${icon(i)}</div><p>${k}</p><h1>${v}</h1></div>`).join("")}</div>
 <div class="split mt-3"><section class="panel pad"><h2>Số tiết theo ngày</h2>${bars(Array.from({ length: 7 }, (_, i) => [i === 6 ? "Chủ nhật" : "Thứ " + (i + 2), total(study.filter((x) => x.studyDate === addDay(start, i)))]))}</section>
 <section class="panel pad"><h2>Phòng có nhiều tiết nhất</h2>${bars(ranked.slice(0, 7).map(([r, n]) => [r.code, n]))}</section></div>
 <section class="panel pad mt-3"><h2>Phân bố lịch theo tiết</h2><p>Số phòng có lịch học, thi hoặc sự kiện theo từng tiết trong tuần</p>
 ${table(
   "Tiết|T2|T3|T4|T5|T6|T7|CN",
   Object.keys(slots).map((k) => [
     k,
     ...Array.from({ length: 7 }, (_, i) => {
       let n = study.filter(
         (x) => x.studyDate === addDay(start, i) && x.startSlot <= k && x.endSlot >= k,
       ).length;
       return `<div class="heat" style="background:rgba(30,100,230,${Math.min(0.6, (n * 2) / Math.max(1, active.size))})">${n}</div>`;
     }),
   ]),
 )}</section>`;
}
