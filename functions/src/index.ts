import { initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import { FieldValue, getFirestore, type QueryDocumentSnapshot } from "firebase-admin/firestore";
import { HttpsError, onCall, type CallableRequest } from "firebase-functions/v2/https";
import { getProduct } from "../../src/lib/catalog";
import {
  FUNCTIONS_REGION,
  LOW_STOCK_AT,
  ORDER_MAX_PAGES,
  ORDER_PAGE_SIZE,
  REVENUE_METHOD,
  SIZES,
  applyCollection,
  applyStatusChange,
  deliveryErrors,
  emptyStock,
  evaluateRoleAssignment,
  isClientRequestId,
  isOrderStatus,
  isRole,
  isSize,
  STATUS_LABELS,
  parseActiveStaff,
  parseInventory,
  parseStaffRecord,
  parseStoredOrder,
  planAbsoluteStock,
  planArchive,
  planOrderDeduction,
  planRestore,
  roleAllows,
  sumQuotedLines,
  summarizeOrders,
  throttleAllows,
  type AdminRole,
  type OrderStatus,
  type Size,
  type StaffAction,
  type StockLevels,
  type TrackedStock,
} from "../../src/lib/admin/domain";
import { OFFER_PERCENT, quoteLine } from "../../src/lib/money";

initializeApp();

const callOptions = { region: FUNCTIONS_REGION, invoker: "public" as const };

type Code = "invalid-argument" | "failed-precondition" | "permission-denied" | "not-found" | "resource-exhausted" | "unauthenticated";

class Stop extends Error {
  constructor(readonly code: Code, message: string) {
    super(message);
  }
}

function stop(code: Code, message: string): never {
  throw new Stop(code, message);
}

function rethrow(error: unknown): never {
  if (error instanceof HttpsError) throw error;
  if (error instanceof Stop) throw new HttpsError(error.code, error.message);
  throw new HttpsError("internal", "تعذّر التنفيذ.");
}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) stop("invalid-argument", "البيانات المرسلة غير صالحة.");
  return value as Record<string, unknown>;
}

async function requireAction(request: CallableRequest, action: StaffAction): Promise<{ uid: string; role: AdminRole }> {
  if (!request.auth) stop("unauthenticated", "يلزم تسجيل الدخول.");
  const snap = await getFirestore().doc(`admins/${request.auth.uid}`).get();
  const staff = snap.exists ? parseActiveStaff(request.auth.uid, snap.data() ?? {}) : null;
  if (!staff || !roleAllows(staff.role, action)) stop("permission-denied", "هذه الصلاحية لا تسمح بهذا الإجراء.");
  return { uid: staff.uid, role: staff.role };
}

function pricedLines(value: unknown): { slug: string; name: string; brand: string; size: Size; qty: number; listAgorot: number; discountAgorot: number; saleAgorot: number }[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 9) stop("invalid-argument", "أسطر الطلب غير صالحة.");
  return value.map((entry) => {
    const line = record(entry);
    const slug = typeof line.slug === "string" ? line.slug : "";
    const product = getProduct(slug);
    if (!product || !isSize(line.size) || typeof line.qty !== "number" || !Number.isInteger(line.qty)) stop("invalid-argument", "منتج أو كمية غير صالحة.");
    const quote = quoteLine(product.prices[line.size], line.qty);
    return { slug, name: product.name, brand: product.brand, size: line.size, qty: line.qty, ...quote };
  });
}

function quantities(value: unknown): StockLevels {
  const source = record(value);
  const next = emptyStock();
  for (const size of SIZES) {
    const qty = source[String(size)];
    if (typeof qty !== "number" || !Number.isInteger(qty)) stop("invalid-argument", "الكميات يجب أن تكون أعداداً صحيحة.");
    next[size] = qty;
  }
  return next;
}

function reasonText(value: unknown, min: number): string {
  const reason = typeof value === "string" ? value.trim() : "";
  if (reason.length < min || reason.length > 300) stop("invalid-argument", min === 0 ? "السبب أطول من المسموح." : "السبب مطلوب.");
  return reason;
}

