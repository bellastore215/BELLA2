const STORAGE_KEY = "weam-cart-v1";
export const MAX_QTY = 9;

const listeners = new Set();
let memoryOnly = false;

function emptyCart() {
  return { items: [] };
}

function sanitize(items) {
  if (!Array.isArray(items)) return [];
  return items
    .filter((item) => item && typeof item.productId === "string")
    .map((item) => ({
      productId: item.productId,
      size: Number(item.size),
      qty: Math.min(MAX_QTY, Math.max(1, Math.round(Number(item.qty)))),
    }))
    .filter((item) => Number.isFinite(item.size) && Number.isFinite(item.qty));
}

function read() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return emptyCart();
    const parsed = JSON.parse(raw);
    return { items: sanitize(parsed.items) };
  } catch {
    memoryOnly = true;
    return emptyCart();
  }
}

let state = read();

function emit() {
  const snapshot = getCart();
  listeners.forEach((listener) => listener(snapshot));
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    memoryOnly = true;
  }
  emit();
}

export function getCart() {
  return state.items.map((item) => ({ ...item }));
}

export function getCount() {
  return state.items.reduce((sum, item) => sum + item.qty, 0);
}

export function storageFailed() {
  return memoryOnly;
}

export function addItem(productId, size) {
  const ml = Number(size);
  const existing = state.items.find((item) => item.productId === productId && item.size === ml);
  if (existing) {
    if (existing.qty >= MAX_QTY) return { qty: existing.qty, capped: true };
    existing.qty += 1;
    persist();
    return { qty: existing.qty, capped: false };
  }
  state.items.push({ productId, size: ml, qty: 1 });
  persist();
  return { qty: 1, capped: false };
}

export function setQty(productId, size, qty) {
  const ml = Number(size);
  const nextQty = Math.round(Number(qty));
  if (nextQty <= 0) {
    state.items = state.items.filter((item) => !(item.productId === productId && item.size === ml));
  } else {
    const item = state.items.find((entry) => entry.productId === productId && entry.size === ml);
    if (!item) return;
    item.qty = Math.min(MAX_QTY, nextQty);
  }
  persist();
}

export function removeItem(productId, size) {
  const ml = Number(size);
  state.items = state.items.filter((item) => !(item.productId === productId && item.size === ml));
  persist();
}

export function clearCart() {
  state = emptyCart();
  persist();
}

export function subscribe(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
