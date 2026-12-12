import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isPalestinianMobile, normalizePhoneNumber } from "../customer-profile.ts";
import { products } from "../catalog.ts";
import { quoteLine } from "../money.ts";
import type { AdminRole, MoneyOrder, StaffAction, StockLevels } from "./domain.ts";
import {
  PASSWORD_RESET_SUCCESS,
  REVENUE_METHOD,
  adminAuthMessage,
  adminLoginErrors,
  allowedNextStatuses,
  applyCollection,
  applyStatusChange,
  defaultReportRange,
  deliveryErrors,
  emptyStock,
  evaluateRoleAssignment,
  isAcceptedOrderPhone,
  orderMatchesQuery,
  parseInventory,
  parseMovement,
  parseStoredOrder,
  passwordResetErrors,
  planAbsoluteStock,
  planArchive,
  planOrderDeduction,
  productDeletionAllowed,
  reportWindow,
  roleAllows,
  stockFlags,
  summarizeOrders,
  sumQuotedLines,
  throttleAllows,
  parseAgorotInput,
  toCsv,
  totalsAreComplete,
  zonedDayStartMs,
} from "./domain.ts";

const phones = ["0591234567", "+970 59-123-4567", "+9720591234567", "12345", "+970 123"];

test("order phone rules match customer profiles", () => {
  for (const phone of phones) {
    assert.equal(isAcceptedOrderPhone(phone), isPalestinianMobile(normalizePhoneNumber(phone)));
  }
});

test("login requires a valid email and a password of at least 8 characters", () => {
  const bad = adminLoginErrors("not-an-email", "short");
  assert.equal(bad.value, undefined);
  assert.equal(bad.errors.email, "البريد الإلكتروني غير صالح.");
  assert.equal(bad.errors.password, "كلمة المرور ٨ أحرف على الأقل.");
  const good = adminLoginErrors(" Admin@Bella.test ", "secret-pass");
  assert.deepEqual(good.value, { email: "admin@bella.test", password: "secret-pass" });
});

test("password reset does not claim the mailbox exists", () => {
  assert.equal(passwordResetErrors("admin@bella.test").email, "admin@bella.test");
  assert.match(PASSWORD_RESET_SUCCESS, /لا نؤكد وجود الحساب/);
  assert.match(adminAuthMessage("auth/invalid-credential"), /غير صحيحة/);
  assert.match(adminAuthMessage("auth/network-request-failed"), /الشبكة/);
});

test("reports viewer cannot edit, and managers cannot assign roles", () => {
  const denied: StaffAction[] = ["orders.transition", "orders.collect", "products.archive", "inventory.adjust", "reports.save", "settings.assignRole"];
  for (const action of denied) assert.equal(roleAllows("reports_viewer", action), false);
  assert.equal(roleAllows("reports_viewer", "reports.export"), true);
  assert.equal(roleAllows("reports_viewer", "orders.read"), true);
  assert.equal(roleAllows("order_manager", "orders.transition"), true);
  assert.equal(roleAllows("order_manager", "inventory.adjust"), false);
  assert.equal(roleAllows("order_manager", "settings.assignRole"), false);
  assert.equal(roleAllows("inventory_manager", "inventory.adjust"), true);
  assert.equal(roleAllows("inventory_manager", "orders.transition"), false);
  assert.equal(roleAllows("super_admin", "settings.assignRole"), true);
});

