/* COD order persistence + admin status updates for ELORA. */
(function () {
  var MAX_LINES = 20;
  var Status = window.AtharOrderStatus;

  function trimText(value, max) {
    return String(value || "").trim().replace(/\s+/g, " ").slice(0, max);
  }

  function brandName(brandId) {
    var brands = (window.PerfumeData && PerfumeData.brands) || [];
    var found = brands.find(function (b) { return b.id === brandId; });
    return found ? found.name : "";
  }

  function orderValue(order) {
    if (!order) return 0;
    if (order.total != null && order.total !== "") return Number(order.total) || 0;
    return (Number(order.subtotal) || 0) + (Number(order.shipping) || 0);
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
    var db = firebase.firestore();

    return trustedLines(cartItems).then(function (lines) {
      var subtotal = lines.reduce(function (sum, line) { return sum + line.unitPrice * line.qty; }, 0);
      subtotal = window.PerfumePricing ? PerfumePricing.roundMoney(subtotal) : Math.round(subtotal * 100) / 100;
      var shipping = window.PerfumePricing ? PerfumePricing.roundMoney(deliveryFee) : deliveryFee;
      var total = window.PerfumePricing ? PerfumePricing.roundMoney(subtotal + shipping) : Math.round((subtotal + shipping) * 100) / 100;
      var user = firebase.auth().currentUser;
      var orderRef = db.collection("orders").doc();

      return db.runTransaction(function (txn) {
        var reserve = window.AtharInventory
          ? AtharInventory.decrementInTxn(txn, lines).then(function () { return true; }).catch(function (err) {
            var msg = String(err && err.message || err);
            if (msg.indexOf("inventory-missing") === 0) return false;
            throw err;
          })
          : Promise.resolve(false);

        return reserve.then(function (reserved) {
          var payload = {
            customerUid: user ? user.uid : null,
            guest: !user,
            status: "new",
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
            source: "web",
            stockReserved: !!reserved,
            stockRestored: false,
            statusHistory: [{
              from: null,
              to: "new",
              at: firebase.firestore.Timestamp.now(),
              by: user ? user.uid : null,
              note: "created"
            }]
          };
          txn.set(orderRef, payload);
          return { id: orderRef.id, total: total, subtotal: subtotal, stockReserved: !!reserved };
        });
      });
    });
  }

  function sortOrders(list) {
    return list.sort(function (a, b) {
      var ta = (a.createdAt && a.createdAt.toMillis && a.createdAt.toMillis()) || (a.createdAt && a.createdAt.seconds * 1000) || 0;
      var tb = (b.createdAt && b.createdAt.toMillis && b.createdAt.toMillis()) || (b.createdAt && b.createdAt.seconds * 1000) || 0;
      return tb - ta;
    });
  }

  function fetchAllOrders(max) {
    max = max || 500;
    var col = firebase.firestore().collection("orders");
    return col.orderBy("createdAt", "desc").limit(max).get().then(function (snap) {
      return snap.docs.map(function (d) {
        var data = d.data();
        data.id = d.id;
        return data;
      });
    }).catch(function () {
      return col.limit(max).get().then(function (snap) {
        return sortOrders(snap.docs.map(function (d) {
          var data = d.data();
          data.id = d.id;
          return data;
        }));
      });
    });
  }

  function fetchOrdersPage(opts) {
    opts = opts || {};
    var pageSize = opts.pageSize || 25;
    var col = firebase.firestore().collection("orders");
    var q = col.orderBy("createdAt", "desc").limit(pageSize);
    if (opts.cursor) q = col.orderBy("createdAt", "desc").startAfter(opts.cursor).limit(pageSize);
    return q.get().then(function (snap) {
      return {
        orders: snap.docs.map(function (d) {
          var data = d.data();
          data.id = d.id;
          return data;
        }),
        cursor: snap.docs.length ? snap.docs[snap.docs.length - 1] : null,
        done: snap.docs.length < pageSize
      };
    }).catch(function () {
      return fetchAllOrders(pageSize).then(function (orders) {
        return { orders: orders, cursor: null, done: true };
      });
    });
  }

  /**
   * Admin status change with transition guard, history, and one-time inventory restore.
   */
  function updateOrderStatus(orderId, nextStatus, note) {
    if (!Status) return Promise.reject(new Error("status-module-missing"));
    var user = firebase.auth().currentUser;
    if (!user) return Promise.reject({ code: "unauthenticated" });
    var db = firebase.firestore();
    var ref = db.collection("orders").doc(orderId);
    var target = Status.normalizeStatus(nextStatus);

    return db.runTransaction(function (txn) {
      return txn.get(ref).then(function (snap) {
        if (!snap.exists) throw new Error("order-missing");
        var order = snap.data();
        var from = Status.normalizeStatus(order.status);
        if (from === target) throw new Error("duplicate-status");
        if (!Status.canTransition(from, target)) throw new Error("invalid-transition");

        var history = Array.isArray(order.statusHistory) ? order.statusHistory.slice() : [];
        history.push({
          from: from,
          to: target,
          at: firebase.firestore.Timestamp.now(),
          by: user.uid,
          note: String(note || "").slice(0, 200)
        });

        var patch = {
          status: target,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          statusUpdatedAt: firebase.firestore.FieldValue.serverTimestamp(),
          statusUpdatedBy: user.uid,
          statusHistory: history
        };

        var chain = Promise.resolve({ restored: false, reserved: false });
        if (Status.restoresInventory(target) && window.AtharInventory) {
          chain = AtharInventory.restoreInTxn(txn, snap).then(function (restored) {
            return { restored: !!restored, reserved: false };
          });
        } else if (!order.stockReserved && !Status.restoresInventory(target) && window.AtharInventory &&
            (target === "confirmed" || target === "preparing")) {
          chain = AtharInventory.decrementInTxn(txn, order.items || []).then(function () {
            return { restored: false, reserved: true };
          }).catch(function (err) {
            var msg = String(err && err.message || err);
            if (msg.indexOf("inventory-missing") === 0) return { restored: false, reserved: false };
            throw err;
          });
        }

        return chain.then(function (flags) {
          if (flags.restored) {
            patch.stockRestored = true;
            patch.inventoryRestoredAt = firebase.firestore.FieldValue.serverTimestamp();
          }
          if (flags.reserved) patch.stockReserved = true;
          txn.update(ref, patch);
          return { id: orderId, from: from, to: target, restored: !!flags.restored, reserved: !!flags.reserved };
        });
      });
    });
  }

  function message(error) {
    var code = (error && error.code) || "";
    var msg = (error && error.message) || "";
    if (msg === "invalid-items") return "محتوى السلة غير صالح لإرسال الطلب. راجعي السلة ثم أعيدي المحاولة.";
    if (msg.indexOf("out-of-stock") === 0) return "الكمية غير متوفرة في المخزون. عدّلي السلة ثم أعيدي المحاولة.";
    if (msg === "invalid-transition") return "انتقال الحالة غير مسموح.";
    if (msg === "duplicate-status") return "الطلب بالفعل في هذه الحالة.";
    if (code === "permission-denied") return "تعذّر حفظ الطلب بسبب صلاحيات Firestore. انشري القواعد ثم أعيدي المحاولة.";
    if (code === "unavailable" || code === "deadline-exceeded" || code === "resource-exhausted") {
      return "تعذّر الاتصال لحفظ الطلب. تحققي من الشبكة ثم أعيدي المحاولة. السلة ما زالت كما هي.";
    }
    return "تعذّر إرسال طلب الدفع عند الاستلام. لم يُخصم أي مبلغ، والسلة ما زالت كما هي.";
  }

  window.PerfumeOrders = {
    placeCodOrder: placeCodOrder,
    fetchAllOrders: fetchAllOrders,
    fetchOrdersPage: fetchOrdersPage,
    updateOrderStatus: updateOrderStatus,
    orderValue: orderValue,
    message: message
  };
})();
