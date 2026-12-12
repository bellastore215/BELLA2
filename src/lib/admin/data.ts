import { FirebaseError } from "firebase/app";
import {
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  updateDoc,
  where,
  type QueryDocumentSnapshot,
  type QuerySnapshot,
} from "firebase/firestore";
import { getFunctions, httpsCallable } from "firebase/functions";
import {
  FUNCTIONS_REGION,
  ORDER_MAX_PAGES,
  ORDER_PAGE_SIZE,
  parseActivity,
  parseCustomerRecord,
  parseHistoryEvent,
  parseInventory,
  parseMovement,
  parseNotification,
  parseSavedReport,
  parseStaffRecord,
  parseStoredOrder,
  type ActivityRecord,
  type CustomerRecord,
  type HistoryEvent,
  type MovementRecord,
  type NotificationRecord,
  type ParsedInventory,
  type SavedReport,
  type StaffProfile,
  type StoredOrder,
} from "@/lib/admin/domain";
import { getAdminApp, getAdminDb } from "@/lib/firebase";

export function staffMessage(error: unknown): string {
  const code = error instanceof FirebaseError ? error.code : "";
  if (code === "permission-denied") return "رُفضت القراءة. الحساب ليس حساب إدارة مفعّلاً، أو قواعد Firestore لم تُنشر.";
  if (code === "failed-precondition") return "تعذّر الاستعلام. تحققي من فهارس Firestore.";
  if (code === "unavailable" || code === "deadline-exceeded") return "تعذّر الاتصال. تحققي من الشبكة.";
  return "تعذّر تحميل السجلات.";
}

export async function callStaff<T>(name: string, payload: unknown): Promise<{ ok: true; data: T } | { ok: false; message: string }> {
  try {
    const result = await httpsCallable(getFunctions(getAdminApp(), FUNCTIONS_REGION), name)(payload);
    return { ok: true, data: result.data as T };
  } catch (error) {
    const code = error instanceof FirebaseError ? error.code : "";
    if (code === "functions/not-found" || code === "functions/unavailable") {
      return { ok: false, message: "خدمة الإدارة على الخادم غير منشورة بعد. خطوات النشر في ADMIN.md." };
    }
    const message = error instanceof Error ? error.message : "";
    return { ok: false, message: message || "تعذّر تنفيذ الإجراء." };
  }
}

export async function loadOrders(startMs: number, endMs: number): Promise<{ orders: StoredOrder[]; fetchedAll: boolean; invalid: number }> {
  const db = getAdminDb();
  const orders: StoredOrder[] = [];
  let invalid = 0;
  let cursor: QueryDocumentSnapshot | null = null;
  for (let page = 0; page < ORDER_MAX_PAGES; page += 1) {
    const base = [
      where("createdAt", ">=", new Date(startMs)),
      where("createdAt", "<", new Date(endMs)),
      orderBy("createdAt", "desc"),
      limit(ORDER_PAGE_SIZE),
    ] as const;
    const snap: QuerySnapshot = await getDocs(cursor ? query(collection(db, "orders"), ...base, startAfter(cursor)) : query(collection(db, "orders"), ...base));
    for (const item of snap.docs) {
      const parsed = parseStoredOrder(item.id, item.data());
      if (parsed) orders.push(parsed);
      else invalid += 1;
    }
    if (snap.size < ORDER_PAGE_SIZE) return { orders, fetchedAll: true, invalid };
    cursor = snap.docs.at(-1) ?? null;
    if (!cursor) return { orders, fetchedAll: false, invalid };
  }
  return { orders, fetchedAll: false, invalid };
}

export async function loadOrderDetail(orderId: string): Promise<{ order: StoredOrder | null; history: HistoryEvent[]; invalidHistory: number }> {
  const db = getAdminDb();
  const snap = await getDoc(doc(db, "orders", orderId));
  if (!snap.exists()) return { order: null, history: [], invalidHistory: 0 };
  const historySnap = await getDocs(collection(db, "orders", orderId, "statusHistory"));
  const history: HistoryEvent[] = [];
  let invalidHistory = 0;
  for (const item of historySnap.docs) {
    const parsed = parseHistoryEvent(item.id, item.data());
    if (parsed) history.push(parsed);
    else invalidHistory += 1;
  }
  history.sort((left, right) => (left.atMs ?? 0) - (right.atMs ?? 0));
  return { order: parseStoredOrder(snap.id, snap.data()), history, invalidHistory };
}

