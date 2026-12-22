"use strict";
const $ = (s) => document.querySelector(s),
  root = $("#root"),
  dlg = $("#modal");
const h = (v) =>
  String(v ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const icon = (i) => `<i class="bi bi-${i}" aria-hidden="true"></i>`;
const roles = {
  ADMIN: "Quản trị viên",
  MANAGER: "Cán bộ quản lý",
  LECTURER: "Giảng viên",
  STUDENT: "Sinh viên",
  TECH: "Kỹ thuật viên",
};
const types = { CLASS: "Phòng lý thuyết", LAB: "Phòng thực hành", HALL: "Hội trường" };
const states = {
  OPEN: "Hoạt động",
  REPAIR: "Đang sửa chữa",
  CLOSED: "Đã đóng",
  GOOD: "Hoạt động",
  BROKEN: "Hư hỏng",
  RETIRED: "Ngừng dùng",
  PENDING: "Chờ duyệt",
  APPROVED: "Đã duyệt",
  REJECTED: "Từ chối",
  CANCELLED: "Đã hủy",
  REPLACED: "Đã đổi",
  IN_USE: "Đã nhận phòng",
  DONE: "Hoàn thành",
  NEW: "Mới báo",
  ASSIGNED: "Đã phân công",
  FIXED: "Đã sửa",
  DISMISSED: "Đã bỏ qua",
};
const purposes = {
  STUDY: "Lịch học",
  EXTRA: "Học bù",
  EXAM: "Lịch thi",
  EVENT: "Sự kiện",
  MAINTENANCE: "Bảo trì",
};
const nav = {
  search: ["Tra cứu phòng", "search"],
  calendar: ["Lịch sử dụng", "calendar3"],
  map: ["Sơ đồ trường", "map"],
  bookings: ["Đăng ký phòng", "journal-check", "MANAGER LECTURER TECH"],
  dashboard: ["Thống kê", "grid", "MANAGER"],
  rooms: ["Phòng học", "door-open", "MANAGER"],
  buildings: ["Tòa nhà & tầng", "buildings", "MANAGER"],
  assets: ["Thiết bị", "pc-display", "TECH MANAGER"],
  tickets: ["Sự cố & bảo trì", "tools"],
  excel: ["Nhập xuất Excel", "file-earmark-spreadsheet", "MANAGER TECH"],
  users: ["Tài khoản", "people", "ADMIN"],
  audit: ["Nhật ký", "clock-history", "ADMIN"],
  notices: ["Thông báo", "bell"],
  profile: ["Hồ sơ cá nhân", "person-circle"],
  room: ["Thông tin phòng", "door-open"],
};
let D, S, page, flashTimer, routeId;
const can = (...rs) => D.me.role === "ADMIN" || rs.includes(D.me.role);
const allowed = (k) => nav[k] && (!nav[k][2] || can(...nav[k][2].split(" ")));
const by = (key, id) => D[key].find((x) => x.id == id);
const room = (id) => by("rooms", id) || {},
  floor = (r) => by("floors", r.floorId) || {},
  building = (r) => by("buildings", floor(r).buildingId) || {};
const items = (r) => D.assets.filter((x) => x.roomId == r.id),
  pcs = (r) => items(r).filter((x) => x.kind === "Máy tính");
const date = (d) => (d ? d.slice(0, 10).split("-").reverse().join("/") : "");
const time = (d) => (d ? date(d) + " · " + d.slice(11, 16) : "");
const addDay = (d, n) => {
  let t = new Date(d + "T12:00:00Z");
  t.setUTCDate(t.getUTCDate() + n);
  return t.toISOString().slice(0, 10);
};
const money = (n) => Number(n).toLocaleString("vi-VN") + " ₫";
const dict = (arr, key = "code") =>
  Object.fromEntries(arr.map((x) => [x.id, typeof key === "function" ? key(x) : x[key]]));
const field = (name, label, value = "", type = "text", attrs = "") =>
  `<label class="field"><span>${label}</span><input name="${name}" type="${type}" class="form-control" value="${h(value)}" ${attrs}></label>`;
const options = (data, value) =>
  Object.entries(data)
    .map(([k, v]) => `<option value="${h(k)}" ${String(value) == k ? "selected" : ""}>${h(v)}</option>`)
    .join("");
const select = (name, label, data, value = "", attrs = "") =>
  `<label class="field"><span>${label}</span><select class="form-select" name="${name}" ${attrs}>${options(data, value)}</select></label>`;
const num = (key, label, value = 0, min = 0, max = 100000) =>
  field(key, label, value, "number", `required min="${min}" max="${max}"`);
const btn = (title, action, i = "", style = "light") =>
  `<button type="button" class="btn btn-${style}" onclick="${action}">${i ? icon(i) : ""}${title}</button>`;
const primary = (title, action, i = "plus-lg") => btn(title, action, i, "primary");
const editBtn = (action, title = "Sửa") => btn(title, action, "pencil");
const status = (k) =>
  `<span class="tag ${["OPEN", "GOOD", "APPROVED", "DONE", "FIXED"].includes(k) ? "green" : ["PENDING", "REPAIR", "ASSIGNED", "NEW"].includes(k) ? "amber" : ["BROKEN", "REJECTED"].includes(k) ? "red" : "gray"}">${h(states[k] || k)}</span>`;
const header = (name, sub = "", actions = "") =>
  `<div class="heading"><div><h1>${name}</h1><p>${sub}</p></div><div class="actions">${actions}</div></div>`;
const empty = (msg = "Chưa có dữ liệu") => `<div class="empty">${icon("inbox")}${msg}</div>`;
const table = (titles, rows) =>
  `<div class="table-responsive"><table class="table align-middle"><thead><tr>${titles
    .split("|")
    .map((t) => "<th>" + t + "</th>")
    .join(
      "",
    )}</tr></thead><tbody>${rows.map((row) => "<tr>" + row.map((v) => "<td>" + (v ?? "—") + "</td>").join("") + "</tr>").join("")}</tbody></table>${rows.length ? "" : empty()}</div>`;
const searchBox = (ph = "Tìm kiếm…") =>
  `<input class="form-control query" placeholder="${ph}" aria-label="${ph}" oninput="filterRows(this)">`;
function filterRows(el) {
  document
    .querySelectorAll("main tbody tr")
    .forEach((r) => (r.hidden = !r.textContent.toLowerCase().includes(el.value.toLowerCase())));
}
function flash(msg) {
  $("#flash").textContent = msg;
  $("#flash").classList.add("visible");
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => $("#flash").classList.remove("visible"), 4200);
}
function fail(err) {
  let el = dlg.open ? $("#modal .error") : $("#login .error");
  if (el) {
    el.textContent = err.message;
    el.scrollIntoView({ block: "nearest" });
  } else flash(err.message);
}
window.addEventListener("unhandledrejection", (e) => fail(e.reason));
async function api(path, data) {
  const file = data instanceof FormData,
    form = data instanceof URLSearchParams;
  const r = await fetch(
    path.startsWith("/") ? path : "/api/" + path,
    data === undefined
      ? {}
      : {
          method: "POST",
          headers: {
            "X-CSRF-TOKEN": S.csrf,
            ...(!file && !form ? { "Content-Type": "application/json" } : {}),
          },
          body: file || form ? data : JSON.stringify(data),
        },
  );
  const txt = await r.text();
  let value;
  try {
    value = JSON.parse(txt);
  } catch {}
  if (!r.ok) {
    if (r.status === 401 && path === "view") return null;
    if (r.status === 401 && path != "/login") {
      await init();
      throw Error("Vui lòng đăng nhập lại");
    }
    throw Error(
      value?.message ||
        (path === "/login"
          ? "Sai thông tin đăng nhập hoặc tài khoản đã khóa."
          : "Không thể lưu dữ liệu. Kiểm tra các trường hoặc tải lại trang."),
    );
  }
  return value;
}
function modal(title, html, save, submit = "Lưu thay đổi", wide = false) {
  dlg.className = wide ? "wide" : "";
  dlg.innerHTML = `<div class="modal-title"><h2>${title}</h2>${btn("", "dlg.close()", "x-lg")}</div><form id="editor"><div class="body">${html}<div role="alert" class="error"></div></div>${save ? `<footer>${btn("Hủy", "dlg.close()")}<button class="btn btn-primary" type="submit">${submit}</button></footer>` : ""}</form>`;
  if (!dlg.open) dlg.showModal();
  dlg.scrollTop = 0;
  $("#editor").onsubmit = async (e) => {
    e.preventDefault();
    if (!save) return;
    let b = e.submitter;
    b.disabled = true;
    try {
      let ok = await save(Object.fromEntries(new FormData(e.target)));
      if (ok !== false) dlg.close();
    } catch (ex) {
      fail(ex);
    } finally {
      b.disabled = false;
    }
  };
}
async function change(path, data, msg = "Đã lưu thay đổi", dest) {
  let res = await api(path, data);
  D = await api("view");
  if (!D) return init();
  dlg.close();
  if (dest && dest !== page) go(dest);
  else render();
  flash(msg);
  return res;
}
const brand = `<div class="brand"><img width="42" src="mark.svg" alt=""><div>QNU <strong>Rooms</strong><small>Đại học Quy Nhơn</small></div></div>`;
async function init() {
  S = await api("session");
  D = await api("view");
  dlg.close();
  if (D) {
    render();
    return;
  }
  root.innerHTML = `<div class="login-page"><section class="cover"><div>${brand}<h1>Phòng học và<br>phòng thực hành</h1><p>Trường Đại học Quy Nhơn</p></div></section>
 <section class="login-panel"><form id="login">${brand}<h1>Đăng nhập</h1><p>Truy cập hệ thống quản lý và tra cứu phòng.</p>
 ${field("username", "Tên đăng nhập", "", "text", 'autocomplete="username" placeholder="Nhập tên đăng nhập" required')}
 <div class="password">${field("password", "Mật khẩu", "", "password", 'autocomplete="current-password" placeholder="Nhập mật khẩu" required')}<button type="button" aria-label="Hiện mật khẩu" onclick="let p=this.parentNode.querySelector('input');p.type=p.type==='text'?'password':'text';this.firstChild.classList.toggle('bi-eye-slash')">${icon("eye")}</button></div>
 <div class="error" role="alert"></div><button type="submit" class="btn btn-primary w-100">Đăng nhập ${icon("arrow-right")}</button>
 ${
   S.demo
     ? `<div class="demo"><b>${icon("mortarboard")} Trải nghiệm với dữ liệu mẫu</b><div class="actions">${Object.entries(
         { admin: "ADMIN", quanly: "MANAGER", giangvien: "LECTURER", sinhvien: "STUDENT", kythuat: "TECH" },
       )
         .map(([k, v]) => btn(roles[v], `demoLogin('${k}')`))
         .join("")}</div></div>`
     : ""
 }
 </form></section></div>`;
  $("#login").onsubmit = async (e) => {
    e.preventDefault();
    let fd = new URLSearchParams(new FormData(e.target));
    await api("/login", fd);
    await init();
  };
}
function demoLogin(u) {
  let f = $("#login");
  f.username.value = u;
  f.password.value = "Qnu@2026";
  f.requestSubmit();
}
async function logout() {
  filters = {};
  weekDate = null;
  await api("/logout", {});
  history.replaceState(null, "", location.pathname);
  await init();
}
function go(dest) {
  dlg.close();
  if (location.hash === "#" + dest) render();
  else location.hash = dest;
}
window.onhashchange = () => {
  if (D) {
    dlg.close();
    render();
    window.scrollTo(0, 0);
  }
};
function render() {
  [page, routeId] = location.hash.slice(1).split("/");
  if (!Object.hasOwn(nav, page) || !allowed(page)) page = "search";
  const links = (keys) =>
    keys
      .filter(allowed)
      .map(
        (k) =>
          `<a class="${page === k ? "active" : ""}" href="#${k}">${icon(nav[k][1])}${nav[k][0]}${k === "bookings" && D.bookings.some((b) => b.state === "PENDING") ? `<b>${D.bookings.filter((b) => b.state === "PENDING").length}</b>` : ""}</a>`,
      )
      .join("");
  const adminLinks = links(["users", "audit"]);
  root.innerHTML = `<div class="shell"><div class="shade" onclick="toggleMenu()"></div><aside>${brand}
 <nav><small>Không gian học tập</small>${links(["search", "calendar", "map", "bookings"])}
 <small>Quản lý</small>${links(["dashboard", "rooms", "buildings", "assets", "tickets", "excel"])}
 ${adminLinks ? "<small>Hệ thống</small>" + adminLinks : ""}</nav>
 <div class="person"><button onclick="go('profile')"><b>${h(
   D.me.name
     .split(" ")
     .slice(-2)
     .map((x) => x[0])
     .join(""),
 )}</b><div>${h(D.me.name)}<small>${roles[D.me.role]}</small></div></button><button title="Đăng xuất" aria-label="Đăng xuất" onclick="logout()">${icon("box-arrow-right")}</button></div></aside>
 <div class="content"><div class="top"><button class="mobile" onclick="toggleMenu()">${icon("list")}</button><span class="school">Trường Đại học Quy Nhơn</span>
 <div class="actions">${D.demo ? '<span class="sample">Dữ liệu mẫu</span>' : ""}<span class="today">${icon("calendar4-week")} ${date(D.today)}</span>
 <button class="bell" title="Thông báo" onclick="go('notices')">${icon("bell")}<b id="badge"></b></button></div></div>
 <main></main></div></div>`;
  document.title = nav[page][0] + " • QNU Rooms";
  badge();
  const views = {
    search: searchPage,
    room: detailPage,
    calendar: calendarPage,
    map: mapPage,
    bookings: bookingPage,
    rooms: roomAdmin,
    buildings: buildingPage,
    assets: assetPage,
    tickets: ticketPage,
    excel: excelPage,
    users: userPage,
    audit: auditPage,
    profile: profilePage,
    notices: noticePage,
    dashboard: dashboardPage,
  };
  views[page]();
}
function toggleMenu() {
  $(".shell").classList.toggle("expanded");
}
function badge() {
  if ($("#badge")) $("#badge").textContent = D.notices.filter((n) => !n.seen).length || "";
}
setInterval(async () => {
  if (!D || document.hidden || dlg.open) return;
  try {
    let next = await api("view");
    if (!next || next.me.id !== D?.me.id) return init();
    D = next;
    badge();
    if (["notices", "bookings"].includes(page) && !$("main input:focus")) render();
  } catch {}
}, 45000);
