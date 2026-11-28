import { PAGES } from "./data.js?v=3";
import {
  findProduct,
  findBrand,
  filterProducts,
  escapeHtml,
  getProducts,
  loadCatalog,
  subscribeCatalog,
} from "./catalog.js?v=1";
import {
  MAX_QTY,
  addItem,
  clearCart,
  getCart,
  getCount,
  removeItem,
  setQty,
  storageFailed,
  subscribe,
} from "./cart.js";
import { formatPrice, formatReferencePrice } from "./pricing.js?v=7";
import { cardPaymentReady } from "./payment.js?v=1";
import {
  authErrorMessage,
  registerWithEmail,
  requestPasswordReset,
  signInWithEmail,
  signInWithGoogle,
  signOutCustomer,
  watchAuth,
} from "./auth.js?v=2";
import { fetchMyOrders, orderErrorMessage, placeCodOrder } from "./orders.js?v=1";
import { statusLabelAr } from "./order-status.js?v=1";

const SIZES = [20, 30, 40];
const toast = document.getElementById("toast");
const catalogSheet = document.getElementById("catalog-sheet");
const removeConfirm = document.getElementById("remove-confirm");
let pendingRemoval = null;
const openCatalog = document.getElementById("open-catalog");
let toastTimer = 0;
let booted = false;
let featuredReady = false;
let authUser = null;
let authReady = false;
let authBusy = false;
let authNotice = "";
let checkoutBusy = false;
let lastOrderNotice = "";
let myOrders = [];
let myOrdersLoading = false;
let myOrdersError = "";
let catalogReady = false;