export async function loadInventory(): Promise<{ rows: ParsedInventory[]; invalid: number }> {
  const snap = await getDocs(collection(getAdminDb(), "inventory"));
  const rows: ParsedInventory[] = [];
  let invalid = 0;
  for (const item of snap.docs) {
    const parsed = parseInventory(item.id, item.data());
    if (parsed) rows.push(parsed);
    else invalid += 1;
  }
  return { rows, invalid };
}

export async function loadMovements(slug: string): Promise<{ rows: MovementRecord[]; invalid: number }> {
  const snap = await getDocs(query(collection(getAdminDb(), "inventory", slug, "movements"), orderBy("at", "desc"), limit(50)));
  const rows: MovementRecord[] = [];
  let invalid = 0;
  for (const item of snap.docs) {
    const parsed = parseMovement(item.id, item.data());
    if (parsed) rows.push(parsed);
    else invalid += 1;
  }
  return { rows, invalid };
}

export async function loadCustomers(): Promise<{ rows: CustomerRecord[]; invalid: number; total: number }> {
  const db = getAdminDb();
  const totalSnap = await getCountFromServer(collection(db, "customers"));
  const snap = await getDocs(query(collection(db, "customers"), orderBy("createdAt", "desc"), limit(200)));
  const rows: CustomerRecord[] = [];
  let invalid = 0;
  for (const item of snap.docs) {
    const parsed = parseCustomerRecord(item.id, item.data());
    if (parsed) rows.push(parsed);
    else invalid += 1;
  }
  return { rows, invalid, total: totalSnap.data().count };
}

export async function loadStaff(): Promise<{ rows: StaffProfile[]; invalid: number }> {
  const snap = await getDocs(collection(getAdminDb(), "admins"));
  const rows: StaffProfile[] = [];
  let invalid = 0;
  for (const item of snap.docs) {
    const parsed = parseStaffRecord(item.id, item.data());
    if (parsed) rows.push(parsed);
    else invalid += 1;
  }
  rows.sort((left, right) => left.email.localeCompare(right.email));
  return { rows, invalid };
}

export async function loadNotifications(): Promise<{ rows: NotificationRecord[]; invalid: number }> {
  const snap = await getDocs(query(collection(getAdminDb(), "notifications"), orderBy("createdAt", "desc"), limit(100)));
  const rows: NotificationRecord[] = [];
  let invalid = 0;
  for (const item of snap.docs) {
    const parsed = parseNotification(item.id, item.data());
    if (parsed) rows.push(parsed);
    else invalid += 1;
  }
  return { rows, invalid };
}

export async function markNotificationRead(id: string, uid: string): Promise<void> {
  await updateDoc(doc(getAdminDb(), "notifications", id), { [`readBy.${uid}`]: serverTimestamp() });
}

export async function loadActivity(): Promise<{ rows: ActivityRecord[]; invalid: number }> {
  const snap = await getDocs(query(collection(getAdminDb(), "activity"), orderBy("at", "desc"), limit(150)));
  const rows: ActivityRecord[] = [];
  let invalid = 0;
  for (const item of snap.docs) {
    const parsed = parseActivity(item.id, item.data());
    if (parsed) rows.push(parsed);
    else invalid += 1;
  }
  return { rows, invalid };
}

export async function loadSavedReports(): Promise<{ rows: SavedReport[]; invalid: number }> {
  const snap = await getDocs(query(collection(getAdminDb(), "savedReports"), orderBy("createdAt", "desc"), limit(50)));
  const rows: SavedReport[] = [];
  let invalid = 0;
  for (const item of snap.docs) {
    const parsed = parseSavedReport(item.id, item.data());
    if (parsed) rows.push(parsed);
    else invalid += 1;
  }
  return { rows, invalid };
}
