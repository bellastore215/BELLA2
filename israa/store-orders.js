import { auth, db } from "./firebase-client.js";
import {
  addDoc, collection, doc, getDoc, onSnapshot, query, serverTimestamp, where
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const money = (value) => window.IsraaCatalog.money(value);
let stopMine = null;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));
}

function renderMine(orders) {
  const host = document.getElementById("my-orders");
  if (!host) return;
  if (!orders.length) {
    host.innerHTML = `<p class="empty">لا توجد طلبات محفوظة على هذا الحساب بعد.</p>`;
    return;
  }
  host.innerHTML = `<div class="order-list">${orders.map((order) => `
    <article class="order-card">
      <p><b>${escapeHtml(order.id)}</b> · <span class="badge ${escapeHtml(order.status)}">${escapeHtml(window.IsraaCatalog.STATUS_LABEL[order.status] || order.status)}</span></p>
      <p>${order.lines.map((line) => `${escapeHtml(line.name)} · ${line.ml} مل × ${line.qty}`).join("<br>")}</p>
      <p>الإجمالي ${money(order.total)} · الدفع عند الاستلام</p>
      <p>التاريخ: ${escapeHtml(window.IsraaCatalog.formatWhen(order.createdAt))}</p>
    </article>`).join("")}</div>`;
}

function watchMine(uid) {
  if (stopMine) stopMine();
  const host = document.getElementById("my-orders");
  if (host) host.innerHTML = `<p>جاري تحميل طلباتك…</p>`;
  stopMine = onSnapshot(query(collection(db, "orders"), where("customerUid", "==", uid)), (snap) => {
    const orders = snap.docs.map((item) => ({ id: item.id, ...item.data() }));
    orders.sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
    renderMine(orders);
  }, () => {
    if (host) host.innerHTML = `<p class="bad">تعذر قراءة الطلبات. قد تكون قواعد Firestore لم تُنشر بعد.</p>`;
  });
}

async function refreshCatalog() {
  try {
    const snap = await getDoc(doc(db, "catalog", "store"));
    if (snap.exists() && snap.data().products) window.IsraaCatalog.setOverlay(snap.data().products);
  } catch (error) {
    console.warn(error);
  }
}

async function place(form, lines) {
  const built = window.IsraaCatalog.buildOrder(lines, form, auth.currentUser ? auth.currentUser.uid : null);
  if (built.error) throw new Error(built.error);
  const ref = await addDoc(collection(db, "orders"), {
    ...built.order,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp()
  });
  return ref.id;
}

window.IsraaOrders = { place, refreshCatalog };
document.addEventListener("israa-auth", (event) => {
  const user = event.detail;
  if (!user) {
    if (stopMine) stopMine();
    stopMine = null;
    return;
  }
  watchMine(user.uid);
});
if (auth.currentUser) watchMine(auth.currentUser.uid);
refreshCatalog();