function prefersReducedMotion() {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function parseRoute() {
  const raw = location.hash.replace(/^#/, "");
  if (raw === "sizes" || raw === "brands") {
    return { path: "/", params: new URLSearchParams(), section: raw };
  }
  const [pathPart, queryPart = ""] = raw.split("?");
  let path = pathPart || "/";
  if (!path.startsWith("/")) path = `/${path}`;
  if (path.length > 1 && path.endsWith("/")) path = path.slice(0, -1);
  const params = new URLSearchParams(queryPart);
  const section = path === "/" ? params.get("section") : null;
  return { path, params, section: section === "sizes" || section === "brands" ? section : null };
}

function readSize(params) {
  const value = Number(params.get("size"));
  return SIZES.includes(value) ? value : null;
}

function normalize(path, params) {
  if (path === "/catalog" || (path === "/shop" && params.get("focus") === "search")) {
    if (params.get("focus") === "search") return "#/search";
  }
  if (path === "/catalog") {
    const brand = params.get("brand");
    const size = params.get("size");
    const q = params.get("q");
    if (brand) {
      const slug = brand === "armani" ? "giorgio-armani" : brand;
      const next = new URLSearchParams();
      if (size) next.set("size", size);
      if (q) next.set("q", q);
      const qs = next.toString();
      return `#/brands/${slug}${qs ? `?${qs}` : ""}`;
    }
    const next = new URLSearchParams(params);
    next.delete("focus");
    next.delete("brand");
    const qs = next.toString();
    return `#/shop${qs ? `?${qs}` : ""}`;
  }
  if (path === "/brands/armani") {
    const qs = params.toString();
    return `#/brands/giorgio-armani${qs ? `?${qs}` : ""}`;
  }
  return null;
}

function showView(name) {
  document.querySelectorAll("[data-view]").forEach((view) => {
    view.hidden = view.dataset.view !== name;
  });
}

function setTitle(page) {
  document.title = page
    ? `${page} — وئام للعطور`
    : "وئام للعطور — فخامة عطرك… على مقاس ميزانيتك";
}

function setActiveNav(path, section) {
  document.querySelectorAll("[data-nav]").forEach((el) => {
    const key = el.dataset.nav;
    let current = false;
    if (key === "home") current = path === "/";
    if (key === "home-header") current = path === "/" && section !== "sizes" && section !== "brands";
    if (key === "shop") current = path === "/shop" || path.startsWith("/product/");
    if (key === "brands") current = section === "brands" || path === "/brands" || path.startsWith("/brands/");
    if (key === "sizes") current = section === "sizes";
    if (key === "search") current = path === "/search";
    if (key === "cart") current = path === "/cart" || path === "/checkout";
    if (key === "account") {
      current = path === "/account" || path === "/login" || path === "/register" || path === "/forgot";
    }
    if (key === "catalogs") {
      current = path === "/shop" || path === "/brands" || path.startsWith("/brands/") || path.startsWith("/product/");
    }
    if (!current) {
      el.removeAttribute("aria-current");
      return;
    }
    const value = key === "sizes" || (key === "brands" && section === "brands") ? "location" : "page";
    el.setAttribute("aria-current", value);
  });
}

function focusHeading(id) {
  if (!booted) return;
  const el = document.getElementById(id);
  if (!el) return;
  el.setAttribute("tabindex", "-1");
  el.focus({ preventScroll: true });
}

function scrollToTop() {
  window.scrollTo(0, 0);
}

function showHomeSection(id) {
  showView("home");
  renderFeatured();
  setTitle("");
  requestAnimationFrame(() => {
    document.getElementById(id)?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  });
}

function selectedSize(product, preferred) {
  if (preferred && product.sizes.some((size) => size.ml === preferred)) return preferred;
  return (product.sizes.find((size) => size.available) || product.sizes[0]).ml;
}

function pricePair(amount) {
  return `<span class="price-line">
            <span class="price-value" data-price-value dir="ltr">${formatPrice(amount)}</span>
            <s class="price-reference" data-price-reference dir="ltr">${formatReferencePrice(amount)}</s>
          </span>`;
}

function productCard(product, { group, preferredSize }) {
  const selectedMl = selectedSize(product, preferredSize);
  const selected = product.sizes.find((size) => size.ml === selectedMl);
  const options = product.sizes
    .map(
      (size) => `<label class="size-option">
        <input type="radio" name="size-${group}-${product.id}" value="${size.ml}" data-size-input ${
          size.ml === selectedMl ? "checked" : ""
        } />
        <span>${size.ml} مل</span>
      </label>`,
    )
    .join("");
  const href = `#/product/${encodeURIComponent(product.id)}`;
  return `<article class="product-card" data-product-card data-product-id="${escapeHtml(product.id)}">
    <a class="product-media" href="${href}">
      <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.imageAlt)}" width="800" height="1000" loading="lazy" decoding="async" />
    </a>
    <div class="product-body">
      <p class="product-brand" lang="en" dir="ltr">${escapeHtml(product.brand)}</p>
      <h3 class="product-name"><a href="${href}">${escapeHtml(product.name)}</a></h3>
      <p class="product-summary">${escapeHtml(product.summary)}</p>
      <fieldset class="size-picker">
        <legend class="visually-hidden">اختر الحجم</legend>
        ${options}
      </fieldset>
      <p class="product-meta">
        <span class="price">
          ${pricePair(selected.price)}
          <span class="price-caption">سعر تجريبي</span>
        </span>
        <span class="availability" data-availability data-state="${selected.available ? "in" : "out"}">${
          selected.available ? "متوفر" : "غير متوفر"
        }</span>
      </p>
      <button type="button" class="btn btn-block" data-add-cart ${selected.available ? "" : "disabled"}>${
        selected.available ? "أضف إلى السلة" : "غير متوفر"
      }</button>
    </div>
  </article>`;
}

function syncCard(card) {
  const product = findProduct(card.dataset.productId);
  if (!product) return;
  const selectedMl = Number(card.querySelector("[data-size-input]:checked")?.value);
  const size = product.sizes.find((entry) => entry.ml === selectedMl) || product.sizes[0];
  const price = card.querySelector("[data-price-value]");
  const reference = card.querySelector("[data-price-reference]");
  const availability = card.querySelector("[data-availability]");
  const button = card.querySelector("[data-add-cart]");
  if (price) price.textContent = formatPrice(size.price);
  if (reference) reference.textContent = formatReferencePrice(size.price);
  if (availability) {
    availability.textContent = size.available ? "متوفر" : "غير متوفر";
    availability.dataset.state = size.available ? "in" : "out";
  }
  if (button) {
    button.disabled = !size.available;
    button.textContent = size.available ? "أضف إلى السلة" : "غير متوفر";
  }
}

function countLabel(count) {
  if (count === 0) return "لا توجد عطور مطابقة";
  if (count === 1) return "عطر واحد";
  if (count === 2) return "عطران";
  return `${count} عطور`;
}

function renderFeatured() {
  if (featuredReady) return;
  const grid = document.querySelector("[data-featured-grid]");
  if (!grid) return;
  const products = getProducts();
  if (!products.length) {
    grid.innerHTML = `<p class="status-message">لا توجد عطور ضمن البيانات التجريبية.</p>`;
    return;
  }
  grid.innerHTML = products.map((product) => productCard(product, { group: "featured" })).join("");
  featuredReady = true;
}

function chip(href, label, current, latin) {
  const attrs = latin ? ' lang="en" dir="ltr"' : "";
  const state = current ? ' aria-current="page"' : "";
  return `<a class="chip" href="${href}"${attrs}${state}>${label}</a>`;
}

function shopHref({ brand, size }) {
  const params = new URLSearchParams();
  if (size) params.set("size", String(size));
  const qs = params.toString();
  if (brand) return `#/brands/${brand}${qs ? `?${qs}` : ""}`;
  return `#/shop${qs ? `?${qs}` : ""}`;
}

function renderShop(params, brandSlug) {
  showView("shop");
  const size = readSize(params);
  const brand = brandSlug ? findBrand(brandSlug) : null;
  const title = document.getElementById("shop-title");
  const subtitle = document.getElementById("shop-subtitle");
  const kicker = document.getElementById("shop-kicker");
  const toolbar = document.querySelector("[data-shop-toolbar]");
  const status = document.querySelector("[data-shop-status]");
  const grid = document.querySelector("[data-shop-grid]");

  if (brandSlug && !brand) {
    title.textContent = "العلامة غير موجودة";
    subtitle.textContent = "هذا المسار غير موجود ضمن البيانات التجريبية.";
    kicker.textContent = "بيانات تجريبية";
    toolbar.innerHTML = `<a class="text-link" href="#/brands">عرض العلامات</a>`;
    status.textContent = "";
    grid.innerHTML = "";
    setTitle("العلامة غير موجودة");
    setActiveNav(`/brands/${brandSlug}`, null);
    focusHeading("shop-title");
    scrollToTop();
    return;
  }

  const products = filterProducts({
    brand: brand?.slug || null,
    size,
    q: params.get("q") || "",
  });

  if (brand && size) {
    title.innerHTML = `<span lang="en" dir="ltr">${escapeHtml(brand.name)}</span> — ${size} مل`;
  } else if (brand) {
    title.innerHTML = `عطور <span lang="en" dir="ltr">${escapeHtml(brand.name)}</span>`;
  } else if (size) {
    title.textContent = `عطور ${size} مل`;
  } else {
    title.textContent = "المتجر";
  }
  subtitle.textContent = brand
    ? "تشكيلة تجريبية مستقلة. المتجر غير تابع للعلامة، والأسعار غير مؤكدة."
    : "اختر الحجم ثم أضف العطر إلى السلة. الأسعار والتوفر تجريبيان.";
  kicker.textContent = "بيانات تجريبية";

  const brandSlugValue = brand?.slug || null;
  const sizeChips = [
    chip(shopHref({ brand: brandSlugValue, size: null }), "كل الأحجام", !size, false),
    ...SIZES.map((ml) => chip(shopHref({ brand: brandSlugValue, size: ml }), `${ml} مل`, size === ml, false)),
  ].join("");
  const brandChips = [
    chip(size ? `#/shop?size=${size}` : "#/shop", "كل العلامات", !brand, false),
    ...["gucci", "dior", "giorgio-armani"].map((slug) => {
      const info = findBrand(slug);
      return chip(shopHref({ brand: slug, size }), escapeHtml(info.name), brand?.slug === slug, true);
    }),
  ].join("");
  const clear =
    size || brand ? `<a class="text-link clear-link" href="#/shop">مسح التصفية</a>` : "";
  toolbar.innerHTML = `<div class="filter-bar">
      <div class="chip-set" role="group" aria-label="الحجم">${sizeChips}</div>
      <div class="chip-set" role="group" aria-label="العلامة">${brandChips}</div>
      ${clear}
    </div>`;
  status.textContent = countLabel(products.length);
  grid.innerHTML = products.length
    ? products.map((product) => productCard(product, { group: "shop", preferredSize: size })).join("")
    : "";
  const pageName = brand ? brand.name : size ? `${size} مل` : "المتجر";
  setTitle(pageName);
  setActiveNav(brand ? `/brands/${brand.slug}` : "/shop", null);
  focusHeading("shop-title");
  scrollToTop();
}

function renderProduct(id) {
  showView("product");
  const mount = document.querySelector("[data-product-page]");
  const product = findProduct(id);
  if (!product) {
    mount.innerHTML = `<div class="empty-state">
      <h1 id="product-title">العطر غير موجود</h1>
      <p>لا يوجد هذا المعرّف ضمن البيانات التجريبية.</p>
      <a class="btn" href="#/shop">العودة للمتجر</a>
    </div>`;
    setTitle("العطر غير موجود");
    setActiveNav("/product/missing", null);
    focusHeading("product-title");
    scrollToTop();
    return;
  }
  const selectedMl = selectedSize(product);
  const selected = product.sizes.find((size) => size.ml === selectedMl);
  const options = product.sizes
    .map(
      (size) => `<label class="size-option">
        <input type="radio" name="size-product-${product.id}" value="${size.ml}" data-size-input ${
          size.ml === selectedMl ? "checked" : ""
        } />
        <span>${size.ml} مل</span>
      </label>`,
    )
    .join("");
  mount.innerHTML = `<p class="back-link"><a class="text-link" href="#/brands/${product.brandSlug}">العودة إلى <span lang="en" dir="ltr">${escapeHtml(
    product.brand,
  )}</span></a></p>
    <article class="product-detail" data-product-card data-product-id="${escapeHtml(product.id)}">
      <div class="product-detail-media">
        <img src="${escapeHtml(product.image)}" alt="${escapeHtml(product.imageAlt)}" width="900" height="1125" decoding="async" />
      </div>
      <div class="product-body">
        <p class="eyebrow latin" lang="en" dir="ltr">${escapeHtml(product.brand)}</p>
        <h1 id="product-title">${escapeHtml(product.name)}</h1>
        <p class="product-summary">${escapeHtml(product.summary)}</p>
        <p class="note">السعر تجريبي للتطوير فقط، وليس عرضاً مؤكداً.</p>
        <fieldset class="size-picker">
          <legend class="visually-hidden">اختر الحجم</legend>
          ${options}
        </fieldset>
        <p class="product-meta">
          <span class="price">
            ${pricePair(selected.price)}
            <span class="price-caption">سعر تجريبي</span>
          </span>
          <span class="availability" data-availability data-state="${selected.available ? "in" : "out"}">${
            selected.available ? "متوفر" : "غير متوفر"
          }</span>
        </p>
        <button type="button" class="btn btn-block" data-add-cart ${selected.available ? "" : "disabled"}>${
          selected.available ? "أضف إلى السلة" : "غير متوفر"
        }</button>
      </div>
    </article>`;
  setTitle(product.name);
  setActiveNav(`/product/${product.id}`, null);
  focusHeading("product-title");
  scrollToTop();
}

function captureCartFocus() {
  const active = document.activeElement;
  const row = active?.closest?.("[data-cart-row]");
  if (!row) return null;
  return {
    id: row.dataset.productId,
    size: row.dataset.size,
    qty: active.dataset.qty || "",
    remove: active.hasAttribute("data-remove"),
  };
}

function restoreCartFocus(focus) {
  if (!focus) return;
  const row = document.querySelector(
    `[data-cart-row][data-product-id="${CSS.escape(focus.id)}"][data-size="${CSS.escape(focus.size)}"]`,
  );
  if (!row) {
    document.getElementById("cart-title")?.focus();
    return;
  }
  const target = focus.remove ? row.querySelector("[data-remove]") : row.querySelector(`[data-qty="${focus.qty}"]`);
  target?.focus();
}

const checkoutDraft = {
  name: "",
  phone: "",
  city: "",
  address: "",
  email: "",
  altPhone: "",
  notes: "",
  payment: "cod",
};
let checkoutErrors = {};

function readCheckoutDraft(form) {
  if (!(form instanceof HTMLFormElement)) return;
  const data = new FormData(form);
  Object.keys(checkoutDraft).forEach((key) => {
    const value = data.get(key);
    if (value == null) return;
    checkoutDraft[key] = String(value);
  });
  if (checkoutDraft.payment !== "card") checkoutDraft.payment = "cod";
}

function paymentStatus(method) {
  if (method === "card") {
    return cardPaymentReady()
      ? "جارٍ تحويلك إلى صفحة الدفع الآمنة."
      : "تعذّر بدء الدفع بالبطاقة البنكية لأن بوابة الدفع غير مهيّأة. لم يُخصم أي مبلغ، ولم يُعلَّم الطلب مدفوعاً، والسلة ما زالت كما هي.";
  }
  return "سيُحفظ طلبك كطلب دفع عند الاستلام (بدون خصم من البطاقة).";
}

function syncPaymentChoice() {
  document.querySelectorAll(".pay-option").forEach((option) => {
    const input = option.querySelector('input[name="payment"]');
    option.classList.toggle("is-selected", Boolean(input?.checked));
  });
  const detail = document.getElementById("payment-detail");
  if (!detail) return;
  if (checkoutDraft.payment === "card") {
    detail.textContent = cardPaymentReady()
      ? "ستُعالج البطاقة عبر صفحة الدفع الآمنة الخاصة بمزوّد الدفع. لا تُدخل بيانات البطاقة في هذه الصفحة."
      : "الدفع بالبطاقة البنكية غير متصل بعد. لا تُطلب بيانات البطاقة هنا، ولا يُعلَّم الطلب مدفوعاً.";
    return;
  }
  detail.textContent =
    "الدفع عند الاستلام: يُرسل طلبك للمتجر بدون أي خصم الآن. الدفع يكون نقداً عند استلام الطلبية.";
}

function buildOrderLines(items) {
  const lines = [];
  for (const item of items) {
    const product = findProduct(item.productId);
    const size = product?.sizes.find((entry) => entry.ml === item.size);
    if (!product || product.active === false || !size || size.available === false) return null;
    lines.push({
      productId: product.id,
      name: product.name,
      brand: product.brand,
      size: item.size,
      qty: item.qty,
      unitPrice: size.price,
    });
  }
  return lines;
}

function setCheckoutBusy(busy) {
  checkoutBusy = busy;
  const form = document.getElementById("checkout-form");
  if (!form) return;
  form.querySelectorAll("button, input, textarea").forEach((el) => {
    el.disabled = busy;
  });
  const submit = form.querySelector('button[type="submit"]');
  if (submit) submit.setAttribute("aria-busy", busy ? "true" : "false");
}

function showCheckoutStatus(message, { error = false, orderId = "" } = {}) {
  const status = document.getElementById("checkout-status");
  if (!status) return;
  status.classList.toggle("is-error", error);
  status.classList.toggle("is-success", !error && Boolean(message));
  status.textContent = message;
  if (orderId) status.dataset.orderId = orderId;
  else delete status.dataset.orderId;
  status.focus();
}

async function submitCodCheckout() {
  const items = getCart();
  const lines = buildOrderLines(items);
  if (!lines) {
    showCheckoutStatus("تعذّر تجهيز الطلب لأن عنصراً في السلة لم يعد متاحاً. راجعي السلة.", {
      error: true,
    });
    return;
  }
  const subtotal = cartTotals(items);
  setCheckoutBusy(true);
  showCheckoutStatus("جارٍ إرسال طلب الدفع عند الاستلام…");
  try {
    const result = await placeCodOrder({
      contact: { ...checkoutDraft },
      items: lines,
      subtotal,
    });
    Object.keys(checkoutDraft).forEach((key) => {
      if (key === "payment") checkoutDraft.payment = "cod";
      else checkoutDraft[key] = "";
    });
    checkoutErrors = {};
    lastOrderNotice = result.id;
    clearCart();
    checkoutBusy = false;
    // clearCart re-renders checkout; empty + lastOrderNotice shows COD success copy.
  } catch (error) {
    showCheckoutStatus(orderErrorMessage(error), { error: true });
    setCheckoutBusy(false);
  }
}

function isPalestinianPhone(value) {
  const compact = value.trim().replace(/[\s().-]/g, "");
  return /^(?:(?:\+|00)?970|0)?(?:5[69]\d{7}|[2489]\d{7})$/.test(compact);
}

function isEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value);
}

