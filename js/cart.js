(function () {
  var KEY = "atheer-cart-v2";
  var memory = [];
  var persist = true;
  var listeners = [];

  function read() {
    if (!persist) return memory.slice();
    try {
      var raw = localStorage.getItem(KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (error) {
      persist = false;
      return memory.slice();
    }
  }

  function write(items) {
    memory = items.slice();
    if (persist) {
      try {
        localStorage.setItem(KEY, JSON.stringify(items));
      } catch (error) {
        persist = false;
      }
    }
    listeners.forEach(function (fn) { fn(items.slice()); });
  }

  function keyOf(item) {
    return item.variantId || (item.productId + ":" + item.size);
  }

  window.PerfumeCart = {
    get: read,
    count: function () {
      return read().reduce(function (sum, item) {
        return sum + (Number(item.quantity) || 0);
      }, 0);
    },
    add: function (item) {
      var items = read();
      var key = keyOf(item);
      var found = items.find(function (entry) { return keyOf(entry) === key; });
      var qty = Math.max(1, Number(item.quantity) || 1);
      var stock = item.stock == null ? null : Number(item.stock);
      var already = found ? found.quantity : 0;
      if (stock != null && already + qty > stock) qty = Math.max(0, stock - already);
      if (qty <= 0) return { items: items, added: 0, limited: true };
      if (found) {
        found.quantity += qty;
        found.unitPrice = item.unitPrice;
        found.variantId = item.variantId;
        found.stock = stock;
      } else {
        items.push({
          variantId: item.variantId,
          productId: item.productId,
          name: item.name,
          brand: item.brand,
          brandId: item.brandId,
          size: item.size,
          unitPrice: item.unitPrice,
          currency: item.currency,
          quantity: qty,
          stock: stock,
          mock: true
        });
      }
      write(items);
      return { items: items, added: qty, limited: stock != null && already + qty >= stock && qty < (Number(item.quantity) || 1) };
    },
    setQty: function (key, quantity, stock) {
      var qty = Number(quantity);
      if (!(qty > 0)) {
        write(read().filter(function (item) { return keyOf(item) !== key; }));
        return { removed: true, quantity: 0, capped: false };
      }
      var capped = stock != null && qty > Number(stock);
      if (capped) qty = Number(stock);
      var items = read().map(function (item) {
        if (keyOf(item) === key) item.quantity = qty;
        return item;
      });
      write(items);
      return { removed: false, quantity: qty, capped: capped };
    },
    remove: function (key) {
      write(read().filter(function (item) { return keyOf(item) !== key; }));
    },
    subscribe: function (fn) {
      listeners.push(fn);
    }
  };
})();
