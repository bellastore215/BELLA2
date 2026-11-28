import {
  addDoc,
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  orderBy,
  limit,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { auth, db } from "./auth.js?v=2";
import { buildTrustedOrderLines } from "./catalog.js?v=1";

const MAX_LINES = 20;

function trimText(value, max) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, max);
}

/**
 * Persist a cash-on-delivery request. Never marks payment as paid/charged.
 * Line prices come from the trusted catalog, not client-submitted amounts.
 * Works for guests (customerUid null) and signed-in customers.
 */
export async function placeCodOrder({ contact, items, subtotal }) {
  const cartLike = (items || []).map((item) => ({
    productId: item.productId,
    size: item.size,
    qty: item.qty,
  }));
  const trusted = buildTrustedOrderLines(cartLike);
  if (!trusted || trusted.length < 1 || trusted.length > MAX_LINES) {
    throw new Error("invalid-items");
  }

  const trustedSubtotal = trusted.reduce((sum, line) => sum + line.unitPrice * line.qty, 0);
  // Prefer recomputed total; ignore caller subtotal if it diverges.
  void subtotal;

  const user = auth.currentUser;
  const payload = {
    customerUid: user ? user.uid : null,
    guest: !user,
    status: "pending",
    paymentMethod: "cod",
    paymentStatus: "unpaid",
    contact: {
      name: trimText(contact.name, 80),
      phone: trimText(contact.phone, 20),
      city: trimText(contact.city, 80),
      address: trimText(contact.address, 240),
      email: trimText(contact.email, 320).toLowerCase(),
      altPhone: trimText(contact.altPhone, 20),
      notes: String(contact.notes || "").trim().slice(0, 500),
    },
    items: trusted,
    itemCount: trusted.length,
    subtotal: trustedSubtotal,
    currency: "ILS",
    createdAt: serverTimestamp(),
    source: "web",
  };

  const ref = await addDoc(collection(db, "orders"), payload);
  return { id: ref.id };
}

function sortByCreatedDesc(orders) {
  return [...orders].sort((a, b) => {
    const ta = a.createdAt?.toMillis?.() || a.createdAt?.seconds * 1000 || 0;
    const tb = b.createdAt?.toMillis?.() || b.createdAt?.seconds * 1000 || 0;
    return tb - ta;
  });
}

export async function fetchMyOrders(uid, { max = 50 } = {}) {
  if (!uid) return [];
  // Equality-only query avoids a composite index requirement; sort client-side.
  const q = query(collection(db, "orders"), where("customerUid", "==", uid), limit(max));
  const snap = await getDocs(q);
  return sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
}

export async function fetchAllOrders({ max = 300 } = {}) {
  // Prefer ordered query; fall back to unordered if index/order unavailable.
  try {
    const q = query(collection(db, "orders"), orderBy("createdAt", "desc"), limit(max));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
  } catch {
    const snap = await getDocs(query(collection(db, "orders"), limit(max)));
    return sortByCreatedDesc(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
  }
}

export async function updateOrderStatus(orderId, status) {
  const user = auth.currentUser;
  await updateDoc(doc(db, "orders", orderId), {
    status,
    updatedAt: serverTimestamp(),
    statusUpdatedAt: serverTimestamp(),
    statusUpdatedBy: user ? user.uid : null,
  });
}

export function orderErrorMessage(error) {
  const code = error?.code || "";
  if (code === "permission-denied") {
    return "تعذّر حفظ طلب الدفع عند الاستلام بسبب صلاحيات Firestore. تحققي من نشر قواعد orders ثم أعيدي المحاولة.";
  }
  if (code === "unavailable" || code === "deadline-exceeded" || code === "resource-exhausted") {
    return "تعذّر الاتصال لحفظ الطلب. تحققي من الشبكة ثم أعيدي المحاولة. السلة ما زالت كما هي.";
  }
  if (code === "failed-precondition") {
    return "تعذّر جلب الطلبات (قد يلزم إنشاء فهرس Firestore لـ customerUid + createdAt).";
  }
  if (error?.message === "invalid-items") {
    return "محتوى السلة غير صالح لإرسال الطلب. راجعي السلة ثم أعيدي المحاولة.";
  }
  return "تعذّر إرسال طلب الدفع عند الاستلام. لم يُخصم أي مبلغ، والسلة ما زالت كما هي.";
}
