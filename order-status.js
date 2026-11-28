/**
 * Shared order fulfillment statuses for admin + customer views.
 * Legacy Firestore value `cod_requested` maps to Pending.
 */

export const ORDER_STATUSES = [
  {
    id: "pending",
    labelAr: "قيد الانتظار",
    labelEn: "Pending",
    aliases: ["cod_requested"],
  },
  {
    id: "confirmed",
    labelAr: "مؤكد",
    labelEn: "Confirmed",
    aliases: [],
  },
  {
    id: "preparing",
    labelAr: "قيد التحضير",
    labelEn: "Preparing",
    aliases: [],
  },
  {
    id: "out_for_delivery",
    labelAr: "خرج للتوصيل",
    labelEn: "Out for Delivery",
    aliases: [],
  },
  {
    id: "delivered",
    labelAr: "تم التسليم",
    labelEn: "Delivered",
    aliases: [],
  },
  {
    id: "cancelled",
    labelAr: "ملغى",
    labelEn: "Cancelled",
    aliases: [],
  },
];

const byId = Object.fromEntries(ORDER_STATUSES.map((s) => [s.id, s]));
const aliasToId = {};
ORDER_STATUSES.forEach((s) => {
  aliasToId[s.id] = s.id;
  s.aliases.forEach((a) => {
    aliasToId[a] = s.id;
  });
});

/** Normalize any stored status string to a canonical id. */
export function normalizeStatus(raw) {
  const key = String(raw || "").trim();
  return aliasToId[key] || "pending";
}

export function statusLabelAr(raw) {
  const id = normalizeStatus(raw);
  return byId[id]?.labelAr || id;
}

export function statusMeta(raw) {
  const id = normalizeStatus(raw);
  return byId[id] || byId.pending;
}

/**
 * Sales metrics: count every order that is not cancelled.
 * Pending COD requests count as pipeline value (money expected at door).
 */
export function countsTowardSales(raw) {
  return normalizeStatus(raw) !== "cancelled";
}

export const SALES_STATUS_NOTE_AR =
  "إحصاءات المبيعات تشمل كل الطلبات ما عدا الملغاة (بما فيها قيد الانتظار والمؤكدة وما بعدها).";