test("a manager cannot promote themselves, and the last super admin stays", () => {
  const self = evaluateRoleAssignment({
    actorRole: "order_manager",
    actorUid: "manager",
    targetUid: "manager",
    targetCurrentRole: "order_manager",
    targetCurrentlyActive: true,
    nextRole: "super_admin",
    nextActive: true,
    activeSuperAdminCount: 1,
  });
  assert.equal(self.ok, false);
  const ownRole = evaluateRoleAssignment({
    actorRole: "super_admin",
    actorUid: "root",
    targetUid: "root",
    targetCurrentRole: "super_admin",
    targetCurrentlyActive: true,
    nextRole: "reports_viewer",
    nextActive: true,
    activeSuperAdminCount: 2,
  });
  assert.equal(ownRole.ok, false);
  if (!ownRole.ok) assert.match(ownRole.error, /لا يمكنك تغيير صلاحيتك/);
  const last = evaluateRoleAssignment({
    actorRole: "super_admin",
    actorUid: "root",
    targetUid: "other",
    targetCurrentRole: "super_admin",
    targetCurrentlyActive: true,
    nextRole: "order_manager",
    nextActive: true,
    activeSuperAdminCount: 1,
  });
  assert.equal(last.ok, false);
  const granted = evaluateRoleAssignment({
    actorRole: "super_admin",
    actorUid: "root",
    targetUid: "other",
    targetCurrentRole: null,
    targetCurrentlyActive: false,
    nextRole: "inventory_manager",
    nextActive: true,
    activeSuperAdminCount: 1,
  });
  assert.equal(granted.ok, true);
});

test("status changes require confirmation, a legal step, and a reason to cancel", () => {
  const base = {
    from: "new" as const,
    to: "confirmed" as const,
    confirm: false,
    reason: "",
    inventoryDeducted: true,
    inventoryRestored: false,
    saleAgorot: 2240,
    collectedAgorot: 0,
    refundAgorot: 0,
    nextCollectedAgorot: null,
    nextRefundAgorot: null,
  };
  assert.equal(applyStatusChange(base).ok, false);
  const illegal = applyStatusChange({ ...base, confirm: true, to: "delivered" });
  assert.equal(illegal.ok, false);
  if (!illegal.ok) assert.match(illegal.error, /لا يمكن نقل الطلب/);
  const cancelled = applyStatusChange({ ...base, confirm: true, to: "cancelled", reason: "لا" });
  assert.equal(cancelled.ok, false);
  const ok = applyStatusChange({ ...base, confirm: true });
  assert.equal(ok.ok, true);
  if (ok.ok) {
    assert.equal(ok.value.stockAction, "none");
    assert.equal(ok.value.inventoryDeducted, true);
  }
  assert.deepEqual(allowedNextStatuses("shipped"), ["delivered", "returned"]);
  assert.deepEqual(allowedNextStatuses("cancelled"), []);
});

test("delivery can record collection without treating it as a second stock deduction", () => {
  const delivered = applyStatusChange({
    from: "shipped",
    to: "delivered",
    confirm: true,
    reason: "",
    inventoryDeducted: true,
    inventoryRestored: false,
    saleAgorot: 5000,
    collectedAgorot: 0,
    refundAgorot: 0,
    nextCollectedAgorot: 5000,
    nextRefundAgorot: null,
  });
  assert.equal(delivered.ok, true);
  if (!delivered.ok) return;
  assert.equal(delivered.value.stockAction, "none");
  assert.equal(delivered.value.collectedAgorot, 5000);
  assert.equal(delivered.value.inventoryDeducted, true);
  const over = applyStatusChange({
    from: "shipped",
    to: "delivered",
    confirm: true,
    reason: "",
    inventoryDeducted: true,
    inventoryRestored: false,
    saleAgorot: 5000,
    collectedAgorot: 0,
    refundAgorot: 0,
    nextCollectedAgorot: 5001,
    nextRefundAgorot: null,
  });
  assert.equal(over.ok, false);
});