function validateCheckoutForm(values) {
  const errors = {};
  const name = values.name.trim().replace(/\s+/g, " ");
  if (name.length < 3 || !/\p{L}/u.test(name)) errors.name = "أدخل الاسم الكامل.";
  if (!values.phone.trim()) errors.phone = "أدخل رقم الهاتف.";
  else if (!isPalestinianPhone(values.phone)) errors.phone = "أدخل رقم هاتف فلسطينياً صحيحاً، مثل 0591234567.";
  if (values.city.trim().length < 2) errors.city = "أدخل المدينة أو المنطقة.";
  if (values.address.trim().length < 3) errors.address = "أدخل العنوان التفصيلي.";
  if (values.email.trim() && !isEmail(values.email.trim())) {
    errors.email = "أدخل بريداً إلكترونياً صحيحاً، أو اترك الحقل فارغاً.";
  }
  if (values.altPhone.trim() && !isPalestinianPhone(values.altPhone)) {
    errors.altPhone = "أدخل رقم هاتف بديلاً صحيحاً، أو اترك الحقل فارغاً.";
  }
  return errors;
}

function checkoutControl({ id, name, label, required, type = "text", placeholder = "", autocomplete = "", inputmode = "", multiline = false }) {
  const error = checkoutErrors[name] || "";
  const described = error ? ` aria-describedby="${id}-error"` : "";
  const invalid = error ? ` aria-invalid="true"` : "";
  const req = required ? " required aria-required=\"true\"" : "";
  const mark = required
    ? `<abbr class="req" title="مطلوب">*</abbr>`
    : `<span class="optional-tag">اختياري</span>`;
  const ltr = type === "tel" || type === "email" ? ` dir="ltr"` : "";
  const control = multiline
    ? `<textarea id="${id}" name="${name}" rows="3" placeholder="${escapeHtml(placeholder)}"${described}${invalid}>${escapeHtml(checkoutDraft[name])}</textarea>`
    : `<input id="${id}" name="${name}" type="${type}" value="${escapeHtml(checkoutDraft[name])}"${ltr}${
        placeholder ? ` placeholder="${escapeHtml(placeholder)}"` : ""
      }${autocomplete ? ` autocomplete="${autocomplete}"` : ""}${inputmode ? ` inputmode="${inputmode}"` : ""}${described}${invalid}${req} />`;
  return `<div class="checkout-field${error ? " is-invalid" : ""}">
      <label for="${id}">${label} ${mark}</label>
      ${control}
      ${error ? `<p class="field-error" id="${id}-error">${escapeHtml(error)}</p>` : ""}
    </div>`;
}

