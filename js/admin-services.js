/* Admin-only Firestore services: products, activity, reports, notifications. */
(function () {
  function db() {
    return firebase.firestore();
  }

  function nowTs() {
    return firebase.firestore.FieldValue.serverTimestamp();
  }

  function docData(d) {
    var data = d.data() || {};
    data.id = d.id;
    return data;
  }

  function logActivity(action, meta) {
    var user = firebase.auth().currentUser;
    if (!user) return Promise.resolve();
    return db().collection("adminActivity").add({
      action: String(action || "").slice(0, 80),
      meta: meta || {},
      adminUid: user.uid,
      adminEmail: user.email || "",
      createdAt: nowTs()
    }).catch(function () { /* non-blocking */ });
  }

  function pushNotification(type, title, body, meta) {
    return db().collection("notifications").add({
      type: String(type || "info").slice(0, 40),
      title: String(title || "").slice(0, 120),
      body: String(body || "").slice(0, 400),
      meta: meta || {},
      read: false,
      createdAt: nowTs()
    }).catch(function () {});
  }

  function fetchActivity(max) {
    return db().collection("adminActivity").orderBy("createdAt", "desc").limit(max || 80).get()
      .then(function (snap) { return snap.docs.map(docData); })
      .catch(function () {
        return db().collection("adminActivity").limit(max || 80).get()
          .then(function (snap) { return snap.docs.map(docData); });
      });
  }

  function fetchNotifications(max) {
    return db().collection("notifications").orderBy("createdAt", "desc").limit(max || 50).get()
      .then(function (snap) { return snap.docs.map(docData); })
      .catch(function () {
        return db().collection("notifications").limit(max || 50).get()
          .then(function (snap) { return snap.docs.map(docData); });
      });
  }

  function markNotificationRead(id) {
    return db().collection("notifications").doc(id).update({
      read: true,
      readAt: nowTs()
    });
  }

  function fetchProducts() {
    return db().collection("products").limit(300).get().then(function (snap) {
      return snap.docs.map(docData);
    });
  }

  function saveProduct(product) {
    var id = product.id;
    if (!id) return Promise.reject(new Error("product-id-required"));
    var ref = db().collection("products").doc(id);
    return ref.get().then(function (snap) {
      var payload = Object.assign({}, product, {
        id: id,
        updatedAt: nowTs()
      });
      if (!snap.exists) payload.createdAt = nowTs();
      return ref.set(payload, { merge: true });
    }).then(function () {
      return logActivity("product_save", { productId: id, name: product.name || "" });
    });
  }

  function deactivateProduct(productId) {
    return db().collection("products").doc(productId).set({
      id: productId,
      active: false,
      updatedAt: nowTs()
    }, { merge: true }).then(function () {
      return logActivity("product_deactivate", { productId: productId });
    });
  }

  function uploadProductImage(productId, file) {
    if (!firebase.storage) return Promise.reject(new Error("storage-missing"));
    var safe = String(productId || "product").replace(/[^a-zA-Z0-9_-]/g, "_");
    var ext = (file.name && file.name.split(".").pop()) || "jpg";
    var path = "products/" + safe + "/" + Date.now() + "." + ext.toLowerCase();
    var ref = firebase.storage().ref().child(path);
    return ref.put(file).then(function () { return ref.getDownloadURL(); });
  }

  function seedCatalog() {
    return PerfumeData.loadProducts().then(function (products) {
      var brandName = function (brandId) {
        var brands = PerfumeData.brands || [];
        var found = brands.find(function (b) { return b.id === brandId; });
        return found ? found.name : brandId;
      };
      return Promise.all(products.map(function (p) {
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
          updatedAt: nowTs()
        };
        var pref = db().collection("products").doc(p.id);
        return pref.get().then(function (snap) {
          if (!snap.exists) payload.createdAt = nowTs();
          return pref.set(payload, { merge: true });
        }).then(function () {
          var stock = { "20": 0, "30": 0, "40": 0 };
          (p.variants || []).forEach(function (v) {
            stock[String(v.size)] = Math.max(0, Number(v.stock) || 0);
          });
          return AtharInventory.upsertStock(p.id, stock, AtharOrderStatus.LOW_STOCK_DEFAULT);
        });
      }));
    }).then(function () {
      return logActivity("catalog_seed", {});
    });
  }

  function fetchReports(max) {
    return db().collection("reports").orderBy("generatedAt", "desc").limit(max || 40).get()
      .then(function (snap) { return snap.docs.map(docData); })
      .catch(function () {
        return db().collection("reports").limit(max || 40).get()
          .then(function (snap) { return snap.docs.map(docData); });
      });
  }

  function saveReport(report) {
    var user = firebase.auth().currentUser;
    var payload = Object.assign({}, report, {
      generatedAt: nowTs(),
      generatedBy: user ? user.uid : null,
      generatedByEmail: user ? (user.email || "") : ""
    });
    return db().collection("reports").add(payload).then(function (ref) {
      return logActivity("report_generate", { reportId: ref.id, period: report.period || "" }).then(function () {
        return ref.id;
      });
    });
  }

  window.AtharAdminServices = {
    logActivity: logActivity,
    pushNotification: pushNotification,
    fetchActivity: fetchActivity,
    fetchNotifications: fetchNotifications,
    markNotificationRead: markNotificationRead,
    fetchProducts: fetchProducts,
    saveProduct: saveProduct,
    deactivateProduct: deactivateProduct,
    uploadProductImage: uploadProductImage,
    seedCatalog: seedCatalog,
    fetchReports: fetchReports,
    saveReport: saveReport
  };
})();
