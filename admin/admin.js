(function () {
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
  var currency = (window.PerfumeData && PerfumeData.store && PerfumeData.store.currencyLabel) || "₪";

  var ORDER_STATUSES = [
    { id: "pending", labelAr: "قيد الانتظار", aliases: ["cod_requested"] },
    { id: "confirmed", labelAr: "مؤكد", aliases: [] },
    { id: "preparing", labelAr: "قيد التحضير", aliases: [] },
    { id: "out_for_delivery", labelAr: "خرج للتوصيل", aliases: [] },
    { id: "delivered", labelAr: "تم التسليم", aliases: [] },
    { id: "cancelled", labelAr: "ملغى", aliases: [] }
  ];

  var aliasToId = {};
  ORDER_STATUSES.forEach(function (s) {
    aliasToId[s.id] = s.id;
    (s.aliases || []).forEach(function (a) { aliasToId[a] = s.id; });
  });

  var SALES_NOTE =
    "قيمة الطلبات = مجموع حقل total (فرعي + شحن) لكل الطلبات غير الملغاة. متوسط قيمة الطلب = قيمة الطلبات ÷ عددها. ليست مبالغاً محصّلة عند التسليم.";

  var titles = {
    overview: { title: "نظرة عامة", subtitle: "ملخص سريع لحركة المتجر" },
    orders: { title: "إدارة الطلبات", subtitle: "بحث، تصفية، وتحديث حالة التوصيل" },
    products: { title: "إدارة المنتجات", subtitle: "كتالوج أثير — Gucci · Dior · Giorgio Armani" },
    customers: { title: "العملاء", subtitle: "حسابات المسجّلين وسجل طلباتهم" },
    reports: { title: "تقارير المبيعات", subtitle: SALES_NOTE }
  };

  var state = {
    orders: [],
    customers: [],
    products: [],
    firestoreProducts: [],
    selectedOrderId: null,
    selectedCustomerId: null,
    loading: false,
    error: "",
    orderQuery: "",
    orderStatus: "all",
    customerQuery: "",
    productQuery: ""
  };

  var authUser = null;
  var isAdminUser = false;
  var loginBusy = false;
  var rejectMessage = "";

  function escapeHtml(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function normalizeStatus(raw) {
    var key = String(raw || "").trim();
    return aliasToId[key] || "pending";
  }

  function statusLabelAr(raw) {
    var id = normalizeStatus(raw);
    var found = ORDER_STATUSES.find(function (s) { return s.id === id; });
    return (found && found.labelAr) || id;
  }

  function countsTowardSales(raw) {
    return normalizeStatus(raw) !== "cancelled";
  }

  function orderValue(order) {
    if (order.total != null && order.total !== "") return Number(order.total) || 0;
    var sub = Number(order.subtotal) || 0;
    var ship = Number(order.shipping) || 0;
    return sub + ship;
  }

  function money(amount) {
    if (window.PerfumePricing && PerfumePricing.formatMoney) {
      return PerfumePricing.formatMoney(amount, currency);
    }
    return currency + String(Math.round((Number(amount) || 0) * 100) / 100);
  }

  function formatDate(value) {
    if (!value) return "—";
    var ms = value.toMillis ? value.toMillis() : (value.seconds ? value.seconds * 1000 : Date.parse(value));
    if (!ms || Number.isNaN(ms)) return "—";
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

  function statusBadge(raw) {
    var id = normalizeStatus(raw);
    return '<span class="badge ' + escapeHtml(id) + '">' + escapeHtml(statusLabelAr(raw)) + "</span>";
  }

  function parseRoute() {
    var hash = (location.hash || "#/").replace(/^#/, "") || "/";
    var parts = hash.split("/").filter(Boolean);
    var page = parts[0] || "overview";
    if (page === "") page = "overview";
    if (["overview", "orders", "products", "customers", "reports"].indexOf(page) === -1) {
      if (parts[0] === undefined) page = "overview";
      else page = "overview";
    }
    // Support #/ and #/orders/:id and #/customers/:id
    if (!parts.length) return { page: "overview", id: null };
    if (parts[0] === "orders") return { page: "orders", id: parts[1] || null };
    if (parts[0] === "customers") return { page: "customers", id: parts[1] || null };
    if (parts[0] === "products") return { page: "products", id: null };
    if (parts[0] === "reports") return { page: "reports", id: null };
    return { page: "overview", id: null };
  }

  function checkAdmin(uid) {
    if (!uid || !window.firebase) return Promise.resolve(false);
    return firebase.firestore().collection("admins").doc(uid).get().then(function (snap) {
      return snap.exists;
    }).catch(function () {
      return false;
    });
  }

  function setLoginMessage(message, opts) {
    opts = opts || {};
    loginStatus.textContent = message || "";
    loginStatus.className = "status" + (opts.error ? " is-error" : opts.ok ? " is-ok" : "");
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

  function setNav(page) {
    document.querySelectorAll("[data-nav]").forEach(function (el) {
      el.classList.toggle("is-active", el.getAttribute("data-nav") === page);
    });
    var meta = titles[page] || titles.overview;
    pageTitle.textContent = meta.title;
    pageSubtitle.textContent = meta.subtitle;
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

  function brandName(brandId) {
    var brands = (window.PerfumeData && PerfumeData.brands) || [];
    var found = brands.find(function (b) { return b.id === brandId; });
    return found ? found.name : brandId || "—";
  }

  function refreshOrders() {
    return PerfumeOrders.fetchAllOrders(400).then(function (orders) {
      state.orders = orders;
    });
  }

  function refreshCustomers() {
    return firebase.firestore().collection("customers").limit(500).get().then(function (snap) {
      state.customers = snap.docs.map(function (d) {
        var data = d.data();
        data.id = d.id;
        return data;
      }).sort(function (a, b) {
        var ta = (a.createdAt && a.createdAt.toMillis && a.createdAt.toMillis()) || 0;
        var tb = (b.createdAt && b.createdAt.toMillis && b.createdAt.toMillis()) || 0;
        return tb - ta;
      });
    });
  }

  function refreshProducts() {
    var localPromise = PerfumeData.loadProducts().then(function (list) {
      state.products = list;
    });
    var remotePromise = firebase.firestore().collection("products").limit(200).get().then(function (snap) {
      state.firestoreProducts = snap.docs.map(function (d) {
        var data = d.data();
        data.id = d.id;
        return data;
      });
    }).catch(function () {
      state.firestoreProducts = [];
    });
    return Promise.all([localPromise, remotePromise]);
  }

  function computeMetrics(orders) {
    var sales = orders.filter(function (o) { return countsTowardSales(o.status); });
    var pending = orders.filter(function (o) { return normalizeStatus(o.status) === "pending"; });
    var totalValue = sales.reduce(function (s, o) { return s + orderValue(o); }, 0);
    var orderCount = sales.length;
    var aov = orderCount ? totalValue / orderCount : 0;

    var perfumeMap = {};
    var sizeMap = { 20: 0, 30: 0, 40: 0 };
    sales.forEach(function (order) {
      (order.items || []).forEach(function (item) {
        var key = (item.brand || "") + "|" + (item.name || item.productId);
        if (!perfumeMap[key]) perfumeMap[key] = { name: item.name, brand: item.brand, qty: 0, revenue: 0 };
        perfumeMap[key].qty += Number(item.qty) || 0;
        perfumeMap[key].revenue += (Number(item.unitPrice) || 0) * (Number(item.qty) || 0);
        var ml = Number(item.size);
        if (sizeMap[ml] != null) sizeMap[ml] += Number(item.qty) || 0;
      });
    });

    var bestPerfumes = Object.keys(perfumeMap).map(function (k) { return perfumeMap[k]; })
      .sort(function (a, b) { return b.qty - a.qty; })
      .slice(0, 8);

    var byCustomer = {};
    sales.forEach(function (order) {
      var key = order.customerUid || ("guest:" + ((order.contact && order.contact.phone) || order.id));
      byCustomer[key] = (byCustomer[key] || 0) + 1;
    });
    var uniqueBuyers = Object.keys(byCustomer).length;
    var repeatCustomers = Object.keys(byCustomer).filter(function (k) { return byCustomer[k] >= 2; }).length;

    return {
      totalValue: totalValue,
      orderCount: orderCount,
      aov: aov,
      pendingCount: pending.length,
      cancelledCount: orders.filter(function (o) { return normalizeStatus(o.status) === "cancelled"; }).length,
      allCount: orders.length,
      bestPerfumes: bestPerfumes,
      sizeMap: sizeMap,
      repeatCustomers: repeatCustomers,
      uniqueBuyers: uniqueBuyers
    };
  }

  function customerOrderStats(uid) {
    var list = state.orders.filter(function (o) { return o.customerUid === uid; });
    return {
      count: list.length,
      total: list.filter(function (o) { return countsTowardSales(o.status); })
        .reduce(function (s, o) { return s + orderValue(o); }, 0),
      orders: list
    };
  }

  function orderMatches(order) {
    var q = state.orderQuery.trim().toLowerCase();
    if (state.orderStatus !== "all" && normalizeStatus(order.status) !== state.orderStatus) return false;
    if (!q) return true;
    var hay = [
      order.id,
      order.contact && order.contact.name,
      order.contact && order.contact.phone,
      order.contact && order.contact.email,
      order.contact && order.contact.city,
      order.contact && order.contact.governorate
    ].join(" ").toLowerCase();
    return hay.indexOf(q) !== -1;
  }

  function renderOverview() {
    var m = computeMetrics(state.orders);
    var recent = state.orders.slice(0, 8);
    main.innerHTML =
      '<section class="stats" aria-label="مؤشرات سريعة">' +
        '<article class="stat-card"><p class="label">إجمالي الطلبات</p><p class="value">' + m.allCount + "</p>" +
          '<p class="note">كل الحالات بما فيها الملغاة</p></article>' +
        '<article class="stat-card"><p class="label">قيمة الطلبات</p><p class="value" dir="ltr">' + escapeHtml(money(m.totalValue)) + "</p>" +
          '<p class="note">غير الملغاة · total = فرعي + شحن</p></article>' +
        '<article class="stat-card"><p class="label">قيد الانتظار</p><p class="value">' + m.pendingCount + "</p></article>" +
        '<article class="stat-card"><p class="label">متوسط قيمة الطلب</p><p class="value" dir="ltr">' + escapeHtml(money(Math.round(m.aov * 100) / 100)) + "</p>" +
          '<p class="note">قيمة الطلبات ÷ عدد غير الملغاة</p></article>' +
      "</section>" +
      '<section class="panel">' +
        '<div class="panel-head"><h2 class="panel-title">أحدث الطلبات</h2><a href="#/orders">عرض الكل</a></div>' +
        (recent.length
          ? '<div class="table-wrap"><table class="data"><thead><tr><th>الرقم</th><th>العميل</th><th>الهاتف</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' +
            recent.map(function (o) {
              return "<tr>" +
                '<td><a href="#/orders/' + encodeURIComponent(o.id) + '" dir="ltr">' + escapeHtml(String(o.id).slice(0, 8)) + "</a></td>" +
                "<td>" + escapeHtml((o.contact && o.contact.name) || "—") + "</td>" +
                '<td dir="ltr">' + escapeHtml((o.contact && o.contact.phone) || "—") + "</td>" +
                '<td dir="ltr">' + escapeHtml(money(orderValue(o))) + "</td>" +
                "<td>" + statusBadge(o.status) + "</td>" +
                "<td>" + escapeHtml(formatDate(o.createdAt)) + "</td>" +
              "</tr>";
            }).join("") +
            "</tbody></table></div>"
          : emptyHtml("لا توجد طلبات بعد. ستظهر هنا بعد إرسال طلبات COD من المتجر.")) +
      "</section>";
  }

  function renderOrderDetail(order) {
    if (!order) return errorHtml("الطلب غير موجود.");
    var options = ORDER_STATUSES.map(function (s) {
      return '<option value="' + s.id + '"' + (normalizeStatus(order.status) === s.id ? " selected" : "") + ">" +
        escapeHtml(s.labelAr) + "</option>";
    }).join("");
    var lines = (order.items || []).map(function (item) {
      return "<tr>" +
        "<td>" + escapeHtml(item.brand || "") + " — " + escapeHtml(item.name || "") + "</td>" +
        "<td>" + escapeHtml(item.size) + " مل</td>" +
        "<td>" + escapeHtml(item.qty) + "</td>" +
        '<td dir="ltr">' + escapeHtml(money(item.unitPrice)) + "</td>" +
        '<td dir="ltr">' + escapeHtml(money((Number(item.unitPrice) || 0) * (Number(item.qty) || 0))) + "</td>" +
      "</tr>";
    }).join("");
    var c = order.contact || {};
    return '<p><a class="muted" href="#/orders">← العودة إلى الطلبات</a></p>' +
      '<div class="detail-grid">' +
        '<section class="panel">' +
          '<div class="panel-head"><h2 class="panel-title">تفاصيل الطلب</h2>' + statusBadge(order.status) + "</div>" +
          '<dl class="kv">' +
            "<div><dt>رقم الطلب</dt><dd dir=\"ltr\">" + escapeHtml(order.id) + "</dd></div>" +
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
            "<div><dt>العميل</dt><dd dir=\"ltr\">" + escapeHtml(order.guest ? "ضيف" : (order.customerUid || "—")) + "</dd></div>" +
          "</dl>" +
          '<p style="margin-top:0.8rem"><strong>المجموع الفرعي:</strong> <span dir="ltr">' + escapeHtml(money(order.subtotal)) + "</span></p>" +
          '<p><strong>الشحن:</strong> <span dir="ltr">' + escapeHtml(money(order.shipping || 0)) + "</span></p>" +
          '<p><strong>الإجمالي:</strong> <span dir="ltr">' + escapeHtml(money(orderValue(order))) + "</span></p>" +
        "</section>" +
        '<section class="panel">' +
          '<div class="panel-head"><h2 class="panel-title">تحديث الحالة</h2></div>' +
          '<div class="field"><label for="order-status">الحالة</label>' +
          '<select id="order-status">' + options + "</select></div>" +
          '<button type="button" class="btn btn-primary" data-save-status="' + escapeHtml(order.id) + '">حفظ الحالة</button>' +
          '<p class="muted" style="margin-top:0.75rem">تحديث الحالة لا يغيّر قيمة الطلب ولا حالة الدفع (COD غير مدفوع حتى التحصيل).</p>' +
        "</section>" +
      "</div>" +
      '<section class="panel">' +
        '<div class="panel-head"><h2 class="panel-title">أصناف الطلب</h2></div>' +
        '<div class="table-wrap"><table class="data"><thead><tr><th>المنتج</th><th>الحجم</th><th>الكمية</th><th>سعر القطعة</th><th>المجموع</th></tr></thead><tbody>' +
        (lines || "<tr><td colspan=\"5\">لا توجد أصناف.</td></tr>") +
        "</tbody></table></div>" +
      "</section>";
  }

  function renderOrders() {
    if (state.selectedOrderId) {
      var order = state.orders.find(function (o) { return o.id === state.selectedOrderId; });
      main.innerHTML = renderOrderDetail(order);
      return;
    }
    var filtered = state.orders.filter(orderMatches);
    var statusOptions = '<option value="all"' + (state.orderStatus === "all" ? " selected" : "") + ">كل الحالات</option>" +
      ORDER_STATUSES.map(function (s) {
        return '<option value="' + s.id + '"' + (state.orderStatus === s.id ? " selected" : "") + ">" +
          escapeHtml(s.labelAr) + "</option>";
      }).join("");
    main.innerHTML =
      '<div class="toolbar">' +
        '<input type="search" id="order-query" placeholder="بحث بالاسم أو الهاتف أو رقم الطلب" value="' + escapeHtml(state.orderQuery) + '">' +
        '<select id="order-status-filter">' + statusOptions + "</select>" +
      "</div>" +
      '<section class="panel">' +
        (filtered.length
          ? '<div class="table-wrap"><table class="data"><thead><tr><th>الرقم</th><th>العميل</th><th>المحافظة</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' +
            filtered.map(function (o) {
              return "<tr>" +
                '<td><a href="#/orders/' + encodeURIComponent(o.id) + '" dir="ltr">' + escapeHtml(String(o.id).slice(0, 8)) + "</a></td>" +
                "<td>" + escapeHtml((o.contact && o.contact.name) || "—") + "</td>" +
                "<td>" + escapeHtml((o.contact && o.contact.governorate) || "—") + "</td>" +
                '<td dir="ltr">' + escapeHtml(money(orderValue(o))) + "</td>" +
                "<td>" + statusBadge(o.status) + "</td>" +
                "<td>" + escapeHtml(formatDate(o.createdAt)) + "</td>" +
              "</tr>";
            }).join("") +
            "</tbody></table></div>"
          : emptyHtml("لا توجد طلبات مطابقة.")) +
      "</section>";
  }

  function renderProducts() {
    var q = state.productQuery.trim().toLowerCase();
    var list = state.products.filter(function (p) {
      if (!q) return true;
      var hay = [p.id, p.name, brandName(p.brandId)].concat(p.aliases || []).join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    var remoteIds = {};
    state.firestoreProducts.forEach(function (p) { remoteIds[p.id] = true; });

    main.innerHTML =
      '<div class="toolbar">' +
        '<input type="search" id="product-query" placeholder="بحث عن منتج أو براند" value="' + escapeHtml(state.productQuery) + '">' +
        '<button type="button" class="btn btn-ghost" data-seed-products>مزامنة الكتالوج إلى Firestore</button>' +
      "</div>" +
      '<p class="muted">واجهة المتجر ما زالت تقرأ من <code>js/data.js</code>. المزامنة تنسخ الكتالوج إلى مجموعة <code>products</code> للعمليات والتقارير دون تغيير تصميم المتجر.</p>' +
      '<p class="muted">في Firestore حالياً: ' + state.firestoreProducts.length + " منتج.</p>" +
      (list.length
        ? '<div class="product-grid">' + list.map(function (p) {
            var variants = (p.variants || []).map(function (v) {
              return "<li>" + v.size + " مل — <span dir=\"ltr\">" + escapeHtml(money(v.price)) + "</span>" +
                (v.inStock ? " · متوفر (" + v.stock + ")" : " · غير متوفر") + "</li>";
            }).join("");
            return '<article class="product-card">' +
              (p.image ? '<img src="../' + escapeHtml(p.image.replace(/\?.*$/, "")) + '" alt="">' : '<div style="aspect-ratio:1;background:var(--blush)"></div>') +
              '<div class="body">' +
                "<h3 lang=\"en\" dir=\"ltr\">" + escapeHtml(p.name) + "</h3>" +
                '<p class="product-meta">' + escapeHtml(brandName(p.brandId)) +
                  (remoteIds[p.id] ? " · مزامن" : " · محلي فقط") +
                  (p.featured ? " · مميز" : "") +
                "</p>" +
                '<ul class="variant-list">' + variants + "</ul>" +
              "</div></article>";
          }).join("") + "</div>"
        : emptyHtml("لا توجد منتجات مطابقة."));
  }

  function seedProductsToFirestore() {
    return PerfumeData.loadProducts().then(function (products) {
      var batchWrites = products.map(function (p) {
        var payload = {
          id: p.id,
          name: p.name,
          brandId: p.brandId || "",
          brand: brandName(p.brandId),
          aliases: p.aliases || [],
          description: p.description || "",
          image: p.image || "",
          imageAlt: p.imageAlt || "",
          featured: !!p.featured,
          liquid: p.liquid || "",
          variants: (p.variants || []).map(function (v) {
            return {
              id: v.id,
              size: v.size,
              price: v.price,
              stock: v.stock,
              inStock: !!v.inStock,
              sku: v.sku || ""
            };
          }),
          active: true,
          source: "data.js",
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        var ref = firebase.firestore().collection("products").doc(p.id);
        return ref.get().then(function (snap) {
          if (!snap.exists) payload.createdAt = firebase.firestore.FieldValue.serverTimestamp();
          return ref.set(payload, { merge: true });
        });
      });
      return Promise.all(batchWrites);
    });
  }

  function renderCustomerDetail(customer) {
    if (!customer) return errorHtml("العميل غير موجود.");
    var stats = customerOrderStats(customer.uid || customer.id);
    var rows = stats.orders.map(function (o) {
      return "<tr>" +
        '<td><a href="#/orders/' + encodeURIComponent(o.id) + '" dir="ltr">' + escapeHtml(String(o.id).slice(0, 8)) + "</a></td>" +
        '<td dir="ltr">' + escapeHtml(money(orderValue(o))) + "</td>" +
        "<td>" + statusBadge(o.status) + "</td>" +
        "<td>" + escapeHtml(formatDate(o.createdAt)) + "</td>" +
      "</tr>";
    }).join("");
    return '<p><a class="muted" href="#/customers">← العودة إلى العملاء</a></p>' +
      '<section class="panel">' +
        '<div class="panel-head"><h2 class="panel-title">' + escapeHtml(customer.displayName || "بدون اسم") + "</h2></div>" +
        '<dl class="kv">' +
          "<div><dt>المعرّف</dt><dd dir=\"ltr\">" + escapeHtml(customer.uid || customer.id) + "</dd></div>" +
          "<div><dt>البريد</dt><dd dir=\"ltr\">" + escapeHtml(customer.email || "—") + "</dd></div>" +
          "<div><dt>طريقة الدخول</dt><dd dir=\"ltr\">" + escapeHtml(customer.provider || "—") + "</dd></div>" +
          "<div><dt>تاريخ الإنشاء</dt><dd>" + escapeHtml(formatDate(customer.createdAt)) + "</dd></div>" +
          "<div><dt>آخر تحديث</dt><dd>" + escapeHtml(formatDate(customer.updatedAt)) + "</dd></div>" +
          "<div><dt>عدد الطلبات</dt><dd>" + stats.count + "</dd></div>" +
          "<div><dt>إجمالي المشتريات</dt><dd dir=\"ltr\">" + escapeHtml(money(stats.total)) + "</dd></div>" +
        "</dl>" +
      "</section>" +
      '<section class="panel">' +
        '<div class="panel-head"><h2 class="panel-title">طلبات العميل</h2></div>' +
        (rows
          ? '<div class="table-wrap"><table class="data"><thead><tr><th>الرقم</th><th>الإجمالي</th><th>الحالة</th><th>التاريخ</th></tr></thead><tbody>' + rows + "</tbody></table></div>"
          : emptyHtml("لا توجد طلبات مرتبطة بهذا الحساب.")) +
      "</section>";
  }

  function renderCustomers() {
    if (state.selectedCustomerId) {
      var customer = state.customers.find(function (c) {
        return c.id === state.selectedCustomerId || c.uid === state.selectedCustomerId;
      });
      main.innerHTML = renderCustomerDetail(customer);
      return;
    }
    var q = state.customerQuery.trim().toLowerCase();
    var list = state.customers.filter(function (c) {
      if (!q) return true;
      var hay = [c.displayName, c.email, c.uid, c.id].join(" ").toLowerCase();
      return hay.indexOf(q) !== -1;
    });
    main.innerHTML =
      '<div class="toolbar">' +
        '<input type="search" id="customer-query" placeholder="بحث بالاسم أو البريد" value="' + escapeHtml(state.customerQuery) + '">' +
      "</div>" +
      '<section class="panel">' +
        (list.length
          ? '<div class="table-wrap"><table class="data"><thead><tr><th>الاسم</th><th>البريد</th><th>الطلبات</th><th>الإجمالي</th><th>التسجيل</th></tr></thead><tbody>' +
            list.map(function (c) {
              var stats = customerOrderStats(c.uid || c.id);
              return "<tr>" +
                '<td><a href="#/customers/' + encodeURIComponent(c.uid || c.id) + '">' + escapeHtml(c.displayName || "—") + "</a></td>" +
                '<td dir="ltr">' + escapeHtml(c.email || "—") + "</td>" +
                "<td>" + stats.count + "</td>" +
                '<td dir="ltr">' + escapeHtml(money(stats.total)) + "</td>" +
                "<td>" + escapeHtml(formatDate(c.createdAt)) + "</td>" +
              "</tr>";
            }).join("") +
            "</tbody></table></div>"
          : emptyHtml("لا يوجد عملاء مسجّلون بعد، أو رفضت صلاحيات القراءة.")) +
      "</section>";
  }

  function renderReports() {
    var m = computeMetrics(state.orders);
    main.innerHTML =
      '<section class="stats" aria-label="ملخص المبيعات">' +
        '<article class="stat-card"><p class="label">إجمالي قيمة المبيعات</p><p class="value" dir="ltr">' + escapeHtml(money(m.totalValue)) + "</p></article>" +
        '<article class="stat-card"><p class="label">عدد الطلبات المحسوبة</p><p class="value">' + m.orderCount + "</p></article>" +
        '<article class="stat-card"><p class="label">متوسط قيمة الطلب</p><p class="value" dir="ltr">' + escapeHtml(money(Math.round(m.aov * 100) / 100)) + "</p></article>" +
        '<article class="stat-card"><p class="label">ملغاة</p><p class="value">' + m.cancelledCount + "</p></article>" +
      "</section>" +
      '<section class="panel"><p class="muted">' + escapeHtml(SALES_NOTE) + "</p></section>" +
      '<div class="detail-grid">' +
        '<section class="panel">' +
          '<div class="panel-head"><h2 class="panel-title">الأكثر مبيعاً (كمية)</h2></div>' +
          (m.bestPerfumes.length
            ? '<div class="table-wrap"><table class="data"><thead><tr><th>العطر</th><th>الكمية</th><th>الإيراد</th></tr></thead><tbody>' +
              m.bestPerfumes.map(function (p) {
                return "<tr><td>" + escapeHtml((p.brand || "") + " — " + (p.name || "")) + "</td><td>" + p.qty +
                  '</td><td dir="ltr">' + escapeHtml(money(p.revenue)) + "</td></tr>";
              }).join("") +
              "</tbody></table></div>"
            : emptyHtml("لا بيانات مبيعات بعد.")) +
        "</section>" +
        '<section class="panel">' +
          '<div class="panel-head"><h2 class="panel-title">توزيع الأحجام والعملاء</h2></div>' +
          '<dl class="kv">' +
            "<div><dt>20 مل</dt><dd>" + m.sizeMap[20] + "</dd></div>" +
            "<div><dt>30 مل</dt><dd>" + m.sizeMap[30] + "</dd></div>" +
            "<div><dt>40 مل</dt><dd>" + m.sizeMap[40] + "</dd></div>" +
            "<div><dt>مشترون فريدون</dt><dd>" + m.uniqueBuyers + "</dd></div>" +
            "<div><dt>عملاء متكررون</dt><dd>" + m.repeatCustomers + "</dd></div>" +
          "</dl>" +
        "</section>" +
      "</div>";
  }

  function loadPageData(page) {
    state.loading = true;
    state.error = "";
    main.innerHTML = loadingHtml();
    var tasks = [refreshOrders()];
    if (page === "customers" || page === "overview" || page === "reports") tasks.push(refreshCustomers());
    if (page === "products") tasks.push(refreshProducts());
    return Promise.all(tasks).then(function () {
      state.loading = false;
    }).catch(function (err) {
      state.loading = false;
      var code = err && err.code;
      state.error = code === "permission-denied"
        ? "رفضت صلاحيات Firestore القراءة. تأكد من نشر القواعد ومن وجود مستند admins/{uid}."
        : "تعذّر تحميل بيانات اللوحة. تحققي من الشبكة أو قواعد Firestore.";
    });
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

    loadPageData(route.page).then(function () {
      if (state.error) {
        main.innerHTML = errorHtml(state.error);
        return;
      }
      if (route.page === "orders") renderOrders();
      else if (route.page === "products") renderProducts();
      else if (route.page === "customers") renderCustomers();
      else if (route.page === "reports") renderReports();
      else renderOverview();
    });
  }

  function bind() {
    document.getElementById("admin-login-form").addEventListener("submit", function (event) {
      event.preventDefault();
      if (loginBusy) return;
      var email = document.getElementById("admin-email").value.trim();
      var password = document.getElementById("admin-password").value;
      loginBusy = true;
      setLoginMessage("جارٍ التحقق…");
      AtheerAuth.login(email, password).then(function () {
        // onAuthStateChanged handles gate
      }).catch(function (error) {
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

    window.addEventListener("hashchange", function () {
      closeMobileNav();
      if (authUser && isAdminUser) render();
    });

    main.addEventListener("input", function (event) {
      var t = event.target;
      if (t.id === "order-query") {
        state.orderQuery = t.value;
        renderOrders();
      } else if (t.id === "customer-query") {
        state.customerQuery = t.value;
        renderCustomers();
      } else if (t.id === "product-query") {
        state.productQuery = t.value;
        renderProducts();
      }
    });

    main.addEventListener("change", function (event) {
      if (event.target.id === "order-status-filter") {
        state.orderStatus = event.target.value;
        renderOrders();
      }
    });

    main.addEventListener("click", function (event) {
      var saveBtn = event.target.closest("[data-save-status]");
      if (saveBtn) {
        var orderId = saveBtn.getAttribute("data-save-status");
        var status = document.getElementById("order-status").value;
        saveBtn.disabled = true;
        PerfumeOrders.updateOrderStatus(orderId, status).then(function () {
          return refreshOrders();
        }).then(function () {
          renderOrders();
        }).catch(function () {
          alert("تعذّر تحديث حالة الطلب. تحققي من صلاحيات المشرف.");
          saveBtn.disabled = false;
        });
        return;
      }

      var seedBtn = event.target.closest("[data-seed-products]");
      if (seedBtn) {
        confirmAction("مزامنة الكتالوج", "سيتم نسخ منتجات js/data.js إلى مجموعة products في Firestore. المتجر نفسه لن يتغيّر.").then(function (ok) {
          if (!ok) return;
          seedBtn.disabled = true;
          seedProductsToFirestore().then(function () {
            return refreshProducts();
          }).then(function () {
            renderProducts();
          }).catch(function (err) {
            var msg = (err && err.code === "permission-denied")
              ? "رفضت الصلاحيات. انشر قواعد products وتأكد من مستند admins."
              : "تعذّرت المزامنة.";
            alert(msg);
          }).then(function () {
            seedBtn.disabled = false;
          });
        });
      }
    });
  }

  bind();

  if (!window.AtheerAuth) {
    setLoginMessage("تعذّر تحميل المصادقة.", { error: true });
    viewLogin.hidden = false;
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
