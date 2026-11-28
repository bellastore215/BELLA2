(function () {
  const PRODUCTS = [
    { id: "miss-dior", brand: "Dior", name: "Miss Dior Chérie", image: "assets/miss-dior.jpg", blurb: "ورد ناعم ولمسة فواكه، هدية أنيقة للمساء.", sizes: { 20: 96, 30: 138, 40: 176 } },
    { id: "diamonds", brand: "Emporio Armani", name: "Diamonds", image: "assets/armani-diamonds.jpg", blurb: "زجاجة ماسية شفافة بمسك نظيف ولمعة خفيفة.", sizes: { 20: 84, 30: 118, 40: 152 } },
    { id: "acqua", brand: "Giorgio Armani", name: "Acqua di Giò", image: "assets/acqua.jpg", blurb: "نسيم بحري منعش، والاسم ظاهر على الزجاجتين.", sizes: { 20: 78, 30: 112, 40: 146 } },
    { id: "gucci-no3", brand: "Gucci", name: "N°3", image: "assets/gucci-no3.jpg", blurb: "زجاجة غوتشي الكلاسيكية، دفء خشبي وحضور هادئ.", sizes: { 20: 124, 30: 176, 40: 228 } }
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
  let overlay = null;

  function base(id) {
    return PRODUCTS.find((item) => item.id === id) || null;
  }

  function unitPrice(id, ml) {
    const key = String(ml);
    if (overlay && overlay[id] && overlay[id].prices && overlay[id].prices[key] != null) {
      return Number(overlay[id].prices[key]);
    }
    const item = base(id);
    return item ? item.sizes[Number(ml)] : null;
  }

  function productView(id) {
    const item = base(id);
    if (!item) return null;
    const over = overlay && overlay[id];
    return {
      id,
      brand: over && over.brand ? over.brand : item.brand,
      name: over && over.name ? over.name : item.name,
      image: item.image,
      blurb: item.blurb,
      sizes: { 20: unitPrice(id, 20), 30: unitPrice(id, 30), 40: unitPrice(id, 40) }
    };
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

  function money(value) {
    return "₪" + Number(value).toFixed(2);
  }

  window.IsraaCatalog = {
    FREE_FROM: 250,
    STATUS_FLOW,
    STATUS_LABEL,
    allProducts: () => PRODUCTS.map((item) => productView(item.id)),
    productView,
    unitPrice,
    deliveryFee,
    nextStatuses,
    buildOrder,
    formatWhen,
    money,
    setOverlay(products) {
      overlay = products || null;
      document.dispatchEvent(new CustomEvent("israa-prices"));
    }
  };
})();
