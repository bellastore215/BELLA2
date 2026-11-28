/* COD order persistence for أثير.
   Writes unpaid pending orders to Firestore. Never marks payment as paid.
   Line unit prices are recomputed from PerfumeData (trusted catalog), not client totals alone. */
(function () {
  var MAX_LINES = 20;

  function trimText(value, max) {
    return String(value || "").trim().replace(/\s+/g, " ").slice(0, max);
  }

  function brandName(brandId) {
    var brands = (window.PerfumeData && PerfumeData.brands) || [];
    var found = brands.find(function (b) { return b.id === brandId; });
    return found ? found.name : "";
  }

  function trustedLines(cartItems) {
    if (!window.PerfumeData || !PerfumeData.loadProducts) return Promise.reject(new Error("invalid-items"));
    return PerfumeData.loadProducts().then(function (products) {
      var byId = {};
      products.forEach(function (p) { byId[p.id] = p; });
      var lines = [];
      (cartItems || []).forEach(function (item) {
        var product = byId[item.productId];
        if (!product) return;
        var size = Number(item.size);
        var variant = (product.variants || []).find(function (v) { return Number(v.size) === size; });
        if (!variant || !(variant.price >= 0)) return;
        var qty = Math.max(1, Math.min(9, Number(item.quantity) || Number(item.qty) || 1));
        lines.push({
          productId: product.id,
          name: product.name,
          brand: brandName(product.brandId) || item.brand || "",
          brandId: product.brandId || "",
          size: size,
          qty: qty,
          unitPrice: Number(variant.price),
          variantId: variant.id || (product.id + "-" + size)
        });
      });
      if (lines.length < 1 || lines.length > MAX_LINES) throw new Error("invalid-items");
      return lines;
    });
  }

  function placeCodOrder(input) {
    if (!window.firebase || !firebase.firestore) {
      return Promise.reject({ code: "unavailable", message: "firestore-missing" });
    }
    var contactIn = (input && input.contact) || {};
    var cartItems = (input && input.items) || [];
    var deliveryFee = Number((window.PerfumeData && PerfumeData.store && PerfumeData.store.deliveryFee) || 0);

    return trustedLines(cartItems).then(function (lines) {
      var subtotal = lines.reduce(function (sum, line) {
        return sum + line.unitPrice * line.qty;
      }, 0);
      subtotal = window.PerfumePricing ? PerfumePricing.roundMoney(subtotal) : Math.round(subtotal * 100) / 100;
      var shipping = window.PerfumePricing ? PerfumePricing.roundMoney(deliveryFee) : deliveryFee;
      var total = window.PerfumePricing ? PerfumePricing.roundMoney(subtotal + shipping) : Math.round((subtotal + shipping) * 100) / 100;
      var user = firebase.auth().currentUser;
      var payload = {
        customerUid: user ? user.uid : null,
        guest: !user,
        status: "pending",
        paymentMethod: "cod",
        paymentStatus: "unpaid",
        contact: {
          name: trimText(contactIn.name, 80),
          phone: trimText(contactIn.phone, 20),
          governorate: trimText(contactIn.governorate, 80),
          city: trimText(contactIn.city, 80),
          address: trimText(contactIn.address, 240),
          building: trimText(contactIn.building, 80),
          notes: String(contactIn.notes || "").trim().slice(0, 500),
          email: trimText(contactIn.email, 320).toLowerCase()
        },
        items: lines,
        itemCount: lines.length,
        subtotal: subtotal,
        shipping: shipping,
        total: total,
        currency: "ILS",
        createdAt: firebase.firestore.FieldValue.serverTimestamp(),
        source: "web"
      };
      return firebase.firestore().collection("orders").add(payload).then(function (ref) {
        return { id: ref.id, total: total, subtotal: subtotal };
      });
    });
  }

  function fetchAllOrders(max) {
    max = max || 300;
    var col = firebase.firestore().collection("orders");
    return col.orderBy("createdAt", "desc").limit(max).get().then(function (snap) {
      return snap.docs.map(function (d) {
        var data = d.data();
        data.id = d.id;
        return data;
      });
    }).catch(function () {
      return col.limit(max).get().then(function (snap) {
        return snap.docs.map(function (d) {
          var data = d.data();
          data.id = d.id;
          return data;
        }).sort(function (a, b) {
          var ta = (a.createdAt && a.createdAt.toMillis && a.createdAt.toMillis()) || (a.createdAt && a.createdAt.seconds * 1000) || 0;
          var tb = (b.createdAt && b.createdAt.toMillis && b.createdAt.toMillis()) || (b.createdAt && b.createdAt.seconds * 1000) || 0;
          return tb - ta;
        });
      });
    });
  }

  function updateOrderStatus(orderId, status) {
    var user = firebase.auth().currentUser;
    return firebase.firestore().collection("orders").doc(orderId).update({
      status: status,
      updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      statusUpdatedAt: firebase.firestore.FieldValue.serverTimestamp(),
      statusUpdatedBy: user ? user.uid : null
    });
  }

  function message(error) {
    var code = (error && error.code) || "";
    if (error && error.message === "invalid-items") {
      return "محتوى السلة غير صالح لإرسال الطلب. راجعي السلة ثم أعيدي المحاولة.";
    }
    if (code === "permission-denied") {
      return "تعذّر حفظ الطلب بسبب صلاحيات Firestore. انشري قواعد orders ثم أعيدي المحاولة.";
    }
    if (code === "unavailable" || code === "deadline-exceeded" || code === "resource-exhausted") {
      return "تعذّر الاتصال لحفظ الطلب. تحققي من الشبكة ثم أعيدي المحاولة. السلة ما زالت كما هي.";
    }
    return "تعذّر إرسال طلب الدفع عند الاستلام. لم يُخصم أي مبلغ، والسلة ما زالت كما هي.";
  }

  window.PerfumeOrders = {
    placeCodOrder: placeCodOrder,
    fetchAllOrders: fetchAllOrders,
    updateOrderStatus: updateOrderStatus,
    message: message
  };
})();
