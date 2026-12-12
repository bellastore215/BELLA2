/* Inventory helpers — stock per size 20/30/40 on inventory/{productId}. Spark-safe (client transactions, no Functions). */
(function () {
  var SIZES = [20, 30, 40];
  var LOW = (window.AtharOrderStatus && AtharOrderStatus.LOW_STOCK_DEFAULT) || 3;

  function db() {
    return firebase.firestore();
  }

  function stockMap(data) {
    var src = (data && data.stock) || {};
    return {
      "20": Math.max(0, Number(src["20"] != null ? src["20"] : src[20]) || 0),
      "30": Math.max(0, Number(src["30"] != null ? src["30"] : src[30]) || 0),
      "40": Math.max(0, Number(src["40"] != null ? src["40"] : src[40]) || 0)
    };
  }

  function inventoryRef(productId) {
    return db().collection("inventory").doc(productId);
  }

  function fetchAll() {
    return db().collection("inventory").limit(500).get().then(function (snap) {
      return snap.docs.map(function (d) {
        var data = d.data() || {};
        data.id = d.id;
        data.productId = data.productId || d.id;
        data.stock = stockMap(data);
        return data;
      });
    });
  }

  function ensureFromProduct(product, txn) {
    var ref = inventoryRef(product.id);
    var read = txn ? txn.get(ref) : ref.get();
    return Promise.resolve(read).then(function (snap) {
      if (snap.exists) return snap;
      var stock = { "20": 0, "30": 0, "40": 0 };
      (product.variants || []).forEach(function (v) {
        var key = String(v.size);
        if (stock[key] != null) stock[key] = Math.max(0, Number(v.stock) || 0);
      });
      var payload = {
        productId: product.id,
        stock: stock,
        lowStockThreshold: LOW,
        updatedAt: firebase.firestore.FieldValue.serverTimestamp()
      };
      if (txn) txn.set(ref, payload);
      else return ref.set(payload).then(function () { return ref.get(); });
      return null;
    });
  }

  function upsertStock(productId, stock, threshold) {
    var payload = {
      productId: productId,
      stock: {
        "20": Math.max(0, Math.floor(Number(stock["20"]) || 0)),
        "30": Math.max(0, Math.floor(Number(stock["30"]) || 0)),
        "40": Math.max(0, Math.floor(Number(stock["40"]) || 0))
      },
      lowStockThreshold: threshold == null ? LOW : Math.max(0, Number(threshold) || 0),
      updatedAt: firebase.firestore.FieldValue.serverTimestamp()
    };
    return inventoryRef(productId).set(payload, { merge: true });
  }

  /** Decrement lines inside an existing transaction. Throws on oversell. */
  function decrementInTxn(txn, lines) {
    var byProduct = {};
    (lines || []).forEach(function (line) {
      var id = line.productId;
      if (!byProduct[id]) byProduct[id] = { "20": 0, "30": 0, "40": 0 };
      var key = String(line.size);
      if (byProduct[id][key] == null) throw new Error("invalid-size");
      byProduct[id][key] += Number(line.qty) || 0;
    });
    var ids = Object.keys(byProduct);
    return Promise.all(ids.map(function (id) {
      return txn.get(inventoryRef(id)).then(function (snap) {
        if (!snap.exists) throw new Error("inventory-missing:" + id);
        var stock = stockMap(snap.data());
        var need = byProduct[id];
        SIZES.forEach(function (sz) {
          var k = String(sz);
          if (stock[k] < need[k]) throw new Error("out-of-stock:" + id + ":" + k);
          stock[k] -= need[k];
        });
        txn.update(inventoryRef(id), {
          stock: stock,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      });
    }));
  }

  /** Restore lines if order had stockReserved and not yet restored. */
  function restoreInTxn(txn, orderSnap) {
    var order = orderSnap.data() || {};
    if (!order.stockReserved || order.stockRestored) return Promise.resolve(false);
    var byProduct = {};
    (order.items || []).forEach(function (line) {
      var id = line.productId;
      if (!byProduct[id]) byProduct[id] = { "20": 0, "30": 0, "40": 0 };
      var key = String(line.size);
      if (byProduct[id][key] != null) byProduct[id][key] += Number(line.qty) || 0;
    });
    var ids = Object.keys(byProduct);
    return Promise.all(ids.map(function (id) {
      return txn.get(inventoryRef(id)).then(function (snap) {
        if (!snap.exists) return;
        var stock = stockMap(snap.data());
        var add = byProduct[id];
        SIZES.forEach(function (sz) {
          var k = String(sz);
          stock[k] += add[k] || 0;
        });
        txn.update(inventoryRef(id), {
          stock: stock,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        });
      });
    })).then(function () { return true; });
  }

  function isLow(entry) {
    var thr = entry.lowStockThreshold != null ? Number(entry.lowStockThreshold) : LOW;
    var stock = stockMap(entry);
    return SIZES.some(function (sz) { return stock[String(sz)] <= thr; });
  }

  function lowStockList(entries) {
    return (entries || []).filter(isLow).map(function (e) {
      var stock = stockMap(e);
      var lows = SIZES.filter(function (sz) {
        var thr = e.lowStockThreshold != null ? Number(e.lowStockThreshold) : LOW;
        return stock[String(sz)] <= thr;
      }).map(function (sz) {
        return { size: sz, qty: stock[String(sz)] };
      });
      return { productId: e.productId || e.id, stock: stock, lows: lows, threshold: e.lowStockThreshold != null ? e.lowStockThreshold : LOW };
    });
  }

  window.AtharInventory = {
    SIZES: SIZES,
    fetchAll: fetchAll,
    upsertStock: upsertStock,
    ensureFromProduct: ensureFromProduct,
    decrementInTxn: decrementInTxn,
    restoreInTxn: restoreInTxn,
    stockMap: stockMap,
    isLow: isLow,
    lowStockList: lowStockList,
    inventoryRef: inventoryRef
  };
})();
