import { auth, db, storage } from "./firebase-client.js";
import {
  onAuthStateChanged, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  collection, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { getDownloadURL, ref, uploadBytes } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-storage.js";

const catalog = window.IsraaCatalog;
const gate = document.getElementById("gate");
const shell = document.getElementById("shell");
const statusEl = document.getElementById("gate-status");
const content = document.getElementById("content");
const title = document.getElementById("title");
const side = document.getElementById("side");
const storeLink = document.getElementById("store-link");
if (location.search.includes("emulator")) storeLink.href = "index.html?emulator=1";

const titles = {
  overview: "نظرة عامة",
  orders: "الطلبات",
  products: "المنتجات",
  customers: "الزبائن",
  reports: "تقارير المبيعات"
};
let section = "overview";
let orderFilter = "all";
let orderQuery = "";
let customerFilter = "all";
let customerQuery = "";
let openCustomer = "";
let orders = [];
let customers = [];
let ordersError = "";
let customersError = "";
let ordersReady = false;
let customersReady = false;
let reportPeriod = "30";
let reportFrom = "";
let reportTo = "";
const REPORT_ZONE = "Asia/Jerusalem";
let stopOrders = null;
let stopCustomers = null;
let stopProducts = null;

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function when(value) {
  return catalog.formatWhen(value);
}

function showGate(message, kind) {
  shell.hidden = true;
  gate.hidden = false;
  statusEl.textContent = message || "";
  statusEl.className = kind || "";
}

function showApp() {
  gate.hidden = true;
  shell.hidden = false;
  render();
}

function salesOrders(list = orders) {
  return list.filter((order) => order.status !== "cancelled");
}

function ymdInZone(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: REPORT_ZONE, year: "numeric", month: "2-digit", day: "2-digit"
  }).format(date);
}

function addDays(ymd, days) {
  const [year, month, day] = ymd.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + days)).toISOString().slice(0, 10);
}

function orderTime(order) {
  const value = order.createdAt;
  if (!value) return null;
  const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function reportRange(now = new Date()) {
  const today = ymdInZone(now);
  if (reportPeriod === "all") return { from: "", to: "" };
  if (reportPeriod === "today") return { from: today, to: today };
  if (reportPeriod === "7") return { from: addDays(today, -6), to: today };
  if (reportPeriod === "30") return { from: addDays(today, -29), to: today };
  if (reportPeriod === "month") return { from: `${today.slice(0, 8)}01`, to: today };
  return { from: reportFrom, to: reportTo };
}

function inReportPeriod(order) {
  const range = reportRange();
  if (!range.from && !range.to) return true;
  if (!range.from || !range.to || range.from > range.to) return false;
  const stamp = orderTime(order);
  if (!stamp) return false;
  return ymdInZone(stamp) >= range.from && ymdInZone(stamp) <= range.to;
}

function sum(list) {
  return list.reduce((total, order) => total + Number(order.total || 0), 0);
}

function recent() {
  return [...orders].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).slice(0, 5);
}

function field(label, value) {
  return `<div><dt>${label}</dt><dd>${value}</dd></div>`;
}

function orderCard(order, withActions) {
  const lines = order.lines || [];
  const names = lines.length ? lines.map((line) => esc(line.name)).join("<br>") : "—";
  const sizes = lines.length ? lines.map((line) => `${esc(line.ml)} مل × ${esc(line.qty)}`).join("<br>") : "—";
  const address = [order.customerAddress, order.city].filter(Boolean).join("، ") || "—";
  const actions = withActions ? catalog.nextStatuses(order.status).map((status) =>
    `<button type="button" class="quiet" data-status="${status}" data-id="${esc(order.id)}">${esc(catalog.STATUS_LABEL[status])}</button>`
  ).join("") : "";
  return `<article class="card order">
    <span class="badge ${esc(order.status)}">${esc(catalog.STATUS_LABEL[order.status] || order.status)}</span>
    <dl class="order-fields">
      ${field("Order ID", esc(order.id))}
      ${field("Customer Name", esc(order.customerName || "—"))}
      ${field("Customer Phone", esc(order.customerPhone || "—"))}
      ${field("Customer Address", esc(address))}
      ${field("Perfume Name", names)}
      ${field("Selected Perfume Size", sizes)}
      ${field("Order Total", esc(catalog.money(order.total)) + (order.payment === "cod" ? " · الدفع عند الاستلام" : ""))}
      ${field("Order Status", esc(catalog.STATUS_LABEL[order.status] || order.status || "—"))}
      ${field("Order Date", esc(when(order.createdAt)))}
    </dl>
    <div class="row-actions">${actions}</div>
  </article>`;
}

