/* Shared order status workflow for ELORA admin + checkout. */
(function () {
  var ORDER_STATUSES = [
    { id: "new", labelAr: "جديد", aliases: [] },
    { id: "pending_confirmation", labelAr: "بانتظار التأكيد", aliases: ["pending", "cod_requested"] },
    { id: "confirmed", labelAr: "مؤكد", aliases: [] },
    { id: "preparing", labelAr: "قيد التحضير", aliases: [] },
    { id: "ready_for_delivery", labelAr: "جاهز للتوصيل", aliases: [] },
    { id: "shipped", labelAr: "خرج للتوصيل", aliases: ["out_for_delivery"] },
    { id: "delivered", labelAr: "تم التسليم", aliases: [] },
    { id: "cancelled", labelAr: "ملغى", aliases: [] },
    { id: "returned", labelAr: "مرتجع", aliases: [] }
  ];

  var FORWARD = {
    new: ["pending_confirmation", "confirmed", "cancelled"],
    pending_confirmation: ["confirmed", "cancelled"],
    confirmed: ["preparing", "cancelled"],
    preparing: ["ready_for_delivery", "cancelled"],
    ready_for_delivery: ["shipped", "cancelled"],
    shipped: ["delivered", "returned", "cancelled"],
    delivered: ["returned"],
    cancelled: [],
    returned: []
  };

  var aliasToId = {};
  ORDER_STATUSES.forEach(function (s) {
    aliasToId[s.id] = s.id;
    (s.aliases || []).forEach(function (a) { aliasToId[a] = s.id; });
  });

  function normalizeStatus(raw) {
    var key = String(raw || "").trim();
    return aliasToId[key] || "new";
  }

  function statusLabelAr(raw) {
    var id = normalizeStatus(raw);
    var found = ORDER_STATUSES.find(function (s) { return s.id === id; });
    return (found && found.labelAr) || id;
  }

  function allowedNext(raw) {
    return (FORWARD[normalizeStatus(raw)] || []).slice();
  }

  function canTransition(from, to) {
    var a = normalizeStatus(from);
    var b = normalizeStatus(to);
    if (a === b) return false;
    return allowedNext(a).indexOf(b) !== -1;
  }

  /** Pipeline / AOV: every order that is not cancelled or returned. */
  function countsTowardSales(raw) {
    var id = normalizeStatus(raw);
    return id !== "cancelled" && id !== "returned";
  }

  /** Realized revenue: delivered only. */
  function countsTowardRevenue(raw) {
    return normalizeStatus(raw) === "delivered";
  }

  function restoresInventory(raw) {
    var id = normalizeStatus(raw);
    return id === "cancelled" || id === "returned";
  }

  window.AtharOrderStatus = {
    ORDER_STATUSES: ORDER_STATUSES,
    normalizeStatus: normalizeStatus,
    statusLabelAr: statusLabelAr,
    allowedNext: allowedNext,
    canTransition: canTransition,
    countsTowardSales: countsTowardSales,
    countsTowardRevenue: countsTowardRevenue,
    restoresInventory: restoresInventory,
    SALES_NOTE_AR:
      "إيراد المبيعات المحقّق = مجموع total للطلبات المسلّمة فقط. قيمة خط الأنابيب = مجموع total لكل الطلبات ما عدا الملغاة والمرتجعة.",
    LOW_STOCK_DEFAULT: 3
  };
})();
