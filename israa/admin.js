import { auth, db } from "./firebase-client.js";
import {
  onAuthStateChanged, signInWithEmailAndPassword, signOut
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
import {
  collection, doc, getDoc, onSnapshot, serverTimestamp, setDoc, updateDoc
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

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
let orders = [];
let customers = [];
let ordersError = "";
let customersError = "";
let ordersReady = false;
let customersReady = false;
let stopOrders = null;
let stopCustomers = null;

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

function salesOrders() {
  return orders.filter((order) => order.status !== "cancelled");
}

function sum(list) {
  return list.reduce((total, order) => total + Number(order.total || 0), 0);
}

function recent() {
  return [...orders].sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0)).slice(0, 5);
}

function orderCard(order, withActions) {
  const actions = withActions ? catalog.nextStatuses(order.status).map((status) =>
    `<button type="button" class="quiet" data-status="${status}" data-id="${esc(order.id)}">${esc(catalog.STATUS_LABEL[status])}</button>`
  ).join("") : "";
  const lines = (order.lines || []).map((line) =>
    `<div>${esc(line.name)} · ${esc(line.ml)} مل × ${esc(line.qty)}</div>`
  ).join("");
  return `<article class="card order">
    <div><b>${esc(order.id)}</b> <span class="badge ${esc(order.status)}">${esc(catalog.STATUS_LABEL[order.status] || order.status)}</span></div>
    <div>${esc(order.customerName)} · ${esc(order.customerPhone)}</div>
    <div>${esc(order.city)} · ${esc(order.customerAddress)}</div>
    ${lines}
    <div>الإجمالي ${catalog.money(order.total)} · ${esc(order.payment === "cod" ? "الدفع عند الاستلام" : order.payment)}</div>
    <div>التاريخ: ${esc(when(order.createdAt))}</div>
    <div class="row-actions">${actions}</div>
  </article>`;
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
    <article class="stat"><span>Average Order Value</span><b>${aov == null ? "—" : catalog.money(aov)}</b><span class="muted">${open.length ? "من الطلبات غير الملغاة" : "لا توجد طلبات لحساب المتوسط"}</span></article>
  </div>
  <h2>أحدث الطلبات</h2>
  ${orders.length ? `<div class="orders">${recent().map((order) => orderCard(order, false)).join("")}</div>` : `<p class="card order">لا توجد طلبات محفوظة بعد.</p>`}`;
}

function renderOrders() {
  if (!ordersReady) return `<p>جاري تحميل الطلبات…</p>`;
  if (ordersError) return `<p class="bad">${esc(ordersError)}</p>`;
  const status = document.getElementById("status-filter")?.value || "all";
  const term = (document.getElementById("order-search")?.value || "").trim().toLowerCase();
  const visible = orders.filter((order) => {
    if (status !== "all" && order.status !== status) return false;
    if (!term) return true;
    const haystack = [order.id, order.customerName, order.customerPhone, order.customerAddress, ...(order.lines || []).map((line) => `${line.name} ${line.ml}`)].join(" ").toLowerCase();
    return haystack.includes(term);
  }).sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  const filters = ["all", ...catalog.STATUS_FLOW, "cancelled"].map((item) =>
    `<option value="${item}" ${item === status ? "selected" : ""}>${item === "all" ? "كل الحالات" : esc(catalog.STATUS_LABEL[item])}</option>`
  ).join("");
  return `<div class="toolbar">
    <select id="status-filter">${filters}</select>
    <input id="order-search" placeholder="بحث بالاسم أو الهاتف أو العطر أو رقم الطلب" value="${esc(term)}" />
  </div>
  ${visible.length ? `<div class="orders">${visible.map((order) => orderCard(order, true)).join("")}</div>` : `<p class="card order">${orders.length ? "لا توجد نتائج لهذا البحث." : "لا توجد طلبات محفوظة بعد."}</p>`}`;
}

function renderProducts() {
  const products = catalog.allProducts();
  return `<p class="muted">الأسعار المعروضة هي أسعار الكتالوج الموثوقة. حفظها ينشرها في Firestore، وبعدها ترفض القواعد أي طلب بسعر مختلف.</p>
    <form id="catalog-form" class="stack">${products.map((item) => `
      <article class="card order">
        <b>${esc(item.brand)} · ${esc(item.name)}</b>
        ${[20, 30, 40].map((ml) => `<label>${ml} مل<input name="${item.id}-${ml}" type="number" min="1" max="9999" step="1" value="${item.sizes[ml]}" required /></label>`).join("")}
      </article>`).join("")}
      <p id="catalog-status" role="status"></p>
      <button class="primary" type="submit">حفظ أسعار الكتالوج</button>
    </form>`;
}

function renderCustomers() {
  if (!customersReady) return `<p>جاري تحميل الزبائن…</p>`;
  if (customersError) return `<p class="bad">${esc(customersError)}</p>`;
  if (!customers.length) return `<p class="card order">لا يوجد زبائن محفوظون بعد.</p>`;
  return `<table><thead><tr><th>الاسم</th><th>البريد</th><th>الهاتف</th><th>المعرّف</th></tr></thead><tbody>
    ${customers.map((person) => `<tr><td>${esc(person.fullName || "—")}</td><td>${esc(person.email || "—")}</td><td>${esc(person.phoneNumber || "—")}</td><td>${esc(person.id)}</td></tr>`).join("")}
  </tbody></table>
  <p class="muted">لا يمكن منح صلاحية المدير من هنا. المالك ينشئ admins/{uid} يدوياً من Firebase.</p>`;
}

function renderReports() {
  if (!ordersReady) return `<p>جاري تحميل الطلبات…</p>`;
  if (ordersError) return `<p class="bad">${esc(ordersError)}</p>`;
  if (!orders.length) return `<p class="card order">لا توجد مبيعات محفوظة لعرضها.</p>`;
  const groups = [...catalog.STATUS_FLOW, "cancelled"].map((status) => {
    const list = orders.filter((order) => order.status === status);
    return { status, count: list.length, total: sum(list) };
  });
  const max = Math.max(...groups.map((group) => group.total), 1);
  const delivered = groups.find((group) => group.status === "delivered");
  return `<div class="stats">
    <article class="stat"><span>طلبات غير ملغاة</span><b>${catalog.money(sum(salesOrders()))}</b></article>
    <article class="stat"><span>Delivered</span><b>${catalog.money(delivered.total)}</b><span class="muted">${delivered.count} طلب</span></article>
  </div>
  <div class="stack" style="margin-top:1rem">${groups.map((group) => `
    <article class="card order">
      <div>${esc(catalog.STATUS_LABEL[group.status])} · ${group.count}</div>
      <div>${catalog.money(group.total)}</div>
      <div class="bar"><span style="width:${Math.round(group.total / max * 100)}%"></span></div>
    </article>`).join("")}</div>`;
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

function bind() {
  const filter = document.getElementById("status-filter");
  const search = document.getElementById("order-search");
  if (filter) filter.onchange = render;
  if (search) search.oninput = render;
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
  const form = document.getElementById("catalog-form");
  if (form) form.onsubmit = async (event) => {
    event.preventDefault();
    const note = document.getElementById("catalog-status");
    const products = {};
    for (const item of catalog.allProducts()) {
      products[item.id] = {
        name: item.name,
        brand: item.brand,
        prices: {
          "20": Number(form.elements[`${item.id}-20`].value),
          "30": Number(form.elements[`${item.id}-30`].value),
          "40": Number(form.elements[`${item.id}-40`].value)
        }
      };
    }
    try {
      await setDoc(doc(db, "catalog", "store"), { products, updatedAt: serverTimestamp() });
      catalog.setOverlay(products);
      note.textContent = "حُفظت الأسعار في Firestore.";
      note.className = "ok";
    } catch (error) {
      note.textContent = "تعذر حفظ الكتالوج. الحفظ مسموح للمدير فقط.";
      note.className = "bad";
    }
  };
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
  ordersReady = false;
  customersReady = false;
  ordersError = "";
  customersError = "";
  stopOrders = onSnapshot(collection(db, "orders"), (snap) => {
    orders = snap.docs.map((item) => ({ id: item.id, ...item.data() }));
    ordersReady = true;
    ordersError = "";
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
    if (section === "customers") render();
  }, () => {
    customersReady = true;
    customersError = "تعذر قراءة الزبائن.";
    if (section === "customers") render();
  });
  getDoc(doc(db, "catalog", "store")).then((snap) => {
    if (snap.exists() && snap.data().products) catalog.setOverlay(snap.data().products);
  }).catch(() => {});
}

async function enter(user) {
  if (!user) {
    if (stopOrders) stopOrders();
    if (stopCustomers) stopCustomers();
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
    await signInWithEmailAndPassword(auth, event.currentTarget.email.value.trim(), event.currentTarget.password.value);
  } catch (error) {
    statusEl.textContent = "تعذر تسجيل الدخول. تحققي من البريد وكلمة المرور.";
    statusEl.className = "bad";
  }
};

onAuthStateChanged(auth, enter);
