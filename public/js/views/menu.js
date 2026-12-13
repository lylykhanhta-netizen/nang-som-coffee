// Menu: xem món theo danh mục, thêm vào giỏ.
import { state, subscribe, addToCart, setQty, qtyInCart, isAdmin } from "../state.js";
import { CATEGORIES, CATEGORY_EMOJI, esc, fmtVND, mount } from "../util.js";

export function renderMenu(root) {
  const wrap = mount(root);
  let activeCat = "Tất cả";

  const productCard = (p) => {
    const off = p.available === false;
    const qty = qtyInCart(p.id);
    let control;
    if (off) control = `<span class="tag off">Hết món</span>`;
    else if (qty === 0) control = `<button class="btn small primary" data-add="${esc(p.id)}">Thêm</button>`;
    else
      control = `<div class="stepper" role="group" aria-label="Số lượng ${esc(p.name)}">
          <button data-dec="${esc(p.id)}" aria-label="Giảm">−</button><span>${qty}</span>
          <button data-inc="${esc(p.id)}" aria-label="Tăng">+</button></div>`;
    return `
      <article class="card product ${off ? "is-off" : ""}">
        <div class="thumb" aria-hidden="true">${CATEGORY_EMOJI[p.category] || "☕"}</div>
        <div class="info">
          <h3>${esc(p.name)}</h3>
          ${p.description ? `<p class="desc">${esc(p.description)}</p>` : ""}
          <div class="row"><strong class="price">${fmtVND(p.price)}</strong>${control}</div>
        </div>
      </article>`;
  };

  const draw = () => {
    const cats = ["Tất cả", ...CATEGORIES];
    const tabs = cats
      .map((c) => `<button class="chip ${c === activeCat ? "active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`)
      .join("");

    let body;
    if (!state.productsReady) {
      body = `<p class="muted center">Đang tải menu...</p>`;
    } else {
      const list = state.products.filter((p) => activeCat === "Tất cả" || p.category === activeCat);
      if (!list.length) {
        body = state.products.length
          ? `<p class="muted center">Chưa có món nào trong danh mục này.</p>`
          : `<div class="card notice"><p>Menu đang được cập nhật, bạn quay lại sau nhé.</p>
             ${isAdmin() ? `<a class="btn" href="#/admin/menu">Thêm món</a>` : ""}</div>`;
      } else {
        body = `<div class="grid">${list.map(productCard).join("")}</div>`;
      }
    }

    wrap.innerHTML = `
      <div class="hero">
        <h1>Đặt trước, đến là có ☀️</h1>
        <p>Chọn món, chọn giờ lấy. Không cần xếp hàng giờ cao điểm.</p>
      </div>
      <div class="chips" role="tablist">${tabs}</div>
      ${body}`;
  };

  wrap.addEventListener("click", (e) => {
    const t = e.target.closest("button");
    if (!t) return;
    if (t.dataset.cat) {
      activeCat = t.dataset.cat;
      return draw();
    }
    const id = t.dataset.add || t.dataset.inc || t.dataset.dec;
    if (!id) return;
    const product = state.products.find((p) => p.id === id);
    if (t.dataset.add || t.dataset.inc) addToCart(product);
    else setQty(id, qtyInCart(id) - 1);
  });

  draw();
  return subscribe(draw);
}