test("cancel and return restore stock once and cannot refund more than collected", () => {
  const cancel = applyStatusChange({
    from: "confirmed",
    to: "cancelled",
    confirm: true,
    reason: "الزبونة ألغت",
    inventoryDeducted: true,
    inventoryRestored: false,
    saleAgorot: 2240,
    collectedAgorot: 0,
    refundAgorot: 0,
    nextCollectedAgorot: null,
    nextRefundAgorot: 0,
  });
  assert.equal(cancel.ok, true);
  if (cancel.ok) {
    assert.equal(cancel.value.stockAction, "restore");
    assert.equal(cancel.value.inventoryRestored, true);
  }
  const again = applyStatusChange({
    from: "delivered",
    to: "returned",
    confirm: true,
    reason: "مرتجع بعد التسليم",
    inventoryDeducted: true,
    inventoryRestored: true,
    saleAgorot: 2240,
    collectedAgorot: 2240,
    refundAgorot: 0,
    nextCollectedAgorot: null,
    nextRefundAgorot: 2240,
  });
  assert.equal(again.ok, true);
  if (again.ok) assert.equal(again.value.stockAction, "none");
  const tooMuch = applyStatusChange({
    from: "delivered",
    to: "returned",
    confirm: true,
    reason: "مرتجع",
    inventoryDeducted: true,
    inventoryRestored: false,
    saleAgorot: 2240,
    collectedAgorot: 1000,
    refundAgorot: 0,
    nextCollectedAgorot: null,
    nextRefundAgorot: 1001,
  });
  assert.equal(tooMuch.ok, false);
});

test("collection after delivery only increases the recorded amount", () => {
  assert.equal(applyCollection({
    status: "shipped",
    confirm: true,
    reason: "تحصيل لاحق",
    saleAgorot: 1000,
    collectedAgorot: 0,
    nextCollectedAgorot: 1000,
  }).ok, false);
  const recorded = applyCollection({
    status: "delivered",
    confirm: true,
    reason: "وصل المبلغ نقداً",
    saleAgorot: 1000,
    collectedAgorot: 0,
    nextCollectedAgorot: 1000,
  });
  assert.equal(recorded.ok, true);
});

test("stock deduction is atomic per order and refuses oversell, archive, and missing stock", () => {
  const stock: StockLevels = { 20: 2, 30: 1, 40: 0 };
  const sameSize = planOrderDeduction(
    { sauvage: { archived: false, qty: stock } },
    [
      { slug: "sauvage", size: 20, qty: 1 },
      { slug: "sauvage", size: 20, qty: 1 },
    ],
  );
  assert.equal(sameSize.ok, true);
  if (sameSize.ok) assert.equal(sameSize.updates.sauvage.next[20], 0);
  const over = planOrderDeduction({ sauvage: { archived: false, qty: stock } }, [{ slug: "sauvage", size: 20, qty: 3 }]);
  assert.equal(over.ok, false);
  const missing = planOrderDeduction({ sauvage: null }, [{ slug: "sauvage", size: 20, qty: 1 }]);
  assert.equal(missing.ok, false);
  const archived = planOrderDeduction({ sauvage: { archived: true, qty: stock } }, [{ slug: "sauvage", size: 30, qty: 1 }]);
  assert.equal(archived.ok, false);
});

test("manual stock cannot go negative, and products are archived instead of deleted", () => {
  const lowered = planAbsoluteStock({ 20: 5, 30: 0, 40: 0 }, { 20: 1, 30: 0, 40: 0 });
  assert.equal(lowered.ok, true);
  if (lowered.ok) assert.equal(lowered.movements[0].delta, -4);
  assert.equal(planAbsoluteStock(emptyStock(), { 20: -1, 30: 0, 40: 0 }).ok, false);
  assert.equal(planArchive({ currentlyArchived: false, nextArchived: true, confirm: false }).ok, false);
  assert.equal(planArchive({ currentlyArchived: false, nextArchived: true, confirm: true }).ok, true);
  assert.equal(productDeletionAllowed(), false);
});