export const placeOrder = onCall(callOptions, async (request) => {
  try {
    const body = record(request.data);
    const contact = record(body.contact);
    const draft = deliveryErrors({
      name: String(contact.name ?? ""),
      phone: String(contact.phone ?? ""),
      city: String(contact.city ?? ""),
      area: String(contact.area ?? ""),
      address: String(contact.address ?? ""),
      email: String(contact.email ?? ""),
      notes: String(contact.notes ?? ""),
      map: String(contact.map ?? ""),
    });
    if (!draft.value) stop("invalid-argument", Object.values(draft.errors)[0] ?? "بيانات التوصيل غير مكتملة.");
    const clientRequestId = typeof body.clientRequestId === "string" ? body.clientRequestId : "";
    if (!isClientRequestId(clientRequestId)) stop("invalid-argument", "معرّف الطلب غير صالح.");
    const lines = pricedLines(body.lines);
    const totals = sumQuotedLines(lines);
    if (!totals.ok) stop("invalid-argument", totals.error);
    const customerUid = request.auth?.uid ?? null;
    const db = getFirestore();
    const orderId = await db.runTransaction(async (tx) => {
      const requestRef = db.collection("orderRequests").doc(clientRequestId);
      const existing = await tx.get(requestRef);
      if (existing.exists && typeof existing.get("orderId") === "string") return existing.get("orderId") as string;
      const throttleRef = db.collection("orderThrottle").doc(draft.value.phone.replaceAll("+", "p"));
      const throttle = await tx.get(throttleRef);
      const lastAtMs = throttle.exists && typeof throttle.get("lastAtMs") === "number" ? throttle.get("lastAtMs") as number : null;
      if (!throttleAllows(lastAtMs, Date.now())) stop("resource-exhausted", "يوجد طلب حديث لهذا الجوال. انتظري دقيقتين ثم أعيدي المحاولة.");
      const slugs = [...new Set(lines.map((line) => line.slug))];
      const snaps = new Map<string, FirebaseFirestore.DocumentSnapshot>();
      for (const slug of slugs) snaps.set(slug, await tx.get(db.collection("inventory").doc(slug)));
      const inventory: Record<string, TrackedStock | null> = {};
      for (const slug of slugs) {
        const snap = snaps.get(slug);
        const parsed = snap?.exists ? parseInventory(slug, snap.data() ?? {}) : null;
        inventory[slug] = parsed ? { archived: parsed.archived, qty: parsed.qty } : null;
      }
      const plan = planOrderDeduction(inventory, lines);
      if (!plan.ok) stop("failed-precondition", plan.error);
      const orderRef = db.collection("orders").doc();
      const now = FieldValue.serverTimestamp();
      tx.set(orderRef, {
        customerUid,
        status: "new",
        contact: draft.value,
        phoneNormalized: draft.value.phone,
        lines,
        listAgorot: totals.listAgorot,
        discountAgorot: totals.discountAgorot,
        saleAgorot: totals.saleAgorot,
        collectedAgorot: 0,
        refundAgorot: 0,
        feeAgorot: 0,
        feeNote: "cod-no-gateway-fee",
        offerPercent: OFFER_PERCENT,
        couponAgorot: 0,
        paymentMethod: "cod",
        inventoryDeducted: true,
        inventoryRestored: false,
        createdAt: now,
        updatedAt: now,
      });
      tx.set(orderRef.collection("statusHistory").doc("placed"), {
        type: "placed",
        from: null,
        to: "new",
        reason: "",
        actorUid: customerUid,
        stockAction: "deduct",
        at: now,
      });
      for (const [slug, update] of Object.entries(plan.updates)) {
        const ref = db.collection("inventory").doc(slug);
        tx.update(ref, { qty: update.next, updatedAt: now, updatedBy: customerUid });
        update.movements.forEach((movement, index) => {
          tx.set(ref.collection("movements").doc(), {
            slug,
            size: movement.size,
            before: movement.before,
            after: movement.after,
            delta: movement.delta,
            reason: "حجز طلب",
            actorUid: customerUid,
            orderId: orderRef.id,
            at: now,
            index,
          });
        });
        if (update.next[20] <= LOW_STOCK_AT || update.next[30] <= LOW_STOCK_AT || update.next[40] <= LOW_STOCK_AT) {
          tx.set(db.collection("notifications").doc(), {
            kind: "inventory.low",
            title: "مخزون منخفض",
            body: `كمية ${slug} وصلت حد التنبيه بعد الطلب ${orderRef.id}.`,
            entity: "inventory",
            entityId: slug,
            readBy: {},
            createdAt: now,
          });
        }
      }
      tx.set(requestRef, { orderId: orderRef.id, createdAt: now });
      tx.set(throttleRef, { lastAtMs: Date.now(), orderId: orderRef.id }, { merge: true });
      tx.set(db.collection("notifications").doc(), {
        kind: "order.placed",
        title: "طلب جديد",
        body: `طلب ${orderRef.id} من ${draft.value.name}.`,
        entity: "orders",
        entityId: orderRef.id,
        readBy: {},
        createdAt: now,
      });
      tx.set(db.collection("activity").doc(), {
        action: "order.placed",
        summary: `طلب جديد ${orderRef.id}`,
        actorUid: customerUid,
        entity: "orders",
        entityId: orderRef.id,
        at: now,
      });
      return orderRef.id;
    });
    return { orderId };
  } catch (error) {
    rethrow(error);
  }
});