function cartTotals(items) {
  let total = 0;
  items.forEach((item) => {
    const product = findProduct(item.productId);
    const size = product?.sizes.find((entry) => entry.ml === item.size);
    if (product && size) total += size.price * item.qty;
  });
  return total;
}

function renderCart() {
  const mount = document.querySelector("[data-cart-page]");
  if (!mount || mount.closest("[hidden]")) return;
  const focus = captureCartFocus();
  const items = getCart();
  const storage = storageFailed()
    ? `<p class="storage-note" role="status">تعذّر حفظ السلة في هذا المتصفح. ستبقى العناصر أثناء فتح الصفحة فقط.</p>`
    : "";
  if (!items.length) {
    mount.innerHTML = `${storage}<div class="empty-state">
      <h2>سلتك فارغة</h2>
      <p>لم تُضف عطور بعد. يمكنك اختيار الحجم من المتجر ثم إضافته.</p>
      <a class="btn" href="#/shop">متابعة التسوق</a>
    </div>`;
    return;
  }
  const total = cartTotals(items);
  const rows = items
    .map((item) => {
      const product = findProduct(item.productId);
      const size = product?.sizes.find((entry) => entry.ml === item.size);
      if (!product || !size) {
        return `<li class="cart-item" data-cart-row data-product-id="${escapeHtml(item.productId)}" data-size="${item.size}">
          <div></div>
          <div>
            <h2>عنصر غير موجود في البيانات التجريبية</h2>
            <button type="button" class="link-btn" data-remove>حذف</button>
          </div>
        </li>`;
      }
      const line = size.price * item.qty;
      return `<li class="cart-item" data-cart-row data-product-id="${escapeHtml(item.productId)}" data-size="${item.size}">
        <img src="${escapeHtml(product.image)}" alt="" width="144" height="176" />
        <div>
          <p class="product-brand" lang="en" dir="ltr">${escapeHtml(product.brand)}</p>
          <h2 class="product-name"><a href="#/product/${encodeURIComponent(product.id)}">${escapeHtml(product.name)}</a></h2>
          <p>${item.size} مل</p>
          <p class="price-line">
            <span class="price-value" dir="ltr">${formatPrice(line)}</span>
            <s class="price-reference">${formatReferencePrice(line)}</s>
          </p>
          <p class="price-caption">سعر تجريبي</p>
        </div>
        <div class="cart-actions">
          <div class="qty" role="group" aria-label="الكمية">
            <button type="button" data-qty="-1" aria-label="تقليل كمية ${escapeHtml(product.name)} ${item.size} مل">−</button>
            <span>${item.qty}</span>
            <button type="button" data-qty="1" aria-label="زيادة كمية ${escapeHtml(product.name)} ${item.size} مل" ${
              item.qty >= MAX_QTY ? "disabled" : ""
            }>+</button>
          </div>
          <button type="button" class="link-btn" data-remove>حذف</button>
        </div>
      </li>`;
    })
    .join("");
  mount.innerHTML = `${storage}
    <div class="cart-layout">
      <ul class="cart-list">${rows}</ul>
      <aside class="order-panel" aria-labelledby="order-summary-title">
        <h2 id="order-summary-title">ملخص الطلب</h2>
        <dl class="checkout-totals">
          <div><dt>إجمالي المنتجات</dt><dd class="price-value" dir="ltr">${formatPrice(total)}</dd></div>
          <div><dt>تكلفة التوصيل</dt><dd>غير متوفرة</dd></div>
          <div><dt>المجموع الكلي</dt><dd>غير محسوب</dd></div>
        </dl>
        <p class="price-caption">الأسعار تجريبية. تكلفة التوصيل غير معتمدة، لذلك لا يُحسب المجموع الكلي.</p>
        <a class="btn btn-block checkout-submit" href="#/checkout">متابعة إتمام الطلب</a>
      </aside>
    </div>
    <section class="cart-trust" aria-label="ملاحظات قبل الطلب">
      <p class="cart-note cart-inspect">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <path d="M3.5 12S6.8 6.5 12 6.5 20.5 12 20.5 12 17.2 17.5 12 17.5 3.5 12 3.5 12Z" fill="none" stroke="currentColor" stroke-width="1.6" />
          <circle cx="12" cy="12" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6" />
        </svg>
        يمكنك التحقق من الطلبية قبل الاستلام
      </p>
      <p class="cart-note">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6" />
          <path d="M12 8v4.2l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
        </svg>
        يمكنك إلغاء الطلبية مجانًا إذا تأخر التوصيل عن 3 أيام
      </p>
    </section>`;
  restoreCartFocus(focus);
}

