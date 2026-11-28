import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import {
  getDownloadURL,
  getStorage,
  ref as storageRef,
  uploadBytes,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";
import {
  auth,
  authErrorMessage,
  db,
  signInWithEmail,
  signOutCustomer,
  watchAuth,
} from "../auth.js?v=2";
import {
  BRANDS,
  SIZE_MLS,
  deleteProduct,
  getCatalogSource,
  getProducts,
  loadCatalog,
  saveProduct,
  seedStaticProducts,
} from "../catalog.js?v=1";
import { fetchAllOrders, updateOrderStatus } from "../orders.js?v=1";
import {
  ORDER_STATUSES,
  SALES_STATUS_NOTE_AR,
  countsTowardSales,
  normalizeStatus,
  statusLabelAr,
} from "../order-status.js?v=1";
import { formatPrice } from "../pricing.js?v=7";

const main = document.getElementById("admin-main");
const viewLogin = document.getElementById("view-login");
const viewShell = document.getElementById("view-shell");
const pageTitle = document.getElementById("page-title");
const pageSubtitle = document.getElementById("page-subtitle");
const adminUserLabel = document.getElementById("admin-user-label");
const loginStatus = document.getElementById("login-status");
const drawer = document.getElementById("sidebar-drawer");
const confirmDialog = document.getElementById("confirm-dialog");

let authReady = false;
let authUser = null;
let isAdminUser = false;
let loginBusy = false;
let state = {
  orders: [],
  customers: [],
  products: [],
  selectedOrderId: null,
  selectedCustomerId: null,
  productEditId: null,
  loading: false,
  error: "",
  orderQuery: "",
  orderStatus: "all",
  customerQuery: "",
  productQuery: "",
};

const titles = {
  overview: { title: "نظرة عامة", subtitle: "ملخص سريع لحركة المتجر" },
  orders: { title: "إدارة الطلبات", subtitle: "بحث، تصفية، وتحديث حالة التوصيل" },
  products: { title: "إدارة المنتجات", subtitle: "Gucci · Dior · Giorgio Armani — 20 / 30 / 40 مل" },
  customers: { title: "العملاء", subtitle: "حسابات المسجّلين وسجل طلباتهم" },
  reports: { title: "تقارير المبيعات", subtitle: SALES_STATUS_NOTE_AR },
};

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function parseRoute() {
  const raw = (location.hash || "#/").replace(/^#/, "") || "/";
  const [path] = raw.split("?");
  const clean = path.startsWith("/") ? path : `/${path}`;
  if (clean === "/" || clean === "") return { page: "overview", id: null };
  if (clean.startsWith("/orders/")) return { page: "orders", id: decodeURIComponent(clean.slice(8)) };
  if (clean === "/orders") return { page: "orders", id: null };
  if (clean.startsWith("/products/")) return { page: "products", id: decodeURIComponent(clean.slice(10)) };
  if (clean === "/products") return { page: "products", id: null };
  if (clean.startsWith("/customers/")) return { page: "customers", id: decodeURIComponent(clean.slice(11)) };
  if (clean === "/customers") return { page: "customers", id: null };
  if (clean === "/reports") return { page: "reports", id: null };
  return { page: "overview", id: null };
}

async function checkAdmin(uid) {
  if (!uid) return false;
  try {
    const snap = await getDoc(doc(db, "admins", uid));
    return snap.exists();
  } catch {
    return false;
  }
}

function setLoginMessage(message, { error = false } = {}) {
  loginStatus.textContent = message || "";
  loginStatus.classList.toggle("is-error", error);
  loginStatus.classList.toggle("is-success", !error && Boolean(message));
}

function closeMobileNav() {
  document.body.classList.remove("sidebar-open");
  drawer.hidden = true;
  document.getElementById("menu-toggle")?.setAttribute("aria-expanded", "false");
}

function openMobileNav() {
  document.body.classList.add("sidebar-open");
  drawer.hidden = false;
  document.getElementById("menu-toggle")?.setAttribute("aria-expanded", "true");
}

function setNav(page) {
  document.querySelectorAll("[data-nav]").forEach((link) => {
    link.classList.toggle("is-active", link.dataset.nav === page);
  });
  const meta = titles[page] || titles.overview;
  pageTitle.textContent = meta.title;
  pageSubtitle.textContent = meta.subtitle;
}

function money(amount) {
  try {
    return formatPrice(Number(amount) || 0);
  } catch {
    return `₪${Number(amount) || 0}`;
  }
}

function productImageSrc(image) {
  const src = String(image || "assets/placeholder.svg");
  if (/^(https?:|data:|blob:)/i.test(src)) return src;
  return `../${src.replace(/^\.\.\//, "").replace(/^\//, "")}`;
}

function formatDate(value) {
  if (!value) return "—";
  const date = value?.toDate ? value.toDate() : value instanceof Date ? value : null;
  if (!date || Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("ar", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Riyadh",
  }).format(date);
}

function statusBadge(raw) {
  const id = normalizeStatus(raw);
  return `<span class="badge badge-${escapeHtml(id)}">${escapeHtml(statusLabelAr(raw))}</span>`;
}

async function confirmAction(title, body) {
  document.getElementById("confirm-title").textContent = title;
  document.getElementById("confirm-body").textContent = body;
  confirmDialog.returnValue = "";
  confirmDialog.showModal();
  return new Promise((resolve) => {
    const onClose = () => {
      confirmDialog.removeEventListener("close", onClose);
      resolve(confirmDialog.returnValue === "confirm");
    };
    confirmDialog.addEventListener("close", onClose);
  });
}

function loadingHtml(label = "جارٍ التحميل…") {
  return `<div class="loading" role="status">${escapeHtml(label)}</div>`;
}

function errorHtml(message) {
  return `<div class="error-box" role="alert">${escapeHtml(message)}</div>`;
}

function emptyHtml(message) {
  return `<div class="empty">${escapeHtml(message)}</div>`;
}

async function refreshOrders() {
  state.orders = await fetchAllOrders({ max: 300 });
}

async function refreshCustomers() {
  const snap = await getDocs(query(collection(db, "customers"), limit(500)));
  state.customers = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}

async function refreshProducts() {
  await loadCatalog();
  state.products = getProducts({ includeInactive: true });
}

function orderMatches(order) {
  const statusId = normalizeStatus(order.status);
  if (state.orderStatus !== "all" && statusId !== state.orderStatus) return false;
  const q = state.orderQuery.trim().toLowerCase();
  if (!q) return true;
  const hay = [
    order.id,
    order.contact?.name,
    order.contact?.phone,
    order.contact?.email,
    order.contact?.city,
    order.contact?.address,
    ...(order.items || []).map((i) => `${i.name} ${i.brand}`),
  ]
    .join(" ")
    .toLowerCase();
  return hay.includes(q);
}

function customerOrderStats(uid) {
  const list = state.orders.filter((o) => o.customerUid === uid);
  return {
    count: list.length,
    total: list.filter((o) => countsTowardSales(o.status)).reduce((s, o) => s + Number(o.subtotal || 0), 0),
    orders: list,
  };
}

function computeMetrics(orders) {
  const sales = orders.filter((o) => countsTowardSales(o.status));
  const cancelled = orders.filter((o) => normalizeStatus(o.status) === "cancelled");
  const pending = orders.filter((o) => normalizeStatus(o.status) === "pending");
  const totalValue = sales.reduce((s, o) => s + Number(o.subtotal || 0), 0);
  const orderCount = sales.length;
  const aov = orderCount ? totalValue / orderCount : 0;

  const perfumeMap = new Map();
  const sizeMap = { 20: 0, 30: 0, 40: 0 };
  sales.forEach((order) => {
    (order.items || []).forEach((item) => {
      const key = `${item.brand || ""}|${item.name || item.productId}`;
      const prev = perfumeMap.get(key) || { name: item.name, brand: item.brand, qty: 0, revenue: 0 };
      prev.qty += Number(item.qty) || 0;
      prev.revenue += (Number(item.unitPrice) || 0) * (Number(item.qty) || 0);
      perfumeMap.set(key, prev);
      const ml = Number(item.size);
      if (sizeMap[ml] != null) sizeMap[ml] += Number(item.qty) || 0;
    });
  });

  const bestPerfumes = [...perfumeMap.values()].sort((a, b) => b.qty - a.qty).slice(0, 8);

  const byCustomer = new Map();
  sales.forEach((order) => {
    const key = order.customerUid || `guest:${order.contact?.phone || order.id}`;
    byCustomer.set(key, (byCustomer.get(key) || 0) + 1);
  });
  const repeatCustomers = [...byCustomer.values()].filter((n) => n >= 2).length;

  return {
    totalValue,
    orderCount,
    aov,
    pendingCount: pending.length,
    cancelledCount: cancelled.length,
    allCount: orders.length,
    bestPerfumes,
    sizeMap,
    repeatCustomers,
    uniqueBuyers: byCustomer.size,
  };
}

function renderOverview() {
  const m = computeMetrics(state.orders);
  const recent = [...state.orders].slice(0, 8);
  main.innerHTML = `
    <section class="stats" aria-label="مؤشرات سريعة">
      <article class="stat-card"><p class="label">قيمة الطلبات (غير الملغاة)</p><p class="value" dir="ltr">${escapeHtml(money(m.totalValue))}</p></article>
      <article class="stat-card"><p class="label">عدد الطلبات المحسوبة</p><p class="value">${m.orderCount}</p></article>
      <article class="stat-card"><p class="label">متوسط قيمة الطلب</p><p class="value" dir="ltr">${escapeHtml(money(Math.round(m.aov)))}</p></article>
      <article class="stat-card"><p class="label">قيد الانتظار</p><p class="value">${m.pendingCount}</p></article>
    </section>
    <section class="panel">
      <div class="panel-head"><h2 class="panel-title">أحدث الطلبات</h2><a href="#/orders">عرض الكل</a></div>
      ${
        recent.length
          ? `<div class="table-wrap"><table class="data">
              <thead><tr><th>الرقم</th><th>العميل</th><th>الهاتف</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th></tr></thead>
              <tbody>
                ${recent
                  .map(
                    (o) => `<tr>
                    <td><a href="#/orders/${encodeURIComponent(o.id)}" dir="ltr">${escapeHtml(o.id.slice(0, 8))}</a></td>
                    <td>${escapeHtml(o.contact?.name || "—")}</td>
                    <td dir="ltr">${escapeHtml(o.contact?.phone || "—")}</td>
                    <td dir="ltr">${escapeHtml(money(o.subtotal))}</td>
                    <td>${statusBadge(o.status)}</td>
                    <td>${escapeHtml(formatDate(o.createdAt))}</td>
                  </tr>`,
                  )
                  .join("")}
              </tbody>
            </table></div>`
          : emptyHtml("لا توجد طلبات بعد.")
      }
    </section>`;
}

function renderOrderDetail(order) {
  if (!order) return errorHtml("الطلب غير موجود.");
  const options = ORDER_STATUSES.map(
    (s) =>
      `<option value="${s.id}" ${normalizeStatus(order.status) === s.id ? "selected" : ""}>${escapeHtml(s.labelAr)}</option>`,
  ).join("");
  const lines = (order.items || [])
    .map(
      (item) => `<tr>
        <td>${escapeHtml(item.brand)} — ${escapeHtml(item.name)}</td>
        <td>${item.size} مل</td>
        <td>${item.qty}</td>
        <td dir="ltr">${escapeHtml(money(item.unitPrice))}</td>
        <td dir="ltr">${escapeHtml(money(item.unitPrice * item.qty))}</td>
      </tr>`,
    )
    .join("");
  return `
    <p><a class="muted" href="#/orders">← العودة إلى الطلبات</a></p>
    <div class="detail-grid">
      <section class="panel">
        <div class="panel-head"><h2 class="panel-title">تفاصيل الطلب</h2>${statusBadge(order.status)}</div>
        <dl class="kv">
          <div><dt>رقم الطلب</dt><dd dir="ltr">${escapeHtml(order.id)}</dd></div>
          <div><dt>التاريخ</dt><dd>${escapeHtml(formatDate(order.createdAt))}</dd></div>
          <div><dt>الاسم</dt><dd>${escapeHtml(order.contact?.name || "—")}</dd></div>
          <div><dt>الهاتف</dt><dd dir="ltr">${escapeHtml(order.contact?.phone || "—")}</dd></div>
          <div><dt>هاتف بديل</dt><dd dir="ltr">${escapeHtml(order.contact?.altPhone || "—")}</dd></div>
          <div><dt>البريد</dt><dd dir="ltr">${escapeHtml(order.contact?.email || "—")}</dd></div>
          <div><dt>المدينة</dt><dd>${escapeHtml(order.contact?.city || "—")}</dd></div>
          <div><dt>العنوان</dt><dd>${escapeHtml(order.contact?.address || "—")}</dd></div>
          <div><dt>ملاحظات</dt><dd>${escapeHtml(order.contact?.notes || "—")}</dd></div>
          <div><dt>طريقة الدفع</dt><dd>${order.paymentMethod === "cod" ? "دفع عند الاستلام" : escapeHtml(order.paymentMethod || "—")}</dd></div>
          <div><dt>حالة الدفع</dt><dd>${order.paymentStatus === "unpaid" ? "غير مدفوع" : escapeHtml(order.paymentStatus || "—")}</dd></div>
          <div><dt>ضيف؟</dt><dd>${order.guest ? "نعم" : "لا"}</dd></div>
          <div><dt>معرّف العميل</dt><dd dir="ltr">${escapeHtml(order.customerUid || "—")}</dd></div>
        </dl>
      </section>
      <section class="panel">
        <h2 class="panel-title">تحديث الحالة</h2>
        <div class="field">
          <label for="order-status">الحالة</label>
          <select id="order-status">${options}</select>
        </div>
        <p id="order-status-msg" class="status" role="status"></p>
        <button type="button" class="btn btn-gold" data-save-status data-order-id="${escapeHtml(order.id)}">حفظ الحالة</button>
        <p class="hint">تظهر الحالة الجديدة في «طلباتي» لدى العميل المسجّل بعد التحديث.</p>
      </section>
    </div>
    <section class="panel">
      <h2 class="panel-title">المنتجات</h2>
      <div class="table-wrap"><table class="data">
        <thead><tr><th>العطر</th><th>الحجم</th><th>الكمية</th><th>سعر الوحدة</th><th>الإجمالي</th></tr></thead>
        <tbody>${lines || `<tr><td colspan="5">لا توجد عناصر</td></tr>`}</tbody>
      </table></div>
      <p style="margin-top:0.8rem"><strong>المجموع الفرعي:</strong> <span dir="ltr">${escapeHtml(money(order.subtotal))}</span></p>
    </section>`;
}

function renderOrders() {
  const route = parseRoute();
  if (route.id) {
    const order = state.orders.find((o) => o.id === route.id);
    main.innerHTML = renderOrderDetail(order);
    return;
  }
  const filtered = state.orders.filter(orderMatches);
  const statusOptions = [
    `<option value="all">كل الحالات</option>`,
    ...ORDER_STATUSES.map(
      (s) => `<option value="${s.id}" ${state.orderStatus === s.id ? "selected" : ""}>${escapeHtml(s.labelAr)}</option>`,
    ),
  ].join("");
  main.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">الطلبات (${filtered.length})</h2>
        <div class="toolbar">
          <div class="field">
            <label for="order-search">بحث</label>
            <input id="order-search" type="search" value="${escapeHtml(state.orderQuery)}" placeholder="اسم، هاتف، رقم طلب…" />
          </div>
          <div class="field">
            <label for="order-filter">الحالة</label>
            <select id="order-filter">${statusOptions}</select>
          </div>
        </div>
      </div>
      ${
        filtered.length
          ? `<div class="table-wrap"><table class="data">
              <thead><tr><th>الرقم</th><th>العميل</th><th>الهاتف</th><th>المدينة</th><th>العناصر</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th></tr></thead>
              <tbody>
                ${filtered
                  .map((o) => {
                    const items = (o.items || []).map((i) => `${i.name} ${i.size}مل×${i.qty}`).join("، ");
                    return `<tr>
                      <td><a href="#/orders/${encodeURIComponent(o.id)}" dir="ltr">${escapeHtml(o.id.slice(0, 8))}</a></td>
                      <td>${escapeHtml(o.contact?.name || "—")}</td>
                      <td dir="ltr">${escapeHtml(o.contact?.phone || "—")}</td>
                      <td>${escapeHtml(o.contact?.city || "—")}</td>
                      <td>${escapeHtml(items || "—")}</td>
                      <td dir="ltr">${escapeHtml(money(o.subtotal))}</td>
                      <td>${statusBadge(o.status)}</td>
                      <td>${escapeHtml(formatDate(o.createdAt))}</td>
                    </tr>`;
                  })
                  .join("")}
              </tbody>
            </table></div>`
          : emptyHtml("لا توجد طلبات مطابقة.")
      }
    </section>`;
}

function productFormHtml(product = null) {
  const p = product || {
    id: "",
    name: "",
    brand: "Gucci",
    brandSlug: "gucci",
    brandAr: "غوتشي",
    keywords: "",
    summary: "",
    image: "assets/placeholder.svg",
    imageAlt: "",
    active: true,
    sizes: SIZE_MLS.map((ml) => ({ ml, price: 0, available: true })),
  };
  const brandOptions = BRANDS.map(
    (b) =>
      `<option value="${escapeHtml(b.slug)}" ${p.brandSlug === b.slug ? "selected" : ""}>${escapeHtml(b.name)} — ${escapeHtml(b.nameAr)}</option>`,
  ).join("");
  const sizeFields = SIZE_MLS.map((ml) => {
    const size = p.sizes.find((s) => s.ml === ml) || { ml, price: 0, available: true };
    return `<div class="size-box">
      <strong>${ml} مل</strong>
      <div class="field" style="margin-top:0.5rem">
        <label for="price-${ml}">السعر (₪)</label>
        <input id="price-${ml}" name="price-${ml}" type="number" min="0" step="1" value="${Number(size.price) || 0}" />
      </div>
      <label><input type="checkbox" name="avail-${ml}" ${size.available !== false ? "checked" : ""} /> متاح</label>
    </div>`;
  }).join("");
  return `
    <form id="product-form" class="panel" data-product-id="${escapeHtml(p.id || "")}" data-is-new="${product ? "0" : "1"}">
      <div class="panel-head">
        <h2 class="panel-title">${product ? "تعديل منتج" : "إضافة منتج"}</h2>
        <a href="#/products">إلغاء</a>
      </div>
      <div class="product-form">
        <div class="field">
          <label for="product-id">المعرّف (إنجليزي)</label>
          <input id="product-id" name="id" dir="ltr" value="${escapeHtml(p.id)}" ${product ? "readonly" : "required"} placeholder="gucci-bloom" />
        </div>
        <div class="field">
          <label for="product-name">اسم العطر</label>
          <input id="product-name" name="name" value="${escapeHtml(p.name)}" required />
        </div>
        <div class="field">
          <label for="product-brand">العلامة</label>
          <select id="product-brand" name="brandSlug">${brandOptions}</select>
        </div>
        <div class="field">
          <label for="product-active">الحالة</label>
          <select id="product-active" name="active">
            <option value="true" ${p.active !== false ? "selected" : ""}>نشط / ظاهر في المتجر</option>
            <option value="false" ${p.active === false ? "selected" : ""}>غير نشط</option>
          </select>
        </div>
        <div class="field full">
          <label for="product-summary">الوصف</label>
          <textarea id="product-summary" name="summary">${escapeHtml(p.summary)}</textarea>
        </div>
        <div class="field full">
          <label for="product-keywords">كلمات البحث</label>
          <input id="product-keywords" name="keywords" value="${escapeHtml(p.keywords)}" />
        </div>
        <div class="field full">
          <label for="product-image">مسار / رابط الصورة</label>
          <input id="product-image" name="image" dir="ltr" value="${escapeHtml(p.image)}" />
        </div>
        <div class="field full">
          <label for="product-image-file">رفع صورة إلى Storage (اختياري)</label>
          <input id="product-image-file" name="imageFile" type="file" accept="image/*" />
          <p class="hint">يتطلب نشر <code>storage.rules</code>. وإلا استخدم مساراً محلياً مثل <code>assets/perfume-blush.jpg</code>.</p>
        </div>
        <div class="field full">
          <label for="product-image-alt">نص بديل للصورة</label>
          <input id="product-image-alt" name="imageAlt" value="${escapeHtml(p.imageAlt)}" />
        </div>
        <div class="full">
          <p class="muted">أسعار الأحجام</p>
          <div class="sizes-grid">${sizeFields}</div>
        </div>
      </div>
      <p id="product-form-status" class="status" role="status"></p>
      <div class="toolbar" style="margin-top:0.8rem">
        <button type="submit" class="btn btn-gold">حفظ المنتج</button>
        ${
          product
            ? `<button type="button" class="btn btn-danger" data-delete-product="${escapeHtml(p.id)}">حذف</button>`
            : ""
        }
      </div>
    </form>`;
}

function renderProducts() {
  const route = parseRoute();
  if (route.id === "new") {
    main.innerHTML = productFormHtml(null);
    return;
  }
  if (route.id) {
    const product = state.products.find((p) => p.id === route.id);
    main.innerHTML = product ? productFormHtml(product) : errorHtml("المنتج غير موجود.");
    return;
  }
  const q = state.productQuery.trim().toLowerCase();
  const list = state.products.filter((p) => {
    if (!q) return true;
    return [p.id, p.name, p.brand, p.brandAr, p.keywords].join(" ").toLowerCase().includes(q);
  });
  const sourceNote =
    getCatalogSource() === "firestore"
      ? "المصدر: Firestore (التعديلات تظهر في المتجر بعد التحديث)."
      : "المصدر الحالي: كتالوج ثابت محلي — زر الاستيراد ينقل المنتجات إلى Firestore.";
  main.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <div>
          <h2 class="panel-title">المنتجات (${list.length})</h2>
          <p class="muted">${escapeHtml(sourceNote)}</p>
        </div>
        <div class="toolbar">
          <div class="field">
            <label for="product-search">بحث</label>
            <input id="product-search" type="search" value="${escapeHtml(state.productQuery)}" />
          </div>
          <button type="button" class="btn btn-ghost" data-seed-products>استيراد الكتالوج الافتراضي</button>
          <a class="btn btn-gold" href="#/products/new">إضافة منتج</a>
        </div>
      </div>
      <p id="products-status" class="status" role="status"></p>
      ${
        list.length
          ? `<div class="table-wrap"><table class="data">
              <thead><tr><th></th><th>العطر</th><th>العلامة</th><th>20 مل</th><th>30 مل</th><th>40 مل</th><th>الحالة</th><th></th></tr></thead>
              <tbody>
                ${list
                  .map((p) => {
                    const price = (ml) => {
                      const s = p.sizes.find((x) => x.ml === ml);
                      if (!s) return "—";
                      return `${money(s.price)}${s.available === false ? " (غير متاح)" : ""}`;
                    };
                    return `<tr>
                      <td><img class="thumb" src="${escapeHtml(productImageSrc(p.image))}" alt="" /></td>
                      <td>${escapeHtml(p.name)}<br><span class="muted" dir="ltr">${escapeHtml(p.id)}</span></td>
                      <td lang="en" dir="ltr">${escapeHtml(p.brand)}</td>
                      <td dir="ltr">${escapeHtml(price(20))}</td>
                      <td dir="ltr">${escapeHtml(price(30))}</td>
                      <td dir="ltr">${escapeHtml(price(40))}</td>
                      <td>${p.active === false ? "غير نشط" : "نشط"}</td>
                      <td><a href="#/products/${encodeURIComponent(p.id)}">تعديل</a></td>
                    </tr>`;
                  })
                  .join("")}
              </tbody>
            </table></div>`
          : emptyHtml("لا توجد منتجات. استورد الكتالوج أو أضف منتجاً.")
      }
    </section>`;
}

function renderCustomerDetail(customer) {
  if (!customer) return errorHtml("العميل غير موجود.");
  const stats = customerOrderStats(customer.id);
  const rows = stats.orders
    .map(
      (o) => `<tr>
        <td><a href="#/orders/${encodeURIComponent(o.id)}" dir="ltr">${escapeHtml(o.id.slice(0, 8))}</a></td>
        <td dir="ltr">${escapeHtml(money(o.subtotal))}</td>
        <td>${statusBadge(o.status)}</td>
        <td>${escapeHtml(formatDate(o.createdAt))}</td>
      </tr>`,
    )
    .join("");
  const phoneFromOrders = stats.orders.map((o) => o.contact?.phone).find(Boolean) || "";
  return `
    <p><a class="muted" href="#/customers">← العودة إلى العملاء</a></p>
    <section class="panel">
      <h2 class="panel-title">${escapeHtml(customer.fullName || "عميل")}</h2>
      <dl class="kv">
        <div><dt>البريد</dt><dd dir="ltr">${escapeHtml(customer.email || "—")}</dd></div>
        <div><dt>الهاتف</dt><dd dir="ltr">${escapeHtml(customer.phone || phoneFromOrders || "—")}</dd></div>
        <div><dt>طريقة الدخول</dt><dd dir="ltr">${escapeHtml(customer.provider || "—")}</dd></div>
        <div><dt>تاريخ التسجيل</dt><dd>${escapeHtml(formatDate(customer.createdAt))}</dd></div>
        <div><dt>آخر دخول</dt><dd>${escapeHtml(formatDate(customer.lastLoginAt))}</dd></div>
        <div><dt>عدد الطلبات</dt><dd>${stats.count}</dd></div>
        <div><dt>إجمالي المشتريات</dt><dd dir="ltr">${escapeHtml(money(stats.total))}</dd></div>
        <div><dt>معرّف المستخدم</dt><dd dir="ltr">${escapeHtml(customer.id)}</dd></div>
      </dl>
    </section>
    <section class="panel">
      <h2 class="panel-title">سجل الطلبات</h2>
      ${
        rows
          ? `<div class="table-wrap"><table class="data">
              <thead><tr><th>الطلب</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th></tr></thead>
              <tbody>${rows}</tbody>
            </table></div>`
          : emptyHtml("لا توجد طلبات مرتبطة بهذا الحساب.")
      }
    </section>`;
}

function renderCustomers() {
  const route = parseRoute();
  if (route.id) {
    const customer = state.customers.find((c) => c.id === route.id);
    main.innerHTML = renderCustomerDetail(customer);
    return;
  }
  const q = state.customerQuery.trim().toLowerCase();
  const list = state.customers.filter((c) => {
    if (!q) return true;
    const stats = customerOrderStats(c.id);
    const phone = c.phone || stats.orders.map((o) => o.contact?.phone).find(Boolean) || "";
    return [c.fullName, c.email, phone, c.id].join(" ").toLowerCase().includes(q);
  });
  main.innerHTML = `
    <section class="panel">
      <div class="panel-head">
        <h2 class="panel-title">العملاء (${list.length})</h2>
        <div class="toolbar">
          <div class="field">
            <label for="customer-search">بحث</label>
            <input id="customer-search" type="search" value="${escapeHtml(state.customerQuery)}" placeholder="اسم، بريد، هاتف…" />
          </div>
        </div>
      </div>
      ${
        list.length
          ? `<div class="table-wrap"><table class="data">
              <thead><tr><th>الاسم</th><th>البريد</th><th>الهاتف</th><th>الطلبات</th><th>التسجيل</th></tr></thead>
              <tbody>
                ${list
                  .map((c) => {
                    const stats = customerOrderStats(c.id);
                    const phone = c.phone || stats.orders.map((o) => o.contact?.phone).find(Boolean) || "—";
                    return `<tr>
                      <td><a href="#/customers/${encodeURIComponent(c.id)}">${escapeHtml(c.fullName || "—")}</a></td>
                      <td dir="ltr">${escapeHtml(c.email || "—")}</td>
                      <td dir="ltr">${escapeHtml(phone)}</td>
                      <td>${stats.count}</td>
                      <td>${escapeHtml(formatDate(c.createdAt))}</td>
                    </tr>`;
                  })
                  .join("")}
              </tbody>
            </table></div>`
          : emptyHtml("لا يوجد عملاء مسجّلون بعد.")
      }
    </section>`;
}

function renderReports() {
  const m = computeMetrics(state.orders);
  const maxSize = Math.max(m.sizeMap[20], m.sizeMap[30], m.sizeMap[40], 1);
  main.innerHTML = `
    <section class="stats" aria-label="ملخص المبيعات">
      <article class="stat-card"><p class="label">إجمالي قيمة المبيعات</p><p class="value" dir="ltr">${escapeHtml(money(m.totalValue))}</p></article>
      <article class="stat-card"><p class="label">عدد الطلبات</p><p class="value">${m.orderCount}</p></article>
      <article class="stat-card"><p class="label">متوسط قيمة الطلب</p><p class="value" dir="ltr">${escapeHtml(money(Math.round(m.aov)))}</p></article>
      <article class="stat-card"><p class="label">عملاء متكررون</p><p class="value">${m.repeatCustomers}</p></article>
    </section>
    <section class="panel">
      <h2 class="panel-title">شعبية الأحجام (كمية مباعة)</h2>
      <p class="muted">من الطلبات غير الملغاة فقط.</p>
      <div class="chart-row">
        ${[20, 30, 40]
          .map((ml) => {
            const qty = m.sizeMap[ml];
            const pct = Math.round((qty / maxSize) * 100);
            return `<div class="bar-card">
              <div style="display:flex;justify-content:space-between;gap:1rem">
                <strong>${ml} مل</strong>
                <span>${qty}</span>
              </div>
              <div class="bar-track" aria-hidden="true"><div class="bar-fill" style="width:${pct}%"></div></div>
            </div>`;
          })
          .join("")}
      </div>
    </section>
    <section class="panel">
      <h2 class="panel-title">الأكثر مبيعاً</h2>
      ${
        m.bestPerfumes.length
          ? `<ul class="rank-list">
              ${m.bestPerfumes
                .map(
                  (p) => `<li>
                    <span>${escapeHtml(p.brand)} — ${escapeHtml(p.name)}</span>
                    <span dir="ltr">${p.qty} · ${escapeHtml(money(p.revenue))}</span>
                  </li>`,
                )
                .join("")}
            </ul>`
          : emptyHtml("لا توجد بيانات مبيعات بعد.")
      }
    </section>
    <section class="panel">
      <h2 class="panel-title">ملاحظات المنهجية</h2>
      <p class="muted">${escapeHtml(SALES_STATUS_NOTE_AR)}</p>
      <p class="muted">إجمالي الطلبات في النظام: ${m.allCount} · ملغاة: ${m.cancelledCount} · مشترين فريدين (حساب أو هاتف ضيف): ${m.uniqueBuyers}</p>
    </section>`;
}

async function loadPageData(page) {
  state.loading = true;
  state.error = "";
  main.innerHTML = loadingHtml();
  try {
    if (page === "overview" || page === "orders" || page === "reports" || page === "customers") {
      await refreshOrders();
    }
    if (page === "customers" || page === "overview") {
      await refreshCustomers();
    }
    if (page === "products" || page === "overview") {
      await refreshProducts();
    }
  } catch (error) {
    state.error =
      error?.code === "permission-denied"
        ? "رفضت صلاحيات Firestore القراءة. تأكد من نشر القواعد ومن وجود مستند admins/{uid}."
        : error?.message || "تعذّر تحميل البيانات.";
  } finally {
    state.loading = false;
  }
}

async function render() {
  if (!authReady) {
    viewLogin.hidden = true;
    viewShell.hidden = true;
    return;
  }
  if (!authUser || !isAdminUser) {
    viewShell.hidden = true;
    viewLogin.hidden = false;
    closeMobileNav();
    return;
  }
  viewLogin.hidden = true;
  viewShell.hidden = false;
  adminUserLabel.textContent = authUser.email || authUser.uid;
  const route = parseRoute();
  setNav(route.page);
  await loadPageData(route.page);
  if (state.error) {
    main.innerHTML = errorHtml(state.error);
    return;
  }
  if (route.page === "orders") renderOrders();
  else if (route.page === "products") renderProducts();
  else if (route.page === "customers") renderCustomers();
  else if (route.page === "reports") renderReports();
  else renderOverview();
  // Animate bars after paint
  requestAnimationFrame(() => {
    document.querySelectorAll(".bar-fill").forEach((el) => {
      const width = el.style.width;
      el.style.width = "0";
      requestAnimationFrame(() => {
        el.style.width = width;
      });
    });
  });
}

async function maybeUploadImage(file) {
  if (!file) return null;
  const storage = getStorage();
  const path = `products/${Date.now()}-${file.name.replace(/[^\w.\-]+/g, "_")}`;
  const ref = storageRef(storage, path);
  await uploadBytes(ref, file, { contentType: file.type || "image/jpeg" });
  return getDownloadURL(ref);
}

function readProductForm(form) {
  const data = new FormData(form);
  const brandSlug = String(data.get("brandSlug") || "");
  const brand = BRANDS.find((b) => b.slug === brandSlug) || BRANDS[0];
  const sizes = SIZE_MLS.map((ml) => ({
    ml,
    price: Math.max(0, Math.round(Number(data.get(`price-${ml}`)) || 0)),
    available: form.querySelector(`[name="avail-${ml}"]`)?.checked !== false,
  }));
  return {
    id: String(data.get("id") || "").trim(),
    name: String(data.get("name") || "").trim(),
    brand: brand.name,
    brandSlug: brand.slug,
    brandAr: brand.nameAr,
    keywords: String(data.get("keywords") || "").trim(),
    summary: String(data.get("summary") || "").trim(),
    image: String(data.get("image") || "").trim() || "assets/placeholder.svg",
    imageAlt: String(data.get("imageAlt") || "").trim(),
    active: String(data.get("active")) !== "false",
    sizes,
  };
}

function bind() {
  document.getElementById("admin-login-form")?.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (loginBusy) return;
    const form = event.target;
    const email = String(new FormData(form).get("email") || "").trim().toLowerCase();
    const password = String(new FormData(form).get("password") || "");
    loginBusy = true;
    setLoginMessage("جارٍ التحقق…");
    form.querySelector("button")?.setAttribute("disabled", "true");
    try {
      const result = await signInWithEmail({ email, password });
      const admin = await checkAdmin(result.user.uid);
      if (!admin) {
        await signOutCustomer();
        setLoginMessage("هذا الحساب ليس مشرفاً. أضف مستند admins/{uid} من Console أولاً.", { error: true });
        return;
      }
      setLoginMessage("تم الدخول.");
    } catch (error) {
      setLoginMessage(authErrorMessage(error), { error: true });
    } finally {
      loginBusy = false;
      form.querySelector("button")?.removeAttribute("disabled");
    }
  });

  document.getElementById("admin-sign-out")?.addEventListener("click", async () => {
    await signOutCustomer();
    location.hash = "#/";
  });

  document.getElementById("menu-toggle")?.addEventListener("click", () => {
    if (document.body.classList.contains("sidebar-open")) closeMobileNav();
    else openMobileNav();
  });
  drawer?.addEventListener("click", closeMobileNav);
  document.querySelectorAll(".sidebar-nav a").forEach((a) => a.addEventListener("click", closeMobileNav));

  main.addEventListener("input", (event) => {
    const t = event.target;
    if (t.id === "order-search") {
      state.orderQuery = t.value;
      renderOrders();
    }
    if (t.id === "customer-search") {
      state.customerQuery = t.value;
      renderCustomers();
    }
    if (t.id === "product-search") {
      state.productQuery = t.value;
      renderProducts();
    }
  });

  main.addEventListener("change", (event) => {
    const t = event.target;
    if (t.id === "order-filter") {
      state.orderStatus = t.value;
      renderOrders();
    }
  });

  main.addEventListener("click", async (event) => {
    const saveStatus = event.target.closest("[data-save-status]");
    if (saveStatus) {
      const orderId = saveStatus.dataset.orderId;
      const status = document.getElementById("order-status")?.value;
      const msg = document.getElementById("order-status-msg");
      saveStatus.disabled = true;
      if (msg) {
        msg.className = "status";
        msg.textContent = "جارٍ الحفظ…";
      }
      try {
        await updateOrderStatus(orderId, status);
        await refreshOrders();
        if (msg) {
          msg.className = "status is-success";
          msg.textContent = "تم تحديث الحالة.";
        }
        renderOrders();
      } catch (error) {
        if (msg) {
          msg.className = "status is-error";
          msg.textContent =
            error?.code === "permission-denied"
              ? "رفضت الصلاحيات. انشر قواعد Firestore المحدّثة."
              : "تعذّر تحديث الحالة.";
        }
      } finally {
        saveStatus.disabled = false;
      }
      return;
    }

    const seedBtn = event.target.closest("[data-seed-products]");
    if (seedBtn) {
      const ok = await confirmAction(
        "استيراد الكتالوج",
        "سيتم كتابة منتجات Gucci / Dior / Giorgio Armani الافتراضية إلى Firestore (دمج مع الموجود).",
      );
      if (!ok) return;
      const status = document.getElementById("products-status");
      seedBtn.disabled = true;
      if (status) status.textContent = "جارٍ الاستيراد…";
      try {
        await seedStaticProducts();
        await refreshProducts();
        if (status) {
          status.className = "status is-success";
          status.textContent = "تم استيراد الكتالوج إلى Firestore.";
        }
        renderProducts();
      } catch (error) {
        if (status) {
          status.className = "status is-error";
          status.textContent =
            error?.code === "permission-denied"
              ? "رفضت الصلاحيات. تأكد أنك مشرف وأن قواعد products نُشرت."
              : "تعذّر الاستيراد.";
        }
      } finally {
        seedBtn.disabled = false;
      }
      return;
    }

    const delBtn = event.target.closest("[data-delete-product]");
    if (delBtn) {
      const id = delBtn.dataset.deleteProduct;
      const ok = await confirmAction("حذف منتج", `حذف «${id}» نهائياً من Firestore؟`);
      if (!ok) return;
      try {
        await deleteProduct(id);
        location.hash = "#/products";
      } catch {
        const status = document.getElementById("product-form-status");
        if (status) {
          status.className = "status is-error";
          status.textContent = "تعذّر الحذف.";
        }
      }
    }
  });

  main.addEventListener("submit", async (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement) || form.id !== "product-form") return;
    event.preventDefault();
    const status = document.getElementById("product-form-status");
    const isNew = form.dataset.isNew === "1";
    let product = readProductForm(form);
    if (!product.id || !product.name) {
      if (status) {
        status.className = "status is-error";
        status.textContent = "المعرّف والاسم مطلوبان.";
      }
      return;
    }
    const file = form.querySelector("#product-image-file")?.files?.[0];
    const submitBtn = form.querySelector('button[type="submit"]');
    submitBtn.disabled = true;
    if (status) {
      status.className = "status";
      status.textContent = "جارٍ الحفظ…";
    }
    try {
      if (file) {
        try {
          const url = await maybeUploadImage(file);
          if (url) product.image = url;
        } catch {
          if (status) {
            status.className = "status is-error";
            status.textContent =
              "تعذّر رفع الصورة (تحقق من نشر storage.rules وصلاحية المشرف). يمكنك الحفظ بمسار صورة يدوي.";
          }
          // Continue with existing image path if upload failed and user already has a path.
          if (!product.image) throw new Error("image-upload-failed");
        }
      }
      await saveProduct(product, { isNew });
      if (status) {
        status.className = "status is-success";
        status.textContent = "تم الحفظ. الأسعار المحدّثة تُستخدم في المتجر والطلبات الجديدة.";
      }
      location.hash = `#/products/${encodeURIComponent(product.id)}`;
      await refreshProducts();
      renderProducts();
    } catch (error) {
      if (status) {
        status.className = "status is-error";
        status.textContent =
          error?.message === "id-exists"
            ? "هذا المعرّف مستخدم مسبقاً."
            : error?.code === "permission-denied"
              ? "رفضت الصلاحيات. انشر قواعد products وتأكد من مستند admins."
              : "تعذّر حفظ المنتج.";
      }
    } finally {
      submitBtn.disabled = false;
    }
  });

  window.addEventListener("hashchange", () => {
    render();
  });
}

watchAuth(async (user) => {
  authUser = user;
  authReady = true;
  isAdminUser = user ? await checkAdmin(user.uid) : false;
  if (user && !isAdminUser) {
    // Signed-in customer who opened /admin — sign out of admin context messaging only.
    setLoginMessage("الحساب الحالي ليس مشرفاً.", { error: true });
  }
  render();
});

bind();