test("low stock is separate from stock that was never set", () => {
  assert.deepEqual(stockFlags({ 20: 0, 30: 3, 40: 4 }).map((flag) => flag.flag), ["out", "low", "ok"]);
  assert.equal(parseInventory("sauvage", { archived: false, qty: { "20": 1, "30": 1 } }), null);
  const parsed = parseInventory("sauvage", { archived: true, qty: { "20": 1, "30": 2, "40": 3 } });
  assert.equal(parsed?.archived, true);
  assert.equal(parseMovement("m", { size: 20, before: 1, after: 0, delta: -1, reason: "طلب" })?.delta, -1);
  assert.equal(parseMovement("m", { size: 20, before: 1, after: 0, delta: -2, reason: "طلب" }), null);
});

test("catalog quotes stay consistent and revenue buckets stay separate", () => {
  const product = products.find((entry) => entry.slug === "sauvage");
  assert.ok(product);
  const quote = quoteLine(product.prices[20], 2);
  const summed = sumQuotedLines([quote]);
  assert.equal(summed.ok, true);
  if (!summed.ok) return;
  assert.equal(summed.listAgorot, summed.saleAgorot + summed.discountAgorot);
  const orders: MoneyOrder[] = [
    { createdAtMs: 1_000, status: "delivered", listAgorot: 5600, discountAgorot: 1120, saleAgorot: 4480, collectedAgorot: 0, refundAgorot: 0, feeAgorot: 0 },
    { createdAtMs: 1_000, status: "cancelled", listAgorot: 2800, discountAgorot: 560, saleAgorot: 2240, collectedAgorot: 0, refundAgorot: 0, feeAgorot: 0 },
    { createdAtMs: 9_000, status: "delivered", listAgorot: 100, discountAgorot: 20, saleAgorot: 80, collectedAgorot: 80, refundAgorot: 0, feeAgorot: 0 },
  ];
  const summary = summarizeOrders(orders, 0, 5_000);
  assert.equal(summary.grossAgorot, 5600);
  assert.equal(summary.discountAgorot, 1120);
  assert.equal(summary.deliveredAgorot, 4480);
  assert.equal(summary.collectedAgorot, 0);
  assert.equal(summary.refundAgorot, 0);
  assert.equal(summary.feeAgorot, 0);
  assert.equal(summary.cancelledCount, 1);
  assert.match(REVENUE_METHOD, /المحصّل/);
  assert.match(REVENUE_METHOD, /الرسوم/);
  assert.equal(totalsAreComplete({ fetchedAll: true, invalid: 0 }), true);
  assert.equal(totalsAreComplete({ fetchedAll: false, invalid: 0 }), false);
  assert.equal(totalsAreComplete({ fetchedAll: true, invalid: 1 }), false);
});

test("malformed orders are rejected instead of being counted as zero sales", () => {
  assert.equal(parseStoredOrder("bad", { status: "new", listAgorot: 0 }), null);
  const order = sampleOrder();
  const parsed = parseStoredOrder("ord", order);
  assert.equal(parsed?.saleAgorot, 2240);
  assert.equal(parsed?.feeAgorot, 0);
  assert.equal(orderMatchesQuery({ id: "ord", phone: "0591234567", name: "ليلى", city: "رام الله" }, "ليلى"), true);
});

test("delivery validation matches the checkout messages", () => {
  const result = deliveryErrors({
    name: "لي",
    phone: "123",
    city: "ر",
    area: "ح",
    address: "قصير",
    email: "nope",
    notes: "",
    map: "ftp://x",
  });
  assert.equal(result.value, undefined);
  assert.equal(result.errors.name, "الاسم الكامل مطلوب.");
  assert.equal(result.errors.phone, "أدخل رقم جوال فلسطيني: 05xxxxxxxx أو +970 أو +972 متبوعاً بالجوال.");
  assert.equal(result.errors.city, "المدينة مطلوبة.");
  assert.equal(result.errors.area, "الحي أو القرية مطلوب.");
  assert.equal(result.errors.address, "اكتب عنواناً تفصيلياً يكفي للتوصيل.");
  assert.equal(result.errors.email, "البريد الإلكتروني غير صالح.");
  assert.equal(result.errors.map, "رابط الخريطة يجب أن يبدأ بـ http أو https.");
  const good = deliveryErrors({
    name: "ليلى أحمد",
    phone: "0591234567",
    city: "رام الله",
    area: "المصيون",
    address: "شارع الإرسال، عمارة ٢",
    email: "",
    notes: "",
    map: "",
  });
  assert.equal(good.value?.phone, "0591234567");
});

