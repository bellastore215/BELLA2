(function () {
  const SIZES = [30, 40, 50];
  const BUILTIN = [
    { id: "miss-dior", brand: "Dior", name: "Miss Dior Chérie", image: "assets/miss-dior.jpg", blurb: "ورد ناعم ولمسة فواكه، هدية أنيقة للمساء.", prices: { 30: 138, 40: 176 } },
    { id: "diamonds", brand: "Emporio Armani", name: "Diamonds", image: "assets/armani-diamonds.jpg", blurb: "زجاجة ماسية شفافة بمسك نظيف ولمعة خفيفة.", prices: { 30: 118, 40: 152 } },
    { id: "acqua", brand: "Giorgio Armani", name: "Acqua di Giò", image: "assets/acqua.jpg", blurb: "نسيم بحري منعش، والاسم ظاهر على الزجاجتين.", prices: { 30: 112, 40: 146 } },
    { id: "gucci-no3", brand: "Gucci", name: "N°3", image: "assets/gucci-no3.jpg", blurb: "زجاجة غوتشي الكلاسيكية، دفء خشبي وحضور هادئ.", prices: { 30: 176, 40: 228 } }
  ];
  const STATUS_FLOW = ["pending", "confirmed", "preparing", "out_for_delivery", "delivered"];
  const STATUS_LABEL = {
    pending: "Pending · قيد الانتظار",
    confirmed: "Confirmed · مؤكد",
    preparing: "Preparing · قيد التحضير",
    out_for_delivery: "Out for Delivery · خرج للتوصيل",
    delivered: "Delivered · تم التسليم",
    cancelled: "Cancelled · ملغى"
  };
  let records = null;

  function priced(source) {
    const prices = {};
    const raw = source && (source.prices || source.sizes) || {};
    for (const ml of SIZES) {
      const value = raw[ml] ?? raw[String(ml)];
      const number = Number(value);
      if (value != null && value !== "" && Number.isInteger(number) && number > 0) prices[ml] = number;
    }
    return prices;
  }

  function normalize(item) {
    return {
      id: item.id,
      brand: item.brand || "",
      name: item.name || "",
      blurb: item.blurb || "",
      image: item.image || "",
      active: item.active !== false,
      deleted: item.deleted === true,
      prices: priced(item)
    };
  }

  function adminProducts() {
    const map = new Map(BUILTIN.map((item) => [item.id, normalize(item)]));
    for (const item of records || []) {
      const previous = map.get(item.id);
      map.set(item.id, normalize({ ...(previous || {}), ...item, id: item.id }));
    }
    const known = BUILTIN.map((item) => map.get(item.id)).filter(Boolean);
    const added = [...map.values()].filter((item) => !BUILTIN.some((base) => base.id === item.id));
    return [...known, ...added];
  }

  function sellable() {
    return adminProducts().filter((item) => item.active && !item.deleted && Object.keys(item.prices).length);
  }

  function productView(id) {
    return sellable().find((item) => item.id === id) || null;
  }

  function unitPrice(id, ml) {
    const item = productView(id);
    if (!item || item.prices[Number(ml)] == null) return null;
    return item.prices[Number(ml)];
  }

  function deliveryFee(city, goods) {
    const value = String(city || "").trim();
    if (!value) return 20;
    if (value.includes("غزة")) return null;
    if (goods >= 250) return 0;
    if (value.includes("القدس") || value.includes("أريحا")) return 30;
    if (value.includes("رام الله")) return 20;
    return 25;
  }

  function nextStatuses(current) {
    if (current === "delivered" || current === "cancelled") return [];
    const index = STATUS_FLOW.indexOf(current);
    const next = [];
    if (index >= 0 && index < STATUS_FLOW.length - 1) next.push(STATUS_FLOW[index + 1]);
    next.push("cancelled");
    return next;
  }

  function buildOrder(lines, form, uid) {
    const built = [];
    let goods = 0;
    for (const line of lines) {
      const view = productView(line.id);
      const price = unitPrice(line.id, line.ml);
      const qty = Number(line.qty);
      if (!view || price == null || !Number.isInteger(qty) || qty < 1 || qty > 9) {
        return { error: "تعذر تسعير أحد المنتجات من كتالوج المتجر." };
      }
      built.push({ id: view.id, brand: view.brand, name: view.name, ml: Number(line.ml), qty, unitPrice: price });
      goods += price * qty;
    }
    if (!built.length) return { error: "السلة فارغة." };
    const city = String(form.city || "").trim();
    const fee = deliveryFee(city, goods);
    if (fee == null) return { error: "لا نوصّل إلى هذه المدينة حالياً." };
    return {
      order: {
        customerUid: uid || null,
        customerName: String(form.name || "").trim(),
        customerPhone: String(form.phone || "").trim(),
        city,
        customerAddress: String(form.address || "").trim(),
        payment: "cod",
        lines: built,
        goodsTotal: goods,
        deliveryFee: fee,
        total: goods + fee,
        status: "pending"
      }
    };
  }

  function formatWhen(value) {
    if (!value) return "غير متوفر";
    const date = typeof value.toDate === "function" ? value.toDate() : new Date(value);
    if (Number.isNaN(date.getTime())) return "غير متوفر";
    return new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jerusalem" }).format(date);
  }

  window.IsraaCatalog = {
    FREE_FROM: 250,
    SIZES,
    STATUS_FLOW,
    STATUS_LABEL,
    allProducts: sellable,
    adminProducts,
    productView,
    unitPrice,
    deliveryFee,
    nextStatuses,
    buildOrder,
    formatWhen,
    money: (value) => "₪" + Number(value).toFixed(2),
    setProducts(products) {
      records = Array.isArray(products) ? products : [];
      document.dispatchEvent(new CustomEvent("israa-prices"));
    }
  };
})();