export const transitionOrderStatus = onCall(callOptions, async (request) => {
  try {
    const actor = await requireAction(request, "orders.transition");
    const body = record(request.data);
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    const clientEventId = typeof body.clientEventId === "string" ? body.clientEventId : "";
    if (!orderId || !isClientRequestId(clientEventId) || !isOrderStatus(body.to)) stop("invalid-argument", "بيانات تغيير الحالة غير صالحة.");
    const db = getFirestore();
    const status = await db.runTransaction(async (tx) => {
      const orderRef = db.collection("orders").doc(orderId);
      const orderSnap = await tx.get(orderRef);
      if (!orderSnap.exists) stop("not-found", "الطلب غير موجود.");
      const eventRef = orderRef.collection("statusHistory").doc(clientEventId);
      const eventSnap = await tx.get(eventRef);
      const current = orderSnap.data() ?? {};
      if (!isOrderStatus(current.status)) stop("failed-precondition", "حالة الطلب المحفوظة غير صالحة.");
      if (eventSnap.exists) return current.status as OrderStatus;
      const parsed = parseStoredOrder(orderId, { ...current, createdAt: current.createdAt ?? Date.now() });
      if (!parsed) stop("failed-precondition", "تعذّر قراءة الطلب.");
      const applied = applyStatusChange({
        from: parsed.status,
        to: body.to,
        confirm: body.confirm === true,
        reason: typeof body.reason === "string" ? body.reason : "",
        inventoryDeducted: parsed.inventoryDeducted,
        inventoryRestored: parsed.inventoryRestored,
        saleAgorot: parsed.saleAgorot,
        collectedAgorot: parsed.collectedAgorot,
        refundAgorot: parsed.refundAgorot,
        nextCollectedAgorot: typeof body.nextCollectedAgorot === "number" ? body.nextCollectedAgorot : null,
        nextRefundAgorot: typeof body.nextRefundAgorot === "number" ? body.nextRefundAgorot : null,
      });
      if (!applied.ok) stop("failed-precondition", applied.error);
      const now = FieldValue.serverTimestamp();
      if (applied.value.stockAction === "restore") {
        const slugs = [...new Set(parsed.lines.map((line) => line.slug))];
        const snaps = new Map<string, FirebaseFirestore.DocumentSnapshot>();
        for (const slug of slugs) snaps.set(slug, await tx.get(db.collection("inventory").doc(slug)));
        for (const slug of slugs) {
          const snap = snaps.get(slug);
          const stock = snap?.exists ? parseInventory(slug, snap.data() ?? {}) : null;
          if (!stock) stop("failed-precondition", "تعذّرت إعادة المخزون لأن السجل غير موجود.");
          const restore = planRestore(stock.qty, parsed.lines.filter((line) => line.slug === slug));
          if (!restore.ok) stop("failed-precondition", restore.error);
          tx.update(snap.ref, { qty: restore.next, updatedAt: now, updatedBy: actor.uid });
          restore.movements.forEach((movement) => {
            tx.set(snap.ref.collection("movements").doc(), {
              slug,
              size: movement.size,
              before: movement.before,
              after: movement.after,
              delta: movement.delta,
              reason: "إعادة كمية بعد تغيير حالة الطلب",
              actorUid: actor.uid,
              orderId,
              at: now,
            });
          });
        }
      }
      tx.update(orderRef, {
        status: applied.value.status,
        collectedAgorot: applied.value.collectedAgorot,
        refundAgorot: applied.value.refundAgorot,
        inventoryDeducted: applied.value.inventoryDeducted,
        inventoryRestored: applied.value.inventoryRestored,
        updatedAt: now,
        ...(applied.value.setDeliveredAt ? { deliveredAt: now } : {}),
        ...(applied.value.setCancelledAt ? { cancelledAt: now } : {}),
        ...(applied.value.setReturnedAt ? { returnedAt: now } : {}),
      });
      tx.set(eventRef, {
        type: "status",
        from: parsed.status,
        to: applied.value.status,
        reason: applied.value.reason,
        actorUid: actor.uid,
        stockAction: applied.value.stockAction,
        at: now,
      });
      tx.set(db.collection("notifications").doc(), {
        kind: "order.status",
        title: "تغيير حالة طلب",
        body: `الطلب ${orderId} أصبح ${STATUS_LABELS[applied.value.status]}.`,
        entity: "orders",
        entityId: orderId,
        readBy: {},
        createdAt: now,
      });
      tx.set(db.collection("activity").doc(), {
        action: "order.status",
        summary: `الطلب ${orderId}: ${STATUS_LABELS[parsed.status]} ← ${STATUS_LABELS[applied.value.status]}`,
        actorUid: actor.uid,
        entity: "orders",
        entityId: orderId,
        at: now,
      });
      return applied.value.status;
    });
    return { status };
  } catch (error) {
    rethrow(error);
  }
});