function renderCheckout() {
  const mount = document.querySelector("[data-checkout-page]");
  if (!mount || mount.closest("[hidden]")) return;
  readCheckoutDraft(document.getElementById("checkout-form"));
  const items = getCart();
  const storage = storageFailed()
    ? `<p class="storage-note" role="status">تعذّر حفظ السلة في هذا المتصفح. ستبقى العناصر أثناء فتح الصفحة فقط.</p>`
    : "";
  if (!items.length) {
    if (lastOrderNotice) {
      const shortId = lastOrderNotice.slice(0, 8);
      mount.innerHTML = `${storage}<div class="empty-state order-success" role="status">
        <h2>تم استلام طلبك</h2>
        <p>طلب دفع عند الاستلام رقم <span dir="ltr">${escapeHtml(shortId)}</span>.</p>
        <p>لم يُخصم أي مبلغ من بطاقة أو محفظة. الدفع يكون نقداً عند استلام الطلبية فقط.</p>
        <a class="btn" href="#/shop">متابعة التسوق</a>
      </div>`;
      return;
    }
    mount.innerHTML = `${storage}<div class="empty-state">
      <h2>سلتك فارغة</h2>
      <p>أضيفي عطراً قبل إتمام الطلب.</p>
      <a class="btn" href="#/shop">متابعة التسوق</a>
    </div>`;
    return;
  }
  lastOrderNotice = "";
  const total = cartTotals(items);
  const summary = items
    .map((item) => {
      const product = findProduct(item.productId);
      const size = product?.sizes.find((entry) => entry.ml === item.size);
      if (!product || !size) {
        return `<li class="checkout-line"><div><p>عنصر غير موجود في البيانات التجريبية</p></div></li>`;
      }
      return `<li class="checkout-line">
        <img src="${escapeHtml(product.image)}" alt="" width="64" height="80" />
        <div>
          <p class="product-name">${escapeHtml(product.name)}</p>
          <p>${item.size} مل · الكمية ${item.qty}</p>
        </div>
        <p class="price-value" dir="ltr">${formatPrice(size.price * item.qty)}</p>
      </li>`;
    })
    .join("");
  mount.innerHTML = `${storage}
    <form class="checkout" id="checkout-form" novalidate>
      <section class="checkout-section" aria-labelledby="delivery-heading">
        <h2 id="delivery-heading">معلومات التوصيل</h2>
        <div class="checkout-fields">
          ${checkoutControl({ id: "checkout-name", name: "name", label: "الاسم الكامل", required: true, autocomplete: "name" })}
          ${checkoutControl({
            id: "checkout-phone",
            name: "phone",
            label: "رقم الهاتف",
            required: true,
            type: "tel",
            autocomplete: "tel",
            inputmode: "tel",
          })}
          ${checkoutControl({
            id: "checkout-city",
            name: "city",
            label: "المدينة / المنطقة",
            required: true,
            autocomplete: "address-level2",
          })}
          ${checkoutControl({
            id: "checkout-address",
            name: "address",
            label: "العنوان التفصيلي",
            required: true,
            placeholder: "الحي، الشارع، أو أقرب معلم",
            autocomplete: "street-address",
          })}
        </div>
      </section>
      <section class="checkout-section checkout-optional" aria-labelledby="extra-heading">
        <h2 id="extra-heading">معلومات إضافية (اختياري)</h2>
        <div class="checkout-fields">
          ${checkoutControl({
            id: "checkout-email",
            name: "email",
            label: "البريد الإلكتروني",
            type: "email",
            autocomplete: "email",
            inputmode: "email",
          })}
          ${checkoutControl({
            id: "checkout-alt-phone",
            name: "altPhone",
            label: "رقم هاتف بديل",
            type: "tel",
            autocomplete: "tel",
            inputmode: "tel",
          })}
          ${checkoutControl({
            id: "checkout-notes",
            name: "notes",
            label: "ملاحظات التوصيل",
            placeholder: "أضف أي تفاصيل تساعدنا في توصيل طلبك",
            multiline: true,
          })}
        </div>
      </section>
      <section class="checkout-section" aria-labelledby="payment-heading">
        <h2 id="payment-heading">طريقة الدفع</h2>
        <fieldset class="pay-methods">
          <legend class="visually-hidden">اختيار طريقة الدفع</legend>
          <label class="pay-option${checkoutDraft.payment === "cod" ? " is-selected" : ""}">
            <input type="radio" name="payment" value="cod"${checkoutDraft.payment === "cod" ? " checked" : ""} />
            <span>الدفع عند الاستلام</span>
          </label>
          <label class="pay-option${checkoutDraft.payment === "card" ? " is-selected" : ""}">
            <input type="radio" name="payment" value="card"${checkoutDraft.payment === "card" ? " checked" : ""} />
            <span>الدفع بالبطاقة البنكية</span>
          </label>
        </fieldset>
        <p id="payment-detail">${
          checkoutDraft.payment === "card"
            ? "الدفع بالبطاقة البنكية غير متصل بعد. لا تُطلب بيانات البطاقة هنا، ولا يُعلَّم الطلب مدفوعاً."
            : "الدفع عند الاستلام: يُرسل طلبك للمتجر بدون أي خصم الآن. الدفع يكون نقداً عند استلام الطلبية."
        }</p>
      </section>
      <section class="checkout-section" aria-labelledby="summary-heading">
        <h2 id="summary-heading">ملخص الطلب</h2>
        <ul class="checkout-lines">${summary}</ul>
        <dl class="checkout-totals">
          <div><dt>المجموع الفرعي</dt><dd class="price-value" dir="ltr">${formatPrice(total)}</dd></div>
          <div><dt>رسوم التوصيل</dt><dd>غير متوفرة</dd></div>
          <div><dt>الإجمالي</dt><dd>غير محسوب</dd></div>
        </dl>
        <p class="price-caption">الأسعار تجريبية. رسوم التوصيل غير معتمدة، لذلك لا يُعرض إجمالي نهائي.</p>
      </section>
      <div class="checkout-confirm">
        <p class="cart-note">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="1.6" />
            <path d="M12 8v4.2l2.4 1.6" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" />
          </svg>
          يمكنك إلغاء الطلبية مجانًا إذا تأخر التوصيل عن 3 أيام
        </p>
        <p class="cart-note cart-inspect" id="checkout-inspect">
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
            <path d="M3.5 12S6.8 6.5 12 6.5 20.5 12 20.5 12 17.2 17.5 12 17.5 3.5 12 3.5 12Z" fill="none" stroke="currentColor" stroke-width="1.6" />
            <circle cx="12" cy="12" r="2.3" fill="none" stroke="currentColor" stroke-width="1.6" />
          </svg>
          يمكنك التحقق من الطلبية قبل الاستلام
        </p>
        <button type="submit" class="btn btn-block checkout-submit"${checkoutBusy ? " disabled aria-busy=\"true\"" : ""}>تأكيد طلب الدفع عند الاستلام</button>
        <p id="checkout-status" tabindex="-1">بعد التأكيد يُحفظ طلب دفع عند الاستلام فقط — بدون أي خصم من البطاقة.</p>
        <a class="text-link" href="#/shop">متابعة التسوق</a>
      </div>
    </form>`;
  // Card remains selectable for honest messaging, but cannot complete checkout.
  const cardInput = document.querySelector('#checkout-form input[name="payment"][value="card"]');
  if (cardInput && !cardPaymentReady()) {
    cardInput.setAttribute("aria-describedby", "payment-detail");
  }
}

function paintSearchResults(rawQuery) {
  const status = document.querySelector("[data-search-status]");
  const grid = document.querySelector("[data-search-grid]");
  const query = rawQuery.trim();
  if (!query) {
    status.textContent = "اكتب اسم العطر أو العلامة للبدء.";
    grid.innerHTML = "";
    return;
  }
  const products = filterProducts({ q: query });
  status.textContent = products.length ? countLabel(products.length) : `لا توجد نتائج مطابقة. جرّب اسماً أو علامة أخرى.`;
  grid.innerHTML = products.map((product) => productCard(product, { group: "search" })).join("");
}

function renderSearch(params) {
  showView("search");
  const input = document.getElementById("search-input");
  const query = params.get("q") || "";
  if (input && document.activeElement !== input) input.value = query;
  paintSearchResults(query);
  setTitle("البحث");
  setActiveNav("/search", null);
  input?.focus({ preventScroll: true });
  scrollToTop();
}

function renderStatic(page) {
  showView("page");
  const mount = document.querySelector("[data-static-page]");
  mount.innerHTML = `<h1 id="static-title">${escapeHtml(page.title)}</h1>${page.paragraphs
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("")}<p><a class="text-link" href="#/">العودة للرئيسية</a></p>`;
  setTitle(page.title);
  setActiveNav("/page", null);
  focusHeading("static-title");
  scrollToTop();
}

function renderNotFound() {
  showView("page");
  const mount = document.querySelector("[data-static-page]");
  mount.innerHTML = `<h1 id="static-title">الصفحة غير متوفرة</h1>
    <p>هذا المسار غير موجود.</p>
    <p><a class="text-link" href="#/">العودة للرئيسية</a></p>`;
  setTitle("الصفحة غير متوفرة");
  setActiveNav("/404", null);
  focusHeading("static-title");
  scrollToTop();
}

function isAuthPath(path) {
  return path === "/account" || path === "/login" || path === "/register" || path === "/forgot";
}

