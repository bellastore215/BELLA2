/**
 * Product catalog: Firestore-first with static fallback from data.js.
 * Keeps the customer store working even before products are seeded.
 */

import {
  collection,
  doc,
  getDocs,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { db } from "./auth.js?v=2";
import { PRODUCTS as STATIC_PRODUCTS, BRANDS, escapeHtml, findBrand } from "./data.js?v=1";

export { BRANDS, escapeHtml, findBrand };

const SIZE_MLS = [20, 30, 40];

let cache = null;
let source = "static"; // "firestore" | "static"
let listeners = new Set();

function sizesFromMaps(prices = {}, availability = {}) {
  return SIZE_MLS.map((ml) => {
    const key = String(ml);
    const price = Number(prices[key]);
    return {
      ml,
      price: Number.isFinite(price) ? price : 0,
      available: availability[key] !== false && Number.isFinite(price),
    };
  });
}

function mapsFromSizes(sizes = []) {
  const prices = {};
  const availability = {};
  SIZE_MLS.forEach((ml) => {
    const entry = sizes.find((s) => Number(s.ml) === ml);
    const key = String(ml);
    prices[key] = entry ? Number(entry.price) : 0;
    availability[key] = entry ? entry.available !== false : false;
  });
  return { prices, availability };
}

export function productFromFirestore(id, data) {
  const prices = data.prices || {};
  const availability = data.availability || {};
  const sizes = Array.isArray(data.sizes) && data.sizes.length
    ? SIZE_MLS.map((ml) => {
        const entry = data.sizes.find((s) => Number(s.ml) === ml);
        if (entry) {
          return {
            ml,
            price: Number(entry.price) || 0,
            available: entry.available !== false,
          };
        }
        return {
          ml,
          price: Number(prices[String(ml)]) || 0,
          available: availability[String(ml)] !== false,
        };
      })
    : sizesFromMaps(prices, availability);

  return {
    id: id || data.id,
    name: data.name || "",
    brand: data.brand || "",
    brandSlug: data.brandSlug || "",
    brandAr: data.brandAr || "",
    keywords: data.keywords || "",
    summary: data.summary || "",
    image: data.image || "assets/placeholder.svg",
    imageAlt: data.imageAlt || "صورة منتج",
    sizes,
    active: data.active !== false,
    createdAt: data.createdAt || null,
    updatedAt: data.updatedAt || null,
  };
}

export function productToFirestorePayload(product) {
  const { prices, availability } = mapsFromSizes(product.sizes || []);
  return {
    id: product.id,
    name: String(product.name || "").trim().slice(0, 120),
    brand: String(product.brand || "").trim().slice(0, 80),
    brandSlug: String(product.brandSlug || "").trim().slice(0, 80),
    brandAr: String(product.brandAr || "").trim().slice(0, 80),
    keywords: String(product.keywords || "").trim().slice(0, 240),
    summary: String(product.summary || "").trim().slice(0, 500),
    image: String(product.image || "").trim().slice(0, 500),
    imageAlt: String(product.imageAlt || "").trim().slice(0, 240),
    prices,
    availability,
    sizes: SIZE_MLS.map((ml) => ({
      ml,
      price: prices[String(ml)],
      available: availability[String(ml)],
    })),
    active: product.active !== false,
    updatedAt: serverTimestamp(),
  };
}

function cloneStatic() {
  return STATIC_PRODUCTS.map((p) => ({
    ...p,
    sizes: p.sizes.map((s) => ({ ...s })),
    active: true,
  }));
}

export function getCatalogSource() {
  return source;
}

export function getProducts({ includeInactive = false } = {}) {
  const list = cache || cloneStatic();
  if (includeInactive) return list.map((p) => ({ ...p, sizes: p.sizes.map((s) => ({ ...s })) }));
  return list
    .filter((p) => p.active !== false)
    .map((p) => ({ ...p, sizes: p.sizes.map((s) => ({ ...s })) }));
}

export function findProduct(id) {
  return getProducts({ includeInactive: true }).find((p) => p.id === id) || null;
}

export function filterProducts({ brand, size, q } = {}) {
  const queryText = (q || "").trim().toLowerCase();
  return getProducts().filter((product) => {
    if (brand && product.brandSlug !== brand) return false;
    if (size && !product.sizes.some((entry) => entry.ml === size && entry.available)) return false;
    if (!queryText) return true;
    const haystack = [product.name, product.brand, product.brandAr, product.summary, product.keywords]
      .join(" ")
      .toLowerCase();
    return haystack.includes(queryText);
  });
}

export function subscribeCatalog(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit() {
  const snapshot = getProducts({ includeInactive: true });
  listeners.forEach((fn) => fn(snapshot, source));
}

export async function loadCatalog() {
  try {
    const snap = await getDocs(collection(db, "products"));
    if (snap.empty) {
      cache = cloneStatic();
      source = "static";
      emit();
      return { ok: true, source, count: cache.length };
    }
    const list = [];
    snap.forEach((docSnap) => {
      list.push(productFromFirestore(docSnap.id, docSnap.data()));
    });
    list.sort((a, b) => a.brand.localeCompare(b.brand) || a.name.localeCompare(b.name));
    cache = list;
    source = "firestore";
    emit();
    return { ok: true, source, count: list.length };
  } catch (error) {
    cache = cloneStatic();
    source = "static";
    emit();
    return { ok: false, source, error, count: cache.length };
  }
}

/** Build trusted order lines from cart + current catalog (ignores client prices). */
export function buildTrustedOrderLines(cartItems) {
  const lines = [];
  for (const item of cartItems) {
    const product = findProduct(item.productId);
    const size = product?.sizes.find((entry) => entry.ml === Number(item.size));
    const qty = Math.round(Number(item.qty));
    if (!product || product.active === false || !size || !size.available || !Number.isInteger(qty) || qty < 1) {
      return null;
    }
    lines.push({
      productId: product.id,
      name: product.name,
      brand: product.brand,
      size: size.ml,
      qty: Math.min(9, qty),
      unitPrice: size.price,
    });
  }
  return lines;
}

export function cartSubtotal(cartItems) {
  const lines = buildTrustedOrderLines(cartItems);
  if (!lines) return null;
  return lines.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
}

export async function seedStaticProducts() {
  const batch = STATIC_PRODUCTS.map(async (product) => {
    const payload = productToFirestorePayload({ ...product, active: true });
    payload.createdAt = serverTimestamp();
    await setDoc(doc(db, "products", product.id), payload, { merge: true });
  });
  await Promise.all(batch);
  return loadCatalog();
}

export async function saveProduct(product, { isNew = false } = {}) {
  const id = String(product.id || "").trim();
  if (!id) throw new Error("missing-id");
  const payload = productToFirestorePayload({ ...product, id });
  const ref = doc(db, "products", id);
  if (isNew) {
    const existing = await getDoc(ref);
    if (existing.exists()) throw new Error("id-exists");
    payload.createdAt = serverTimestamp();
    await setDoc(ref, payload);
  } else {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      payload.createdAt = serverTimestamp();
      await setDoc(ref, payload);
    } else {
      await updateDoc(ref, payload);
    }
  }
  await loadCatalog();
  return findProduct(id);
}

export async function deleteProduct(id) {
  await deleteDoc(doc(db, "products", id));
  await loadCatalog();
}

export async function setProductActive(id, active) {
  await updateDoc(doc(db, "products", id), {
    active: Boolean(active),
    updatedAt: serverTimestamp(),
  });
  await loadCatalog();
}

export { STATIC_PRODUCTS, SIZE_MLS };