export const recordCollection = onCall(callOptions, async (request) => {
  try {
    const actor = await requireAction(request, "orders.collect");
    const body = record(request.data);
    const orderId = typeof body.orderId === "string" ? body.orderId : "";
    const clientEventId = typeof body.clientEventId === "string" ? body.clientEventId : "";
    if (!orderId || !isClientRequestId(clientEventId) || typeof body.amountAgorot !== "number") stop("invalid-argument", "بيانات التحصيل غير صالحة.");
    const db = getFirestore();
    const collectedAgorot = await db.runTransaction(async (tx) => {
      const orderRef = db.collection("orders").doc(orderId);
      const orderSnap = await tx.get(orderRef);
      const eventRef = orderRef.collection("statusHistory").doc(clientEventId);
      const eventSnap = await tx.get(eventRef);
      if (!orderSnap.exists) stop("not-found", "الطلب غير موجود.");
      const current = orderSnap.data() ?? {};
      if (eventSnap.exists && typeof current.collectedAgorot === "number") return current.collectedAgorot as number;
      const parsed = parseStoredOrder(orderId, { ...current, createdAt: current.createdAt ?? Date.now() });
      if (!parsed) stop("failed-precondition", "تعذّر قراءة الطلب.");
      const applied = applyCollection({
        status: parsed.status,
        confirm: body.confirm === true,
        reason: typeof body.reason === "string" ? body.reason : "",
        saleAgorot: parsed.saleAgorot,
        collectedAgorot: parsed.collectedAgorot,
        nextCollectedAgorot: body.amountAgorot,
      });
      if (!applied.ok) stop("failed-precondition", applied.error);
      const now = FieldValue.serverTimestamp();
      tx.update(orderRef, { collectedAgorot: applied.collectedAgorot, updatedAt: now });
      tx.set(eventRef, {
        type: "collection",
        from: parsed.status,
        to: parsed.status,
        reason: applied.reason,
        actorUid: actor.uid,
        stockAction: "none",
        at: now,
      });
      tx.set(db.collection("activity").doc(), {
        action: "order.collection",
        summary: `تحصيل على الطلب ${orderId}`,
        actorUid: actor.uid,
        entity: "orders",
        entityId: orderId,
        at: now,
      });
      return applied.collectedAgorot;
    });
    return { collectedAgorot };
  } catch (error) {
    rethrow(error);
  }
});

