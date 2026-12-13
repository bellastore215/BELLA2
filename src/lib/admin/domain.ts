/** Bella admin domain. No Firebase imports. Cloud Functions bundle this file. */

export const FUNCTIONS_REGION = "europe-west1";
export const LOW_STOCK_AT = 3;
export const ORDER_THROTTLE_MS = 2 * 60 * 1000;
export const ORDER_PAGE_SIZE = 100;
export const ORDER_MAX_PAGES = 5;
export const TIME_ZONE = "Asia/Hebron";

export const SIZES = [20, 30, 40] as const;
export type Size = (typeof SIZES)[number];
export type StockLevels = Record<Size, number>;

export const ROLES = ["super_admin", "order_manager", "inventory_manager", "reports_viewer"] as const;
export type AdminRole = (typeof ROLES)[number];

export const ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: "مشرف عام",
  order_manager: "مدير الطلبات",
  inventory_manager: "مدير المخزون",
  reports_viewer: "مشاهد التقارير",
};

export const STAFF_ACTIONS = [
  "orders.read",
  "orders.transition",
  "orders.collect",
  "products.read",
  "products.archive",
  "inventory.read",
  "inventory.adjust",
  "customers.read",
  "reports.read",
  "reports.export",
  "reports.save",
  "notifications.read",
  "notifications.markRead",
  "activity.read",
  "settings.read",
  "settings.assignRole",
] as const;
export type StaffAction = (typeof STAFF_ACTIONS)[number];

const READ_ACTIONS: readonly StaffAction[] = [
  "orders.read",
  "products.read",
  "inventory.read",
  "customers.read",
  "reports.read",
  "reports.export",
  "notifications.read",
  "notifications.markRead",
  "activity.read",
  "settings.read",
];

const GRANTS: Record<AdminRole, readonly StaffAction[]> = {
  reports_viewer: READ_ACTIONS,
  order_manager: [...READ_ACTIONS, "orders.transition", "orders.collect", "reports.save"],
  inventory_manager: [...READ_ACTIONS, "products.archive", "inventory.adjust"],
  super_admin: [
    ...READ_ACTIONS,
    "orders.transition",
    "orders.collect",
    "reports.save",
    "products.archive",
    "inventory.adjust",
    "settings.assignRole",
  ],
};

