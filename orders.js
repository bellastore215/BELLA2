import {
  addDoc,
  collection,
  serverTimestamp,
} from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";
import { auth, db } from "./auth.js?v=2";

const MAX_LINES = 20;

function trimText(value, max) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, max);
}

/**
 * Persist a cash-on-delivery request. Never marks payment as paid/charged.
 * Works for guests (customerUid null) and signed-in customers.
 */
export async function placeCodOrder({ contact, items, subtotal }) {
  if (!Array.isArray(items) || items.length < 1 || items.length > MAX_LINES) {
    throw new Error("invalid-items");
  }

  const user = auth.currentUser;
  const payload = {
    customerUid: user ? user.uid : null,
    guest: !user,
    status: "cod_requested",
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
    items: items.map((item) => ({
      productId: String(item.productId).slice(0, 80),
      name: trimText(item.name, 120),
      brand: trimText(item.brand, 80),
      size: Number(item.size),
      qty: Number(item.qty),
      unitPrice: Number(item.unitPrice),
    })),
    itemCount: items.length,
    subtotal: Number(subtotal),
    currency: "ILS",
    createdAt: serverTimestamp(),
    source: "web",
  };

  const ref = await addDoc(collection(db, "orders"), payload);
  return { id: ref.id };
}

export function orderErrorMessage(error) {
  const code = error?.code || "";
  if (code === "permission-denied") {
    return "تعذّر حفظ طلب الدفع عند الاستلام بسبب صلاحيات Firestore. تحققي من نشر قواعد orders ثم أعيدي المحاولة.";
  }
  if (code === "unavailable" || code === "deadline-exceeded" || code === "resource-exhausted") {
    return "تعذّر الاتصال لحفظ الطلب. تحققي من الشبكة ثم أعيدي المحاولة. السلة ما زالت كما هي.";
  }
  if (error?.message === "invalid-items") {
    return "محتوى السلة غير صالح لإرسال الطلب. راجعي السلة ثم أعيدي المحاولة.";
  }
  return "تعذّر إرسال طلب الدفع عند الاستلام. لم يُخصم أي مبلغ، والسلة ما زالت كما هي.";
}
