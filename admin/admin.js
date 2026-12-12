(function () {
  var Status = window.AtharOrderStatus;
  var Services = window.AtharAdminServices;
  var Inventory = window.AtharInventory;
  var currency = (window.PerfumeData && PerfumeData.store && PerfumeData.store.currencyLabel) || "₪";

  var main = document.getElementById("admin-main");
  var viewLogin = document.getElementById("view-login");
  var viewShell = document.getElementById("view-shell");
  var pageTitle = document.getElementById("page-title");
  var pageSubtitle = document.getElementById("page-subtitle");
  var adminUserLabel = document.getElementById("admin-user-label");
  var loginStatus = document.getElementById("login-status");
  var sidebar = document.getElementById("sidebar");
  var backdrop = document.getElementById("sidebar-backdrop");
  var confirmDialog = document.getElementById("confirm-dialog");
  var toastEl = document.getElementById("toast");
  var notifyCount = document.getElementById("notify-count");

  var PAGE_IDS = ["overview", "orders", "products", "inventory", "customers", "reports", "periodic", "activity"];
  var titles = {
    overview: { title: "لوحة المؤشرات", subtitle: "مؤشرات حية من Firestore" },
    orders: { title: "الطلبات", subtitle: "بحث، تصفية، وترتيب حالات التنفيذ" },
    products: { title: "المنتجات", subtitle: "إضافة وتعديل وتفعيل/إيقاف مع الصور" },
    inventory: { title: "المخزون", subtitle: "كميات 20 / 30 / 40 مل وتنبيهات النقص" },
    customers: { title: "العملاء", subtitle: "حسابات المسجّلين وسجل طلباتهم" },
    reports: { title: "التقارير", subtitle: Status ? Status.SALES_NOTE_AR : "" },
    periodic: { title: "التقارير الدورية", subtitle: "توليد يدوي وحفظ السجل — بدون Cloud Functions (Spark)" },
    activity: { title: "النشاط والتنبيهات", subtitle: "سجل إجراءات المشرفين والتنبيهات المهمة" }
  };

  var state = {
    orders: [],
    customers: [],
    products: [],
    inventory: [],
    activity: [],
    notifications: [],
    reports: [],
    selectedOrderId: null,
    selectedCustomerId: null,
    productEditId: null,
    loading: false,
    error: "",
    orderQuery: "",
    orderStatus: "all",
    orderSort: "newest",
    orderPage: 0,
    pageSize: 15,
    customerQuery: "",
    productQuery: "",
    rangePreset: "30d",
    rangeFrom: "",
    rangeTo: "",
    reportPreset: "month"
  };

  var authUser = null;
  var isAdminUser = false;
  var loginBusy = false;
  var rejectMessage = "";
  var toastTimer = 0;

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function money(amount) {
    if (window.PerfumePricing && PerfumePricing.formatMoney) return PerfumePricing.formatMoney(amount, currency);
    return currency + String(Math.round((Number(amount) || 0) * 100) / 100);
  }

  function orderValue(order) {
    return window.PerfumeOrders && PerfumeOrders.orderValue
      ? PerfumeOrders.orderValue(order)
      : ((Number(order.subtotal) || 0) + (Number(order.shipping) || 0));
  }

  function tsMs(value) {
    if (!value) return 0;
    if (value.toMillis) return value.toMillis();
    if (value.seconds) return value.seconds * 1000;
    var n = Date.parse(value);
    return Number.isNaN(n) ? 0 : n;
  }

  function formatDate(value) {
    var ms = tsMs(value);
    if (!ms) return "—";
    try {
      return new Intl.DateTimeFormat("ar", {
        dateStyle: "medium",
        timeStyle: "short",
        timeZone: "Asia/Hebron"
      }).format(new Date(ms));
    } catch (e) {
      return new Date(ms).toLocaleString("ar");
    }
  }

  function formatDay(ms) {
    try {
      return new Intl.DateTimeFormat("ar", { month: "short", day: "numeric", timeZone: "Asia/Hebron" }).format(new Date(ms));
    } catch (e) {
      return new Date(ms).toLocaleDateString("ar");
    }
  }

  function statusBadge(raw) {
    var id = Status.normalizeStatus(raw);
    return '<span class="badge ' + escapeHtml(id) + '">' + escapeHtml(Status.statusLabelAr(raw)) + "</span>";
  }

  function toast(message, isError) {
    toastEl.textContent = message;
    toastEl.className = "toast is-on" + (isError ? " is-error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.className = "toast"; }, 3200);
  }

  function confirmAction(title, body) {
    document.getElementById("confirm-title").textContent = title;
    document.getElementById("confirm-body").textContent = body;
    confirmDialog.showModal();
    return new Promise(function (resolve) {
      function onClose() {
        confirmDialog.removeEventListener("close", onClose);
        resolve(confirmDialog.returnValue === "confirm");
      }
      confirmDialog.addEventListener("close", onClose);
    });
  }

  function parseRoute() {
    var hash = (location.hash || "#/").replace(/^#/, "") || "/";
    var parts = hash.split("/").filter(Boolean);
    if (!parts.length) return { page: "overview", id: null };
    var page = parts[0];
    if (PAGE_IDS.indexOf(page) === -1) return { page: "overview", id: null };
    return { page: page, id: parts[1] || null };
  }

  function setNav(page) {
    document.querySelectorAll("[data-nav]").forEach(function (el) {
      el.classList.toggle("is-active", el.getAttribute("data-nav") === page);
    });
    var meta = titles[page] || titles.overview;
    pageTitle.textContent = meta.title;
    pageSubtitle.textContent = meta.subtitle;
  }

  function closeMobileNav() {
    sidebar.classList.remove("is-open");
    backdrop.hidden = true;
    document.getElementById("menu-toggle").setAttribute("aria-expanded", "false");
  }

  function openMobileNav() {
    sidebar.classList.add("is-open");
    backdrop.hidden = false;
    document.getElementById("menu-toggle").setAttribute("aria-expanded", "true");
  }

  function setLoginMessage(message, opts) {
    opts = opts || {};
    loginStatus.textContent = message || "";
    loginStatus.className = "status" + (opts.error ? " is-error" : opts.ok ? " is-ok" : "");
  }

  function checkAdmin(uid) {
    return firebase.firestore().collection("admins").doc(uid).get().then(function (snap) {
      return snap.exists;
    }).catch(function () { return false; });
  }

  function loadingHtml(label) {
    return '<p class="loading">' + escapeHtml(label || "جارٍ التحميل…") + "</p>";
  }

  function errorHtml(message) {
    return '<p class="error-box">' + escapeHtml(message) + "</p>";
  }

  function emptyHtml(message) {
    return '<p class="empty">' + escapeHtml(message) + "</p>";
  }

  function productName(id) {
    var p = state.products.find(function (x) { return x.id === id; });
    return p ? ((p.brand ? p.brand + " — " : "") + p.name) : id;
  }

  function rangeBounds() {
    var now = Date.now();
    var end = now;
    var start = now - 30 * 86400000;
    if (state.rangePreset === "7d") start = now - 7 * 86400000;
    else if (state.rangePreset === "30d") start = now - 30 * 86400000;
    else if (state.rangePreset === "90d") start = now - 90 * 86400000;
    else if (state.rangePreset === "year") start = now - 365 * 86400000;
    else if (state.rangePreset === "custom") {
      start = state.rangeFrom ? Date.parse(state.rangeFrom) : start;
      end = state.rangeTo ? Date.parse(state.rangeTo) + 86400000 - 1 : end;
    }
    return { start: start, end: end };
  }

  function ordersInRange(orders, start, end) {
    return (orders || []).filter(function (o) {
      var ms = tsMs(o.createdAt);
      return ms >= start && ms <= end;
    });
  }

  function computeMetrics(orders, inventory) {
    var byStatus = {};
    Status.ORDER_STATUSES.forEach(function (s) { byStatus[s.id] = 0; });
    orders.forEach(function (o) {
      var id = Status.normalizeStatus(o.status);
      byStatus[id] = (byStatus[id] || 0) + 1;
    });
    var sales = orders.filter(function (o) { return Status.countsTowardSales(o.status); });
    var delivered = orders.filter(function (o) { return Status.countsTowardRevenue(o.status); });
    var pipeline = sales.reduce(function (s, o) { return s + orderValue(o); }, 0);
    var revenue = delivered.reduce(function (s, o) { return s + orderValue(o); }, 0);
    var aov = sales.length ? pipeline / sales.length : 0;
    var low = Inventory.lowStockList(inventory || []);

    var dayMap = {};
    sales.forEach(function (o) {
      var ms = tsMs(o.createdAt);
      if (!ms) return;
      var day = new Date(ms);
      day.setHours(0, 0, 0, 0);
      var key = day.getTime();
      if (!dayMap[key]) dayMap[key] = { ms: key, count: 0, value: 0 };
      dayMap[key].count += 1;
      dayMap[key].value += orderValue(o);
    });
    var series = Object.keys(dayMap).map(Number).sort(function (a, b) { return a - b; })
      .map(function (k) { return dayMap[k]; }).slice(-14);

    var perfumeMap = {};
    var brandMap = {};
    var sizeMap = { 20: 0, 30: 0, 40: 0 };
    sales.forEach(function (order) {
      (order.items || []).forEach(function (item) {
        var pkey = (item.brand || "") + "|" + (item.name || item.productId);
        if (!perfumeMap[pkey]) perfumeMap[pkey] = { name: item.name, brand: item.brand, qty: 0, revenue: 0 };
        perfumeMap[pkey].qty += Number(item.qty) || 0;
        perfumeMap[pkey].revenue += (Number(item.unitPrice) || 0) * (Number(item.qty) || 0);
        var b = item.brand || "—";
        if (!brandMap[b]) brandMap[b] = { brand: b, qty: 0, revenue: 0 };
        brandMap[b].qty += Number(item.qty) || 0;
        brandMap[b].revenue += (Number(item.unitPrice) || 0) * (Number(item.qty) || 0);
        var ml = Number(item.size);
        if (sizeMap[ml] != null) sizeMap[ml] += Number(item.qty) || 0;
      });
    });

    return {
      byStatus: byStatus,
      allCount: orders.length,
      salesCount: sales.length,
      pipeline: pipeline,
      revenue: revenue,
      aov: aov,
      cancelled: byStatus.cancelled || 0,
      returned: byStatus.returned || 0,
      deliveredCount: byStatus.delivered || 0,
      pendingLike: (byStatus.new || 0) + (byStatus.pending_confirmation || 0),
      lowStock: low,
      series: series,
      bestPerfumes: Object.keys(perfumeMap).map(function (k) { return perfumeMap[k]; })
        .sort(function (a, b) { return b.qty - a.qty; }).slice(0, 10),
      bestBrands: Object.keys(brandMap).map(function (k) { return brandMap[k]; })
        .sort(function (a, b) { return b.revenue - a.revenue; }).slice(0, 8),
      sizeMap: sizeMap
    };
  }

  function customerStats(uid) {
    var list = state.orders.filter(function (o) { return o.customerUid === uid; });
    var paid = list.filter(function (o) { return Status.countsTowardSales(o.status); });
    var last = list.slice().sort(function (a, b) { return tsMs(b.createdAt) - tsMs(a.createdAt); })[0];
    return {
      count: list.length,
      total: paid.reduce(function (s, o) { return s + orderValue(o); }, 0),
      orders: list,
      lastPurchase: last ? last.createdAt : null
    };
  }

  function refreshAll() {
    return Promise.all([
      PerfumeOrders.fetchAllOrders(500),
      firebase.firestore().collection("customers").limit(500).get().then(function (snap) {
        return snap.docs.map(function (d) {
          var data = d.data();
          data.id = d.id;
          return data;
        });
      }).catch(function () { return []; }),
      Services.fetchProducts().catch(function () { return []; }),
      Inventory.fetchAll().catch(function () { return []; }),
      Services.fetchActivity(100).catch(function () { return []; }),
      Services.fetchNotifications(60).catch(function () { return []; }),
      Services.fetchReports(40).catch(function () { return []; })
    ]).then(function (parts) {
      state.orders = parts[0];
      state.customers = parts[1].sort(function (a, b) { return tsMs(b.createdAt) - tsMs(a.createdAt); });
      state.products = parts[2];
      state.inventory = parts[3];
      state.activity = parts[4];
      state.notifications = parts[5];
      state.reports = parts[6];
      updateNotifyBadge();
      maybeRaiseAlerts();
    });
  }

  function updateNotifyBadge() {
    var live = liveAlerts().filter(function (a) { return a.urgent; }).length;
    var unread = state.notifications.filter(function (n) { return !n.read; }).length;
    var n = live + unread;
    notifyCount.hidden = !n;
    notifyCount.textContent = String(n);
  }

  function liveAlerts() {
    var alerts = [];
    state.orders.filter(function (o) { return Status.normalizeStatus(o.status) === "new"; }).slice(0, 12).forEach(function (o) {
      alerts.push({
        urgent: true,
        type: "order",
        title: "طلب جديد",
        body: ((o.contact && o.contact.name) || "عميل") + " — " + money(orderValue(o)),
        href: "#/orders/" + encodeURIComponent(o.id)
      });
    });
    Inventory.lowStockList(state.inventory).slice(0, 12).forEach(function (item) {
      alerts.push({
        urgent: true,
        type: "stock",
        title: "مخزون منخفض",
        body: productName(item.productId) + " — " + item.lows.map(function (l) { return l.size + "مل:" + l.qty; }).join("، "),
        href: "#/inventory"
      });
    });
    state.orders.filter(function (o) {
      return Status.normalizeStatus(o.status) === "cancelled" && (Date.now() - tsMs(o.updatedAt || o.createdAt) < 7 * 86400000);
    }).slice(0, 8).forEach(function (o) {
      alerts.push({
        urgent: false,
        type: "cancel",
        title: "طلب ملغى",
        body: String(o.id).slice(0, 8) + " — " + ((o.contact && o.contact.name) || ""),
        href: "#/orders/" + encodeURIComponent(o.id)
      });
    });
    return alerts;
  }

  function maybeRaiseAlerts() {
    // Derived alerts only — Spark has no push Functions. Persist low-stock notice at most once per session.
    if (window.__atharLowStockNoted) return;
    var lows = Inventory.lowStockList(state.inventory);
    if (!lows.length) return;
    window.__atharLowStockNoted = true;
    Services.pushNotification(
      "low_stock",
      "تنبيه مخزون",
      "يوجد " + lows.length + " منتج بمخزون منخفض.",
      { count: lows.length }
    ).then(function () {
      return Services.fetchNotifications(60);
    }).then(function (list) {
      state.notifications = list;
      updateNotifyBadge();
    }).catch(function () {});
  }

  function barChart(series, valueKey) {
    var max = Math.max.apply(null, series.map(function (s) { return s[valueKey] || 0 }).concat([1]));
    return '<div class="bar-chart">' + series.map(function (s) {
      var pct = Math.round(((s[valueKey] || 0) / max) * 100);
      return '<div class="bar-row"><span>' + escapeHtml(formatDay(s.ms)) + '</span>' +
        '<div class="bar-track"><div class="bar-fill" style="width:' + pct + '%"></div></div>' +
        '<span dir="ltr">' + escapeHtml(valueKey === "value" ? money(s.value) : String(s.count)) + "</span></div>";
    }).join("") + "</div>";
  }

  function renderOverview() {
    var bounds = rangeBounds();
    var scoped = ordersInRange(state.orders, bounds.start, bounds.end);
    var m = computeMetrics(scoped, state.inventory);
    var recent = state.orders.slice(0, 8);
    main.innerHTML =
      '<div class="filters-bar">' +
        '<div class="field"><label>الفترة</label><select id="range-preset">' +
          '<option value="7d"' + (state.rangePreset === "7d" ? " selected" : "") + ">7 أيام</option>" +
          '<option value="30d"' + (state.rangePreset === "30d" ? " selected" : "") + ">30 يوماً</option>" +
          '<option value="90d"' + (state.rangePreset === "90d" ? " selected" : "") + ">90 يوماً</option>" +
          '<option value="year"' + (state.rangePreset === "year" ? " selected" : "") + ">سنة</option>" +
          '<option value="custom"' + (state.rangePreset === "custom" ? " selected" : "") + ">مخصص</option>" +
        "</select></div>" +
        '<div class="field"><label>من</label><input type="date" id="range-from" value="' + escapeHtml(state.rangeFrom) + '"></div>' +
        '<div class="field"><label>إلى</label><input type="date" id="range-to" value="' + escapeHtml(state.rangeTo) + '"></div>' +
      "</div>" +
      '<section class="stats" aria-label="مؤشرات">' +
        '<article class="stat-card"><p class="label">إيراد مسلّم</p><p class="value" dir="ltr">' + escapeHtml(money(m.revenue)) + '</p><p class="note">delivered فقط</p></article>' +
        '<article class="stat-card"><p class="label">قيمة خط الأنابيب</p><p class="value" dir="ltr">' + escapeHtml(money(m.pipeline)) + '</p><p class="note">غير الملغى/المرتجع</p></article>' +
        '<article class="stat-card"><p class="label">الطلبات</p><p class="value">' + m.allCount + '</p><p class="note">متوسط ' + escapeHtml(money(Math.round(m.aov * 100) / 100)) + '</p></article>' +
        '<article class="stat-card"><p class="label">العملاء</p><p class="value">' + state.customers.length + '</p><p class="note">منخفض المخزون: ' + m.lowStock.length + '</p></article>' +
      '</section>' +
      '<section class="stats" aria-label="حالات">' +
        Status.ORDER_STATUSES.map(function (s) {
          return '<article class="stat-card"><p class="label">' + escapeHtml(s.labelAr) + '</p><p class="value">' + (m.byStatus[s.id] || 0) + "</p></article>";
        }).join("") +
      "</section>" +
      '<div class="detail-grid">' +
        '<section class="panel"><div class="panel-head"><h2 class="panel-title">حركة القيمة (14 نقطة)</h2></div>' +
          (m.series.length ? barChart(m.series, "value") : emptyHtml("لا بيانات في الفترة.")) +
        "</section>" +
        '<section class="panel"><div class="panel-head"><h2 class="panel-title">تنبيهات حية</h2><a href="#/activity">الكل</a></div>' +
          (liveAlerts().length
            ? '<div class="alert-list">' + liveAlerts().slice(0, 6).map(function (a) {
                return '<a class="alert-item' + (a.urgent ? " is-unread" : "") + '" href="' + a.href + '"><strong>' +
                  escapeHtml(a.title) + "</strong><div class=\"muted\">" + escapeHtml(a.body) + "</div></a>";
              }).join("") + "</div>"
            : emptyHtml("لا تنبيهات حالياً.")) +
        "</section>" +
      "</div>" +
      '<section class="panel"><div class="panel-head"><h2 class="panel-title">أحدث الطلبات</h2><a href="#/orders">عرض الكل</a></div>' +
        (recent.length
          ? '<div class="table-wrap"><table class="data"><thead><tr><th>الرقم</th><th>العميل</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' +
            recent.map(function (o) {
              return "<tr><td><a href=\"#/orders/" + encodeURIComponent(o.id) + "\" dir=\"ltr\">" + escapeHtml(String(o.id).slice(0, 8)) +
                "</a></td><td>" + escapeHtml((o.contact && o.contact.name) || "—") +
                '</td><td dir="ltr">' + escapeHtml(money(orderValue(o))) +
                "</td><td>" + statusBadge(o.status) +
                "</td><td>" + escapeHtml(formatDate(o.createdAt)) + "</td></tr>";
            }).join("") + "</tbody></table></div>"
          : emptyHtml("لا توجد طلبات بعد.")) +
      "</section>";
  }

  function filteredOrders() {
    var q = state.orderQuery.trim().toLowerCase();
    var list = state.orders.filter(function (order) {
      if (state.orderStatus !== "all" && Status.normalizeStatus(order.status) !== state.orderStatus) return false;
      if (!q) return true;
      var hay = [order.id, order.contact && order.contact.name, order.contact && order.contact.phone,
        order.contact && order.contact.email, order.contact && order.contact.city,
        order.contact && order.contact.governorate].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    list.sort(function (a, b) {
      if (state.orderSort === "oldest") return tsMs(a.createdAt) - tsMs(b.createdAt);
      if (state.orderSort === "total_desc") return orderValue(b) - orderValue(a);
      if (state.orderSort === "total_asc") return orderValue(a) - orderValue(b);
      return tsMs(b.createdAt) - tsMs(a.createdAt);
    });
    return list;
  }

  function renderOrderDetail(order) {
    if (!order) return errorHtml("الطلب غير موجود.");
    var current = Status.normalizeStatus(order.status);
    var next = Status.allowedNext(current);
    var options = next.length
      ? next.map(function (id) {
          var s = Status.ORDER_STATUSES.find(function (x) { return x.id === id; });
          return '<option value="' + id + '">' + escapeHtml(s ? s.labelAr : id) + "</option>";
        }).join("")
      : '<option value="">لا انتقالات متاحة</option>';
    var lines = (order.items || []).map(function (item) {
      return "<tr><td>" + escapeHtml(item.brand || "") + " — " + escapeHtml(item.name || "") +
        "</td><td>" + escapeHtml(item.size) + " مل</td><td>" + escapeHtml(item.qty) +
        '</td><td dir="ltr">' + escapeHtml(money(item.unitPrice)) +
        '</td><td dir="ltr">' + escapeHtml(money((Number(item.unitPrice) || 0) * (Number(item.qty) || 0))) + "</td></tr>";
    }).join("");
    var history = (order.statusHistory || []).slice().reverse().map(function (h) {
      return "<li><strong>" + escapeHtml(Status.statusLabelAr(h.from || "—")) + " ← " +
        escapeHtml(Status.statusLabelAr(h.to)) + "</strong>" +
        '<div class="muted">' + escapeHtml(formatDate(h.at)) +
        (h.by ? " · <span dir=\"ltr\">" + escapeHtml(String(h.by).slice(0, 8)) + "</span>" : "") +
        (h.note ? " · " + escapeHtml(h.note) : "") + "</div></li>";
    }).join("");
    var c = order.contact || {};
    return '<p><a class="muted" href="#/orders">← العودة</a></p>' +
      '<div class="detail-grid">' +
        '<section class="panel"><div class="panel-head"><h2 class="panel-title">تفاصيل الطلب</h2>' + statusBadge(order.status) + "</div>" +
          '<dl class="kv">' +
            "<div><dt>الرقم</dt><dd dir=\"ltr\">" + escapeHtml(order.id) + "</dd></div>" +
            "<div><dt>التاريخ</dt><dd>" + escapeHtml(formatDate(order.createdAt)) + "</dd></div>" +
            "<div><dt>الاسم</dt><dd>" + escapeHtml(c.name || "—") + "</dd></div>" +
            "<div><dt>الهاتف</dt><dd dir=\"ltr\">" + escapeHtml(c.phone || "—") + "</dd></div>" +
            "<div><dt>البريد</dt><dd dir=\"ltr\">" + escapeHtml(c.email || "—") + "</dd></div>" +
            "<div><dt>المحافظة</dt><dd>" + escapeHtml(c.governorate || "—") + "</dd></div>" +
            "<div><dt>المدينة</dt><dd>" + escapeHtml(c.city || "—") + "</dd></div>" +
            "<div><dt>العنوان</dt><dd>" + escapeHtml(c.address || "—") + "</dd></div>" +
            "<div><dt>المبنى</dt><dd>" + escapeHtml(c.building || "—") + "</dd></div>" +
            "<div><dt>ملاحظات</dt><dd>" + escapeHtml(c.notes || "—") + "</dd></div>" +
            "<div><dt>الدفع</dt><dd>" + escapeHtml((order.paymentMethod || "cod") + " / " + (order.paymentStatus || "unpaid")) + "</dd></div>" +
            "<div><dt>المخزون</dt><dd>" + (order.stockReserved ? (order.stockRestored ? "محجوز ثم مُستعاد" : "محجوز") : "غير محجوز") + "</dd></div>" +
          "</dl>" +
          '<p><strong>فرعي:</strong> <span dir="ltr">' + escapeHtml(money(order.subtotal)) +
          '</span> · <strong>شحن:</strong> <span dir="ltr">' + escapeHtml(money(order.shipping || 0)) +
          '</span> · <strong>الإجمالي:</strong> <span dir="ltr">' + escapeHtml(money(orderValue(order))) + "</span></p>" +
        "</section>" +
        '<section class="panel"><div class="panel-head"><h2 class="panel-title">تحديث الحالة</h2></div>' +
          '<div class="field"><label>الحالة الحالية</label><div>' + statusBadge(order.status) + "</div></div>" +
          '<div class="field"><label for="order-status">الانتقال إلى</label><select id="order-status">' + options + "</select></div>" +
          '<div class="field"><label for="status-note">ملاحظة (اختياري)</label><input id="status-note" maxlength="200"></div>' +
          '<button type="button" class="btn btn-primary" data-save-status="' + escapeHtml(order.id) + '"' +
            (next.length ? "" : " disabled") + ">حفظ الحالة</button>" +
          '<p class="muted" style="margin-top:.75rem">لا تتغير مبالغ الطلب أو بيانات العميل عند تحديث الحالة. الاستعادة من المخزون تتم مرة واحدة عند الإلغاء/الإرجاع.</p>' +
        "</section>" +
      "</div>" +
      '<section class="panel"><div class="panel-head"><h2 class="panel-title">الأصناف</h2></div>' +
        '<div class="table-wrap"><table class="data"><thead><tr><th>المنتج</th><th>الحجم</th><th>الكمية</th><th>سعر</th><th>مجموع</th></tr></thead><tbody>' +
        (lines || "<tr><td colspan=\"5\">لا أصناف</td></tr>") + "</tbody></table></div></section>" +
      '<section class="panel"><div class="panel-head"><h2 class="panel-title">سجل الحالات</h2></div>' +
        (history ? '<ul class="timeline">' + history + "</ul>" : emptyHtml("لا سجل بعد.")) +
      "</section>";
  }

  function renderOrders() {
    if (state.selectedOrderId) {
      var order = state.orders.find(function (o) { return o.id === state.selectedOrderId; });
      main.innerHTML = renderOrderDetail(order);
      return;
    }
    var all = filteredOrders();
    var pages = Math.max(1, Math.ceil(all.length / state.pageSize));
    if (state.orderPage >= pages) state.orderPage = pages - 1;
    var slice = all.slice(state.orderPage * state.pageSize, (state.orderPage + 1) * state.pageSize);
    var statusOptions = '<option value="all">كل الحالات</option>' +
      Status.ORDER_STATUSES.map(function (s) {
        return '<option value="' + s.id + '"' + (state.orderStatus === s.id ? " selected" : "") + ">" +
          escapeHtml(s.labelAr) + "</option>";
      }).join("");
    main.innerHTML =
      '<div class="toolbar">' +
        '<input type="search" id="order-query" placeholder="بحث بالاسم أو الهاتف أو الرقم" value="' + escapeHtml(state.orderQuery) + '">' +
        '<select id="order-status-filter">' + statusOptions + "</select>" +
        '<select id="order-sort">' +
          '<option value="newest"' + (state.orderSort === "newest" ? " selected" : "") + ">الأحدث</option>" +
          '<option value="oldest"' + (state.orderSort === "oldest" ? " selected" : "") + ">الأقدم</option>" +
          '<option value="total_desc"' + (state.orderSort === "total_desc" ? " selected" : "") + ">الأعلى قيمة</option>" +
          '<option value="total_asc"' + (state.orderSort === "total_asc" ? " selected" : "") + ">الأقل قيمة</option>" +
        "</select>" +
      "</div>" +
      '<section class="panel">' +
        (slice.length
          ? '<div class="table-wrap"><table class="data"><thead><tr><th>الرقم</th><th>العميل</th><th>المحافظة</th><th>الإجمالي</th><th>الدفع</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' +
            slice.map(function (o) {
              return "<tr><td><a href=\"#/orders/" + encodeURIComponent(o.id) + "\" dir=\"ltr\">" + escapeHtml(String(o.id).slice(0, 8)) +
                "</a></td><td>" + escapeHtml((o.contact && o.contact.name) || "—") +
                "</td><td>" + escapeHtml((o.contact && o.contact.governorate) || "—") +
                '</td><td dir="ltr">' + escapeHtml(money(orderValue(o))) +
                "</td><td>" + escapeHtml(o.paymentMethod || "cod") +
                "</td><td>" + statusBadge(o.status) +
                "</td><td>" + escapeHtml(formatDate(o.createdAt)) + "</td></tr>";
            }).join("") + "</tbody></table></div>" +
            '<div class="pager"><button type="button" class="btn btn-ghost" data-page-prev' + (state.orderPage <= 0 ? " disabled" : "") +
            ">السابق</button><span>" + (state.orderPage + 1) + " / " + pages + " · " + all.length +
            ' طلب</span><button type="button" class="btn btn-ghost" data-page-next' + (state.orderPage >= pages - 1 ? " disabled" : "") +
            ">التالي</button></div>"
          : emptyHtml("لا توجد طلبات مطابقة.")) +
      "</section>";
  }

  function productForm(product) {
    product = product || {
      id: "", name: "", brandId: "", brand: "", description: "", image: "", imageAlt: "",
      featured: false, active: true, liquid: "#C98991",
      variants: [
        { size: 20, price: 0, stock: 0, inStock: true },
        { size: 30, price: 0, stock: 0, inStock: true },
        { size: 40, price: 0, stock: 0, inStock: true }
      ]
    };
    var vmap = {};
    (product.variants || []).forEach(function (v) { vmap[String(v.size)] = v; });
    return '<section class="panel"><div class="panel-head"><h2 class="panel-title">' +
      (product.id && state.products.some(function (p) { return p.id === product.id; }) ? "تعديل منتج" : "منتج جديد") +
      '</h2><button type="button" class="btn btn-ghost" data-close-product>إغلاق</button></div>' +
      '<form id="product-form" class="form-grid">' +
        '<div class="field"><label>المعرّف</label><input name="id" dir="ltr" required value="' + escapeHtml(product.id) + '"' +
          (state.productEditId ? " readonly" : "") + "></div>" +
        '<div class="field"><label>الاسم</label><input name="name" required value="' + escapeHtml(product.name) + '"></div>' +
        '<div class="field"><label>Brand ID</label><input name="brandId" dir="ltr" value="' + escapeHtml(product.brandId || "") + '"></div>' +
        '<div class="field"><label>البراند</label><input name="brand" value="' + escapeHtml(product.brand || "") + '"></div>' +
        '<div class="field full"><label>الوصف</label><textarea name="description" rows="3">' + escapeHtml(product.description || "") + "</textarea></div>" +
        '<div class="field full"><label>رابط الصورة</label><input name="image" dir="ltr" value="' + escapeHtml(product.image || "") + '"></div>' +
        '<div class="field full"><label>رفع صورة</label><input type="file" id="product-image-file" accept="image/*"></div>' +
        '<div class="field"><label>نص بديل</label><input name="imageAlt" value="' + escapeHtml(product.imageAlt || "") + '"></div>' +
        '<div class="field"><label>لون السائل</label><input name="liquid" dir="ltr" value="' + escapeHtml(product.liquid || "") + '"></div>' +
        [20, 30, 40].map(function (sz) {
          var v = vmap[String(sz)] || { price: 0, stock: 0 };
          return '<div class="field"><label>سعر ' + sz + ' مل</label><input name="price_' + sz + '" type="number" min="0" step="0.01" value="' +
            escapeHtml(v.price) + '"></div>' +
            '<div class="field"><label>مخزون ' + sz + ' مل</label><input name="stock_' + sz + '" type="number" min="0" step="1" value="' +
            escapeHtml(v.stock != null ? v.stock : 0) + '"></div>';
        }).join("") +
        '<div class="field"><label><input type="checkbox" name="featured"' + (product.featured ? " checked" : "") + "> مميز</label></div>" +
        '<div class="field"><label><input type="checkbox" name="active"' + (product.active !== false ? " checked" : "") + "> نشط</label></div>" +
        '<div class="full"><button type="submit" class="btn btn-primary">حفظ المنتج</button></div>' +
      "</form></section>";
  }

  function renderProducts() {
    var q = state.productQuery.trim().toLowerCase();
    var list = state.products.filter(function (p) {
      if (!q) return true;
      return [p.id, p.name, p.brand, p.brandId].join(" ").toLowerCase().indexOf(q) !== -1;
    });
    main.innerHTML =
      '<div class="toolbar">' +
        '<input type="search" id="product-query" placeholder="بحث" value="' + escapeHtml(state.productQuery) + '">' +
        '<button type="button" class="btn btn-primary" data-new-product>منتج جديد</button>' +
        '<button type="button" class="btn btn-ghost" data-seed-products>مزامنة الكتالوج + المخزون</button>' +
      "</div>" +
      '<p class="muted">واجهة المتجر ما زالت تقرأ من <code>js/data.js</code>. المنتجات هنا في Firestore للعمليات والمخزون والتقارير.</p>' +
      (state.productEditId !== null ? productForm(
        state.productEditId === ""
          ? null
          : state.products.find(function (p) { return p.id === state.productEditId; }) || { id: state.productEditId }
      ) : "") +
      (list.length
        ? '<div class="product-grid">' + list.map(function (p) {
            var img = p.image || "";
            var src = img.indexOf("http") === 0 ? img : ("../" + String(img).replace(/\?.*$/, ""));
            return '<article class="product-card">' +
              (img ? '<img src="' + escapeHtml(src) + '" alt="">' : '<div style="aspect-ratio:1;background:var(--blush)"></div>') +
              '<div class="body"><h3 lang="en" dir="ltr">' + escapeHtml(p.name) + "</h3>" +
              '<p class="product-meta">' + escapeHtml(p.brand || p.brandId || "") +
              (p.active === false ? " · متوقف" : " · نشط") +
              (p.featured ? " · مميز" : "") + "</p>" +
              '<div class="toolbar" style="margin:0.6rem 0 0">' +
                '<button type="button" class="btn btn-ghost" data-edit-product="' + escapeHtml(p.id) + '">تعديل</button>' +
                '<button type="button" class="btn btn-danger" data-deactivate-product="' + escapeHtml(p.id) + '">إيقاف</button>' +
              "</div></div></article>";
          }).join("") + "</div>"
        : emptyHtml("لا منتجات في Firestore بعد. استخدمي المزامنة أو أضيفي منتجاً."));
  }

  function renderInventory() {
    var rows = state.inventory.map(function (entry) {
      var stock = Inventory.stockMap(entry);
      var thr = entry.lowStockThreshold != null ? entry.lowStockThreshold : 3;
      return "<tr>" +
        "<td>" + escapeHtml(productName(entry.productId || entry.id)) + "</td>" +
        [20, 30, 40].map(function (sz) {
          var qty = stock[String(sz)];
          var low = qty <= thr;
          return '<td class="' + (low ? "stock-low" : "") + '" dir="ltr">' + qty + "</td>";
        }).join("") +
        '<td dir="ltr">' + thr + "</td>" +
        '<td><button type="button" class="btn btn-ghost" data-edit-stock="' + escapeHtml(entry.productId || entry.id) + '">تعديل</button></td>' +
      "</tr>";
    }).join("");
    main.innerHTML =
      '<p class="muted">المعرّف = <code>inventory/{productId}</code>. الخصم يتم عند إنشاء الطلب إن وُجد مخزون؛ الاستعادة مرة واحدة عند الإلغاء/الإرجاع.</p>' +
      '<section class="panel">' +
        (rows
          ? '<div class="table-wrap"><table class="data"><thead><tr><th>المنتج</th><th>20</th><th>30</th><th>40</th><th>حد التنبيه</th><th></th></tr></thead><tbody>' +
            rows + "</tbody></table></div>"
          : emptyHtml("لا سجلات مخزون. زامني الكتالوج من صفحة المنتجات أولاً.")) +
      "</section>";
  }

  function renderCustomers() {
    if (state.selectedCustomerId) {
      var customer = state.customers.find(function (c) {
        return c.id === state.selectedCustomerId || c.uid === state.selectedCustomerId;
      });
      if (!customer) {
        main.innerHTML = errorHtml("العميل غير موجود.");
        return;
      }
      var stats = customerStats(customer.uid || customer.id);
      main.innerHTML =
        '<p><a class="muted" href="#/customers">← العودة</a></p>' +
        '<section class="panel"><div class="panel-head"><h2 class="panel-title">' + escapeHtml(customer.displayName || "بدون اسم") + "</h2></div>" +
          '<dl class="kv">' +
            "<div><dt>المعرّف</dt><dd dir=\"ltr\">" + escapeHtml(customer.uid || customer.id) + "</dd></div>" +
            "<div><dt>البريد</dt><dd dir=\"ltr\">" + escapeHtml(customer.email || "—") + "</dd></div>" +
            "<div><dt>الدخول</dt><dd dir=\"ltr\">" + escapeHtml(customer.provider || "—") + "</dd></div>" +
            "<div><dt>الطلبات</dt><dd>" + stats.count + "</dd></div>" +
            "<div><dt>الإنفاق</dt><dd dir=\"ltr\">" + escapeHtml(money(stats.total)) + "</dd></div>" +
            "<div><dt>آخر شراء</dt><dd>" + escapeHtml(formatDate(stats.lastPurchase)) + "</dd></div>" +
          "</dl></section>" +
        '<section class="panel"><div class="panel-head"><h2 class="panel-title">سجل الطلبات</h2></div>' +
          (stats.orders.length
            ? '<div class="table-wrap"><table class="data"><thead><tr><th>الرقم</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' +
              stats.orders.map(function (o) {
                return "<tr><td><a href=\"#/orders/" + encodeURIComponent(o.id) + "\" dir=\"ltr\">" + escapeHtml(String(o.id).slice(0, 8)) +
                  '</a></td><td dir="ltr">' + escapeHtml(money(orderValue(o))) +
                  "</td><td>" + statusBadge(o.status) +
                  "</td><td>" + escapeHtml(formatDate(o.createdAt)) + "</td></tr>";
              }).join("") + "</tbody></table></div>"
            : emptyHtml("لا طلبات مرتبطة.")) +
        "</section>";
      return;
    }
    var q = state.customerQuery.trim().toLowerCase();
    var list = state.customers.filter(function (c) {
      if (!q) return true;
      return [c.displayName, c.email, c.uid, c.id].join(" ").toLowerCase().indexOf(q) !== -1;
    });
    main.innerHTML =
      '<div class="toolbar"><input type="search" id="customer-query" placeholder="بحث" value="' + escapeHtml(state.customerQuery) + '"></div>' +
      '<section class="panel">' +
        (list.length
          ? '<div class="table-wrap"><table class="data"><thead><tr><th>الاسم</th><th>البريد</th><th>الطلبات</th><th>الإنفاق</th><th>آخر شراء</th></tr></thead><tbody>' +
            list.map(function (c) {
              var stats = customerStats(c.uid || c.id);
              return "<tr><td><a href=\"#/customers/" + encodeURIComponent(c.uid || c.id) + "\">" + escapeHtml(c.displayName || "—") +
                '</a></td><td dir="ltr">' + escapeHtml(c.email || "—") +
                "</td><td>" + stats.count +
                '</td><td dir="ltr">' + escapeHtml(money(stats.total)) +
                "</td><td>" + escapeHtml(formatDate(stats.lastPurchase)) + "</td></tr>";
            }).join("") + "</tbody></table></div>"
          : emptyHtml("لا عملاء مسجّلون بعد.")) +
      "</section>";
  }

  function reportMetricsHtml(m) {
    return '<section class="stats">' +
      '<article class="stat-card"><p class="label">إيراد مسلّم</p><p class="value" dir="ltr">' + escapeHtml(money(m.revenue)) + "</p></article>" +
      '<article class="stat-card"><p class="label">خط الأنابيب</p><p class="value" dir="ltr">' + escapeHtml(money(m.pipeline)) + "</p></article>" +
      '<article class="stat-card"><p class="label">الطلبات المحسوبة</p><p class="value">' + m.salesCount + "</p></article>" +
      '<article class="stat-card"><p class="label">AOV</p><p class="value" dir="ltr">' + escapeHtml(money(Math.round(m.aov * 100) / 100)) + "</p></article>" +
      '<article class="stat-card"><p class="label">مسلّم</p><p class="value">' + m.deliveredCount + "</p></article>" +
      '<article class="stat-card"><p class="label">ملغى</p><p class="value">' + m.cancelled + "</p></article>" +
    "</section>";
  }

  function csvEscape(v) {
    var s = String(v == null ? "" : v);
    if (/[",\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportReportsCsv(m, scoped) {
    var lines = [
      ["metric", "value"].map(csvEscape).join(","),
      ["revenue_delivered", m.revenue].map(csvEscape).join(","),
      ["pipeline_value", m.pipeline].map(csvEscape).join(","),
      ["sales_orders", m.salesCount].map(csvEscape).join(","),
      ["aov", Math.round(m.aov * 100) / 100].map(csvEscape).join(","),
      ["delivered", m.deliveredCount].map(csvEscape).join(","),
      ["cancelled", m.cancelled].map(csvEscape).join(","),
      "",
      ["orderId", "customer", "status", "total", "createdAt"].map(csvEscape).join(",")
    ];
    scoped.forEach(function (o) {
      lines.push([o.id, (o.contact && o.contact.name) || "", Status.normalizeStatus(o.status), orderValue(o), formatDate(o.createdAt)].map(csvEscape).join(","));
    });
    var blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    a.download = "elora-report.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  function renderReports() {
    var bounds = rangeBounds();
    var scoped = ordersInRange(state.orders, bounds.start, bounds.end);
    var m = computeMetrics(scoped, state.inventory);
    main.innerHTML =
      '<div class="filters-bar">' +
        '<div class="field"><label>الفترة</label><select id="range-preset">' +
          '<option value="7d"' + (state.rangePreset === "7d" ? " selected" : "") + ">أسبوعي تقريباً (7)</option>" +
          '<option value="30d"' + (state.rangePreset === "30d" ? " selected" : "") + ">شهري تقريباً (30)</option>" +
          '<option value="90d"' + (state.rangePreset === "90d" ? " selected" : "") + ">ربع سنوي</option>" +
          '<option value="year"' + (state.rangePreset === "year" ? " selected" : "") + ">سنوي</option>" +
          '<option value="custom"' + (state.rangePreset === "custom" ? " selected" : "") + ">مخصص</option>" +
        "</select></div>" +
        '<div class="field"><label>من</label><input type="date" id="range-from" value="' + escapeHtml(state.rangeFrom) + '"></div>' +
        '<div class="field"><label>إلى</label><input type="date" id="range-to" value="' + escapeHtml(state.rangeTo) + '"></div>' +
        '<button type="button" class="btn btn-ghost" data-export-csv>تصدير CSV</button>' +
        '<button type="button" class="btn btn-ghost" data-print-report>طباعة</button>' +
      "</div>" +
      '<p class="print-only"><strong>تقرير ELORA</strong> — ' + escapeHtml(formatDate(Date.now())) + "</p>" +
      reportMetricsHtml(m) +
      '<div class="detail-grid">' +
        '<section class="panel"><div class="panel-head"><h2 class="panel-title">الأكثر مبيعاً</h2></div>' +
          (m.bestPerfumes.length
            ? '<div class="table-wrap"><table class="data"><thead><tr><th>العطر</th><th>الكمية</th><th>الإيراد</th></tr></thead><tbody>' +
              m.bestPerfumes.map(function (p) {
                return "<tr><td>" + escapeHtml((p.brand || "") + " — " + (p.name || "")) + "</td><td>" + p.qty +
                  '</td><td dir="ltr">' + escapeHtml(money(p.revenue)) + "</td></tr>";
              }).join("") + "</tbody></table></div>"
            : emptyHtml("لا بيانات.")) +
        "</section>" +
        '<section class="panel"><div class="panel-head"><h2 class="panel-title">البراندات والأحجام</h2></div>' +
          '<dl class="kv">' +
            "<div><dt>20 مل</dt><dd>" + m.sizeMap[20] + "</dd></div>" +
            "<div><dt>30 مل</dt><dd>" + m.sizeMap[30] + "</dd></div>" +
            "<div><dt>40 مل</dt><dd>" + m.sizeMap[40] + "</dd></div>" +
          "</dl>" +
          (m.bestBrands.length
            ? '<div class="table-wrap" style="margin-top:0.8rem"><table class="data"><thead><tr><th>براند</th><th>كمية</th><th>إيراد</th></tr></thead><tbody>' +
              m.bestBrands.map(function (b) {
                return "<tr><td>" + escapeHtml(b.brand) + "</td><td>" + b.qty +
                  '</td><td dir="ltr">' + escapeHtml(money(b.revenue)) + "</td></tr>";
              }).join("") + "</tbody></table></div>"
            : "") +
          '<p class="muted" style="margin-top:0.8rem">أداء المخزون: ' + m.lowStock.length + " منتج تحت حد التنبيه.</p>" +
        "</section>" +
      "</div>";
  }

  function periodBounds(preset) {
    var now = new Date();
    var end = now.getTime();
    var start;
    if (preset === "day") {
      var d = new Date(now); d.setHours(0, 0, 0, 0); start = d.getTime();
    } else if (preset === "week") start = end - 7 * 86400000;
    else if (preset === "month") start = end - 30 * 86400000;
    else start = end - 365 * 86400000;
    var prevEnd = start - 1;
    var prevStart = start - (end - start);
    return { start: start, end: end, prevStart: prevStart, prevEnd: prevEnd };
  }

  function renderPeriodic() {
    var bounds = periodBounds(state.reportPreset);
    var current = computeMetrics(ordersInRange(state.orders, bounds.start, bounds.end), state.inventory);
    var prev = computeMetrics(ordersInRange(state.orders, bounds.prevStart, bounds.prevEnd), state.inventory);
    var delta = function (a, b) {
      if (!b) return a ? "جديد" : "—";
      var pct = ((a - b) / b) * 100;
      return (pct >= 0 ? "+" : "") + (Math.round(pct * 10) / 10) + "%";
    };
    main.innerHTML =
      '<div class="toolbar">' +
        '<select id="report-preset">' +
          '<option value="day"' + (state.reportPreset === "day" ? " selected" : "") + ">يومي</option>" +
          '<option value="week"' + (state.reportPreset === "week" ? " selected" : "") + ">أسبوعي</option>" +
          '<option value="month"' + (state.reportPreset === "month" ? " selected" : "") + ">شهري</option>" +
          '<option value="year"' + (state.reportPreset === "year" ? " selected" : "") + ">سنوي</option>" +
        "</select>" +
        '<button type="button" class="btn btn-primary" data-generate-report>توليد وحفظ التقرير</button>' +
      "</div>" +
      '<p class="muted">الجدولة التلقائية تحتاج Cloud Functions (Blaze). على Spark التوليد يدوي فقط، والبنية جاهزة للحفظ في <code>reports</code>.</p>' +
      reportMetricsHtml(current) +
      '<section class="panel"><div class="panel-head"><h2 class="panel-title">مقارنة بالفترة السابقة</h2></div>' +
        '<dl class="kv">' +
          "<div><dt>الإيراد</dt><dd dir=\"ltr\">" + escapeHtml(money(current.revenue)) + " (" + escapeHtml(delta(current.revenue, prev.revenue)) + ")</dd></div>" +
          "<div><dt>الطلبات</dt><dd>" + current.salesCount + " (" + escapeHtml(delta(current.salesCount, prev.salesCount)) + ")</dd></div>" +
          "<div><dt>AOV</dt><dd dir=\"ltr\">" + escapeHtml(money(Math.round(current.aov * 100) / 100)) + " (" + escapeHtml(delta(current.aov, prev.aov)) + ")</dd></div>" +
        "</dl>" +
        (current.bestPerfumes[0]
          ? '<p>الأكثر مبيعاً: <strong>' + escapeHtml((current.bestPerfumes[0].brand || "") + " — " + (current.bestPerfumes[0].name || "")) + "</strong></p>"
          : "") +
      "</section>" +
      '<section class="panel"><div class="panel-head"><h2 class="panel-title">سجل التقارير المحفوظة</h2></div>' +
        (state.reports.length
          ? '<div class="table-wrap"><table class="data"><thead><tr><th>الفترة</th><th>التوليد</th><th>إيراد</th><th>طلبات</th><th>الأفضل</th></tr></thead><tbody>' +
            state.reports.map(function (r) {
              var metrics = r.metrics || {};
              return "<tr><td>" + escapeHtml(r.period || "—") +
                "</td><td>" + escapeHtml(formatDate(r.generatedAt)) +
                '</td><td dir="ltr">' + escapeHtml(money(metrics.revenue || 0)) +
                "</td><td>" + escapeHtml(metrics.salesCount || 0) +
                "</td><td>" + escapeHtml((metrics.topPerfume && metrics.topPerfume.name) || "—") + "</td></tr>";
            }).join("") + "</tbody></table></div>"
          : emptyHtml("لا تقارير محفوظة بعد.")) +
      "</section>";
  }

  function renderActivity() {
    var alerts = liveAlerts();
    main.innerHTML =
      '<div class="detail-grid">' +
        '<section class="panel"><div class="panel-head"><h2 class="panel-title">تنبيهات</h2></div>' +
          (alerts.length || state.notifications.length
            ? '<div class="alert-list">' +
              alerts.map(function (a) {
                return '<a class="alert-item' + (a.urgent ? " is-unread" : "") + '" href="' + a.href + '"><strong>' +
                  escapeHtml(a.title) + '</strong><div class="muted">' + escapeHtml(a.body) + "</div></a>";
              }).join("") +
              state.notifications.map(function (n) {
                return '<div class="alert-item' + (n.read ? "" : " is-unread") + '" data-read-note="' + escapeHtml(n.id) + '"><strong>' +
                  escapeHtml(n.title || n.type) + '</strong><div class="muted">' + escapeHtml(n.body || "") +
                  " · " + escapeHtml(formatDate(n.createdAt)) + "</div></div>";
              }).join("") +
              "</div>"
            : emptyHtml("لا تنبيهات.")) +
        "</section>" +
        '<section class="panel"><div class="panel-head"><h2 class="panel-title">سجل النشاط</h2></div>' +
          (state.activity.length
            ? '<ul class="timeline">' + state.activity.map(function (a) {
                return "<li><strong>" + escapeHtml(a.action) + "</strong>" +
                  '<div class="muted">' + escapeHtml(formatDate(a.createdAt)) +
                  (a.adminEmail ? " · <span dir=\"ltr\">" + escapeHtml(a.adminEmail) + "</span>" : "") +
                  "</div></li>";
              }).join("") + "</ul>"
            : emptyHtml("لا نشاط بعد.")) +
        "</section>" +
      "</div>";
  }

  function renderPage(page) {
    if (page === "orders") renderOrders();
    else if (page === "products") renderProducts();
    else if (page === "inventory") renderInventory();
    else if (page === "customers") renderCustomers();
    else if (page === "reports") renderReports();
    else if (page === "periodic") renderPeriodic();
    else if (page === "activity") renderActivity();
    else renderOverview();
  }

  function render() {
    if (!authUser || !isAdminUser) {
      viewLogin.hidden = false;
      viewShell.hidden = true;
      return;
    }
    viewLogin.hidden = true;
    viewShell.hidden = false;
    adminUserLabel.textContent = authUser.email || authUser.uid;
    var route = parseRoute();
    state.selectedOrderId = route.page === "orders" ? route.id : null;
    state.selectedCustomerId = route.page === "customers" ? route.id : null;
    setNav(route.page);
    state.loading = true;
    state.error = "";
    main.innerHTML = loadingHtml();
    refreshAll().then(function () {
      state.loading = false;
      renderPage(route.page);
    }).catch(function (err) {
      state.loading = false;
      var code = err && err.code;
      state.error = code === "permission-denied"
        ? "رفضت صلاحيات Firestore. انشري القواعد وتأكدي من مستند admins/{uid}."
        : "تعذّر تحميل بيانات البوابة.";
      main.innerHTML = errorHtml(state.error);
    });
  }

  function readProductForm(form) {
    var id = form.id.value.trim();
    var variants = [20, 30, 40].map(function (sz) {
      var price = Number(form["price_" + sz].value) || 0;
      var stock = Math.max(0, Math.floor(Number(form["stock_" + sz].value) || 0));
      return {
        id: id + "-" + sz,
        size: sz,
        price: price,
        stock: stock,
        inStock: stock > 0,
        sku: id + "-" + sz + "ml"
      };
    });
    return {
      id: id,
      name: form.name.value.trim(),
      brandId: form.brandId.value.trim(),
      brand: form.brand.value.trim(),
      aliases: [],
      description: form.description.value.trim(),
      image: form.image.value.trim(),
      imageAlt: form.imageAlt.value.trim(),
      featured: !!form.featured.checked,
      liquid: form.liquid.value.trim() || "#C98991",
      variants: variants,
      active: !!form.active.checked,
      source: "admin"
    };
  }

  function bind() {
    document.getElementById("admin-login-form").addEventListener("submit", function (event) {
      event.preventDefault();
      if (loginBusy) return;
      loginBusy = true;
      setLoginMessage("جارٍ التحقق…");
      AtheerAuth.login(
        document.getElementById("admin-email").value.trim(),
        document.getElementById("admin-password").value
      ).catch(function (error) {
        setLoginMessage(AtheerAuth.message(error), { error: true });
        loginBusy = false;
      });
    });

    document.getElementById("admin-sign-out").addEventListener("click", function () {
      AtheerAuth.logout();
    });
    document.getElementById("menu-toggle").addEventListener("click", function () {
      if (sidebar.classList.contains("is-open")) closeMobileNav();
      else openMobileNav();
    });
    backdrop.addEventListener("click", closeMobileNav);
    document.getElementById("notify-bell").addEventListener("click", function () {
      location.hash = "#/activity";
    });
    window.addEventListener("hashchange", function () {
      closeMobileNav();
      if (authUser && isAdminUser) render();
    });

    main.addEventListener("input", function (event) {
      var t = event.target;
      if (t.id === "order-query") { state.orderQuery = t.value; state.orderPage = 0; renderOrders(); }
      else if (t.id === "customer-query") { state.customerQuery = t.value; renderCustomers(); }
      else if (t.id === "product-query") { state.productQuery = t.value; renderProducts(); }
      else if (t.id === "range-from") { state.rangeFrom = t.value; state.rangePreset = "custom"; }
      else if (t.id === "range-to") { state.rangeTo = t.value; state.rangePreset = "custom"; }
    });

    main.addEventListener("change", function (event) {
      var t = event.target;
      if (t.id === "order-status-filter") { state.orderStatus = t.value; state.orderPage = 0; renderOrders(); }
      else if (t.id === "order-sort") { state.orderSort = t.value; renderOrders(); }
      else if (t.id === "range-preset") {
        state.rangePreset = t.value;
        var page = parseRoute().page;
        if (page === "reports") renderReports();
        else renderOverview();
      } else if (t.id === "report-preset") {
        state.reportPreset = t.value;
        renderPeriodic();
      } else if (t.id === "range-from" || t.id === "range-to") {
        var page2 = parseRoute().page;
        if (page2 === "reports") renderReports();
        else renderOverview();
      }
    });

    main.addEventListener("click", function (event) {
      var t = event.target.closest("[data-save-status],[data-page-prev],[data-page-next],[data-new-product],[data-close-product],[data-edit-product],[data-deactivate-product],[data-seed-products],[data-edit-stock],[data-export-csv],[data-print-report],[data-generate-report],[data-read-note]");
      if (!t) return;

      if (t.hasAttribute("data-page-prev")) {
        state.orderPage = Math.max(0, state.orderPage - 1);
        renderOrders();
        return;
      }
      if (t.hasAttribute("data-page-next")) {
        state.orderPage += 1;
        renderOrders();
        return;
      }
      if (t.hasAttribute("data-new-product")) {
        state.productEditId = "";
        renderProducts();
        return;
      }
      if (t.hasAttribute("data-close-product")) {
        state.productEditId = null;
        renderProducts();
        return;
      }
      if (t.hasAttribute("data-edit-product")) {
        state.productEditId = t.getAttribute("data-edit-product");
        renderProducts();
        return;
      }
      if (t.hasAttribute("data-export-csv")) {
        var bounds = rangeBounds();
        var scoped = ordersInRange(state.orders, bounds.start, bounds.end);
        exportReportsCsv(computeMetrics(scoped, state.inventory), scoped);
        toast("تم تجهيز ملف CSV");
        return;
      }
      if (t.hasAttribute("data-print-report")) {
        window.print();
        return;
      }
      if (t.hasAttribute("data-read-note")) {
        var nid = t.getAttribute("data-read-note");
        Services.markNotificationRead(nid).then(function () {
          return Services.fetchNotifications(60);
        }).then(function (list) {
          state.notifications = list;
          updateNotifyBadge();
          renderActivity();
        }).catch(function () {});
        return;
      }

      if (t.hasAttribute("data-save-status")) {
        var orderId = t.getAttribute("data-save-status");
        var next = document.getElementById("order-status").value;
        var note = (document.getElementById("status-note") || {}).value || "";
        if (!next) return;
        t.disabled = true;
        PerfumeOrders.updateOrderStatus(orderId, next, note).then(function (result) {
          return Services.logActivity("order_status", { orderId: orderId, from: result.from, to: result.to }).then(function () {
            if (Status.normalizeStatus(result.to) === "cancelled") {
              return Services.pushNotification("order_cancelled", "طلب ملغى", "تم إلغاء " + String(orderId).slice(0, 8), { orderId: orderId });
            }
          }).then(function () { return refreshAll(); });
        }).then(function () {
          toast("تم تحديث الحالة");
          renderOrders();
        }).catch(function (err) {
          toast(PerfumeOrders.message(err), true);
          t.disabled = false;
        });
        return;
      }

      if (t.hasAttribute("data-deactivate-product")) {
        var pid = t.getAttribute("data-deactivate-product");
        confirmAction("إيقاف المنتج", "سيتم تعطيل المنتج دون حذف سجله.").then(function (ok) {
          if (!ok) return;
          return Services.deactivateProduct(pid).then(function () { return refreshAll(); }).then(function () {
            toast("تم إيقاف المنتج");
            renderProducts();
          });
        }).catch(function () { toast("تعذّر الإيقاف", true); });
        return;
      }

      if (t.hasAttribute("data-seed-products")) {
        confirmAction("مزامنة الكتالوج", "سيتم نسخ js/data.js إلى products + inventory دون تغيير واجهة المتجر.").then(function (ok) {
          if (!ok) return;
          t.disabled = true;
          return Services.seedCatalog().then(function () { return refreshAll(); }).then(function () {
            toast("تمت المزامنة");
            renderProducts();
          });
        }).catch(function (err) {
          toast((err && err.code === "permission-denied") ? "صلاحيات مرفوضة" : "تعذّرت المزامنة", true);
        }).then(function () { t.disabled = false; });
        return;
      }

      if (t.hasAttribute("data-edit-stock")) {
        var iid = t.getAttribute("data-edit-stock");
        var entry = state.inventory.find(function (e) { return (e.productId || e.id) === iid; });
        var stock = Inventory.stockMap(entry || {});
        var s20 = prompt("مخزون 20 مل", stock["20"]);
        if (s20 == null) return;
        var s30 = prompt("مخزون 30 مل", stock["30"]);
        if (s30 == null) return;
        var s40 = prompt("مخزون 40 مل", stock["40"]);
        if (s40 == null) return;
        var thr = prompt("حد تنبيه النقص", entry && entry.lowStockThreshold != null ? entry.lowStockThreshold : 3);
        Inventory.upsertStock(iid, { "20": s20, "30": s30, "40": s40 }, thr).then(function () {
          return Services.logActivity("inventory_update", { productId: iid });
        }).then(function () { return refreshAll(); }).then(function () {
          toast("تم تحديث المخزون");
          renderInventory();
        }).catch(function () { toast("تعذّر تحديث المخزون", true); });
        return;
      }

      if (t.hasAttribute("data-generate-report")) {
        var pb = periodBounds(state.reportPreset);
        var cur = computeMetrics(ordersInRange(state.orders, pb.start, pb.end), state.inventory);
        var prevM = computeMetrics(ordersInRange(state.orders, pb.prevStart, pb.prevEnd), state.inventory);
        var payload = {
          period: state.reportPreset,
          rangeStart: pb.start,
          rangeEnd: pb.end,
          metrics: {
            revenue: cur.revenue,
            pipeline: cur.pipeline,
            salesCount: cur.salesCount,
            aov: Math.round(cur.aov * 100) / 100,
            delivered: cur.deliveredCount,
            cancelled: cur.cancelled,
            topPerfume: cur.bestPerfumes[0] || null,
            sizeMap: cur.sizeMap,
            vsPrevious: {
              revenue: prevM.revenue,
              salesCount: prevM.salesCount,
              aov: Math.round(prevM.aov * 100) / 100
            }
          }
        };
        t.disabled = true;
        Services.saveReport(payload).then(function () { return refreshAll(); }).then(function () {
          toast("تم حفظ التقرير");
          renderPeriodic();
        }).catch(function () {
          toast("تعذّر حفظ التقرير", true);
          t.disabled = false;
        });
      }
    });

    main.addEventListener("submit", function (event) {
      if (event.target.id !== "product-form") return;
      event.preventDefault();
      var form = event.target;
      var product = readProductForm(form);
      if (!product.id || !product.name) {
        toast("المعرّف والاسم مطلوبان", true);
        return;
      }
      var fileInput = document.getElementById("product-image-file");
      var chain = Promise.resolve(product.image);
      if (fileInput && fileInput.files && fileInput.files[0]) {
        chain = Services.uploadProductImage(product.id, fileInput.files[0]).catch(function (err) {
          if (String(err && err.message) === "storage-missing") {
            toast("Storage غير مفعّل — سيُحفظ رابط الصورة فقط إن وُجد", true);
            return product.image;
          }
          throw err;
        });
      }
      chain.then(function (url) {
        product.image = url || product.image || "";
        return Services.saveProduct(product);
      }).then(function () {
        var stock = { "20": 0, "30": 0, "40": 0 };
        product.variants.forEach(function (v) { stock[String(v.size)] = v.stock; });
        return Inventory.upsertStock(product.id, stock, 3);
      }).then(function () { return refreshAll(); }).then(function () {
        state.productEditId = null;
        toast("تم حفظ المنتج");
        renderProducts();
      }).catch(function (err) {
        toast((err && err.code === "permission-denied") ? "صلاحيات مرفوضة" : "تعذّر الحفظ", true);
      });
    });
  }

  bind();

  if (!window.AtheerAuth || !Status || !Services || !Inventory) {
    viewLogin.hidden = false;
    setLoginMessage("تعذّر تحميل وحدات الإدارة.", { error: true });
    return;
  }

  AtheerAuth.subscribe(function (user) {
    authUser = user;
    loginBusy = false;
    if (!user) {
      isAdminUser = false;
      viewLogin.hidden = false;
      viewShell.hidden = true;
      if (rejectMessage) {
        setLoginMessage(rejectMessage, { error: true });
        rejectMessage = "";
      }
      return;
    }
    checkAdmin(user.uid).then(function (ok) {
      isAdminUser = ok;
      if (!ok) {
        rejectMessage = "هذا الحساب ليس مشرفاً. أضف مستند admins/{uid} من Console أولاً.";
        viewLogin.hidden = false;
        viewShell.hidden = true;
        AtheerAuth.logout();
        return;
      }
      rejectMessage = "";
      setLoginMessage("");
      render();
    });
  });
})();
