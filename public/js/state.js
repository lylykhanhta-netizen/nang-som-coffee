// State chung của app: người dùng, hồ sơ, menu, giỏ hàng. Giỏ hàng lưu trong localStorage.

const CART_KEY = "nangsom_cart_v1";

function loadCart() {
  try {
    const raw = localStorage.getItem(CART_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr)
      ? arr.filter((i) => i && i.productId && Number.isInteger(i.qty) && i.qty > 0 && Number(i.price) >= 0)
      : [];
  } catch {
    return [];
  }
}

function saveCart() {
  try {
    localStorage.setItem(CART_KEY, JSON.stringify(state.cart));
  } catch {
    /* localStorage có thể bị chặn: giỏ chỉ sống trong phiên */
  }
}

export const state = {
  user: null, // Firebase Auth user
  profile: null, // users/{uid}
  authReady: false,
  registering: false, // true trong lúc đăng ký để tránh tạo hồ sơ 2 lần
  products: [],
  productsReady: false,
  cart: loadCart(), // [{ productId, name, price, qty }]
};

const listeners = new Set();
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export function emit() {
  listeners.forEach((fn) => fn());
}

export const isAdmin = () => !!state.user && state.profile?.role === "admin";
export const cartCount = () => state.cart.reduce((s, i) => s + i.qty, 0);
export const qtyInCart = (productId) => state.cart.find((i) => i.productId === productId)?.qty || 0;

export function addToCart(product) {
  if (!product || product.available === false) return;
  const line = state.cart.find((i) => i.productId === product.id);
  if (line) line.qty += 1;
  else state.cart.push({ productId: product.id, name: product.name, price: product.price, qty: 1 });
  saveCart();
  emit();
}

export function setQty(productId, qty) {
  const line = state.cart.find((i) => i.productId === productId);
  if (!line) return;
  line.qty = qty;
  if (line.qty <= 0) state.cart = state.cart.filter((i) => i.productId !== productId);
  saveCart();
  emit();
}

export function clearCart() {
  state.cart = [];
  saveCart();
  emit();
}