export const adjustStock = onCall(callOptions, async (request) => {
  try {
    const actor = await requireAction(request, "inventory.adjust");
    const body = record(request.data);
    if (body.confirm !== true) stop("failed-precondition", "أكدي تعديل المخزون قبل المتابعة.");
    const slug = typeof body.slug === "string" ? body.slug : "";
    const product = getProduct(slug);
    if (!product) stop("invalid-argument", "المنتج غير موجود في كتالوج بيلا.");
    const reason = reasonText(body.reason, 3);
    const next = quantities(body.quantities);
    const db = getFirestore();
    await db.runTransaction(async (tx) => {
      const ref = db.collection("inventory").doc(slug);
      const snap = await tx.get(ref);
      const current = snap.exists ? parseInventory(slug, snap.data() ?? {}) : null;
      const plan = planAbsoluteStock(current?.qty ?? emptyStock(), next);
      if (!plan.ok) stop("failed-precondition", plan.error);
      const now = FieldValue.serverTimestamp();
      tx.set(ref, {
        slug,
        name: product.name,
        brand: product.brand,
        archived: current?.archived ?? false,
        qty: next,
        updatedAt: now,
        updatedBy: actor.uid,
      }, { merge: true });
      for (const movement of plan.movements) {
        tx.set(ref.collection("movements").doc(), {
          slug,
          size: movement.size,
          before: movement.before,
          after: movement.after,
          delta: movement.delta,
          reason,
          actorUid: actor.uid,
          orderId: null,
          at: now,
        });
      }
      tx.set(db.collection("activity").doc(), {
        action: "inventory.adjust",
        summary: `تعديل مخزون ${product.name}`,
        actorUid: actor.uid,
        entity: "inventory",
        entityId: slug,
        at: now,
      });
      if (SIZES.some((size) => next[size] <= LOW_STOCK_AT)) {
        tx.set(db.collection("notifications").doc(), {
          kind: "inventory.low",
          title: "مخزون منخفض",
          body: `${product.name} فيه مقاس عند حد التنبيه أو دونه.`,
          entity: "inventory",
          entityId: slug,
          readBy: {},
          createdAt: now,
        });
      }
    });
    return { ok: true };
  } catch (error) {
    rethrow(error);
  }
});

export const setProductArchived = onCall(callOptions, async (request) => {
  try {
    const actor = await requireAction(request, "products.archive");
    const body = record(request.data);
    const slug = typeof body.slug === "string" ? body.slug : "";
    const product = getProduct(slug);
    if (!product || typeof body.archived !== "boolean") stop("invalid-argument", "بيانات الأرشفة غير صالحة.");
    const reason = reasonText(body.reason, 3);
    const db = getFirestore();
    await db.runTransaction(async (tx) => {
      const ref = db.collection("inventory").doc(slug);
      const snap = await tx.get(ref);
      const current = snap.exists ? parseInventory(slug, snap.data() ?? {}) : null;
      const decision = planArchive({ currentlyArchived: current?.archived ?? false, nextArchived: body.archived === true, confirm: body.confirm === true });
      if (!decision.ok) stop("failed-precondition", decision.error);
      const now = FieldValue.serverTimestamp();
      tx.set(ref, {
        slug,
        name: product.name,
        brand: product.brand,
        archived: body.archived === true,
        qty: current?.qty ?? emptyStock(),
        updatedAt: now,
        updatedBy: actor.uid,
      }, { merge: true });
      tx.set(db.collection("activity").doc(), {
        action: "inventory.archive",
        summary: `${body.archived ? "أرشفة" : "إلغاء أرشفة"} ${product.name}. ${reason}`,
        actorUid: actor.uid,
        entity: "inventory",
        entityId: slug,
        at: now,
      });
    });
    return { ok: true };
  } catch (error) {
    rethrow(error);
  }
});