test("shekel input becomes integer agorot", () => {
  assert.equal(parseAgorotInput("22.40"), 2240);
  assert.equal(parseAgorotInput("22.4"), 2240);
  assert.equal(parseAgorotInput("0"), 0);
  assert.equal(parseAgorotInput("1.234"), null);
  assert.equal(parseAgorotInput(""), null);
});

test("csv escapes quotes and prefixes a byte order mark", () => {
  const csv = toCsv(["الاسم", "ملاحظة"], [["ليلى", 'قالت "مرحبا"']]);
  assert.equal(csv.charCodeAt(0), 0xfeff);
  assert.match(csv, /"قالت ""مرحبا"""/);
});

test("Hebron dates bound the report window", () => {
  const start = zonedDayStartMs("2026-12-12");
  assert.equal(start === null ? "" : new Date(start).toISOString(), "2026-12-11T22:00:00.000Z");
  const window = reportWindow("2026-12-12", "2026-12-12");
  assert.ok(window);
  assert.equal(window.endMs - window.startMs, 24 * 60 * 60 * 1000);
  const range = defaultReportRange(Date.UTC(2026, 11, 12, 10, 0, 0));
  assert.equal(range.endDate, "2026-12-12");
});

test("the same phone cannot place another order inside two minutes", () => {
  assert.equal(throttleAllows(null, 10_000), true);
  assert.equal(throttleAllows(10_000, 20_000), false);
  assert.equal(throttleAllows(10_000, 10_000 + 120_000), true);
});

test("firestore rules keep customer writes narrow and block client writes to admin data", () => {
  const rules = readFileSync(new URL("../../../firestore.rules", import.meta.url), "utf8");
  assert.match(rules, /affectedKeys\(\)\.hasOnly\(\['lastLoginAt'\]\)/);
  assert.match(rules, /allow delete: if false;/);
  assert.doesNotMatch(rules, /allow list: if true/);
  for (const role of ["super_admin", "order_manager", "inventory_manager", "reports_viewer"] as AdminRole[]) {
    assert.match(rules, new RegExp(role));
  }
  assert.match(rules, /match \/orders\/\{orderId\}/);
  assert.match(rules, /match \/admins\/\{uid\}/);
  assert.match(rules, /match \/inventory\/\{slug\}/);
  assert.match(rules, /match \/activity\/\{eventId\}/);
  assert.match(rules, /match \/savedReports\/\{reportId\}/);
  assert.equal(rules.includes("firebase-admin"), false);
  const clientDenied = ["orders", "admins", "inventory", "activity", "savedReports"];
  for (const name of clientDenied) {
    assert.match(rules, new RegExp(`match /${name}/`));
  }
  assert.match(rules, /allow create, update, delete: if false;/);
});

function sampleOrder(): Record<string, unknown> {
  return {
    createdAt: 1_700_000_000_000,
    status: "new",
    listAgorot: 2800,
    discountAgorot: 560,
    saleAgorot: 2240,
    collectedAgorot: 0,
    refundAgorot: 0,
    feeAgorot: 0,
    customerUid: null,
    inventoryDeducted: true,
    inventoryRestored: false,
    paymentMethod: "cod",
    contact: { name: "ليلى", phone: "0591234567", city: "رام الله", area: "المصيون", address: "شارع الإرسال، عمارة ٢", email: "", notes: "" },
    lines: [{ slug: "sauvage", name: "Sauvage", brand: "dior", size: 20, qty: 1, listAgorot: 2800, discountAgorot: 560, saleAgorot: 2240 }],
  };
}