function updateAccountLink() {
  document.querySelectorAll("[data-account-link]").forEach((link) => {
    if (authUser) {
      const name = authUser.displayName?.trim() || "حسابي";
      link.textContent = name;
      link.href = "#/account";
      link.setAttribute("aria-label", `حساب ${name}`);
    } else {
      link.textContent = "تسجيل الدخول";
      link.href = "#/login";
      link.setAttribute("aria-label", "تسجيل الدخول");
    }
  });
}

function authField(id, label, type, autocomplete, extra = "") {
  return `<div class="checkout-field">
    <label for="${id}">${label}</label>
    ${extra || `<input id="${id}" name="${id}" type="${type}" autocomplete="${autocomplete}" required />`}
  </div>`;
}

function passwordField(id, label, autocomplete) {
  return authField(
    id,
    label,
    "password",
    autocomplete,
    `<div class="password-row">
      <input id="${id}" name="${id}" type="password" autocomplete="${autocomplete}" required />
      <button type="button" class="password-toggle" data-toggle-password="password" aria-pressed="false">إظهار</button>
    </div>`,
  );
}

function renderAuthLoading() {
  showView("account");
  document.querySelector("[data-account-page]").innerHTML =
    `<div class="auth-card"><p class="auth-status" role="status">جارٍ التحقق من الجلسة…</p></div>`;
}

function formatOrderDate(value) {
  if (!value) return "—";
  const date = value?.toDate ? value.toDate() : null;
  if (!date) return "—";
  return new Intl.DateTimeFormat("ar", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Riyadh",
  }).format(date);
}

function renderMyOrdersBlock() {
  if (myOrdersLoading) {
    return `<section class="my-orders" aria-labelledby="my-orders-title">
      <h2 id="my-orders-title">طلباتي</h2>
      <p class="auth-status" role="status">جارٍ تحميل الطلبات…</p>
    </section>`;
  }
  if (myOrdersError) {
    return `<section class="my-orders" aria-labelledby="my-orders-title">
      <h2 id="my-orders-title">طلباتي</h2>
      <p class="auth-status is-error" role="alert">${escapeHtml(myOrdersError)}</p>
    </section>`;
  }
  if (!myOrders.length) {
    return `<section class="my-orders" aria-labelledby="my-orders-title">
      <h2 id="my-orders-title">طلباتي</h2>
      <p>لا توجد طلبات مرتبطة بحسابك بعد.</p>
    </section>`;
  }
  const rows = myOrders
    .map((order) => {
      const items = (order.items || [])
        .map((item) => `${escapeHtml(item.name)} ${item.size} مل × ${item.qty}`)
        .join("، ");
      return `<li class="my-order-card">
        <div class="my-order-head">
          <strong dir="ltr">${escapeHtml(order.id.slice(0, 8))}</strong>
          <span class="order-status-pill">${escapeHtml(statusLabelAr(order.status))}</span>
        </div>
        <p class="muted">${escapeHtml(formatOrderDate(order.createdAt))}</p>
        <p>${items}</p>
        <p class="price-value" dir="ltr">${formatPrice(Number(order.subtotal) || 0)}</p>
        <p class="price-caption">${order.paymentMethod === "cod" ? "دفع عند الاستلام — غير مدفوع حتى الاستلام" : ""}</p>
      </li>`;
    })
    .join("");
  return `<section class="my-orders" aria-labelledby="my-orders-title">
    <h2 id="my-orders-title">طلباتي</h2>
    <ul class="my-orders-list">${rows}</ul>
  </section>`;
}

function renderSignedIn() {
  showView("account");
  const name = escapeHtml(authUser.displayName?.trim() || "عميل Weam");
  const email = escapeHtml(authUser.email || "");
  const notice = authNotice ? `<p class="auth-status" role="status">${escapeHtml(authNotice)}</p>` : "";
  authNotice = "";
  document.querySelector("[data-account-page]").innerHTML = `<div class="auth-card">
    <h1 id="account-title">أهلاً بك في متجر Weam</h1>
    ${notice}
    <p class="lede">${name}</p>
    <p dir="ltr">${email}</p>
    <div class="auth-actions">
      <a class="btn" href="#/shop">متابعة التسوق</a>
      <button type="button" class="btn btn-ghost" data-sign-out>تسجيل الخروج</button>
    </div>
    ${renderMyOrdersBlock()}
  </div>`;
  setTitle("حسابي");
  setActiveNav("/account", null);
  focusHeading("account-title");
  scrollToTop();
}

async function loadMyOrders() {
  if (!authUser) {
    myOrders = [];
    myOrdersError = "";
    return;
  }
  myOrdersLoading = true;
  myOrdersError = "";
  if (parseRoute().path === "/account") renderSignedIn();
  try {
    myOrders = await fetchMyOrders(authUser.uid);
  } catch (error) {
    myOrders = [];
    myOrdersError =
      error?.code === "permission-denied"
        ? "تعذّر عرض الطلبات (صلاحيات Firestore). يلزم نشر القواعد المحدّثة."
        : error?.code === "failed-precondition"
          ? "تعذّر عرض الطلبات — قد يلزم إنشاء فهرس Firestore من Console."
          : "تعذّر تحميل الطلبات حالياً.";
  } finally {
    myOrdersLoading = false;
    if (parseRoute().path === "/account" && authUser) renderSignedIn();
  }
}

function renderAuth(mode) {
  showView("account");
  const titles = {
    login: "تسجيل الدخول",
    register: "إنشاء حساب جديد",
    forgot: "استعادة كلمة المرور",
  };
  const google =
    mode === "forgot"
      ? ""
      : `<button type="button" class="btn auth-google" data-google>المتابعة باستخدام Google</button>`;
  const fields =
    mode === "register"
      ? `${authField("fullName", "الاسم", "text", "name")}
         ${authField("email", "البريد الإلكتروني", "email", "email")}
         ${passwordField("password", "كلمة المرور", "new-password")}
         ${passwordField("confirm", "تأكيد كلمة المرور", "new-password")}`
      : mode === "forgot"
        ? authField("email", "البريد الإلكتروني", "email", "email")
        : `${authField("email", "البريد الإلكتروني", "email", "email")}
           ${passwordField("password", "كلمة المرور", "current-password")}
           <p class="auth-switch"><a class="text-link" href="#/forgot">نسيت كلمة المرور؟</a></p>`;
  const submit =
    mode === "register" ? "إنشاء حساب جديد" : mode === "forgot" ? "إرسال رابط الاستعادة" : "تسجيل الدخول";
  const switches =
    mode === "login"
      ? `<p class="auth-switch">ليس لديك حساب؟ <a class="text-link" href="#/register">إنشاء حساب جديد</a></p>`
      : mode === "register"
        ? `<p class="auth-switch">لديك حساب؟ <a class="text-link" href="#/login">تسجيل الدخول</a></p>`
        : `<p class="auth-switch"><a class="text-link" href="#/login">العودة إلى تسجيل الدخول</a></p>`;
  document.querySelector("[data-account-page]").innerHTML = `<div class="auth-card">
    <h1 id="account-title">${titles[mode]}</h1>
    <p class="lede">أهلاً بك في متجر Weam</p>
    <form class="auth-form" id="auth-form" data-auth-mode="${mode}" novalidate>
      ${fields}
      <p class="auth-status" id="auth-status" role="status"></p>
      <div class="auth-actions">
        <button class="btn" type="submit">${submit}</button>
        ${google}
      </div>
      ${switches}
    </form>
  </div>`;
  setTitle(titles[mode]);
  setActiveNav(`/${mode}`, null);
  focusHeading("account-title");
  scrollToTop();
}