export const saveReport = onCall(callOptions, async (request) => {
  try {
    const actor = await requireAction(request, "reports.save");
    const body = record(request.data);
    if (body.confirm !== true) stop("failed-precondition", "أكدي حفظ التقرير قبل المتابعة.");
    const title = typeof body.title === "string" ? body.title.trim() : "";
    if (title.length < 3 || title.length > 80) stop("invalid-argument", "عنوان التقرير مطلوب.");
    if (typeof body.startMs !== "number" || typeof body.endMs !== "number" || body.endMs <= body.startMs) stop("invalid-argument", "فترة التقرير غير صالحة.");
    if (body.endMs - body.startMs > 366 * 24 * 60 * 60 * 1000) stop("invalid-argument", "الفترة أطول من سنة.");
    const db = getFirestore();
    const snap = await db.collection("orders")
      .where("createdAt", ">=", new Date(body.startMs))
      .where("createdAt", "<", new Date(body.endMs))
      .orderBy("createdAt", "desc")
      .limit(ORDER_PAGE_SIZE * ORDER_MAX_PAGES + 1)
      .get();
    if (snap.size > ORDER_PAGE_SIZE * ORDER_MAX_PAGES) stop("failed-precondition", "الفترة أوسع من حد الحفظ، لذلك لم يُحفظ تقرير ناقص.");
    const orders = [];
    for (const doc of snap.docs as QueryDocumentSnapshot[]) {
      const parsed = parseStoredOrder(doc.id, doc.data());
      if (!parsed) stop("failed-precondition", "يوجد طلب غير مقروء في الفترة، لذلك لم يُحفظ التقرير.");
      orders.push(parsed);
    }
    const summary = summarizeOrders(orders, body.startMs, body.endMs);
    const ref = db.collection("savedReports").doc();
    await ref.set({
      title,
      startMs: body.startMs,
      endMs: body.endMs,
      createdAt: FieldValue.serverTimestamp(),
      createdBy: actor.uid,
      method: REVENUE_METHOD,
      summary,
      rows: orders.map((order) => ({
        id: order.id,
        status: order.status,
        listAgorot: order.listAgorot,
        discountAgorot: order.discountAgorot,
        saleAgorot: order.saleAgorot,
        collectedAgorot: order.collectedAgorot,
        refundAgorot: order.refundAgorot,
        feeAgorot: order.feeAgorot,
        createdAtMs: order.createdAtMs,
      })),
    });
    await db.collection("activity").add({
      action: "report.saved",
      summary: `حُفظ التقرير ${title}`,
      actorUid: actor.uid,
      entity: "savedReports",
      entityId: ref.id,
      at: FieldValue.serverTimestamp(),
    });
    return { id: ref.id };
  } catch (error) {
    rethrow(error);
  }
});

export const setAdminRole = onCall(callOptions, async (request) => {
  try {
    const actor = await requireAction(request, "settings.assignRole");
    const body = record(request.data);
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !isRole(body.role) || typeof body.active !== "boolean") {
      stop("invalid-argument", "البريد أو الدور غير صالح.");
    }
    const role = body.role;
    const active = body.active;
    let user;
    try {
      user = await getAuth().getUserByEmail(email);
    } catch {
      stop("not-found", "لا يوجد مستخدم بهذا البريد في Firebase Authentication. يُنشأ المستخدم من وحدة Firebase، وليس من صفحة تسجيل المتجر.");
    }
    const db = getFirestore();
    await db.runTransaction(async (tx) => {
      const admins = await tx.get(db.collection("admins"));
      let activeSuperAdminCount = 0;
      let targetCurrentRole: AdminRole | null = null;
      let targetCurrentlyActive = false;
      for (const doc of admins.docs) {
        const staff = parseStaffRecord(doc.id, doc.data());
        if (!staff) continue;
        if (staff.role === "super_admin" && staff.active) activeSuperAdminCount += 1;
        if (doc.id === user.uid) {
          targetCurrentRole = staff.role;
          targetCurrentlyActive = staff.active;
        }
      }
      const decision = evaluateRoleAssignment({
        actorRole: actor.role,
        actorUid: actor.uid,
        targetUid: user.uid,
        targetCurrentRole,
        targetCurrentlyActive,
        nextRole: role,
        nextActive: active,
        activeSuperAdminCount,
      });
      if (!decision.ok) stop("permission-denied", decision.error);
      const target = db.collection("admins").doc(user.uid);
      const existing = admins.docs.find((doc) => doc.id === user.uid);
      tx.set(target, {
        uid: user.uid,
        email: user.email ?? email,
        displayName: user.displayName || email,
        role,
        active,
        updatedAt: FieldValue.serverTimestamp(),
        updatedBy: actor.uid,
        createdAt: existing?.get("createdAt") ?? FieldValue.serverTimestamp(),
      }, { merge: true });
    });
    await getAuth().setCustomUserClaims(user.uid, active ? { admin: true, role } : { admin: false });
    await getFirestore().collection("activity").add({
      action: "admin.role",
      summary: `تعيين دور ${role} لـ ${email}`,
      actorUid: actor.uid,
      entity: "admins",
      entityId: user.uid,
      at: FieldValue.serverTimestamp(),
    });
    return { uid: user.uid, role, active };
  } catch (error) {
    rethrow(error);
  }
});