function visibleOrders() {
  const term = orderQuery.trim().toLowerCase();
  return orders.filter((order) => {
    if (orderFilter !== "all" && order.status !== orderFilter) return false;
    if (!term) return true;
    const haystack = [
      order.id, order.customerName, order.customerPhone, order.customerAddress, order.city,
      ...(order.lines || []).map((line) => `${line.name} ${line.ml}`)
    ].join(" ").toLowerCase();
    return haystack.includes(term);
  }).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

function orderCards(withActions) {
  const visible = visibleOrders();
  if (!orders.length) return `<p class="card order">لا توجد طلبات محفوظة بعد.</p>`;
  if (!visible.length) return `<p class="card order">لا توجد نتائج لهذا البحث.</p>`;
  return `<div class="orders">${visible.map((order) => orderCard(order, withActions)).join("")}</div>`;
}

function renderOverview() {
  if (!ordersReady) return `<p>جاري تحميل الطلبات…</p>`;
  if (ordersError) return `<p class="bad">${esc(ordersError)}</p>`;
  const open = salesOrders();
  const pending = orders.filter((order) => order.status === "pending");
  const sales = sum(open);
  const aov = open.length ? sales / open.length : null;
  return `<div class="stats">
    <article class="stat"><span>Total Orders</span><b>${orders.length}</b><span class="muted">كل الطلبات المحفوظة</span></article>
    <article class="stat"><span>Total Sales</span><b>${catalog.money(sales)}</b><span class="muted">غير الملغاة</span></article>
    <article class="stat"><span>Pending Orders</span><b>${pending.length}</b><span class="muted">Pending · قيد الانتظار</span></article>
    <article class="stat"><span>Average Order Value</span><b>${aov == null ? "—" : catalog.money(aov)}</b><span class="muted">${open.length ? "قيمة الطلبات غير الملغاة ÷ عددها" : "لا توجد طلبات لحساب المتوسط"}</span></article>
  </div>
  <h2>أحدث الطلبات</h2>
  ${orders.length ? `<div class="orders">${recent().map((order) => orderCard(order, false)).join("")}</div>` : `<p class="card order">لا توجد طلبات محفوظة بعد.</p>`}`;
}

function renderOrders() {
  if (!ordersReady) return `<p>جاري تحميل الطلبات…</p>`;
  if (ordersError) return `<p class="bad">${esc(ordersError)}</p>`;
  const filters = ["all", ...catalog.STATUS_FLOW, "cancelled"].map((item) =>
    `<option value="${item}" ${item === orderFilter ? "selected" : ""}>${item === "all" ? "كل الحالات" : esc(catalog.STATUS_LABEL[item])}</option>`
  ).join("");
  return `<p class="muted">Pending → Confirmed → Preparing → Out for Delivery → Delivered. Cancelled حالة نهائية منفصلة.</p>
    <div class="toolbar">
      <select id="status-filter">${filters}</select>
      <input id="order-search" placeholder="بحث بالاسم أو الهاتف أو العنوان أو العطر أو رقم الطلب" value="${esc(orderQuery)}" />
    </div>
    <div id="order-results">${orderCards(true)}</div>`;
}

function productPrices(item) {
  const prices = {};
  for (const ml of catalog.SIZES) {
    if (item.prices[ml] != null) prices[String(ml)] = item.prices[ml];
  }
  return prices;
}

function productEditor(item) {
  const existing = Boolean(item);
  const id = existing ? item.id : "";
  return `<form class="card order product-form" data-product="${esc(id)}" data-new="${existing ? "0" : "1"}">
    ${existing ? `<p class="muted">المعرّف ${esc(id)} ثابت حتى تبقى الطلبات القديمة مرتبطة به.</p>` : `<label>معرّف لاتيني<input name="id" required pattern="[a-z0-9\\-]{2,40}" placeholder="rose-oud" /></label>`}
    <label>الاسم<input name="name" required maxlength="80" value="${esc(item?.name || "")}" /></label>
    <label>الماركة<input name="brand" required maxlength="80" value="${esc(item?.brand || "")}" /></label>
    <label>الوصف<textarea name="blurb" required maxlength="400">${esc(item?.blurb || "")}</textarea></label>
    ${item?.image ? `<img class="preview" src="${esc(item.image)}" alt="" />` : ""}
    <label>صورة المنتج<input name="image" type="file" accept="image/*" /></label>
    ${catalog.SIZES.map((ml) => `<label>${ml} ml<input name="price-${ml}" type="number" min="1" max="9999" step="1" value="${item?.prices?.[ml] ?? ""}" /></label>`).join("")}
    <label class="check"><input name="active" type="checkbox" ${!item || item.active ? "checked" : ""} /> متاح للطلب</label>
    <p class="form-note" role="status"></p>
    <div class="row-actions">
      <button class="primary" type="submit">${existing ? "حفظ التعديل" : "إضافة العطر"}</button>
      ${existing && !item.deleted ? `<button type="button" data-hide="${esc(id)}">${item.active ? "إيقاف التوفر" : "إظهار في المتجر"}</button>` : ""}
      ${existing && !item.deleted ? `<button type="button" data-delete="${esc(id)}">حذف آمن</button>` : ""}
      ${existing && item.deleted ? `<button type="button" data-restore="${esc(id)}">استعادة</button>` : ""}
    </div>
  </form>`;
}

function renderProducts() {
  const items = catalog.adminProducts();
  const visible = items.filter((item) => !item.deleted);
  const deleted = items.filter((item) => item.deleted);
  return `<p class="muted">الأحجام ٣٠ و٤٠ و٥٠ مل، ولكل حجم سعره. أسعار ٣٠ و٤٠ الحالية هي أسعار المتجر الأصلية. حجم ٥٠ مل يبقى فارغاً حتى تحددي سعره، ولا يُستخدم سعر المثال. لا يوجد تتبع كميات؛ الإتاحة إظهار أو إخفاء. الحذف يخفي المنتج ويبقي معرّفه حتى لا تنقطع الطلبات القديمة.</p>
    <h2>عطر جديد</h2>
    ${productEditor(null)}
    <h2>العطور الحالية</h2>
    <div class="stack">${visible.map((item) => productEditor(item)).join("")}</div>
    <h2>المحذوفة</h2>
    ${deleted.length ? `<div class="stack">${deleted.map((item) => productEditor(item)).join("")}</div>` : `<p class="card order">لا توجد عطور محذوفة.</p>`}`;
}

function ordersFor(person) {
  return orders.filter((order) => order.customerUid === person.id)
    .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

function purchaseValue(list) {
  return list.filter((order) => order.status !== "cancelled")
    .reduce((sum, order) => sum + Number(order.total || 0), 0);
}

function customerPhone(person, history) {
  if (person.phoneNumber) return person.phoneNumber;
  const withPhone = history.find((order) => order.customerPhone);
  return withPhone ? withPhone.customerPhone : "";
}

function customerName(person, history) {
  if (person.fullName) return person.fullName;
  const withName = history.find((order) => order.customerName);
  return withName ? withName.customerName : "";
}

function visibleCustomers() {
  const term = customerQuery.trim().toLowerCase();
  return customers.filter((person) => {
    const history = ordersFor(person);
    const name = customerName(person, history);
    const phone = customerPhone(person, history);
    const count = history.length;
    if (customerFilter === "repeat" && count < 2) return false;
    if (customerFilter === "with-orders" && count < 1) return false;
    if (customerFilter === "none" && count !== 0) return false;
    if (!term) return true;
    return [name, person.email, phone].join(" ").toLowerCase().includes(term);
  }).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
}

function customerTable() {
  if (!customers.length) return `<p class="card order">لا يوجد زبائن مسجلون بعد.</p>`;
  const visible = visibleCustomers();
  if (!visible.length) return `<p class="card order">لا توجد نتائج لهذا البحث.</p>`;
  const countLabel = ordersReady ? "" : "جاري الحساب";
  return `<div class="table-wrap"><table>
    <thead><tr>
      <th>Customer Name</th><th>Customer Email</th><th>Customer Phone</th>
      <th>Customer Registration Date</th><th>Total Number of Orders</th><th>Total Purchase Value</th>
    </tr></thead>
    <tbody>${visible.map((person) => {
      const history = ordersFor(person);
      const count = history.length;
      const repeat = count >= 2;
      const open = openCustomer === person.id;
      const historyRows = open ? `<tr class="history"><td colspan="6">${history.length ? history.map((order) => `
        <div>${esc(order.id)} · ${esc(catalog.STATUS_LABEL[order.status] || order.status)} · ${esc(catalog.money(order.total))} · ${esc(when(order.createdAt))}<br>
        ${(order.lines || []).map((line) => `${esc(line.name)} · ${esc(line.ml)} مل × ${esc(line.qty)}`).join("<br>")}</div>`).join("") : `<div>لا توجد طلبات مرتبطة بهذا الحساب.</div>`}</td></tr>` : "";
      return `<tr>
        <td><button type="button" class="linkish" data-customer="${esc(person.id)}">${esc(customerName(person, history) || "—")}</button>${repeat ? ` <span class="badge confirmed">زبون متكرر</span>` : ""}</td>
        <td>${esc(person.email || "—")}</td>
        <td>${esc(customerPhone(person, history) || "—")}</td>
        <td>${esc(when(person.createdAt))}</td>
        <td>${ordersReady ? count : countLabel}</td>
        <td>${ordersReady ? catalog.money(purchaseValue(history)) : countLabel}</td>
      </tr>${historyRows}`;
    }).join("")}</tbody>
  </table></div>`;
}

function renderCustomers() {
  if (!customersReady) return `<p>جاري تحميل الزبائن…</p>`;
  if (customersError) return `<p class="bad">${esc(customersError)}</p>`;
  const repeatCount = ordersReady ? customers.filter((person) => ordersFor(person).length >= 2).length : null;
  return `<p class="muted">البيانات من حسابات Firestore فقط. لا تُعرض كلمات المرور ولا رموز الدخول.${repeatCount == null ? "" : ` الزبائن المتكررون: ${repeatCount}.`}</p>
    <div class="toolbar">
      <select id="customer-filter">
        <option value="all" ${customerFilter === "all" ? "selected" : ""}>كل الزبائن</option>
        <option value="repeat" ${customerFilter === "repeat" ? "selected" : ""}>متكررون</option>
        <option value="with-orders" ${customerFilter === "with-orders" ? "selected" : ""}>لديهم طلبات</option>
        <option value="none" ${customerFilter === "none" ? "selected" : ""}>بدون طلبات</option>
      </select>
      <input id="customer-search" placeholder="بحث بالاسم أو البريد أو الهاتف" value="${esc(customerQuery)}" />
    </div>
    <div id="customer-results">${customerTable()}</div>`;
}

function unitsOf(order, match) {
  return (order.lines || []).filter(match).reduce((total, line) => total + Number(line.qty || 0), 0);
}

function renderReports() {
  if (!ordersReady) return `<p>جاري تحميل الطلبات…</p>`;
  if (ordersError) return `<p class="bad">${esc(ordersError)}</p>`;
  const range = reportRange();
  const customBroken = reportPeriod === "custom" && (!range.from || !range.to || range.from > range.to);
  const periodOrders = customBroken ? [] : orders.filter(inReportPeriod);
  const included = salesOrders(periodOrders);
  const cancelledCount = periodOrders.filter((order) => order.status === "cancelled").length;
  const delivered = periodOrders.filter((order) => order.status === "delivered");
  const periodLabel = range.from && range.to ? `${range.from} → ${range.to}` : "كل الفترات";
  const orderValue = sum(included);
  const aov = included.length ? orderValue / included.length : null;
  const sizeRows = [30, 40, 50].map((ml) => {
    const matching = included.filter((order) => unitsOf(order, (line) => Number(line.ml) === ml) > 0);
    const units = matching.reduce((total, order) => total + unitsOf(order, (line) => Number(line.ml) === ml), 0);
    return { ml, orders: matching.length, units };
  });
  const otherSizes = [...new Set(included.flatMap((order) => (order.lines || []).map((line) => Number(line.ml))))]
    .filter((ml) => ![30, 40, 50].includes(ml));
  const maxSizeOrders = Math.max(...sizeRows.map((row) => row.orders), 1);
  const productMap = new Map();
  for (const order of included) {
    const seen = new Set();
    for (const line of order.lines || []) {
      const key = line.id || line.name;
      const current = productMap.get(key) || { name: line.name || key, units: 0, value: 0, orders: 0 };
      current.units += Number(line.qty || 0);
      current.value += Number(line.unitPrice || 0) * Number(line.qty || 0);
      if (!seen.has(key)) current.orders += 1;
      seen.add(key);
      productMap.set(key, current);
    }
  }
  const products = [...productMap.values()].sort((a, b) => b.units - a.units || b.value - a.value);
  const maxUnits = Math.max(...products.map((item) => item.units), 1);
  const customerRows = customers.map((person) => {
    const history = ordersFor(person).filter((order) => order.status !== "cancelled" && inReportPeriod(order));
    return { name: customerName(person, history) || person.email || "—", count: history.length };
  }).filter((row) => row.count > 0).sort((a, b) => b.count - a.count);
  const repeatRows = customerRows.filter((row) => row.count >= 2);
  const periods = [
    ["today", "اليوم"],
    ["7", "آخر 7 أيام"],
    ["30", "آخر 30 يوماً"],
    ["month", "هذا الشهر"],
    ["custom", "من تاريخ إلى تاريخ"],
    ["all", "كل الفترات"]
  ].map(([value, label]) => `<option value="${value}" ${reportPeriod === value ? "selected" : ""}>${label}</option>`).join("");
  const reportHead = `<p class="muted">الفترة ${esc(periodLabel)} بتوقيت القدس، مثل تاريخ الطلب في اللوحة. تشمل التقارير الطلبات بحالات Pending وConfirmed وPreparing وOut for Delivery وDelivered. الطلب الملغى خارج العد. Total Order Value هو مجموع قيمة الطلب المستحقة عند الاستلام، وAOV = هذه القيمة ÷ عدد هذه الطلبات. المبلغ المقبوض يظهر فقط للطلبات Delivered ولا يدخل في المتوسط.</p>
    <div class="toolbar">
      <select id="report-period">${periods}</select>
      <label>من<input id="report-from" type="date" value="${esc(reportPeriod === "custom" ? reportFrom : range.from)}" ${reportPeriod === "custom" ? "" : "disabled"} /></label>
      <label>إلى<input id="report-to" type="date" value="${esc(reportPeriod === "custom" ? reportTo : range.to)}" ${reportPeriod === "custom" ? "" : "disabled"} /></label>
    </div>`;
  if (customBroken) return `${reportHead}<p class="card order">حددي بداية الفترة ونهايتها، واجعلي البداية قبل النهاية.</p>`;
  return `${reportHead}
    <div class="stats">
      <article class="stat"><span>Total Orders</span><b>${included.length}</b><span class="muted">بدون الملغاة${cancelledCount ? ` · استُبعد ${cancelledCount}` : ""}</span></article>
      <article class="stat"><span>Total Order Value</span><b>${catalog.money(orderValue)}</b><span class="muted">قيمة مستحقة، ليست تحصيلاً</span></article>
      <article class="stat"><span>Average Order Value</span><b>${aov == null ? "—" : catalog.money(aov)}</b><span class="muted">${included.length ? "قيمة الطلبات ÷ عددها" : "لا توجد طلبات لحساب المتوسط"}</span></article>
      <article class="stat"><span>Collected on delivery</span><b>${catalog.money(sum(delivered))}</b><span class="muted">${delivered.length} طلب مسلّم · خارج الـ AOV</span></article>
    </div>
    <h2>Best-Selling Perfume Sizes</h2>
    ${included.length ? "" : `<p class="card order">لا توجد طلبات غير ملغاة لرسم الأحجام.</p>`}
    <div class="stack">${sizeRows.map((row) => `
      <article class="card order">
        <div>${row.ml} ml · ${row.orders} طلب · ${row.units} وحدة</div>
        <div class="bar"><span style="width:${Math.round(row.orders / maxSizeOrders * 100)}%"></span></div>
      </article>`).join("")}
      ${otherSizes.map((ml) => `<p class="muted">يوجد أيضاً حجم ${ml} مل في طلبات محفوظة أقدم، وهو خارج رسم ٣٠ و٤٠ و٥٠.</p>`).join("")}
    </div>
    <h2>Best-Selling Perfume Products</h2>
    ${products.length ? `<div class="stack">${products.map((item) => `
      <article class="card order">
        <div>${esc(item.name)} · ${item.units} وحدة · ${item.orders} طلب · ${catalog.money(item.value)}</div>
        <div class="bar"><span style="width:${Math.round(item.units / maxUnits * 100)}%"></span></div>
      </article>`).join("")}</div>` : `<p class="card order">لا توجد عطور مباعة في الطلبات غير الملغاة.</p>`}
    <h2>Repeat Customers</h2>
    <p class="muted">${repeatRows.length} زبون بحساب مسجل وطلبين غير ملغيين على الأقل.</p>
    ${customerRows.length ? `<div class="table-wrap"><table>
      <thead><tr><th>Customer Name</th><th>Number of Orders</th><th>Repeat</th></tr></thead>
      <tbody>${customerRows.map((row) => `<tr><td>${esc(row.name)}</td><td>${row.count}</td><td>${row.count >= 2 ? "زبون متكرر" : "—"}</td></tr>`).join("")}</tbody>
    </table></div>` : `<p class="card order">لا توجد طلبات مرتبطة بحسابات مسجلة.</p>`}`;
}

function render() {
  title.textContent = titles[section];
  document.querySelectorAll(".side nav button").forEach((button) => {
    button.classList.toggle("active", button.dataset.section === section);
  });
  const view = { overview: renderOverview, orders: renderOrders, products: renderProducts, customers: renderCustomers, reports: renderReports }[section];
  content.innerHTML = view();
  bind();
}

function paintOrders() {
  const host = document.getElementById("order-results");
  if (section !== "orders" || !host) return false;
  host.innerHTML = orderCards(true);
  bindStatusButtons();
  return true;
}

function bindStatusButtons() {
  content.querySelectorAll("[data-status]").forEach((button) => {
    button.onclick = async () => {
      button.disabled = true;
      try {
        await updateDoc(doc(db, "orders", button.dataset.id), { status: button.dataset.status, updatedAt: serverTimestamp() });
      } catch (error) {
        button.disabled = false;
        button.insertAdjacentHTML("afterend", ` <span class="bad">تعذر تحديث الحالة</span>`);
      }
    };
  });
}

function paintCustomers() {
  const host = document.getElementById("customer-results");
  if (section !== "customers" || !host) return false;
  host.innerHTML = customerTable();
  bindCustomerRows();
  return true;
}

function bindCustomerRows() {
  content.querySelectorAll("[data-customer]").forEach((button) => {
    button.onclick = () => {
      openCustomer = openCustomer === button.dataset.customer ? "" : button.dataset.customer;
      paintCustomers();
    };
  });
}

function bind() {
  const filter = document.getElementById("status-filter");
  const search = document.getElementById("order-search");
  if (filter) filter.onchange = () => {
    orderFilter = filter.value;
    paintOrders();
  };
  if (search) search.oninput = () => {
    orderQuery = search.value;
    paintOrders();
  };
  const customerSelect = document.getElementById("customer-filter");
  const customerSearch = document.getElementById("customer-search");
  if (customerSelect) customerSelect.onchange = () => {
    customerFilter = customerSelect.value;
    paintCustomers();
  };
  if (customerSearch) customerSearch.oninput = () => {
    customerQuery = customerSearch.value;
    paintCustomers();
  };
  const periodSelect = document.getElementById("report-period");
  if (periodSelect) periodSelect.onchange = () => {
    reportPeriod = periodSelect.value;
    render();
  };
  const reportStart = document.getElementById("report-from");
  const reportEnd = document.getElementById("report-to");
  if (reportStart) reportStart.onchange = () => {
    reportFrom = reportStart.value;
    reportPeriod = "custom";
    render();
  };
  if (reportEnd) reportEnd.onchange = () => {
    reportTo = reportEnd.value;
    reportPeriod = "custom";
    render();
  };
  bindStatusButtons();
  bindCustomerRows();
  content.querySelectorAll(".product-form").forEach((form) => {
    form.onsubmit = async (event) => {
      event.preventDefault();
      await saveProductForm(form);
    };
  });
  content.querySelectorAll("[data-hide]").forEach((button) => {
    button.onclick = () => changeAvailability(button.dataset.hide, "hide");
  });
  content.querySelectorAll("[data-delete]").forEach((button) => {
    button.onclick = () => changeAvailability(button.dataset.delete, "delete");
  });
  content.querySelectorAll("[data-restore]").forEach((button) => {
    button.onclick = () => changeAvailability(button.dataset.restore, "restore");
  });
}

function productById(id) {
  return catalog.adminProducts().find((item) => item.id === id) || null;
}

async function uploadProductImage(id, file) {
  if (!file.type.startsWith("image/")) throw new Error("الملف يجب أن يكون صورة.");
  if (file.size > 5 * 1024 * 1024) throw new Error("الصورة أكبر من 5 ميغابايت.");
  const safeName = file.name.replace(/[^a-zA-Z0-9.]+/g, "-");
  const storageRef = ref(storage, `products/${id}/${Date.now()}-${safeName}`);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return getDownloadURL(storageRef);
}

async function writeProduct(data) {
  await setDoc(doc(db, "products", data.id), { ...data, updatedAt: serverTimestamp() });
}

async function saveProductForm(form) {
  const note = form.querySelector(".form-note");
  const creating = form.dataset.new === "1";
  const id = creating ? form.id.value.trim() : form.dataset.product;
  const prices = {};
  for (const ml of catalog.SIZES) {
    const raw = form.elements[`price-${ml}`].value.trim();
    if (!raw) continue;
    const price = Number(raw);
    if (!Number.isInteger(price) || price < 1 || price > 9999) {
      note.textContent = `سعر ${ml} مل يجب أن يكون رقماً صحيحاً.`;
      note.className = "form-note bad";
      return;
    }
    prices[String(ml)] = price;
  }
  if (!Object.keys(prices).length) {
    note.textContent = "أدخلي سعراً لحجم واحد على الأقل.";
    note.className = "form-note bad";
    return;
  }
  note.textContent = "جاري الحفظ…";
  note.className = "form-note";
  try {
    const current = productById(id);
    let image = current?.image || "";
    const file = form.image.files[0];
    if (file) image = await uploadProductImage(id, file);
    await writeProduct({
      id,
      brand: form.brand.value.trim(),
      name: form.name.value.trim(),
      blurb: form.blurb.value.trim(),
      image,
      active: form.active.checked,
      deleted: false,
      prices
    });
    note.textContent = "حُفظ المنتج في Firestore.";
    note.className = "form-note ok";
  } catch (error) {
    note.textContent = error && error.message && !String(error.message).includes("Firebase")
      ? error.message
      : "تعذر حفظ المنتج. الحفظ والصور للمدير فقط.";
    note.className = "form-note bad";
  }
}

async function changeAvailability(id, action) {
  const item = productById(id);
  if (!item) return;
  if (action === "delete" && !confirm("سيختفي " + item.name + " من المتجر، ويبقى معرّفه محفوظاً للطلبات القديمة. هل تريدين المتابعة؟")) return;
  const active = action === "restore" ? true : action === "hide" ? !item.active : false;
  const deleted = action === "delete";
  try {
    await writeProduct({
      id: item.id,
      brand: item.brand,
      name: item.name,
      blurb: item.blurb,
      image: item.image || "",
      active: action === "delete" ? false : active,
      deleted,
      prices: productPrices(item)
    });
  } catch (error) {
    alert("تعذر تحديث توفر المنتج.");
  }
}

document.querySelectorAll(".side nav button").forEach((button) => {
  button.onclick = () => {
    section = button.dataset.section;
    side.classList.remove("open");
    render();
  };
});
document.getElementById("menu").onclick = () => side.classList.toggle("open");
document.getElementById("sign-out").onclick = () => signOut(auth);

function listen() {
  if (stopOrders) stopOrders();
  if (stopCustomers) stopCustomers();
  if (stopProducts) stopProducts();
  ordersReady = false;
  customersReady = false;
  ordersError = "";
  customersError = "";
  stopOrders = onSnapshot(collection(db, "orders"), (snap) => {
    orders = snap.docs.map((item) => ({ id: item.id, ...item.data() }));
    ordersReady = true;
    ordersError = "";
    if (paintOrders()) return;
    if (paintCustomers()) return;
    if (section !== "products" && section !== "customers") render();
  }, () => {
    ordersReady = true;
    ordersError = "تعذر قراءة الطلبات. انشري firestore.rules وتأكدي أن هذا الحساب موجود في admins.";
    render();
  });
  stopCustomers = onSnapshot(collection(db, "customers"), (snap) => {
    customers = snap.docs.map((item) => ({ id: item.id, ...item.data() }));
    customersReady = true;
    customersError = "";
    if (section === "customers") {
      if (!paintCustomers()) render();
    } else if (section === "reports") render();
  }, () => {
    customersReady = true;
    customersError = "تعذر قراءة الزبائن.";
    if (section === "customers") render();
  });
  stopProducts = onSnapshot(collection(db, "products"), (snap) => {
    catalog.setProducts(snap.docs.map((item) => ({ id: item.id, ...item.data() })));
    const editing = content.contains(document.activeElement) && document.activeElement.closest(".product-form");
    if (section === "products" && !editing) render();
  }, () => {});
}

async function enter(user) {
  if (!user) {
    if (stopOrders) stopOrders();
    if (stopCustomers) stopCustomers();
    if (stopProducts) stopProducts();
    showGate("");
    return;
  }
  try {
    const adminDoc = await getDoc(doc(db, "admins", user.uid));
    if (!adminDoc.exists()) {
      showGate("هذا الحساب زبون وليس مديراً. لا يمكن فتح لوحة التحكم.", "bad");
      return;
    }
    showApp();
    listen();
  } catch (error) {
    showGate("تعذر التحقق من صلاحية المدير.", "bad");
  }
}

document.getElementById("login").onsubmit = async (event) => {
  event.preventDefault();
  statusEl.textContent = "جاري التحقق…";
  statusEl.className = "";
  try {
    const email = event.currentTarget.email.value.trim();
    const password = event.currentTarget.password.value;
    if (!auth.currentUser || auth.currentUser.email !== email) {
      await signInWithEmailAndPassword(auth, email, password);
    }
    await enter(auth.currentUser);
  } catch (error) {
    statusEl.textContent = "تعذر تسجيل الدخول. تحققي من البريد وكلمة المرور.";
    statusEl.className = "bad";
  }
};

onAuthStateChanged(auth, enter);