function showAuthError(message) {
  const status = document.getElementById("auth-status");
  if (!status) return;
  status.textContent = message;
  status.classList.add("is-error");
}

function setAuthBusy(form, busy) {
  authBusy = busy;
  form.querySelectorAll("button").forEach((button) => {
    button.disabled = busy;
    button.setAttribute("aria-busy", busy ? "true" : "false");
  });
  const status = document.getElementById("auth-status");
  if (busy && status) {
    status.classList.remove("is-error");
    status.textContent = "جارٍ المتابعة…";
  }
}

function readAuthValue(form, name) {
  return String(new FormData(form).get(name) || "").trim();
}

function validateAuth(mode, values) {
  if (mode !== "login" && mode !== "forgot" && values.fullName.length < 2) {
    return "يرجى إدخال الاسم.";
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(values.email)) {
    return "يرجى إدخال بريد إلكتروني صحيح.";
  }
  if (mode === "forgot") return "";
  if (values.password.length < 6) return "كلمة المرور قصيرة. استخدمي 6 أحرف على الأقل.";
  if (mode === "register" && values.password !== values.confirm) return "تأكيد كلمة المرور غير مطابق.";
  return "";
}

async function finishAuth(result, welcome) {
  if (welcome) authNotice = "أهلاً بك في متجر Weam";
  if (!result.profileSaved) {
    authNotice = welcome
      ? "أهلاً بك في متجر Weam. تم تسجيل الدخول، وتعذّر حفظ ملف الحساب حالياً."
      : "تم تسجيل الدخول، وتعذّر حفظ ملف الحساب حالياً.";
  }
  if (location.hash !== "#/account") location.hash = "#/account";
  else renderSignedIn();
}

function render() {
  if (catalogSheet?.open) catalogSheet.close();
  toast?.classList.remove("is-on");
  const route = parseRoute();
  const redirect = normalize(route.path, route.params);
  if (redirect && location.hash !== redirect) {
    location.replace(redirect);
    return;
  }
  if (route.section) {
    setActiveNav(route.path, route.section);
    showHomeSection(route.section);
    return;
  }
  if (route.path === "/") {
    showView("home");
    renderFeatured();
    setTitle("");
    setActiveNav("/", null);
    focusHeading("hero-title");
    scrollToTop();
    return;
  }
  if (route.path === "/shop") {
    renderShop(route.params);
    return;
  }
  if (route.path === "/brands") {
    showView("brands");
    setTitle("البراندات");
    setActiveNav("/brands", null);
    focusHeading("brands-page-title");
    scrollToTop();
    return;
  }
  if (route.path === "/search") {
    renderSearch(route.params);
    return;
  }
  if (route.path === "/cart") {
    showView("cart");
    renderCart();
    setTitle("سلة المشتريات");
    setActiveNav("/cart", null);
    focusHeading("cart-title");
    scrollToTop();
    return;
  }
  if (route.path === "/checkout") {
    showView("checkout");
    renderCheckout();
    setTitle("إتمام الطلب");
    setActiveNav("/checkout", null);
    focusHeading("checkout-title");
    scrollToTop();
    return;
  }
  if (route.path === "/account") {
    if (!authReady) {
      renderAuthLoading();
      return;
    }
    if (!authUser) {
      location.replace("#/login");
      return;
    }
    renderSignedIn();
    return;
  }
  if (route.path === "/login" || route.path === "/register" || route.path === "/forgot") {
    if (!authReady) {
      renderAuthLoading();
      return;
    }
    if (authUser) {
      location.replace("#/account");
      return;
    }
    renderAuth(route.path.slice(1));
    return;
  }
  if (route.path.startsWith("/product/")) {
    renderProduct(decodeURIComponent(route.path.slice("/product/".length)));
    return;
  }
  if (route.path.startsWith("/brands/")) {
    renderShop(route.params, decodeURIComponent(route.path.slice("/brands/".length)));
    return;
  }
  const page = PAGES[route.path.slice(1)];
  if (page) {
    renderStatic(page);
    return;
  }
  renderNotFound();
}

function updateBadges(count) {
  document.querySelectorAll("[data-cart-count]").forEach((badge) => {
    badge.textContent = String(count);
    badge.hidden = count < 1;
    badge.setAttribute("aria-hidden", "true");
  });
  document.querySelectorAll("[data-cart-link]").forEach((link) => {
    link.setAttribute("aria-label", count > 0 ? `سلة التسوق، ${count} من المنتجات` : "سلة التسوق");
  });
}

function showToast(message) {
  if (!toast) return;
  toast.replaceChildren();
  const text = document.createElement("p");
  text.textContent = message;
  const link = document.createElement("a");
  link.href = "#/cart";
  link.textContent = "عرض السلة";
  toast.append(text, link);
  toast.classList.add("is-on");
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toast.classList.remove("is-on"), 4200);
}

