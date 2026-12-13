// Điểm vào của app: router theo hash, thanh điều hướng, bảo vệ route theo quyền.
import { isConfigured } from "./config.js";
import { state, subscribe, isAdmin, cartCount } from "./state.js";
import { esc, nextParam } from "./util.js";

const $app = document.getElementById("app");
const $header = document.getElementById("header");

let cleanup = null;
let lastKey = null;

function renderSetupHelp() {
  $header.innerHTML = `<div class="topbar"><a class="brand" href="#/menu">☀️ Nắng Sớm <span>Coffee</span></a></div>`;
  $app.innerHTML = `
    <section class="view"><div class="card notice">
      <h1>Chưa cấu hình Firebase</h1>
      <p>Mở file <code>public/js/config.js</code> và dán cấu hình Firebase web app của nhóm vào (apiKey, projectId, appId...).</p>
      <p>Xem hướng dẫn từng bước trong <code>README.md</code>.</p>
    </div></section>`;
}

function authKey() {
  return `${state.authReady}|${state.user?.uid || ""}|${state.profile?.role || ""}`;
}

function currentPath() {
  const h = (location.hash.replace(/^#/, "") || "/menu").split("?")[0];
  return h || "/menu";
}

function redirect(path) {
  location.replace(location.pathname + location.search + "#" + path);
}

function renderHeader() {
  const path = currentPath();
  const link = (href, label, extra = "") =>
    `<a href="#${href}" class="${path === href ? "active" : ""}">${label}${extra}</a>`;
  const count = cartCount();
  const badge = count ? `<span class="badge">${count}</span>` : "";
  let nav = link("/menu", "Menu") + link("/cart", "Giỏ hàng", badge);
  if (state.user) nav += link("/orders", "Đơn của tôi");
  if (isAdmin()) nav += link("/admin", "Quản lý");
  const who = state.user
    ? `<span class="who">${esc(state.profile?.displayName || state.user.email || "")}</span>
       <button class="btn small ghost" data-action="logout">Đăng xuất</button>`
    : `<a class="btn small" href="#/login">Đăng nhập</a>`;
  $header.innerHTML = `
    <div class="topbar">
      <a class="brand" href="#/menu">☀️ Nắng Sớm <span>Coffee</span></a>
      <div class="right">${who}</div>
    </div>
    <nav class="nav">${nav}</nav>`;
}

const loadingView = () => ($app.innerHTML = `<section class="view"><p class="muted center">Đang tải...</p></section>`);

const forbiddenView = () =>
  ($app.innerHTML = `<section class="view"><div class="card notice"><h1>Không có quyền truy cập</h1>
    <p>Trang này chỉ dành cho chủ quán / nhân viên.</p><a class="btn" href="#/menu">Về menu</a></div></section>`);

const notFoundView = () =>
  ($app.innerHTML = `<section class="view"><div class="card notice"><h1>Không tìm thấy trang</h1>
    <a class="btn" href="#/menu">Về menu</a></div></section>`);

// Mỗi route: { auth: cần đăng nhập, admin: cần quyền admin, load: () => import(...) }
const ROUTES = {
  "/menu": { load: () => import("./views/menu.js").then((m) => m.renderMenu) },
  "/cart": { load: () => import("./views/cart.js").then((m) => m.renderCart) },
  "/login": { guestOnly: true, load: () => import("./views/auth.js").then((m) => m.renderLogin) },
  "/register": { guestOnly: true, load: () => import("./views/auth.js").then((m) => m.renderRegister) },
  "/orders": { auth: true, load: () => import("./views/orders.js").then((m) => m.renderOrders) },
  "/admin": { admin: true, load: () => import("./views/admin.js").then((m) => m.renderAdminOrders) },
  "/admin/menu": { admin: true, load: () => import("./views/admin.js").then((m) => m.renderAdminMenu) },
  "/admin/stats": { admin: true, load: () => import("./views/admin.js").then((m) => m.renderAdminStats) },
};

let routeSeq = 0;
async function route() {
  if (state.registering) return; // đang tạo tài khoản: giữ nguyên màn hình
  const seq = ++routeSeq;
  if (cleanup) {
    try {
      cleanup();
    } catch (e) {
      console.error(e);
    }
    cleanup = null;
  }
  renderHeader();
  if (!state.authReady) return loadingView();
  lastKey = authKey();

  const path = currentPath();
  const r = ROUTES[path];
  if (!r) return notFoundView();
  if (r.guestOnly && state.user) return redirect(nextParam() || "/menu");
  if (r.auth && !state.user) return redirect(`/login?next=${encodeURIComponent(path)}`);
  if (r.admin) {
    if (!state.user) return redirect(`/login?next=${encodeURIComponent(path)}`);
    if (!isAdmin()) return forbiddenView();
  }

  try {
    const render = await r.load();
    if (seq !== routeSeq) return; // người dùng đã chuyển trang trong lúc đang tải
    cleanup = render($app) || null;
    window.scrollTo(0, 0);
  } catch (err) {
    console.error(err);
    $app.innerHTML = `<section class="view"><div class="card notice"><h1>Có lỗi khi tải trang</h1><p>${esc(err.message)}</p></div></section>`;
  }
}

async function main() {
  if (!isConfigured) return renderSetupHelp();

  const { auth, signOut } = await import("./firebase.js");
  const { startSession } = await import("./session.js");
  const { go } = await import("./util.js");

  $header.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-action='logout']");
    if (!btn) return;
    go("/menu");
    await signOut(auth);
  });

  // Khi state đổi: cập nhật header (giỏ hàng, tên); chỉ dựng lại trang nếu quyền đăng nhập đổi.
  subscribe(() => {
    if (state.registering) return;
    renderHeader();
    if (authKey() !== lastKey) route();
  });
  window.addEventListener("hashchange", route);

  loadingView();
  renderHeader();
  startSession();
}

main().catch((err) => {
  console.error(err);
  $app.innerHTML = `<section class="view"><div class="card notice"><h1>Không khởi động được app</h1><p>${esc(err.message)}</p></div></section>`;
});