export function isRole(value: unknown): value is AdminRole {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

export function roleAllows(role: AdminRole, action: StaffAction): boolean {
  return GRANTS[role].includes(action);
}

export function evaluateRoleAssignment(input: {
  actorRole: AdminRole;
  actorUid: string;
  targetUid: string;
  targetCurrentRole: AdminRole | null;
  targetCurrentlyActive: boolean;
  nextRole: AdminRole;
  nextActive: boolean;
  activeSuperAdminCount: number;
}): { ok: true } | { ok: false; error: string } {
  if (input.actorRole !== "super_admin") return { ok: false, error: "تعيين الصلاحيات للمشرف العام فقط." };
  if (!isRole(input.nextRole)) return { ok: false, error: "الدور غير معروف." };
  if (input.actorUid === input.targetUid && (input.nextRole !== "super_admin" || !input.nextActive)) {
    return { ok: false, error: "لا يمكنك تغيير صلاحيتك أو إيقاف حسابك." };
  }
  const removingLastSuper =
    input.targetCurrentRole === "super_admin"
    && input.targetCurrentlyActive
    && (input.nextRole !== "super_admin" || !input.nextActive)
    && input.activeSuperAdminCount <= 1;
  if (removingLastSuper) return { ok: false, error: "لا يمكن إزالة آخر مشرف عام." };
  return { ok: true };
}

export const ORDER_STATUSES = ["new", "confirmed", "preparing", "shipped", "delivered", "cancelled", "returned"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const STATUS_LABELS: Record<OrderStatus, string> = {
  new: "جديد",
  confirmed: "مؤكد",
  preparing: "قيد التجهيز",
  shipped: "تم الشحن",
  delivered: "تم التسليم",
  cancelled: "ملغى",
  returned: "مرتجع",
};

const NEXT_STATUS: Record<OrderStatus, readonly OrderStatus[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["preparing", "cancelled"],
  preparing: ["shipped", "cancelled"],
  shipped: ["delivered", "returned"],
  delivered: ["returned"],
  cancelled: [],
  returned: [],
};

export function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === "string" && (ORDER_STATUSES as readonly string[]).includes(value);
}

export function allowedNextStatuses(from: OrderStatus): readonly OrderStatus[] {
  return NEXT_STATUS[from];
}

export type AppliedStatus = {
  status: OrderStatus;
  inventoryDeducted: boolean;
  inventoryRestored: boolean;
  collectedAgorot: number;
  refundAgorot: number;
  stockAction: "none" | "restore";
  setDeliveredAt: boolean;
  setCancelledAt: boolean;
  setReturnedAt: boolean;
  reason: string;
};

export function applyStatusChange(input: {
  from: OrderStatus;
  to: OrderStatus;
  confirm: boolean;
  reason: string;
  inventoryDeducted: boolean;
  inventoryRestored: boolean;
  saleAgorot: number;
  collectedAgorot: number;
  refundAgorot: number;
  nextCollectedAgorot: number | null;
  nextRefundAgorot: number | null;
}): { ok: true; value: AppliedStatus } | { ok: false; error: string } {
  if (input.confirm !== true) return { ok: false, error: "أكدي التغيير قبل المتابعة." };
  if (!allowedNextStatuses(input.from).includes(input.to)) {
    return { ok: false, error: `لا يمكن نقل الطلب من ${STATUS_LABELS[input.from]} إلى ${STATUS_LABELS[input.to]}.` };
  }
  const reason = input.reason.trim();
  if (reason.length > 300) return { ok: false, error: "السبب أطول من المسموح." };
  if ((input.to === "cancelled" || input.to === "returned") && reason.length < 3) {
    return { ok: false, error: "سبب الإلغاء أو الإرجاع مطلوب." };
  }

  let collectedAgorot = input.collectedAgorot;
  if (input.to === "delivered") {
    if (input.nextCollectedAgorot === null || !isMoney(input.nextCollectedAgorot) || input.nextCollectedAgorot > input.saleAgorot) {
      return { ok: false, error: "حددي مبلغ التحصيل، أو صفر إذا لم يُحصَّل بعد. لا يتجاوز مجموع البيع." };
    }
    collectedAgorot = input.nextCollectedAgorot;
  }

  let refundAgorot = input.refundAgorot;
  if (input.to === "cancelled" || input.to === "returned") {
    if (input.nextRefundAgorot === null || !isMoney(input.nextRefundAgorot)) {
      return { ok: false, error: "مبلغ الرد مطلوب، وصفر إذا لم يُحصَّل شيء." };
    }
    if (input.nextRefundAgorot > collectedAgorot) return { ok: false, error: "لا يمكن رد مبلغ أكبر من المحصّل." };
    refundAgorot = input.nextRefundAgorot;
  }

  const restore = (input.to === "cancelled" || input.to === "returned") && input.inventoryDeducted && !input.inventoryRestored;
  return {
    ok: true,
    value: {
      status: input.to,
      inventoryDeducted: input.inventoryDeducted,
      inventoryRestored: input.inventoryRestored || restore,
      collectedAgorot,
      refundAgorot,
      stockAction: restore ? "restore" : "none",
      setDeliveredAt: input.to === "delivered",
      setCancelledAt: input.to === "cancelled",
      setReturnedAt: input.to === "returned",
      reason,
    },
  };
}

export function applyCollection(input: {
  status: OrderStatus;
  confirm: boolean;
  reason: string;
  saleAgorot: number;
  collectedAgorot: number;
  nextCollectedAgorot: number;
}): { ok: true; collectedAgorot: number; reason: string } | { ok: false; error: string } {
  if (input.confirm !== true) return { ok: false, error: "أكدي تسجيل التحصيل قبل المتابعة." };
  if (input.status !== "delivered") return { ok: false, error: "التحصيل يُسجَّل بعد التسليم فقط." };
  const reason = input.reason.trim();
  if (reason.length < 3 || reason.length > 300) return { ok: false, error: "سبب تسجيل التحصيل مطلوب." };
  if (!isMoney(input.nextCollectedAgorot) || input.nextCollectedAgorot > input.saleAgorot) {
    return { ok: false, error: "مبلغ التحصيل غير صالح." };
  }
  if (input.nextCollectedAgorot <= input.collectedAgorot) return { ok: false, error: "المبلغ الجديد يجب أن يزيد المحصّل دون أن يتجاوز البيع." };
  return { ok: true, collectedAgorot: input.nextCollectedAgorot, reason };
}

export function isSize(value: unknown): value is Size {
  return value === 20 || value === 30 || value === 40;
}

export function emptyStock(): StockLevels {
  return { 20: 0, 30: 0, 40: 0 };
}

export type StockMovementPlan = { size: Size; before: number; after: number; delta: number };

function isStockQty(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100000;
}

export function planAbsoluteStock(current: StockLevels, next: StockLevels): { ok: true; movements: StockMovementPlan[] } | { ok: false; error: string } {
  const movements: StockMovementPlan[] = [];
  for (const size of SIZES) {
    if (!isStockQty(next[size])) return { ok: false, error: "الكمية يجب أن تكون عدداً صحيحاً من ٠ إلى ١٠٠٠٠٠." };
    if (next[size] !== current[size]) movements.push({ size, before: current[size], after: next[size], delta: next[size] - current[size] });
  }
  if (movements.length === 0) return { ok: false, error: "لا يوجد تغيير في الكميات." };
  return { ok: true, movements };
}

export function planDeduction(stock: StockLevels, lines: { size: Size; qty: number }[]): { ok: true; next: StockLevels; movements: StockMovementPlan[] } | { ok: false; error: string } {
  const next: StockLevels = { ...stock };
  const movements: StockMovementPlan[] = [];
  for (const line of lines) {
    if (!isSize(line.size) || !Number.isInteger(line.qty) || line.qty < 1 || line.qty > 9) return { ok: false, error: "كمية أو حجم غير صالح." };
    const before = next[line.size];
    if (before < line.qty) return { ok: false, error: `الكمية غير كافية لمقاس ${line.size} مل.` };
    const after = before - line.qty;
    next[line.size] = after;
    movements.push({ size: line.size, before, after, delta: -line.qty });
  }
  return { ok: true, next, movements };
}

export function planRestore(stock: StockLevels, lines: { size: Size; qty: number }[]): { ok: true; next: StockLevels; movements: StockMovementPlan[] } | { ok: false; error: string } {
  const next: StockLevels = { ...stock };
  const movements: StockMovementPlan[] = [];
  for (const line of lines) {
    if (!isSize(line.size) || !Number.isInteger(line.qty) || line.qty < 1 || line.qty > 9) return { ok: false, error: "كمية أو حجم غير صالح." };
    const before = next[line.size];
    const after = before + line.qty;
    if (after > 100000) return { ok: false, error: "إعادة الكمية تتجاوز الحد." };
    next[line.size] = after;
    movements.push({ size: line.size, before, after, delta: line.qty });
  }
  return { ok: true, next, movements };
}

export type TrackedStock = { archived: boolean; qty: StockLevels };

export function planOrderDeduction(
  inventory: Record<string, TrackedStock | null>,
  lines: { slug: string; size: Size; qty: number }[],
): { ok: true; updates: Record<string, { next: StockLevels; movements: StockMovementPlan[] }> } | { ok: false; error: string } {
  if (lines.length === 0) return { ok: false, error: "الطلب بلا منتجات." };
  if (lines.length > 9) return { ok: false, error: "الحد الأقصى تسعة أسطر." };
  const grouped = new Map<string, { size: Size; qty: number }[]>();
  for (const line of lines) {
    const list = grouped.get(line.slug) ?? [];
    list.push({ size: line.size, qty: line.qty });
    grouped.set(line.slug, list);
  }
  const updates: Record<string, { next: StockLevels; movements: StockMovementPlan[] }> = {};
  for (const [slug, group] of grouped) {
    const state = inventory[slug];
    if (!state) return { ok: false, error: "المخزون غير مهيأ لمنتج في الطلب." };
    if (state.archived) return { ok: false, error: "أحد المنتجات مؤرشف ولا يُباع." };
    const plan = planDeduction(state.qty, group);
    if (!plan.ok) return plan;
    updates[slug] = { next: plan.next, movements: plan.movements };
  }
  return { ok: true, updates };
}

export function planArchive(input: { currentlyArchived: boolean; nextArchived: boolean; confirm: boolean }): { ok: true } | { ok: false; error: string } {
  if (input.confirm !== true) return { ok: false, error: "أكدي الأرشفة قبل المتابعة." };
  if (input.currentlyArchived === input.nextArchived) return { ok: false, error: "لا يوجد تغيير في حالة الأرشفة." };
  return { ok: true };
}

export function productDeletionAllowed(): false {
  return false;
}

export type StockFlag = { size: Size; qty: number; flag: "ok" | "low" | "out" };

export function stockFlags(qty: StockLevels): StockFlag[] {
  return SIZES.map((size) => {
    const value = qty[size];
    const flag = value === 0 ? "out" : value <= LOW_STOCK_AT ? "low" : "ok";
    return { size, qty: value, flag };
  });
}

export function throttleAllows(lastOrderMs: number | null, nowMs: number): boolean {
  if (lastOrderMs === null) return true;
  return nowMs - lastOrderMs >= ORDER_THROTTLE_MS;
}

export function isClientRequestId(value: string): boolean {
  return /^[a-zA-Z0-9_-]{12,80}$/.test(value);
}

export type QuotedLine = { listAgorot: number; discountAgorot: number; saleAgorot: number };

export function sumQuotedLines(lines: QuotedLine[]): { ok: true; listAgorot: number; discountAgorot: number; saleAgorot: number } | { ok: false; error: string } {
  if (lines.length === 0) return { ok: false, error: "الطلب بلا منتجات." };
  let listAgorot = 0;
  let discountAgorot = 0;
  let saleAgorot = 0;
  for (const line of lines) {
    if (!isMoney(line.listAgorot) || !isMoney(line.discountAgorot) || !isMoney(line.saleAgorot)) return { ok: false, error: "مبلغ السطر غير صالح." };
    if (line.saleAgorot + line.discountAgorot !== line.listAgorot) return { ok: false, error: "خصم السطر لا يطابق السعر." };
    listAgorot += line.listAgorot;
    discountAgorot += line.discountAgorot;
    saleAgorot += line.saleAgorot;
  }
  return { ok: true, listAgorot, discountAgorot, saleAgorot };
}

export const REVENUE_METHOD = [
  "المجاميع تُحسب من حقول محفوظة على الطلبات التي تاريخ إنشائها داخل الفترة بتوقيت فلسطين (آسيا/الخليل). لا يوجد رقم واحد اسمه الإيراد.",
  "الإجمالي: مجموع سعر القائمة للطلبات غير الملغاة وغير المرتجعة.",
  "الخصومات: مجموع خصم عرض الكتالوج (٢٠٪) على تلك الطلبات نفسها. كود الخصم في الدفع لا يُطبَّق، وقيمة القسيمة المخزنة صفر.",
  "المسلَّم: مجموع سعر البيع للطلبات المسلَّمة التي أُنشئت في الفترة. هذا مبلغ الدفع عند الاستلام، وليس إثبات تحصيل.",
  "المحصّل: مجموع ما سجّله مدير عند التسليم أو بعده. التسليم وحده لا يعني التحصيل.",
  "المردود: مجموع ما سُجّل عند الإلغاء أو الإرجاع، ولا يتجاوز المحصّل.",
  "الرسوم: مجموع حقل الرسوم. الطلبات تُحفظ برسوم صفر لأن الدفع عند الاستلام بلا بوابة دفع.",
].join(" ");

export type MoneyOrder = {
  createdAtMs: number;
  status: OrderStatus;
  listAgorot: number;
  discountAgorot: number;
  saleAgorot: number;
  collectedAgorot: number;
  refundAgorot: number;
  feeAgorot: number;
};

export type RevenueSummary = {
  orderCount: number;
  includedCount: number;
  cancelledCount: number;
  returnedCount: number;
  deliveredCount: number;
  grossAgorot: number;
  discountAgorot: number;
  deliveredAgorot: number;
  collectedAgorot: number;
  refundAgorot: number;
  feeAgorot: number;
};

export function summarizeOrders(orders: MoneyOrder[], startMs: number, endMs: number): RevenueSummary {
  const summary: RevenueSummary = {
    orderCount: 0,
    includedCount: 0,
    cancelledCount: 0,
    returnedCount: 0,
    deliveredCount: 0,
    grossAgorot: 0,
    discountAgorot: 0,
    deliveredAgorot: 0,
    collectedAgorot: 0,
    refundAgorot: 0,
    feeAgorot: 0,
  };
  for (const order of orders) {
    if (order.createdAtMs < startMs || order.createdAtMs >= endMs) continue;
    summary.orderCount += 1;
    summary.collectedAgorot += order.collectedAgorot;
    summary.refundAgorot += order.refundAgorot;
    summary.feeAgorot += order.feeAgorot;
    if (order.status === "cancelled") {
      summary.cancelledCount += 1;
      continue;
    }
    if (order.status === "returned") {
      summary.returnedCount += 1;
      continue;
    }
    summary.includedCount += 1;
    summary.grossAgorot += order.listAgorot;
    summary.discountAgorot += order.discountAgorot;
    if (order.status === "delivered") {
      summary.deliveredCount += 1;
      summary.deliveredAgorot += order.saleAgorot;
    }
  }
  return summary;
}

export function totalsAreComplete(input: { fetchedAll: boolean; invalid: number }): boolean {
  return input.fetchedAll && input.invalid === 0;
}

export type StoredLine = {
  slug: string;
  name: string;
  brand: string;
  size: Size;
  qty: number;
  listAgorot: number;
  discountAgorot: number;
  saleAgorot: number;
};

export type StoredOrder = MoneyOrder & {
  id: string;
  customerUid: string | null;
  name: string;
  phone: string;
  city: string;
  area: string;
  address: string;
  email: string;
  notes: string;
  lines: StoredLine[];
  inventoryDeducted: boolean;
  inventoryRestored: boolean;
  paymentMethod: "cod";
};

export function parseStoredOrder(id: string, data: Record<string, unknown>): StoredOrder | null {
  const createdAtMs = millis(data.createdAt);
  if (createdAtMs === null || !isOrderStatus(data.status)) return null;
  const listAgorot = money(data.listAgorot);
  const discountAgorot = money(data.discountAgorot);
  const saleAgorot = money(data.saleAgorot);
  const collectedAgorot = money(data.collectedAgorot);
  const refundAgorot = money(data.refundAgorot);
  const feeAgorot = money(data.feeAgorot);
  if ([listAgorot, discountAgorot, saleAgorot, collectedAgorot, refundAgorot, feeAgorot].some((value) => value === null)) return null;
  const contact = data.contact;
  if (!contact || typeof contact !== "object") return null;
  const record = contact as Record<string, unknown>;
  if (typeof record.name !== "string" || typeof record.phone !== "string" || typeof record.city !== "string") return null;
  const lines = parseLines(data.lines);
  if (!lines) return null;
  return {
    id,
    createdAtMs,
    status: data.status,
    listAgorot: listAgorot as number,
    discountAgorot: discountAgorot as number,
    saleAgorot: saleAgorot as number,
    collectedAgorot: collectedAgorot as number,
    refundAgorot: refundAgorot as number,
    feeAgorot: feeAgorot as number,
    customerUid: typeof data.customerUid === "string" ? data.customerUid : null,
    name: record.name,
    phone: record.phone,
    city: record.city,
    area: typeof record.area === "string" ? record.area : "",
    address: typeof record.address === "string" ? record.address : "",
    email: typeof record.email === "string" ? record.email : "",
    notes: typeof record.notes === "string" ? record.notes : "",
    lines,
    inventoryDeducted: data.inventoryDeducted === true,
    inventoryRestored: data.inventoryRestored === true,
    paymentMethod: "cod",
  };
}

export type HistoryEvent = {
  id: string;
  type: "placed" | "status" | "collection";
  from: OrderStatus | null;
  to: OrderStatus;
  reason: string;
  actorUid: string | null;
  stockAction: "none" | "deduct" | "restore";
  atMs: number | null;
};

export function parseHistoryEvent(id: string, data: Record<string, unknown>): HistoryEvent | null {
  if (data.type !== "placed" && data.type !== "status" && data.type !== "collection") return null;
  if (!isOrderStatus(data.to)) return null;
  if (data.from !== null && !isOrderStatus(data.from)) return null;
  if (data.stockAction !== "none" && data.stockAction !== "deduct" && data.stockAction !== "restore") return null;
  return {
    id,
    type: data.type,
    from: data.from === null ? null : data.from,
    to: data.to,
    reason: typeof data.reason === "string" ? data.reason : "",
    actorUid: typeof data.actorUid === "string" ? data.actorUid : null,
    stockAction: data.stockAction,
    atMs: millis(data.at),
  };
}

export type StaffProfile = { uid: string; role: AdminRole; active: boolean; email: string; displayName: string };

export function parseStaffRecord(uid: string, data: Record<string, unknown>): StaffProfile | null {
  if (data.uid !== uid || !isRole(data.role) || typeof data.email !== "string" || (data.active !== true && data.active !== false)) return null;
  const displayName = typeof data.displayName === "string" && data.displayName.trim() ? data.displayName.trim() : data.email;
  return { uid, role: data.role, active: data.active === true, email: data.email, displayName };
}

export function parseActiveStaff(uid: string, data: Record<string, unknown>): StaffProfile | null {
  const staff = parseStaffRecord(uid, data);
  if (!staff?.active) return null;
  return staff;
}

export type CustomerRecord = {
  uid: string;
  fullName: string;
  email: string;
  phoneNumber: string;
  createdAtMs: number | null;
  lastLoginAtMs: number | null;
};

export function parseCustomerRecord(uid: string, data: Record<string, unknown>): CustomerRecord | null {
  if (data.uid !== uid || typeof data.fullName !== "string" || typeof data.email !== "string" || typeof data.phoneNumber !== "string" || data.provider !== "password") return null;
  return {
    uid,
    fullName: data.fullName,
    email: data.email,
    phoneNumber: data.phoneNumber,
    createdAtMs: millis(data.createdAt),
    lastLoginAtMs: millis(data.lastLoginAt),
  };
}

export type ActivityRecord = {
  id: string;
  action: string;
  summary: string;
  actorUid: string | null;
  entity: string;
  entityId: string;
  atMs: number | null;
};

export function parseActivity(id: string, data: Record<string, unknown>): ActivityRecord | null {
  if (typeof data.action !== "string" || typeof data.summary !== "string" || typeof data.entity !== "string" || typeof data.entityId !== "string") return null;
  return {
    id,
    action: data.action,
    summary: data.summary,
    actorUid: typeof data.actorUid === "string" ? data.actorUid : null,
    entity: data.entity,
    entityId: data.entityId,
    atMs: millis(data.at),
  };
}

export type NotificationRecord = {
  id: string;
  title: string;
  body: string;
  entity: string;
  entityId: string;
  createdAtMs: number | null;
  readBy: Record<string, number | null>;
};

export function parseNotification(id: string, data: Record<string, unknown>): NotificationRecord | null {
  if (typeof data.title !== "string" || typeof data.body !== "string") return null;
  const readBy: Record<string, number | null> = {};
  if (data.readBy && typeof data.readBy === "object") {
    for (const [uid, value] of Object.entries(data.readBy as Record<string, unknown>)) readBy[uid] = millis(value);
  }
  return {
    id,
    title: data.title,
    body: data.body,
    entity: typeof data.entity === "string" ? data.entity : "",
    entityId: typeof data.entityId === "string" ? data.entityId : "",
    createdAtMs: millis(data.createdAt),
    readBy,
  };
}

export function isUnread(notification: NotificationRecord, uid: string): boolean {
  return notification.readBy[uid] == null;
}

export type SavedReportRow = {
  id: string;
  status: OrderStatus;
  listAgorot: number;
  discountAgorot: number;
  saleAgorot: number;
  collectedAgorot: number;
  refundAgorot: number;
  feeAgorot: number;
  createdAtMs: number;
};

export type SavedReport = {
  id: string;
  title: string;
  startMs: number;
  endMs: number;
  createdAtMs: number | null;
  createdBy: string;
  method: string;
  summary: RevenueSummary;
  rows: SavedReportRow[];
};

export function parseSavedReport(id: string, data: Record<string, unknown>): SavedReport | null {
  if (typeof data.title !== "string" || typeof data.method !== "string" || typeof data.createdBy !== "string") return null;
  const startMs = typeof data.startMs === "number" ? data.startMs : null;
  const endMs = typeof data.endMs === "number" ? data.endMs : null;
  if (startMs === null || endMs === null) return null;
  if (!data.summary || typeof data.summary !== "object" || !Array.isArray(data.rows)) return null;
  const source = data.summary as Record<string, unknown>;
  const summary = {} as RevenueSummary;
  const keys = ["orderCount", "includedCount", "cancelledCount", "returnedCount", "deliveredCount", "grossAgorot", "discountAgorot", "deliveredAgorot", "collectedAgorot", "refundAgorot", "feeAgorot"] as const;
  for (const key of keys) {
    if (!isMoney(source[key])) return null;
    summary[key] = source[key];
  }
  const rows: SavedReportRow[] = [];
  for (const entry of data.rows) {
    if (!entry || typeof entry !== "object") return null;
    const row = entry as Record<string, unknown>;
    if (typeof row.id !== "string" || !isOrderStatus(row.status) || typeof row.createdAtMs !== "number") return null;
    const listAgorot = money(row.listAgorot);
    const discountAgorot = money(row.discountAgorot);
    const saleAgorot = money(row.saleAgorot);
    const collectedAgorot = money(row.collectedAgorot);
    const refundAgorot = money(row.refundAgorot);
    const feeAgorot = money(row.feeAgorot);
    if ([listAgorot, discountAgorot, saleAgorot, collectedAgorot, refundAgorot, feeAgorot].some((value) => value === null)) return null;
    rows.push({
      id: row.id,
      status: row.status,
      createdAtMs: row.createdAtMs,
      listAgorot: listAgorot as number,
      discountAgorot: discountAgorot as number,
      saleAgorot: saleAgorot as number,
      collectedAgorot: collectedAgorot as number,
      refundAgorot: refundAgorot as number,
      feeAgorot: feeAgorot as number,
    });
  }
  return { id, title: data.title, startMs, endMs, createdAtMs: millis(data.createdAt), createdBy: data.createdBy, method: data.method, summary, rows };
}

export type ParsedInventory = { slug: string; archived: boolean; qty: StockLevels };

export function parseInventory(slug: string, data: Record<string, unknown>): ParsedInventory | null {
  const qty = data.qty;
  if (!qty || typeof qty !== "object") return null;
  const record = qty as Record<string, unknown>;
  const levels = emptyStock();
  for (const size of SIZES) {
    if (!isStockQty(record[String(size)])) return null;
    levels[size] = record[String(size)] as number;
  }
  return { slug, archived: data.archived === true, qty: levels };
}

export type MovementRecord = {
  id: string;
  size: Size;
  before: number;
  after: number;
  delta: number;
  reason: string;
  actorUid: string | null;
  orderId: string | null;
  atMs: number | null;
};

export function parseMovement(id: string, data: Record<string, unknown>): MovementRecord | null {
  if (!isSize(data.size) || !isStockQty(data.before) || !isStockQty(data.after) || typeof data.delta !== "number" || !Number.isInteger(data.delta)) return null;
  if (data.after - data.before !== data.delta) return null;
  return {
    id,
    size: data.size,
    before: data.before,
    after: data.after,
    delta: data.delta,
    reason: typeof data.reason === "string" ? data.reason : "",
    actorUid: typeof data.actorUid === "string" ? data.actorUid : null,
    orderId: typeof data.orderId === "string" ? data.orderId : null,
    atMs: millis(data.at),
  };
}

export function orderMatchesQuery(order: { id: string; phone: string; name: string; city: string }, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  return [order.id, order.phone, order.name, order.city].some((part) => part.toLowerCase().includes(needle));
}

export function adminLoginErrors(email: string, password: string): { errors: { email?: string; password?: string }; value?: { email: string; password: string } } {
  const errors: { email?: string; password?: string } = {};
  const normalized = email.trim().toLowerCase();
  if (normalized.length === 0 || normalized.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) errors.email = "البريد الإلكتروني غير صالح.";
  if (password.length < 8 || password.length > 128) errors.password = "كلمة المرور ٨ أحرف على الأقل.";
  if (errors.email || errors.password) return { errors };
  return { errors, value: { email: normalized, password } };
}

export function passwordResetErrors(email: string): { error?: string; email?: string } {
  const normalized = email.trim().toLowerCase();
  if (normalized.length === 0 || normalized.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) return { error: "البريد الإلكتروني غير صالح." };
  return { email: normalized };
}

export function adminAuthMessage(code: string): string {
  if (code === "auth/invalid-email") return "البريد الإلكتروني غير صالح.";
  if (code === "auth/invalid-credential" || code === "auth/user-not-found" || code === "auth/wrong-password") return "البريد أو كلمة المرور غير صحيحة.";
  if (code === "auth/too-many-requests") return "محاولات كثيرة. حاولي بعد قليل.";
  if (code === "auth/network-request-failed") return "تعذّر الاتصال. تحققي من الشبكة.";
  if (code === "auth/operation-not-allowed") return "تسجيل الدخول بالبريد غير مفعّل في Firebase.";
  if (code === "auth/user-disabled") return "هذا الحساب معطّل.";
  if (code === "auth/missing-password") return "كلمة المرور مطلوبة.";
  return "تعذّر تسجيل الدخول. حاولي مرة أخرى.";
}

export function passwordResetFailure(code: string): string {
  if (code === "auth/invalid-email") return "البريد الإلكتروني غير صالح.";
  if (code === "auth/too-many-requests") return "محاولات كثيرة. حاولي بعد قليل.";
  if (code === "auth/network-request-failed") return "تعذّر الاتصال. تحققي من الشبكة.";
  if (code === "auth/operation-not-allowed") return "إعادة تعيين كلمة المرور غير مفعّلة في Firebase.";
  return "تعذّر إرسال رسالة إعادة التعيين.";
}

export const PASSWORD_RESET_SUCCESS = "إذا كان البريد مسجلاً في Firebase Authentication فستصلك رسالة إعادة التعيين. لا نؤكد وجود الحساب.";

export type DeliveryInput = { name: string; phone: string; city: string; area: string; address: string; email: string; notes: string; map: string };

export type NormalizedDelivery = { name: string; phone: string; city: string; area: string; address: string; email: string; notes: string; map: string };

export function normalizeOrderPhone(value: string): string {
  return value.trim().replace(/[\s()-]/g, "");
}

export function isAcceptedOrderPhone(value: string): boolean {
  return /^(?:05\d{8}|\+(?:970|972)0?5\d{8})$/.test(normalizeOrderPhone(value));
}

export function deliveryErrors(fields: DeliveryInput): { errors: Partial<Record<keyof DeliveryInput, string>>; value?: NormalizedDelivery } {
  const errors: Partial<Record<keyof DeliveryInput, string>> = {};
  const name = fields.name.trim();
  const phone = normalizeOrderPhone(fields.phone);
  const city = fields.city.trim();
  const area = fields.area.trim();
  const address = fields.address.trim();
  const email = fields.email.trim().toLowerCase();
  const notes = fields.notes.trim();
  const map = fields.map.trim();
  if (name.length < 3 || name.length > 80) errors.name = "الاسم الكامل مطلوب.";
  if (!isAcceptedOrderPhone(fields.phone)) errors.phone = "أدخل رقم جوال فلسطيني: 05xxxxxxxx أو +970 أو +972 متبوعاً بالجوال.";
  if (city.length < 2 || city.length > 80) errors.city = "المدينة مطلوبة.";
  if (area.length < 2 || area.length > 80) errors.area = "الحي أو القرية مطلوب.";
  if (address.length < 8 || address.length > 400) errors.address = "اكتب عنواناً تفصيلياً يكفي للتوصيل.";
  if (email && (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) errors.email = "البريد الإلكتروني غير صالح.";
  if (notes.length > 500) errors.notes = "الملاحظات أطول من المسموح.";
  if (map && !/^https?:\/\/\S+$/i.test(map)) errors.map = "رابط الخريطة يجب أن يبدأ بـ http أو https.";
  if (Object.keys(errors).length > 0) return { errors };
  return { errors, value: { name, phone, city, area, address, email, notes, map } };
}

export function parseAgorotInput(value: string): number | null {
  const trimmed = value.trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(trimmed)) return null;
  const [whole, frac = ""] = trimmed.split(".");
  return Number(whole) * 100 + Number(frac.padEnd(2, "0"));
}

export function toCsv(headers: string[], rows: string[][]): string {
  const lines = [headers, ...rows].map((row) => row.map(escapeCsv).join(","));
  return `\uFEFF${lines.join("\r\n")}`;
}

export function zonedDayStartMs(isoDate: string, timeZone = TIME_ZONE): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const [year, month, day] = isoDate.split("-").map(Number);
  if (!year || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const guess = Date.UTC(year, month - 1, day, 0, 0, 0);
  let instant = guess - zoneOffsetMs(guess, timeZone);
  instant = guess - zoneOffsetMs(instant, timeZone);
  const parts = zonedParts(instant, timeZone);
  if (parts.year !== year || parts.month !== month || parts.day !== day || parts.hour !== 0 || parts.minute !== 0) return null;
  return instant;
}

export function zonedDayEndExclusiveMs(isoDate: string, timeZone = TIME_ZONE): number | null {
  const start = zonedDayStartMs(isoDate, timeZone);
  if (start === null) return null;
  const later = zonedParts(start + 26 * 60 * 60 * 1000, timeZone);
  const iso = `${later.year}-${pad(later.month)}-${pad(later.day)}`;
  const next = zonedDayStartMs(iso, timeZone);
  if (next === null || next <= start) return null;
  return next;
}

export function formatZonedDate(ms: number, timeZone = TIME_ZONE): string {
  const parts = zonedParts(ms, timeZone);
  return `${parts.year}-${pad(parts.month)}-${pad(parts.day)}`;
}

export function defaultReportRange(nowMs: number, timeZone = TIME_ZONE): { startDate: string; endDate: string } {
  return {
    endDate: formatZonedDate(nowMs, timeZone),
    startDate: formatZonedDate(nowMs - 29 * 24 * 60 * 60 * 1000, timeZone),
  };
}

export function reportWindow(startDate: string, endDate: string, timeZone = TIME_ZONE): { startMs: number; endMs: number } | null {
  const startMs = zonedDayStartMs(startDate, timeZone);
  const endMs = zonedDayEndExclusiveMs(endDate, timeZone);
  if (startMs === null || endMs === null || endMs <= startMs) return null;
  return { startMs, endMs };
}

function escapeCsv(value: string): string {
  if (/[",\r\n]/.test(value)) return `"${value.replaceAll('"', '""')}"`;
  return value;
}

function isMoney(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= 100_000_000;
}

function money(value: unknown): number | null {
  return isMoney(value) ? value : null;
}

function millis(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (value && typeof value === "object" && "toMillis" in value && typeof (value as { toMillis: unknown }).toMillis === "function") {
    const next = (value as { toMillis: () => unknown }).toMillis();
    return typeof next === "number" && Number.isFinite(next) ? next : null;
  }
  if (value && typeof value === "object" && "seconds" in value && typeof (value as { seconds: unknown }).seconds === "number") {
    const seconds = (value as { seconds: number }).seconds;
    const nanos = "nanoseconds" in value && typeof (value as { nanoseconds: unknown }).nanoseconds === "number" ? (value as { nanoseconds: number }).nanoseconds : 0;
    return seconds * 1000 + Math.floor(nanos / 1_000_000);
  }
  return null;
}

function parseLines(value: unknown): StoredLine[] | null {
  if (!Array.isArray(value) || value.length === 0 || value.length > 9) return null;
  const lines: StoredLine[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") return null;
    const line = entry as Record<string, unknown>;
    const listAgorot = money(line.listAgorot);
    const discountAgorot = money(line.discountAgorot);
    const saleAgorot = money(line.saleAgorot);
    if (typeof line.slug !== "string" || typeof line.name !== "string" || typeof line.brand !== "string") return null;
    if (!isSize(line.size) || typeof line.qty !== "number" || !Number.isInteger(line.qty) || line.qty < 1 || line.qty > 9) return null;
    if (listAgorot === null || discountAgorot === null || saleAgorot === null) return null;
    if (saleAgorot + discountAgorot !== listAgorot) return null;
    lines.push({
      slug: line.slug,
      name: line.name,
      brand: line.brand,
      size: line.size,
      qty: line.qty,
      listAgorot,
      discountAgorot,
      saleAgorot,
    });
  }
  return lines;
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function zonedParts(ms: number, timeZone: string): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(new Date(ms));
  const pick = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? "NaN");
  let hour = pick("hour");
  if (hour === 24) hour = 0;
  return { year: pick("year"), month: pick("month"), day: pick("day"), hour, minute: pick("minute"), second: pick("second") };
}

function zoneOffsetMs(utcMs: number, timeZone: string): number {
  const parts = zonedParts(utcMs, timeZone);
  return Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second) - utcMs;
}