function bind() {
  document.addEventListener("click", (event) => {
    const sectionLink = event.target.closest('a[href="#sizes"], a[href="#brands"]');
    if (sectionLink) {
      event.preventDefault();
      const id = sectionLink.getAttribute("href").slice(1);
      if (location.hash !== `#${id}`) location.hash = id;
      else {
        setActiveNav("/", id);
        showHomeSection(id);
      }
      return;
    }

    const homeLink = event.target.closest('a[href="#/"]');
    if (homeLink && (location.hash === "" || location.hash === "#" || location.hash === "#/")) {
      event.preventDefault();
      showView("home");
      setActiveNav("/", null);
      scrollToTop();
      return;
    }

    const addButton = event.target.closest("[data-add-cart]");
    if (addButton && !addButton.disabled) {
      const card = addButton.closest("[data-product-card]");
      const product = findProduct(card?.dataset.productId);
      const ml = Number(card?.querySelector("[data-size-input]:checked")?.value);
      const size = product?.sizes.find((entry) => entry.ml === ml);
      if (product && size?.available) {
        const result = addItem(product.id, ml);
        addButton.textContent = result.capped ? "بلغت حد السلة التجريبية" : "تمت الإضافة";
        window.setTimeout(() => {
          if (addButton.isConnected) syncCard(card);
        }, 1300);
        showToast(
          result.capped
            ? `الكمية وصلت إلى الحد التجريبي في السلة (${MAX_QTY}).`
            : `أُضيف ${product.brand} ${product.name} بحجم ${ml} مل إلى السلة.`,
        );
      }
    }

    const qtyButton = event.target.closest("[data-qty]");
    if (qtyButton && !qtyButton.disabled) {
      const row = qtyButton.closest("[data-cart-row]");
      const item = getCart().find(
        (entry) => entry.productId === row.dataset.productId && entry.size === Number(row.dataset.size),
      );
      if (item) {
        const delta = Number(qtyButton.dataset.qty);
        if (delta < 0 && item.qty <= 1) {
          pendingRemoval = { productId: item.productId, size: item.size };
          removeConfirm?.showModal();
        } else {
          setQty(item.productId, item.size, item.qty + delta);
        }
      }
    }

    const passwordToggle = event.target.closest("[data-toggle-password]");
    if (passwordToggle) {
      const input = passwordToggle.parentElement?.querySelector("input");
      if (input) {
        const show = input.type === "password";
        input.type = show ? "text" : "password";
        passwordToggle.textContent = show ? "إخفاء" : "إظهار";
        passwordToggle.setAttribute("aria-pressed", show ? "true" : "false");
      }
    }

    const googleButton = event.target.closest("[data-google]");
    if (googleButton && !authBusy) {
      const form = googleButton.closest("form");
      setAuthBusy(form, true);
      signInWithGoogle()
        .then((result) => finishAuth(result, result.isNew))
        .catch((error) => {
          if (!form.isConnected) return;
          setAuthBusy(form, false);
          showAuthError(authErrorMessage(error));
        });
      return;
    }

    const signOutButton = event.target.closest("[data-sign-out]");
    if (signOutButton && !authBusy) {
      signOutButton.disabled = true;
      signOutCustomer()
        .then(() => {
          if (location.hash !== "#/") location.hash = "#/";
        })
        .catch(() => {
          signOutButton.disabled = false;
        });
      return;
    }

    const removeButton = event.target.closest("[data-remove]");
    if (removeButton) {
      const row = removeButton.closest("[data-cart-row]");
      if (!row) return;
      pendingRemoval = { productId: row.dataset.productId, size: Number(row.dataset.size) };
      removeConfirm?.showModal();
    }
  });

  document.addEventListener("input", (event) => {
    const field = event.target;
    if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement)) return;
    if (!field.closest("#checkout-form") || !(field.name in checkoutDraft)) return;
    checkoutDraft[field.name] = field.value;
    if (!checkoutErrors[field.name]) return;
    delete checkoutErrors[field.name];
    const wrap = field.closest(".checkout-field");
    wrap?.classList.remove("is-invalid");
    field.removeAttribute("aria-invalid");
    field.removeAttribute("aria-describedby");
    wrap?.querySelector(".field-error")?.remove();
  });

  document.addEventListener("submit", (event) => {
    const form = event.target;
    if (form instanceof HTMLFormElement && form.id === "auth-form") {
      event.preventDefault();
      if (authBusy) return;
      const mode = form.dataset.authMode;
      const values = {
        fullName: readAuthValue(form, "fullName"),
        email: readAuthValue(form, "email").toLowerCase(),
        password: String(new FormData(form).get("password") || ""),
        confirm: String(new FormData(form).get("confirm") || ""),
      };
      const problem = validateAuth(mode, values);
      if (problem) {
        showAuthError(problem);
        form.querySelector("input")?.focus();
        return;
      }
      setAuthBusy(form, true);
      const action =
        mode === "register"
          ? registerWithEmail(values)
          : mode === "forgot"
            ? requestPasswordReset(values.email)
            : signInWithEmail(values);
      action
        .then((result) => {
          if (mode === "forgot") {
            setAuthBusy(form, false);
            const status = document.getElementById("auth-status");
            if (status) {
              status.classList.remove("is-error");
              status.textContent = "إذا كان البريد مسجّلاً، ستصلك رسالة لاستعادة كلمة المرور.";
            }
            return;
          }
          finishAuth(result, mode === "register");
        })
        .catch((error) => {
          if (!form.isConnected) return;
          setAuthBusy(form, false);
          showAuthError(authErrorMessage(error));
        });
      return;
    }
    if (!(form instanceof HTMLFormElement) || form.id !== "checkout-form") return;
    event.preventDefault();
    if (checkoutBusy) return;
    readCheckoutDraft(form);
    checkoutErrors = validateCheckoutForm(checkoutDraft);
    if (Object.keys(checkoutErrors).length) {
      renderCheckout();
      document.querySelector("#checkout-form .is-invalid input, #checkout-form .is-invalid textarea")?.focus();
      return;
    }
    if (checkoutDraft.payment === "card") {
      showCheckoutStatus(paymentStatus("card"), { error: true });
      return;
    }
    submitCodCheckout();
  });

  document.addEventListener("change", (event) => {
    const input = event.target;
    if (input instanceof HTMLInputElement && input.name === "payment" && input.closest("#checkout-form")) {
      checkoutDraft.payment = input.value === "card" ? "card" : "cod";
      syncPaymentChoice();
      return;
    }
    if (!(input instanceof HTMLInputElement) || !input.matches("[data-size-input]")) return;
    const card = input.closest("[data-product-card]");
    if (card) syncCard(card);
  });

  document.querySelectorAll("[data-search-form]").forEach((form) => {
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const query = String(new FormData(form).get("q") || "").trim();
      const params = new URLSearchParams();
      if (query) params.set("q", query);
      const next = `#/search${params.toString() ? `?${params}` : ""}`;
      if (location.hash === next) render();
      else location.hash = next;
    });
  });

  document.getElementById("search-input")?.addEventListener("input", (event) => {
    const query = event.target.value.trim();
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    const next = `#/search${params.toString() ? `?${params}` : ""}`;
    history.replaceState(null, "", next);
    paintSearchResults(query);
  });

  openCatalog?.addEventListener("click", () => {
    if (!catalogSheet) return;
    if (catalogSheet.open) catalogSheet.close();
    else catalogSheet.showModal();
  });
  document.getElementById("close-catalog")?.addEventListener("click", () => catalogSheet?.close());
  removeConfirm?.addEventListener("close", () => {
    const pending = pendingRemoval;
    pendingRemoval = null;
    if (removeConfirm.returnValue !== "confirm" || !pending) return;
    removeItem(pending.productId, pending.size);
    showToast("تمت إزالة المنتج من السلة.");
  });
  removeConfirm?.addEventListener("click", (event) => {
    if (event.target === removeConfirm) removeConfirm.close();
  });
  catalogSheet?.addEventListener("click", (event) => {
    if (event.target === catalogSheet) catalogSheet.close();
  });
  catalogSheet?.addEventListener("close", () => openCatalog?.setAttribute("aria-expanded", "false"));
  const sheetObserver = new MutationObserver(() => {
    openCatalog?.setAttribute("aria-expanded", catalogSheet?.open ? "true" : "false");
  });
  if (catalogSheet) sheetObserver.observe(catalogSheet, { attributes: true, attributeFilter: ["open"] });

  document.addEventListener(
    "error",
    (event) => {
      const img = event.target;
      if (!(img instanceof HTMLImageElement) || img.dataset.fallbackApplied) return;
      img.dataset.fallbackApplied = "true";
      img.src = "assets/placeholder.svg";
    },
    true,
  );

  document.querySelectorAll("img").forEach((img) => {
    if (img.complete && img.naturalWidth === 0 && !img.dataset.fallbackApplied) {
      img.dataset.fallbackApplied = "true";
      img.src = "assets/placeholder.svg";
    }
  });
}

function init() {
  const year = document.getElementById("year");
  if (year) year.textContent = String(new Date().getFullYear());
  updateBadges(getCount());
  watchAuth((user) => {
    authUser = user;
    authReady = true;
    updateAccountLink();
    if (user) loadMyOrders();
    else {
      myOrders = [];
      myOrdersError = "";
    }
    if (isAuthPath(parseRoute().path)) render();
  });
  bind();
  window.addEventListener("hashchange", () => render());
  subscribe(() => {
    updateBadges(getCount());
    if (!document.getElementById("view-cart")?.hidden) renderCart();
    if (!document.getElementById("view-checkout")?.hidden) renderCheckout();
  });
  subscribeCatalog(() => {
    featuredReady = false;
    const path = parseRoute().path;
    if (
      path === "/" ||
      path === "/shop" ||
      path === "/search" ||
      path === "/cart" ||
      path === "/checkout" ||
      path.startsWith("/product/") ||
      path.startsWith("/brands/")
    ) {
      render();
    }
  });
  loadCatalog().finally(() => {
    catalogReady = true;
    featuredReady = false;
    render();
  });
  render();
  booted = true;
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  }
}

init();
