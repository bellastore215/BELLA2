(function () {
  var dataApi = window.PerfumeData;
  var cartApi = window.PerfumeCart;
  var state = { products: [], ready: false };
  var authMode = "login";
  var authNotice = "";
  var authNoticeOk = false;
  var discover = { family: "", occasion: "", brand: "" };
  var toastTimer = 0;
  var main = document.getElementById("main");

  var ICONS = {
    layers: '<path d="M12 2 2 7l10 5 10-5-10-5Z"/><path d="m2 17 10 5 10-5"/><path d="m2 12 10 5 10-5"/>',
    tag: '<path d="M12 2H2v10l9.3 9.3a2.4 2.4 0 0 0 3.4 0l6.6-6.6a2.4 2.4 0 0 0 0-3.4L12 2Z"/><path d="M7 7h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
    package: '<path d="M21 16V8a2 2 0 0 0-1-1.7l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.7l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    chevron: '<path d="m15 18-6-6 6-6"/>',
    chevronRight: '<path d="m9 18 6-6-6-6"/>',
    cash: '<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/>',
    card: '<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/>'
  };

  var PAGES = {
    "/about": {
      title: "عن المتجر",
      paragraphs: [
        "ELORA واجهة لمتجر يبيع عطور المصممين بأحجام صغيرة: 20 و30 و40 مل.",
        "نقدم تجربة تسوّق عربية فاخرة مع دعم الدفع عند الاستلام.",
        "لا ندّعي تصنيع العطور، ولا وكالة رسمية، ولا تفويضاً من العلامات المعروضة."
      ]
    },
    "/contact": {
      title: "دعم العملاء",
      paragraphs: [
        "هذه صفحة دعم العملاء.",
        "لم يُضبط بريد أو هاتف أو عنوان لهذا المتجر بعد.",
        "ستظهر وسيلة التواصل هنا عند إضافتها من إعدادات المتجر."
      ]
    },
    "/shipping": {
      title: "التوصيل",
      paragraphs: [
        "هذه صفحة التوصيل.",
        "يمكن التحقق من الطلبية قبل الاستلام.",
        "يمكن إلغاء الطلبية مجانًا إذا تأخر التوصيل عن 3 أيام.",
        "رسوم التوصيل ₪20، وتُضاف إلى إجمالي الطلب. مدة الشحن غير متوفرة حالياً."
      ]
    },
    "/returns": {
      title: "الإرجاع",
      paragraphs: [
        "سياسة الإرجاع لم تُنشر بعد.",
        "لا نعرض مدة إرجاع أو استثناءات غير مؤكدة."
      ]
    },
    "/privacy": {
      title: "الخصوصية",
      paragraphs: [
        "هذه النسخة تحفظ السلة محلياً في المتصفح فقط.",
        "لا يُرسل النموذج الحالي بياناتك إلى خادم، لأن الواجهة الخلفية غير مربوطة."
      ]
    },
    "/terms": {
      title: "الشروط والأحكام",
      paragraphs: [
        "الواجهة الحالية للتطوير والمعاينة.",
        "الأسعار والتوفر المعروضة بيانات تجريبية، وليست عرضاً للبيع."
      ]
    }
  };

  function h(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (key) {
      var value = attrs[key];
      if (value == null || value === false) return;
      if (key === "class") node.className = value;
      else node.setAttribute(key, value === true ? "" : String(value));
    });
    (children || []).forEach(function (child) {
      if (child == null || child === false) return;
      node.appendChild(child.nodeType ? child : document.createTextNode(String(child)));
    });
    return node;
  }

  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function svgWrap(markup) {
    var host = h("span", { class: "svg-host" });
    host.innerHTML = markup;
    return host;
  }

  function icon(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">' + ICONS[name] + "</svg>";
  }

  function productPhoto(product) {
    if (!product || !product.image) return null;
    return h("img", {
      class: "bottle-photo",
      src: product.image,
      alt: product.imageAlt || product.name,
      loading: "lazy",
      decoding: "async"
    });
  }

  function neutralPhoto(label) {
    var box = h("span", { class: "photo-fallback" });
    box.setAttribute("role", "img");
    box.setAttribute("aria-label", label || "الصورة غير متاحة");
    return box;
  }

  function referenceNote() {
    return h("span", { class: "visual-note" }, ["صورة مرجعية"]);
  }

  function parseRoute() {
    var raw = (location.hash || "#/").replace(/^#/, "");
    if (!raw) raw = "/";
    var q = raw.indexOf("?");
    var path = q === -1 ? raw : raw.slice(0, q);
    var params = new URLSearchParams(q === -1 ? "" : raw.slice(q + 1));
    if (path.charAt(0) !== "/") path = "/" + path;
    return { path: path, params: params };
  }

  function sectionId(route) {
    var id = route.path.replace(/^\//, "");
    return { collection: 1, sizes: 1, brands: 1, discover: 1, why: 1 }[id] ? id : "";
  }

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function scrollBehavior() {
    return prefersReducedMotion() ? "auto" : "smooth";
  }

  function normalize(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[’']/g, "")
      .replace(/[àáâä]/g, "a")
      .replace(/[ìíîï]/g, "i")
      .replace(/[òóôö]/g, "o")
      .replace(/[èéêë]/g, "e")
      .replace(/[أإآ]/g, "ا")
      .replace(/ة/g, "ه")
      .replace(/ى/g, "ي")
      .replace(/\s+/g, " ")
      .trim();
  }

  function brandById(id) {
    return dataApi.brands.find(function (brand) { return brand.id === id; }) || null;
  }

  function brandName(id) {
    var brand = brandById(id);
    return brand ? brand.name : "";
  }

  function getProduct(id) {
    return state.products.find(function (product) { return product.id === id; }) || null;
  }

  function findVariant(productId, size) {
    var product = getProduct(productId);
    if (!product) return null;
    return product.variants.find(function (item) { return item.size === Number(size); }) || null;
  }

  function sellingOf(item) {
    var variant = findVariant(item.productId, item.size);
    if (variant && variant.price != null) return variant.price;
    return Number(item.unitPrice) || 0;
  }

  function priceQuote(variant) {
    if (!variant || variant.price == null) return null;
    var verified = variant.referenceVerified === true && variant.referencePrice != null;
    return PerfumePricing.quote(variant.price, verified ? variant.referencePrice : null);
  }

  function renderPrice(parent, variant) {
    clear(parent);
    var quote = priceQuote(variant);
    if (!quote) {
      parent.appendChild(h("span", {}, ["السعر غير متوفر"]));
      return;
    }
    var symbol = dataApi.store.currencyLabel;
    var pair = h("span", { class: "price-pair" });
    if (quote.hasReference) {
      var struck = h("s", { class: "price-ref" });
      struck.appendChild(h("bdi", { dir: "ltr" }, [PerfumePricing.formatMoney(quote.referencePrice, symbol)]));
      pair.appendChild(struck);
      pair.appendChild(h("span", { class: "price-ref-label" }, ["مرجعي"]));
    }
    pair.appendChild(h("bdi", { dir: "ltr", class: "price-sell" }, [PerfumePricing.formatMoney(quote.sellingPrice, symbol)]));
    if (quote.hasReference) {
      pair.appendChild(h("span", { class: "discount-badge" }, [PerfumePricing.formatPercent(quote.discountPercent) + "٪"]));
    }
    if (variant.mock) pair.appendChild(h("span", { class: "mock-tag" }, ["تجريبي"]));
    var spoken = "سعر البيع " + PerfumePricing.formatMoney(quote.sellingPrice, symbol);
    if (quote.hasReference) {
      spoken += ". السعر المرجعي " + PerfumePricing.formatMoney(quote.referencePrice, symbol) + "، أقل بنسبة " + PerfumePricing.formatPercent(quote.discountPercent) + "٪. ليس سعراً سابقاً.";
    }
    pair.setAttribute("aria-label", spoken);
    parent.appendChild(pair);
  }

  function startingVariant(product) {
    var priced = product.variants.filter(function (variant) { return variant.price != null; });
    var stocked = priced.filter(function (variant) { return variant.inStock; });
    var pool = stocked.length ? stocked : priced;
    if (!pool.length) return null;
    return pool.reduce(function (min, variant) {
      return variant.price < min.price ? variant : min;
    }, pool[0]);
  }

  function initialSize(product, preferred) {
    var pref = Number(preferred);
    if (product.variants.some(function (variant) { return variant.size === pref; })) return pref;
    var available = product.variants.find(function (variant) { return variant.inStock; });
    return (available || product.variants[0]).size;
  }

  function productHref(id, size) {
    return "#/product/" + encodeURIComponent(id) + (size ? "?size=" + size : "");
  }

  function cartPhrase(count) {
    if (!count) return "السلة، فارغة";
    if (count === 1) return "السلة، عنصر واحد";
    if (count === 2) return "السلة، عنصران";
    if (count <= 10) return "السلة، " + count + " عناصر";
    return "السلة، " + count + " عنصراً";
  }

  function syncBadges() {
    var count = cartApi.count();
    document.querySelectorAll("[data-cart-badge]").forEach(function (badge) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
    });
    document.querySelectorAll("[data-cart-aria]").forEach(function (link) {
      link.setAttribute("aria-label", cartPhrase(count));
    });
    document.querySelectorAll("[data-cart-sr]").forEach(function (node) {
      node.textContent = count ? "، " + count : "، فارغة";
    });
  }

  function pageTitle(route) {
    var name = dataApi.store.name;
    if (sectionId(route) || route.path === "/") return name + " — فخامتك، بحجمك";
    if (route.path === "/search") return "البحث — " + name;
    if (route.path === "/catalog") return "الكتالوج — " + name;
    if (route.path === "/cart") return "السلة — " + name;
    if (route.path === "/account") return "حسابي — " + name;
    if (route.path === "/checkout") return "إتمام الطلب — " + name;
    if (route.path.indexOf("/product/") === 0) {
      var product = getProduct(decodeURIComponent(route.path.split("/")[2] || ""));
      return product ? product.name + " — " + brandName(product.brandId) : "المنتج — " + name;
    }
    if (PAGES[route.path]) return PAGES[route.path].title + " — " + name;
    return "الصفحة غير موجودة — " + name;
  }

  function syncChrome(route) {
    var key = "";
    if (sectionId(route) || route.path === "/") key = "/";
    else if (route.path === "/search") key = "/search";
    else if (route.path === "/catalog" || route.path.indexOf("/product/") === 0) key = "/catalog";
    else if (route.path === "/cart" || route.path === "/checkout") key = "/cart";
    document.querySelectorAll("[data-nav]").forEach(function (el) {
      if (el.getAttribute("data-nav") === key) el.setAttribute("aria-current", "page");
      else el.removeAttribute("aria-current");
    });
    document.title = pageTitle(route);
    syncBadges();
    syncAccountLink();
  }

  function syncAccountLink() {
    var label = "حسابي";
    var auth = window.AtheerAuth;
    if (auth && auth.ready() && auth.current()) {
      var account = auth.current();
      var name = String(account.displayName || "").trim().split(/\s+/)[0];
      if (name) label = name;
    }
    document.querySelectorAll("[data-account-link]").forEach(function (el) {
      el.textContent = label;
    });
  }

  function askRemoveFromCart(item) {
    if (!item || document.getElementById("cart-confirm")) return;
    var previous = document.activeElement;
    var overlay = h("div", { class: "confirm-overlay", id: "cart-confirm" });
    var dialog = h("div", {
      class: "confirm-dialog",
      role: "alertdialog",
      "aria-modal": "true",
      "aria-labelledby": "cart-confirm-title"
    });
    var yes = h("button", { type: "button", class: "btn" }, ["نعم، احذف المنتج"]);
    var no = h("button", { type: "button", class: "btn confirm-cancel" }, ["إلغاء"]);
    dialog.appendChild(h("h2", { id: "cart-confirm-title" }, ["هل أنت متأكد من حذف هذا المنتج من السلة؟"]));
    dialog.appendChild(h("div", { class: "confirm-actions" }, [yes, no]));
    overlay.appendChild(dialog);
    document.body.appendChild(overlay);

    function close() {
      document.removeEventListener("keydown", onKey);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      if (previous && typeof previous.focus === "function") previous.focus();
    }

    function commit() {
      close();
      cartApi.remove(cartKey(item));
      showToast("تمت إزالة " + item.name + " بحجم " + item.size + " مل من السلة");
    }

    function onKey(event) {
      if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    }

    yes.addEventListener("click", commit);
    no.addEventListener("click", close);
    overlay.addEventListener("click", function (event) {
      if (event.target === overlay) close();
    });
    document.addEventListener("keydown", onKey);
    no.focus();
  }

  function showToast(message) {
    var toast = document.getElementById("toast");
    clear(toast);
    toast.appendChild(document.createTextNode(message + " "));
    toast.appendChild(h("a", { href: "#/cart" }, ["عرض السلة"]));
    toast.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      toast.classList.remove("is-visible");
    }, 3200);
  }

  function sizeButton(variant, selected) {
    var button = h("button", {
      type: "button",
      class: "size-choice",
      "data-size-input": true,
      "data-size": String(variant.size),
      "aria-pressed": selected ? "true" : "false",
      "aria-label": variant.size + " مل" + (variant.inStock ? "" : "، غير متوفر")
    }, [h("span", {}, [variant.size + " مل"])]);
    if (!variant.inStock) button.disabled = true;
    return button;
  }

  function syncCard(card) {
    var product = getProduct(card.getAttribute("data-product-id"));
    var selected = card.querySelector("[data-size-input][aria-pressed='true']");
    if (!product || !selected) return;
    var size = Number(selected.getAttribute("data-size"));
    var variant = product.variants.find(function (item) { return item.size === size; });
    var priceLine = card.querySelector("[data-selected-price]");
    var stockLine = card.querySelector("[data-stock]");
    var addButton = card.querySelector("[data-add]");
    var available = !!(variant && variant.inStock && variant.price != null);
    renderPrice(priceLine, variant);
    var qtyInput = card.querySelector("[data-qty-input]");
    if (qtyInput && variant && variant.stock != null) {
      qtyInput.max = String(variant.stock);
      if (Number(qtyInput.value) > variant.stock) qtyInput.value = String(Math.max(variant.stock, 1));
    }
    stockLine.textContent = available ? "متوفر" : "غير متوفر";
    stockLine.classList.toggle("is-out", !available);
    addButton.disabled = !available;
    card.querySelectorAll("[data-product-link]").forEach(function (link) {
      link.href = productHref(product.id, size);
    });
  }

  function productCard(product, preferredSize) {
    var size = initialSize(product, preferredSize);
    var card = h("article", { class: "product-card", "data-product-card": true, "data-product-id": product.id });
    var visual = h("a", {
      class: "product-visual",
      href: productHref(product.id, size),
      "data-product-link": true
    }, [h("span", { class: "sr-only" }, [product.image ? "عرض " + product.name : "عرض " + product.name + "، رسم توضيحي"])]);
    var photo = productPhoto(product);
    visual.appendChild(photo || neutralPhoto(product.name));
    if (photo && product.imageReference) visual.appendChild(referenceNote());
    var body = h("div", { class: "product-body" });
    body.appendChild(h("p", { class: "brand", lang: "en", dir: "ltr", translate: "no" }, [brandName(product.brandId)]));
    body.appendChild(h("h3", {}, [
      h("a", { href: productHref(product.id, size), "data-product-link": true, lang: "en", dir: "ltr" }, [product.name])
    ]));
    var field = h("fieldset", { class: "sizes" }, [h("legend", { class: "sr-only" }, ["اختر الحجم"])]);
    product.variants.forEach(function (variant) {
      field.appendChild(sizeButton(variant, variant.size === size));
    });
    body.appendChild(field);
    body.appendChild(h("p", { class: "selected-price", "data-selected-price": true }));
    body.appendChild(h("p", { class: "stock", "data-stock": true }));
    body.appendChild(h("button", { type: "button", class: "btn btn-block", "data-add": true }, ["أضف إلى السلة"]));
    card.appendChild(visual);
    card.appendChild(body);
    syncCard(card);
    return card;
  }

  function productList(products, options) {
    var carousel = options && options.carousel;
    var preferred = options && options.preferredSize;
    var wrap = h("div", carousel
      ? { class: "product-scroller", id: "collection-scroller" }
      : { class: "product-grid" });
    products.forEach(function (product) {
      wrap.appendChild(productCard(product, preferred));
    });
    return wrap;
  }

  function footer() {
    return h("footer", { class: "site-footer" }, [
      h("div", { class: "footer-grid" }, [
        h("div", {}, [
          h("p", { class: "footer-name" }, [dataApi.store.name]),
          h("p", {}, ["متجر لعطور المصممين بأحجام 20 و30 و40 مل. الأسعار الظاهرة في هذه النسخة تجريبية."])
        ]),
        h("nav", { "aria-label": "عن المتجر" }, [
          h("h2", {}, ["المتجر"]),
          h("a", { href: "#/about" }, ["عن المتجر"]),
          h("a", { href: "#/contact" }, ["تواصل"])
        ]),
        h("nav", { "aria-label": "السياسات" }, [
          h("h2", {}, ["السياسات"]),
          h("a", { href: "#/shipping" }, ["الشحن"]),
          h("a", { href: "#/returns" }, ["الإرجاع"]),
          h("a", { href: "#/privacy" }, ["الخصوصية"]),
          h("a", { href: "#/terms" }, ["الشروط والأحكام"]),
          h("a", { href: "admin/" }, ["لوحة الإدارة"])
        ])
      ])
    ]);
  }

  function renderHome() {
    var page = h("div", { id: "page-home" });
    var featured = state.products.filter(function (product) { return product.featured; });
    var hero = h("section", { class: "hero container" }, [
      h("div", { class: "hero-copy" }, [
        h("p", { class: "eyebrow" }, ["ELORA"]),
        h("h1", {}, ["فخامتك، بحجمك"]),
        h("p", { class: "desc" }, ["عطرك المفضل، بطريقتك — اكتشف عطور المصممين بأحجام صغيرة تناسب ذوقك وميزانيتك."]),
        h("div", { class: "hero-actions" }, [
          h("a", { class: "btn", href: "#collection" }, ["تسوّق العطور"]),
          h("p", { class: "sizes-note" }, ["20 مل · 30 مل · 40 مل"])
        ])
      ]),
      h("figure", { class: "hero-frame" }, [
        h("img", {
          class: "bottle-photo",
          src: "public/images/perfumes/hero.jpg?v=3",
          width: "1600",
          height: "900",
          alt: "صورة لعبوات Gucci Flora وDior Sauvage وAcqua di Giò على شرفة مطلة على البحر. المنتجات المعروضة تقطير وليست عبوات مختومة"
        }),
        h("figcaption", { class: "visual-note" }, ["صورة مرجعية"])
      ])
    ]);
    page.appendChild(hero);

    var collection = h("section", { class: "section container", id: "collection" });
    var controls = h("div", { class: "carousel-controls" }, [
      h("button", { type: "button", "data-carousel": "prev", "aria-label": "المنتجات السابقة", "aria-controls": "collection-scroller" }, [
        svgWrap(icon("chevronRight"))
      ]),
      h("button", { type: "button", "data-carousel": "next", "aria-label": "المنتجات التالية", "aria-controls": "collection-scroller" }, [
        svgWrap(icon("chevron"))
      ])
    ]);
    collection.appendChild(h("div", { class: "section-head" }, [
      h("div", {}, [
        h("h2", {}, ["عطور تستحق التجربة"]),
        h("p", { class: "lede" }, ["اختيارات مميزة لعطرك القادم"]),
        h("p", { class: "mock-note" }, ["الأسعار والتوفر بيانات تجريبية. السعر المشطوب سعر مرجعي (سعر البيع × 1.20)، وليس سعراً سابقاً."])
      ]),
      controls
    ]));
    if (!featured.length) {
      collection.appendChild(h("p", { class: "empty-note" }, ["لا توجد منتجات في هذه المجموعة."]));
    } else {
      collection.appendChild(productList(featured, { carousel: true }));
    }
    page.appendChild(collection);

    page.appendChild(sizeSection());
    page.appendChild(brandSection());
    page.appendChild(discoverSection());
    page.appendChild(whySection());
    page.appendChild(h("section", { class: "section container" }, [
      h("div", { class: "final-cta" }, [
        h("h2", {}, ["عطرك القادم بانتظارك"]),
        h("p", {}, ["اكتشف مجموعتنا واختر الحجم الذي يناسبك."]),
        h("a", { class: "btn", href: "#/catalog" }, ["ابدأ التسوّق"])
      ])
    ]));
    page.appendChild(h("div", { class: "container" }, [footer()]));
    clear(main);
    main.appendChild(page);
    updateCarouselButtons();
  }

  function sizeSection() {
    var sizes = [
      { ml: 20, text: "حجم صغير لتجربة عطرك المفضل", cta: "اكتشف 20 مل", image: "public/images/perfumes/size-20.jpg" },
      { ml: 30, text: "حجم عملي لعطرك المفضل", cta: "اكتشف 30 مل", image: "public/images/perfumes/size-30.jpg" },
      { ml: 40, text: "حجم أكبر لمن يريد المزيد", cta: "اكتشف 40 مل", image: "public/images/perfumes/size-40.jpg" }
    ];
    var section = h("section", { class: "section container", id: "sizes" }, [
      h("div", { class: "section-head" }, [
        h("div", {}, [
          h("h2", {}, ["حجم يناسبك"]),
          h("p", { class: "lede" }, ["نفس شغف العطر، بحجم تختاره أنت."])
        ])
      ])
    ]);
    var grid = h("div", { class: "size-grid" });
    sizes.forEach(function (size) {
      var card = h("a", { class: "size-card", href: "#/catalog?size=" + size.ml }, [
        h("span", { class: "bottle-stage" }, [
          h("img", {
            class: "bottle-photo",
            src: size.image,
            alt: "صورة فوتوغرافية لعبوة عطر زجاجية صغيرة بحجم " + size.ml + " مل، وليست عبوة مصنع مختومة"
          })
        ]),
        h("span", { class: "size-copy" }, [
          h("span", { class: "size-figure" }, [size.ml + " مل"]),
          h("span", { class: "size-text" }, [size.text]),
          h("span", { class: "size-cta" }, [size.cta, svgWrap(icon("chevron"))])
        ])
      ]);
      grid.appendChild(card);
    });
    section.appendChild(grid);
    return section;
  }

  function brandSection() {
    var section = h("section", { class: "section container", id: "brands" }, [
      h("div", { class: "section-head" }, [
        h("div", {}, [
          h("h2", {}, ["اكتشف عطرك من أشهر البراندات"]),
          h("p", { class: "lede" }, ["الأسماء تشير إلى العطور المعروضة، دون شراكة أو تفويض رسمي."])
        ])
      ])
    ]);
    var grid = h("div", { class: "brand-grid" });
    dataApi.brands.forEach(function (brand) {
      var samples = state.products.filter(function (item) {
        return item.brandId === brand.id && item.image && item.imageReference;
      });
      var sample = samples.filter(function (item) { return item.id === "gucci-flora"; })[0] || samples[0];
      var stage = sample ? productPhoto(sample) : neutralPhoto(brand.name);
      var stageNode = h("span", { class: "bottle-stage" }, [stage]);
      if (sample) stageNode.appendChild(referenceNote());
      grid.appendChild(h("a", { class: "brand-card", href: "#/catalog?brand=" + brand.id, "data-brand": brand.id }, [
        stageNode,
        h("span", { class: "brand-copy" }, [
          h("span", { class: "brand-kicker" }, ["مجموعة عطور"]),
          h("span", { class: "brand-name", lang: "en", dir: "ltr", translate: "no" }, [brand.name])
        ])
      ]));
    });
    section.appendChild(grid);
    return section;
  }

  function chipButton(group, id, label) {
    return h("button", {
      type: "button",
      class: "chip",
      "data-chip": true,
      "data-group": group,
      "data-value": id,
      "aria-pressed": discover[group] === id ? "true" : "false"
    }, [label]);
  }

  function discoverSection() {
    var section = h("section", { class: "section container", id: "discover" }, [
      h("div", { class: "section-head" }, [
        h("div", {}, [h("h2", {}, ["أي عطر يشبه ذوقك؟"])])
      ])
    ]);
    var family = h("fieldset", { class: "filter-group" }, [h("legend", {}, ["العائلة العطرية"])]);
    var familyChips = h("div", { class: "chips" });
    dataApi.families.forEach(function (item) {
      familyChips.appendChild(chipButton("family", item.id, item.label));
    });
    family.appendChild(familyChips);
    var occasion = h("fieldset", { class: "filter-group" }, [h("legend", {}, ["المناسبة"])]);
    var occasionChips = h("div", { class: "chips" });
    dataApi.occasions.forEach(function (item) {
      occasionChips.appendChild(chipButton("occasion", item.id, item.label));
    });
    occasion.appendChild(occasionChips);
    var brand = h("fieldset", { class: "filter-group" }, [h("legend", {}, ["البراند"])]);
    var brandChips = h("div", { class: "chips" });
    dataApi.brands.forEach(function (item) {
      brandChips.appendChild(chipButton("brand", item.id, item.name));
    });
    brand.appendChild(brandChips);
    section.appendChild(family);
    section.appendChild(occasion);
    section.appendChild(brand);
    section.appendChild(h("div", { id: "discover-results", "aria-live": "polite" }));
    return section;
  }

  function dataSupports(key) {
    return state.products.some(function (product) {
      return product[key] != null && product[key] !== "";
    });
  }

  function renderDiscoverResults() {
    var box = document.getElementById("discover-results");
    if (!box) return;
    clear(box);
    var missing = [];
    if (discover.family && !dataSupports("family")) missing.push("العائلة العطرية");
    if (discover.occasion && !dataSupports("occasion")) missing.push("المناسبة");
    if (missing.length) {
      box.appendChild(h("p", { class: "empty-note" }, [
        "لا تتوفر بيانات موثّقة عن " + missing.join(" و") + "، لذلك لا يمكن عرض نتائج لهذا الاختيار."
      ]));
      if (discover.brand) {
        box.appendChild(h("p", { class: "link-row" }, [
          h("a", { class: "text-link", href: "#/catalog?brand=" + discover.brand }, ["تصفح " + brandName(discover.brand)])
        ]));
      }
      return;
    }
    if (!discover.brand) {
      box.appendChild(h("p", { class: "empty-note" }, [
        "اختر برانداً لعرض العطور المتاحة. تصنيفات العائلة والمناسبة غير مضافة لأن المعلومات غير موثّقة."
      ]));
      return;
    }
    var list = state.products.filter(function (product) { return product.brandId === discover.brand; });
    if (!list.length) {
      box.appendChild(h("p", { class: "empty-note" }, ["لا توجد عطور لهذا البراند."]));
      return;
    }
    box.appendChild(h("p", { class: "mock-note" }, ["الأسعار والتوفر بيانات تجريبية."]));
    box.appendChild(productList(list, { carousel: false }));
  }

  function whySection() {
    var items = [
      ["layers", "أحجام متعددة", "ثلاث عبوات: 20 و30 و40 مل، لتختار ما يناسب استخدامك."],
      ["tag", "أسعار واضحة", "سعر الحجم الذي تحدده يظهر قبل الإضافة إلى السلة."],
      ["info", "معلومات دقيقة عن العطور", "نعرض اسم العطر والبراند المتوفرين، دون ملاحظات غير موثّقة."],
      ["package", "تغليف مناسب للشحن", "تُجهَّز العبوات للنقل. تفاصيل الشحن تُنشر عند تفعيل الطلبات."]
    ];
    var section = h("section", { class: "section container", id: "why" }, [
      h("div", { class: "section-head" }, [
        h("div", {}, [h("h2", {}, ["لماذا تتسوق من هنا"])])
      ])
    ]);
    var grid = h("div", { class: "benefits" });
    items.forEach(function (item) {
      grid.appendChild(h("article", { class: "benefit" }, [
        svgWrap(icon(item[0])),
        h("h3", {}, [item[1]]),
        h("p", {}, [item[2]])
      ]));
    });
    section.appendChild(grid);
    return section;
  }

  function catalogHref(updates) {
    var params = new URLSearchParams(parseRoute().params.toString());
    Object.keys(updates).forEach(function (key) {
      if (!updates[key]) params.delete(key);
      else params.set(key, updates[key]);
    });
    var query = params.toString();
    return "#/catalog" + (query ? "?" + query : "");
  }

  function renderCatalog(route) {
    var size = route.params.get("size") || "";
    var brand = route.params.get("brand") || "";
    var list = state.products.filter(function (product) {
      if (brand && product.brandId !== brand) return false;
      if (size && !product.variants.some(function (variant) { return String(variant.size) === size; })) return false;
      return true;
    });
    var title = "المجموعة";
    if (brand && size) title = brandName(brand) + " — " + size + " مل";
    else if (brand) title = brandName(brand);
    else if (size) title = "عطور " + size + " مل";
    var page = h("div", { id: "page-catalog", class: "container" });
    page.appendChild(h("header", { class: "page-head" }, [
      h("h1", {}, [title]),
      h("p", {}, ["اختر الحجم على البطاقة. الأحجام غير المتوفرة معطّلة."]),
      h("p", { class: "mock-note" }, ["الأسعار والتوفر بيانات تجريبية للتطوير."])
    ]));
    var sizeChips = h("div", { class: "chips", role: "group", "aria-label": "تصفية حسب الحجم" });
    [{ id: "", label: "كل الأحجام" }, { id: "20", label: "20 مل" }, { id: "30", label: "30 مل" }, { id: "40", label: "40 مل" }].forEach(function (item) {
      var current = item.id === size;
      sizeChips.appendChild(h("a", {
        class: "chip",
        href: catalogHref({ size: item.id }),
        "aria-current": current ? "true" : false
      }, [item.label]));
    });
    var brandChips = h("div", { class: "chips", role: "group", "aria-label": "تصفية حسب البراند" });
    [{ id: "", label: "كل البراندات" }].concat(dataApi.brands.map(function (item) {
      return { id: item.id, label: item.name };
    })).forEach(function (item) {
      brandChips.appendChild(h("a", {
        class: "chip",
        href: catalogHref({ brand: item.id }),
        "aria-current": item.id === brand ? "true" : false,
        lang: item.id ? "en" : false,
        dir: item.id ? "ltr" : false
      }, [item.label]));
    });
    page.appendChild(h("div", { class: "stack" }, [sizeChips, brandChips]));
    if (!list.length) {
      page.appendChild(h("p", { class: "empty-note" }, ["لا توجد عطور مطابقة لهذا التصفية."]));
      page.appendChild(h("p", {}, [h("a", { class: "text-link", href: "#/catalog" }, ["مسح التصفية"])]));
    } else {
      page.appendChild(productList(list, { preferredSize: size }));
    }
    page.appendChild(footer());
    clear(main);
    main.appendChild(page);
  }

  function renderSearch() {
    var page = h("div", { id: "page-search", class: "container" });
    page.appendChild(h("header", { class: "page-head" }, [
      h("h1", {}, ["البحث"]),
      h("p", {}, ["ابحث باسم العطر أو البراند."])
    ]));
    var input = h("input", {
      id: "search-input",
      type: "search",
      name: "q",
      placeholder: "مثال: Dior أو غوتشي",
      enterkeyhint: "search",
      autocomplete: "off"
    });
    var form = h("form", { class: "search-form", role: "search" }, [
      h("label", { class: "sr-only", for: "search-input" }, ["ابحث عن عطر أو براند"]),
      input
    ]);
    form.addEventListener("submit", function (event) {
      event.preventDefault();
      var results = document.getElementById("search-results");
      if (results) results.focus();
    });
    input.addEventListener("input", function () {
      renderSearchResults(input.value);
    });
    page.appendChild(form);
    page.appendChild(h("p", { id: "search-status", class: "sr-only", "aria-live": "polite" }));
    page.appendChild(h("div", { id: "search-results", tabindex: "-1" }));
    page.appendChild(footer());
    clear(main);
    main.appendChild(page);
    renderSearchResults("");
    input.focus();
  }

  function renderSearchResults(query) {
    var box = document.getElementById("search-results");
    var status = document.getElementById("search-status");
    if (!box) return;
    clear(box);
    var needle = normalize(query);
    if (!needle) {
      box.appendChild(h("p", { class: "empty-note" }, ["اكتب حرفاً أو أكثر لعرض النتائج."]));
      if (status) status.textContent = "";
      return;
    }
    var list = state.products.filter(function (product) {
      var brand = brandById(product.brandId);
      var haystack = [product.name].concat(product.aliases || []);
      if (brand) haystack = haystack.concat([brand.name], brand.aliases || []);
      return haystack.some(function (part) { return normalize(part).indexOf(needle) !== -1; });
    });
    if (!list.length) {
      box.appendChild(h("p", { class: "empty-note" }, ["لا توجد نتائج مطابقة."]));
      if (status) status.textContent = "لا توجد نتائج";
      return;
    }
    box.appendChild(h("p", { class: "mock-note" }, ["الأسعار والتوفر بيانات تجريبية."]));
    box.appendChild(productList(list, {}));
    if (status) status.textContent = "عدد النتائج " + list.length;
  }

  function renderProduct(route) {
    var id = decodeURIComponent(route.path.split("/")[2] || "");
    var product = getProduct(id);
    var page = h("div", { id: "page-product", class: "container" });
    if (!product) {
      page.appendChild(h("header", { class: "page-head" }, [
        h("h1", {}, ["المنتج غير موجود"]),
        h("p", {}, [h("a", { class: "text-link", href: "#/catalog" }, ["العودة إلى الكتالوج"])])
      ]));
      page.appendChild(footer());
      clear(main);
      main.appendChild(page);
      return;
    }
    var size = initialSize(product, route.params.get("size"));
    page.appendChild(h("header", { class: "page-head" }, [
      h("p", { class: "link-row" }, [
        h("a", { class: "text-link", href: "#/catalog?brand=" + product.brandId + (route.params.get("size") ? "&size=" + route.params.get("size") : "") }, ["العودة إلى الكتالوج"])
      ])
    ]));
    var info = h("div", { "data-product-card": true, "data-product-id": product.id }, [
      h("p", { class: "brand", lang: "en", dir: "ltr", translate: "no" }, [brandName(product.brandId)]),
      h("h1", { lang: "en", dir: "ltr" }, [product.name]),
      h("p", { class: "lede" }, [product.description && product.descriptionVerified ? product.description : "عطر من المجموعة المعروضة. لا تتوفر ملاحظات عطرية موثّقة في البيانات الحالية."]),
      h("p", { class: "mock-note" }, ["السعر والتوفر تجريبيان. السعر المشطوب مرجعي (سعر البيع × 1.20)، وليس سعراً سابقاً."])
    ]);
    var field = h("fieldset", { class: "sizes" }, [h("legend", { class: "sr-only" }, ["اختر الحجم"])]);
    product.variants.forEach(function (variant) {
      field.appendChild(sizeButton(variant, variant.size === size));
    });
    info.appendChild(field);
    info.appendChild(h("p", { class: "selected-price", "data-selected-price": true }));
    info.appendChild(h("p", { class: "stock", "data-stock": true }));
    info.appendChild(h("label", { class: "qty-row" }, [
      "الكمية",
      h("input", { type: "number", min: "1", max: "6", value: "1", inputmode: "numeric", "data-qty-input": true, "aria-label": "الكمية" })
    ]));
    info.appendChild(h("button", { type: "button", class: "btn", "data-add": true }, ["أضف إلى السلة"]));
    var detail = h("article", { class: "detail" }, [
      h("div", { class: "detail-visual" }, [
        productPhoto(product) || neutralPhoto(product.name)
      ]),
      info
    ]);
    page.appendChild(detail);
    syncCard(info);
    page.appendChild(footer());
    clear(main);
    main.appendChild(page);
  }

  function cartKey(item) {
    return item.variantId || (item.productId + ":" + item.size);
  }

  function qtyControls(item) {
    var key = cartKey(item);
    var variant = findVariant(item.productId, item.size);
    var stock = variant && variant.stock != null ? Number(variant.stock) : (item.stock == null ? null : Number(item.stock));
    var minus = h("button", { type: "button", class: "qty-btn", "data-qty-action": "dec", "data-key": key, "aria-label": "إنقاص كمية " + item.name + " " + item.size + " مل" }, ["−"]);
    var plus = h("button", { type: "button", class: "qty-btn", "data-qty-action": "inc", "data-key": key, "aria-label": "زيادة كمية " + item.name + " " + item.size + " مل" }, ["+"]);
    if (stock != null && item.quantity >= stock) plus.disabled = true;
    return h("div", { class: "cart-actions" }, [minus, h("span", {}, [String(item.quantity)]), plus]);
  }

  function assuranceNote(iconName, text, extraClass) {
    return h("p", { class: extraClass ? "assurance " + extraClass : "assurance" }, [
      svgWrap(icon(iconName)),
      h("span", {}, [text])
    ]);
  }

  function cartMath(items) {
    var subtotal = items.reduce(function (sum, item) {
      return sum + sellingOf(item) * item.quantity;
    }, 0);
    var configured = dataApi.store && dataApi.store.deliveryFee;
    var shipping = items.length && configured != null ? Number(configured) : 0;
    return {
      subtotal: PerfumePricing.roundMoney(subtotal),
      discounts: 0,
      shipping: PerfumePricing.roundMoney(shipping),
      total: PerfumePricing.roundMoney(subtotal + shipping)
    };
  }

  function totalsBlock(items) {
    var math = cartMath(items);
    var box = h("div", { class: "summary" });
    function row(label, amount, strong, extra) {
      var line = h("p", { class: (strong ? "total-row" : "summary-row") + (extra ? " " + extra : "") }, [label]);
      var value = h("bdi", { dir: "ltr" }, [PerfumePricing.formatMoney(amount, dataApi.store.currencyLabel)]);
      line.appendChild(value);
      box.appendChild(line);
    }
    function rowText(label, text, strong, extra) {
      var line = h("p", { class: (strong ? "total-row" : "summary-row") + (extra ? " " + extra : "") }, [label]);
      line.appendChild(h("span", {}, [text]));
      box.appendChild(line);
    }
    row("المجموع الفرعي", math.subtotal, false);
    if (math.discounts > 0) row("الخصومات", math.discounts, false);
    if (math.shipping != null) row("رسوم التوصيل", math.shipping, false, "fee-row");
    else rowText("رسوم التوصيل", "غير متوفرة", false, "fee-row");
    row("الإجمالي النهائي", math.total, true);
    box.appendChild(h("p", { class: "mock-note" }, ["الإجمالي مبني على سعر البيع مضافاً إليه رسوم التوصيل. السعر المرجعي لا يُحسب ضمن المبلغ. المبلغ النهائي يجب أن يؤكده الخادم قبل الدفع."]));
    return box;
  }

  function renderCart() {
    var items = cartApi.get();
    var page = h("div", { id: "page-cart", class: "container" });
    page.appendChild(h("header", { class: "page-head" }, [
      h("h1", {}, ["السلة"]),
      h("p", { class: "mock-note" }, ["الأسعار تجريبية. السعر المشطوب مرجعي وليس سعراً سابقاً."])
    ]));

    var products = h("section", { class: "cart-products" }, [
      h("h2", { class: "checkout-heading" }, ["منتجات السلة"])
    ]);
    if (!items.length) {
      products.appendChild(h("p", { class: "empty-note" }, ["سلتك فارغة حاليًا. يمكنكِ متابعة التسوّق دون إنشاء حساب."]));
      products.appendChild(h("p", {}, [h("a", { class: "btn", href: "#/catalog" }, ["اكتشف العطور"])]));
    } else {
      var table = h("table", { class: "cart-table" });
      table.appendChild(h("thead", {}, [
        h("tr", {}, [
          h("th", { scope: "col" }, ["صورة المنتج"]),
          h("th", { scope: "col" }, ["اسم الصنف والحجم"]),
          h("th", { scope: "col" }, ["سعر الوحدة"]),
          h("th", { scope: "col" }, ["الكمية"]),
          h("th", { scope: "col" }, ["الإجمالي"])
        ])
      ]));
      var body = h("tbody", {});
      items.forEach(function (item) {
        var key = cartKey(item);
        var product = getProduct(item.productId);
        var variant = findVariant(item.productId, item.size) || {
          price: item.unitPrice,
          referencePrice: null,
          referenceVerified: false,
          mock: item.mock,
          stock: item.stock
        };
        var unit = h("div", { class: "selected-price" });
        renderPrice(unit, variant);
        var line = h("div", { class: "selected-price" });
        renderPrice(line, {
          price: sellingOf(item) * item.quantity,
          referenceVerified: false,
          mock: false
        });
        var thumbPhoto = productPhoto(product);
        var thumb = h("div", { class: "cart-thumb" }, [
          thumbPhoto || neutralPhoto(item.name)
        ]);
        if (!thumbPhoto) {
          thumb.setAttribute("role", "img");
          thumb.setAttribute("aria-label", "رسم توضيحي لـ " + item.name);
        }
        body.appendChild(h("tr", {}, [
          h("td", { "data-label": "صورة المنتج" }, [thumb]),
          h("td", { "data-label": "اسم الصنف والحجم" }, [
            h("p", { class: "brand", lang: "en", dir: "ltr", translate: "no" }, [item.brand]),
            h("p", { class: "cart-name", lang: "en", dir: "ltr" }, [item.name]),
            h("p", { class: "cart-size" }, ["الحجم: " + item.size + " مل"]),
            h("button", { type: "button", class: "text-btn", "data-remove": key }, ["حذف"])
          ]),
          h("td", { "data-label": "سعر الوحدة" }, [unit]),
          h("td", { "data-label": "الكمية" }, [
            qtyControls(item)
          ]),
          h("td", { "data-label": "الإجمالي" }, [line])
        ]));
      });
      table.appendChild(body);
      products.appendChild(h("div", { class: "cart-wrap" }, [table]));
      products.appendChild(h("p", {}, [h("a", { class: "text-link", href: "#/catalog" }, ["متابعة التسوق"])]));
    }

    var summary = h("aside", { class: "cart-summary-col" }, [
      h("h2", { class: "checkout-heading" }, ["ملخص الطلب"]),
      totalsBlock(items),
      assuranceNote("info", "يمكن التحقق من الطلبية قبل الاستلام"),
      assuranceNote("package", "يمكن إلغاء الطلبية مجانًا إذا تأخر التوصيل عن 3 أيام", "assurance-cancel"),
      h("div", { class: "cart-cta" }, [
        h("a", { class: "btn btn-block", href: "#/checkout" }, ["إتمام الطلب"])
      ])
    ]);

    var signedIn = window.AtheerAuth && window.AtheerAuth.ready() && window.AtheerAuth.current();
    var accountUser = signedIn ? window.AtheerAuth.current() : null;
    var account = h("aside", { class: "cart-account" }, [
      h("h2", {}, [signedIn ? "حسابك" : "أنشئي حسابك الآن (اختياري)"]),
      signedIn
        ? h("p", {}, ["أهلاً " + (accountUser.displayName || accountUser.email || "") + ". السلة تبقى محفوظة على هذا الجهاز، والحساب غير مطلوب لإتمام الطلب."])
        : h("p", {}, ["الحساب اختياري. يمكنكِ تصفح العطور وإضافة المنتجات إلى السلة من دونه."]),
      h("a", { class: "btn btn-quiet", href: "#/account" }, [signedIn ? "إدارة الحساب" : "إنشاء حساب"])
    ]);

    var trustItems = [];
    if (((dataApi.store && dataApi.store.payments) || []).indexOf("cod") !== -1) {
      trustItems.push(["package", "#/checkout", "الدفع عند الاستلام"]);
    }
    trustItems.push(["layers", "#/shipping", "التوصيل"]);
    trustItems.push(["info", "#/catalog", "معلومات المنتج"]);
    trustItems.push(["tag", "#/contact", "دعم العملاء"]);
    var trust = h("section", { class: "trust-row" }, [
      h("h2", {}, ["تسوّقي بثقة"]),
      h("ul", {}, trustItems.map(function (item) {
        return h("li", {}, [svgWrap(icon(item[0])), h("a", { href: item[1] }, [item[2]])]);
      }))
    ]);

    page.appendChild(h("div", { class: "cart-layout" }, [summary, products, account]));
    page.appendChild(trust);
    page.appendChild(footer());
    clear(main);
    main.appendChild(page);
  }

  function validPhone(value) {
    var text = String(value || "").trim();
    var digits = text.replace(/\D/g, "");
    return /^\+?[\d\s()-]{8,18}$/.test(text) && digits.length >= 8 && digits.length <= 15;
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
  }

  function renderCheckout() {
    var items = cartApi.get();
    var page = h("div", { id: "page-checkout", class: "container" });
    page.appendChild(h("header", { class: "page-head" }, [
      h("h1", {}, ["إتمام الطلب"]),
      h("p", {}, ["مراجعة الطلب قبل التأكيد. لا يُعتمد السعر الظاهر هنا إلا بعد تأكيده على الخادم."])
    ]));
    if (!items.length) {
      page.appendChild(h("p", { class: "empty-note" }, ["سلتك فارغة حاليًا"]));
      page.appendChild(h("p", {}, [h("a", { class: "btn", href: "#/catalog" }, ["اكتشف العطور"])]));
      page.appendChild(footer());
      clear(main);
      main.appendChild(page);
      return;
    }

    var regions = (dataApi.store && dataApi.store.governorates) || [];
    var payments = (dataApi.store && dataApi.store.payments) || [];
    var math = cartMath(items);
    var submitting = false;
    var form = h("form", { class: "checkout-form", novalidate: true });
    var status = h("p", { class: "form-status", role: "status" });

    function field(label, control, hint) {
      var wrap = h("label", { class: "field" }, [h("span", { class: "field-label" }, [label]), control]);
      if (hint) wrap.appendChild(h("span", { class: "field-error", hidden: true }, [hint]));
      return wrap;
    }

    function mark(control, message, invalid) {
      var wrap = control.closest(".field");
      var error = wrap ? wrap.querySelector(".field-error") : null;
      if (error) {
        error.hidden = !invalid;
        error.textContent = message || "";
      }
      if (invalid) control.setAttribute("aria-invalid", "true");
      else control.removeAttribute("aria-invalid");
      return !invalid;
    }

    var nameInput = h("input", { type: "text", name: "name", autocomplete: "name", required: true });
    var phoneInput = h("input", { type: "tel", name: "phone", autocomplete: "tel", inputmode: "tel", required: true });
    var regionInput = h("select", { name: "governorate", required: true }, [
      h("option", { value: "" }, ["اختاري المحافظة"])
    ]);
    regions.forEach(function (region) {
      regionInput.appendChild(h("option", { value: region }, [region]));
    });
    var cityInput = h("input", { type: "text", name: "city", autocomplete: "address-level2", required: true });
    var addressInput = h("textarea", { name: "address", rows: "3", required: true });
    var buildingInput = h("input", { type: "text", name: "building", autocomplete: "address-line2" });
    var notesInput = h("textarea", { name: "notes", rows: "2" });
    var emailInput = h("input", { type: "email", name: "email", autocomplete: "email", inputmode: "email" });
    var confirmBtn = h("button", { type: "submit", class: "btn btn-block" }, ["تأكيد الطلب"]);

    form.appendChild(h("h2", { class: "checkout-heading" }, ["بيانات التوصيل"]));
    form.appendChild(field("الاسم الكامل *", nameInput, "أدخلي الاسم الكامل."));
    form.appendChild(field("رقم الهاتف *", phoneInput, "أدخلي رقم هاتف صحيح."));
    form.appendChild(field("المحافظة *", regionInput, regions.length ? "اختاري المحافظة." : "قائمة المحافظات غير مضبوطة في المتجر."));
    form.appendChild(field("المدينة / المنطقة *", cityInput, "أدخلي المدينة أو المنطقة."));
    form.appendChild(field("العنوان بالتفصيل *", addressInput, "أدخلي الشارع أو الحي أو أقرب معلم."));
    form.appendChild(field("تفاصيل المبنى / الشقة (اختياري)", buildingInput));
    form.appendChild(field("ملاحظات التوصيل (اختياري)", notesInput));
    form.appendChild(field("البريد الإلكتروني (اختياري)", emailInput, "أدخلي بريدًا إلكترونيًا صحيحًا أو اتركي الحقل فارغًا."));

    var provider = dataApi.store && dataApi.store.paymentProvider;
    var cardReady = !!(provider && provider.checkoutUrl);
    var paymentMethods = [
      { id: "cod", label: "الدفع عند الاستلام (COD)", icon: "cash" },
      { id: "card", label: "الدفع بالبطاقة البنكية", icon: "card" }
    ].filter(function (method) { return payments.indexOf(method.id) !== -1; });
    var payChoice = null;
    if (paymentMethods.length) {
      payChoice = h("fieldset", { class: "pay-choice" }, [
        h("legend", {}, ["طريقة الدفع"])
      ]);
      paymentMethods.forEach(function (method) {
        var text = h("span", {}, [h("strong", {}, [method.label])]);
        if (method.id === "card" && !cardReady) {
          text.appendChild(h("span", { class: "pay-note" }, ["غير متاح حتى تُربط بوابة دفع"]));
        }
        payChoice.appendChild(h("label", { class: "pay-option" + (method.id === "cod" ? " pay-option-primary" : "") }, [
          svgWrap(icon(method.icon)),
          h("input", {
            type: "radio",
            name: "payment",
            value: method.id,
            checked: method.id === "cod" || (payments.indexOf("cod") === -1 && method === paymentMethods[0])
          }),
          text
        ]));
      });
      if (payments.indexOf("card") !== -1 && !cardReady) {
        payChoice.appendChild(h("p", { class: "pay-unavailable" }, ["الدفع بالبطاقة غير متاح حالياً. لن تُطلب بيانات البطاقة ولن يُؤكد الطلب إلى أن تُربط بوابة دفع مدعومة."]));
      }
      form.appendChild(payChoice);
    }
    var paymentReturn = {
      failed: "فشلت عملية الدفع بالبطاقة. لم يُؤكد الطلب، والسلة بقيت كما هي.",
      cancelled: "أُلغي الدفع بالبطاقة. لم يُؤكد الطلب، والسلة بقيت كما هي.",
      pending: "الدفع بالبطاقة قيد الانتظار. لن يُؤكد الطلب قبل نتيجة موثّقة من بوابة الدفع."
    }[parseRoute().params.get("payment")];
    if (paymentReturn) status.textContent = paymentReturn;
    form.appendChild(h("div", { class: "assurance-list" }, [
      assuranceNote("info", "يمكن التحقق من الطلبية قبل الاستلام"),
      assuranceNote("package", "يمكن إلغاء الطلبية مجانًا إذا تأخر التوصيل عن 3 أيام", "assurance-cancel")
    ]));

    var summary = h("section", { class: "summary checkout-summary" }, [
      h("h2", { class: "checkout-heading" }, ["ملخص الطلب"])
    ]);
    items.forEach(function (item) {
      var product = getProduct(item.productId);
      var thumb = h("div", { class: "cart-thumb" }, [productPhoto(product) || neutralPhoto(item.name)]);
      summary.appendChild(h("div", { class: "checkout-line" }, [
        thumb,
        h("div", { class: "checkout-line-body" }, [
          h("p", { class: "cart-name", lang: "en", dir: "ltr" }, [item.name]),
          h("p", { class: "cart-size" }, ["الحجم: " + item.size + " مل"]),
          h("p", { class: "cart-size" }, ["الكمية: " + item.quantity]),
          h("p", {}, [
            "سعر القطعة: ",
            h("bdi", { dir: "ltr" }, [PerfumePricing.formatMoney(sellingOf(item), dataApi.store.currencyLabel)])
          ]),
          qtyControls(item),
          h("p", { class: "line-total" }, [
            "سعر الصنف: ",
            h("bdi", { dir: "ltr" }, [PerfumePricing.formatMoney(sellingOf(item) * item.quantity, dataApi.store.currencyLabel)])
          ])
        ])
      ]));
    });
    summary.appendChild(totalsBlock(items));
    form.appendChild(summary);
    form.appendChild(h("div", { class: "assurance-list" }, [
      assuranceNote("info", "يمكن التحقق من الطلبية قبل الاستلام"),
      assuranceNote("package", "يمكن إلغاء الطلبية مجانًا إذا تأخر التوصيل عن 3 أيام", "assurance-cancel")
    ]));
    form.appendChild(h("div", { class: "cart-cta" }, [confirmBtn, status]));
    form.appendChild(h("p", {}, [h("a", { class: "text-link", href: "#/cart" }, ["العودة إلى السلة"])]));

    form.addEventListener("submit", function (event) {
      event.preventDefault();
      if (submitting) return;
      var ok = true;
      ok = mark(nameInput, "أدخلي الاسم الكامل.", nameInput.value.trim().length < 2) && ok;
      ok = mark(phoneInput, "أدخلي رقم هاتف صحيح.", !validPhone(phoneInput.value)) && ok;
      ok = mark(regionInput, regions.length ? "اختاري المحافظة." : "قائمة المحافظات غير مضبوطة في المتجر.", !regions.length || !regionInput.value) && ok;
      ok = mark(cityInput, "أدخلي المدينة أو المنطقة.", cityInput.value.trim().length < 2) && ok;
      ok = mark(addressInput, "أدخلي الشارع أو الحي أو أقرب معلم.", addressInput.value.trim().length < 4) && ok;
      ok = mark(emailInput, "أدخلي بريدًا إلكترونيًا صحيحًا أو اتركي الحقل فارغًا.", emailInput.value.trim() && !validEmail(emailInput.value)) && ok;
      if (!ok) {
        var first = form.querySelector("[aria-invalid='true']");
        if (first) first.focus();
        status.textContent = "";
        return;
      }
      var selectedPay = form.querySelector("input[name='payment']:checked");
      if (selectedPay && selectedPay.value === "card") {
        status.className = "form-status";
        if (!cardReady) {
          status.textContent = "تعذّر الدفع بالبطاقة. بوابة الدفع غير مربوطة، ولم يُؤكد الطلب. السلة بقيت كما هي.";
          return;
        }
        window.location.assign(provider.checkoutUrl);
        return;
      }
      submitting = true;
      confirmBtn.disabled = true;
      status.className = "form-status";
      status.textContent = "جارٍ إرسال الطلب…";
      var contact = {
        name: nameInput.value.trim(),
        phone: phoneInput.value.trim(),
        governorate: regionInput.value,
        city: cityInput.value.trim(),
        address: addressInput.value.trim(),
        building: buildingInput.value.trim(),
        notes: notesInput.value.trim(),
        email: emailInput.value.trim()
      };
      if (!window.PerfumeOrders || !PerfumeOrders.placeCodOrder) {
        status.className = "form-status";
        status.textContent = "تعذّر إرسال الطلب. السلة بقيت كما هي، لأن الخادم غير مربوط.";
        submitting = false;
        confirmBtn.disabled = false;
        return;
      }
      PerfumeOrders.placeCodOrder({ contact: contact, items: cartApi.get() }).then(function (result) {
        cartApi.get().slice().forEach(function (item) {
          var key = item.variantId || (item.productId + ":" + item.size);
          cartApi.remove(key);
        });
        var orderId = result && result.id ? String(result.id) : "";
        var done = h("div", { id: "page-checkout", class: "container" }, [
          h("header", { class: "page-head" }, [
            h("h1", {}, ["تم استلام الطلب"]),
            h("p", {}, ["طلبك للدفع عند الاستلام محفوظ. لم يُخصم أي مبلغ إلكترونياً."])
          ]),
          h("p", { class: "form-status is-ok", role: "status" }, [
            orderId ? ("رقم الطلب: " + orderId.slice(0, 8)) : "تم استلام الطلب."
          ]),
          h("p", {}, [
            h("a", { class: "btn", href: "#/catalog" }, ["متابعة التسوق"]),
            " ",
            h("a", { class: "text-link", href: "#/account" }, ["حسابي"])
          ]),
          footer()
        ]);
        clear(main);
        main.appendChild(done);
        submitting = false;
      }).catch(function (error) {
        status.className = "form-status";
        status.textContent = PerfumeOrders.message(error);
        submitting = false;
        confirmBtn.disabled = false;
      });
    });

    page.appendChild(form);
    page.appendChild(footer());
    clear(main);
    main.appendChild(page);
  }

  function renderInfo(route) {
    var pageInfo = PAGES[route.path];
    var page = h("div", { class: "container prose" });
    page.appendChild(h("header", { class: "page-head" }, [h("h1", {}, [pageInfo.title])]));
    pageInfo.paragraphs.forEach(function (paragraph) {
      page.appendChild(h("p", {}, [paragraph]));
    });
    page.appendChild(footer());
    clear(main);
    main.appendChild(page);
  }

  function renderNotFound() {
    var page = h("div", { class: "container" }, [
      h("header", { class: "page-head" }, [
        h("h1", {}, ["الصفحة غير موجودة"]),
        h("p", {}, [h("a", { class: "text-link", href: "#/" }, ["العودة إلى الرئيسية"])])
      ]),
      footer()
    ]);
    clear(main);
    main.appendChild(page);
  }

  function renderAccount() {
    var page = h("div", { id: "page-account", class: "container" });
    var auth = window.AtheerAuth;
    page.appendChild(h("header", { class: "page-head" }, [
      h("h1", {}, ["حسابي"]),
      h("p", {}, ["تسجيل الدخول اختياري. التصفح والسلة وإتمام الطلب يبقون متاحين من دونه."])
    ]));

    if (!auth || !auth.ready()) {
      page.appendChild(h("p", {}, ["جارٍ التحقق من الحساب…"]));
    } else if (auth.current()) {
      var account = auth.current();
        var logout = h("button", { class: "btn", type: "button" }, ["تسجيل الخروج"]);
        logout.addEventListener("click", function () {
          auth.logout().then(function () {
            authNotice = "تم تسجيل الخروج.";
            authNoticeOk = true;
          }).catch(function (error) {
            authNotice = auth.message(error);
            authNoticeOk = false;
            render(parseRoute());
          });
        });
        page.appendChild(h("div", { class: "auth-panel" }, [
          h("p", {}, ["تم تسجيل الدخول" + (account.displayName ? "، " + account.displayName : "") + "."]),
          account.email ? h("p", {}, [account.email]) : null,
          authNotice ? h("p", { class: "form-status" + (authNoticeOk ? " is-ok" : ""), role: "status" }, [authNotice]) : null,
          logout,
          h("a", { class: "text-link", href: "#/catalog" }, ["متابعة التسوّق"])
        ].filter(Boolean)));
    } else {
      var register = authMode === "register";
      var form = h("form", { class: "auth-panel", novalidate: "novalidate" }, [
        h("h2", { class: "checkout-heading" }, [register ? "إنشاء حساب جديد" : "تسجيل الدخول"])
      ]);
      if (register) {
        form.appendChild(h("label", { class: "field" }, [
          h("span", { class: "field-label" }, ["الاسم"]),
          h("input", { name: "name", type: "text", autocomplete: "name", required: "required" })
        ]));
      }
      form.appendChild(h("label", { class: "field" }, [
        h("span", { class: "field-label" }, ["البريد الإلكتروني"]),
        h("input", { name: "email", type: "email", autocomplete: "email", required: "required" })
      ]));
      form.appendChild(h("label", { class: "field" }, [
        h("span", { class: "field-label" }, ["كلمة المرور"]),
        h("input", { name: "password", type: "password", autocomplete: register ? "new-password" : "current-password", required: "required", minlength: "6" })
      ]));
      if (authNotice) form.appendChild(h("p", { class: "form-status" + (authNoticeOk ? " is-ok" : ""), role: "status" }, [authNotice]));
      var submit = h("button", { class: "btn", type: "submit" }, [register ? "إنشاء حساب جديد" : "تسجيل الدخول"]);
      var google = h("button", { class: "btn btn-google", type: "button" }, ["تسجيل الدخول باستخدام Google"]);
      var switcher = h("button", { class: "auth-switch", type: "button" }, [register ? "لديك حساب؟ تسجيل الدخول" : "ليس لديك حساب؟ إنشاء حساب جديد"]);
      form.appendChild(submit);
      form.appendChild(google);
      form.appendChild(switcher);
      google.addEventListener("click", function () {
        authNotice = "";
        google.disabled = true;
        auth.google().then(function () {
          authNotice = "تم تسجيل الدخول.";
          authNoticeOk = true;
          google.disabled = false;
        }).catch(function (error) {
          authNotice = auth.message(error);
          authNoticeOk = false;
          google.disabled = false;
          render(parseRoute());
        });
      });
      switcher.addEventListener("click", function () {
        authMode = register ? "login" : "register";
        authNotice = "";
        render(parseRoute());
      });
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        var data = new FormData(form);
        submit.disabled = true;
        var action = register
          ? auth.register(data.get("name"), data.get("email"), data.get("password"))
          : auth.login(data.get("email"), data.get("password"));
        action.then(function () {
          authNotice = register ? "تم إنشاء الحساب." : "تم تسجيل الدخول.";
          authNoticeOk = true;
          submit.disabled = false;
          render(parseRoute());
        }).catch(function (error) {
          authNotice = auth.message(error);
          authNoticeOk = false;
          submit.disabled = false;
          render(parseRoute());
        });
      });
      page.appendChild(form);
    }

    page.appendChild(footer());
    clear(main);
    main.appendChild(page);
  }

  function render(route) {
    if (sectionId(route) || route.path === "/") {
      renderHome();
      renderDiscoverResults();
      return;
    }
    if (route.path === "/search") return renderSearch();
    if (route.path === "/catalog") return renderCatalog(route);
    if (route.path === "/cart") return renderCart();
    if (route.path === "/account") return renderAccount();
    if (route.path === "/checkout") return renderCheckout();
    if (route.path.indexOf("/product/") === 0) return renderProduct(route);
    if (PAGES[route.path]) return renderInfo(route);
    renderNotFound();
  }

  function updateCarouselButtons() {
    var scroller = document.getElementById("collection-scroller");
    var prev = document.querySelector("[data-carousel='prev']");
    var next = document.querySelector("[data-carousel='next']");
    if (!scroller || !prev || !next) return;
    if (window.matchMedia("(min-width: 700px)").matches) return;
    var cards = scroller.querySelectorAll(".product-card");
    if (!cards.length) return;
    var track = scroller.getBoundingClientRect();
    var first = cards[0].getBoundingClientRect();
    var last = cards[cards.length - 1].getBoundingClientRect();
    prev.disabled = Math.abs(first.right - track.right) < 12;
    next.disabled = Math.abs(last.left - track.left) < 12;
  }

  function stepCarousel(direction) {
    var scroller = document.getElementById("collection-scroller");
    if (!scroller) return;
    var cards = Array.prototype.slice.call(scroller.querySelectorAll(".product-card"));
    var track = scroller.getBoundingClientRect();
    var current = 0;
    var best = Infinity;
    cards.forEach(function (card, index) {
      var delta = Math.abs(card.getBoundingClientRect().right - track.right);
      if (delta < best) {
        best = delta;
        current = index;
      }
    });
    var nextIndex = Math.max(0, Math.min(cards.length - 1, current + direction));
    cards[nextIndex].scrollIntoView({ behavior: scrollBehavior(), inline: "start", block: "nearest" });
  }

  function clampQty(value, stock) {
    var qty = parseInt(value, 10);
    if (!qty || qty < 1) return 1;
    if (stock != null && qty > stock) return stock;
    return qty;
  }

  function onClick(event) {
    var sizeBtn = event.target.closest("button[data-size-input]");
    if (sizeBtn) {
      if (sizeBtn.disabled) return;
      var sizeCard = sizeBtn.closest("[data-product-card]");
      if (!sizeCard) return;
      sizeCard.querySelectorAll("button[data-size-input]").forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn === sizeBtn ? "true" : "false");
      });
      syncCard(sizeCard);
      return;
    }
    var add = event.target.closest("[data-add]");
    if (add) {
      if (add.dataset.busy === "1" || add.disabled) return;
      var card = add.closest("[data-product-card]");
      var product = card && getProduct(card.getAttribute("data-product-id"));
      var selected = card && card.querySelector("[data-size-input][aria-pressed='true']");
      if (!product || !selected) return;
      var size = Number(selected.getAttribute("data-size"));
      var variant = product.variants.find(function (item) { return item.size === size; });
      if (!variant || !variant.inStock || variant.price == null) return;
      var qtyInput = card.querySelector("[data-qty-input]");
      add.dataset.busy = "1";
      add.disabled = true;
      var result = cartApi.add({
        variantId: variant.id,
        productId: product.id,
        name: product.name,
        brand: brandName(product.brandId),
        brandId: product.brandId,
        size: size,
        unitPrice: variant.price,
        currency: dataApi.store.currencyLabel,
        quantity: qtyInput ? clampQty(qtyInput.value, variant.stock) : 1,
        stock: variant.stock
      });
      if (!result.added) showToast("الكمية المتاحة لهذه العبوة " + variant.stock);
      else if (result.limited) showToast("أُضيفت الكمية المتاحة فقط من " + product.name + " بحجم " + size + " مل");
      else showToast("تمت إضافة " + product.name + " بحجم " + size + " مل إلى السلة");
      window.setTimeout(function () {
        add.dataset.busy = "0";
        if (add.isConnected) syncCard(card);
      }, 600);
      return;
    }
    var carousel = event.target.closest("[data-carousel]");
    if (carousel) {
      stepCarousel(carousel.getAttribute("data-carousel") === "next" ? 1 : -1);
      window.setTimeout(updateCarouselButtons, prefersReducedMotion() ? 0 : 320);
      return;
    }
    var chip = event.target.closest("[data-chip]");
    if (chip) {
      var group = chip.getAttribute("data-group");
      var value = chip.getAttribute("data-value");
      discover[group] = discover[group] === value ? "" : value;
      document.querySelectorAll('[data-group="' + group + '"]').forEach(function (button) {
        button.setAttribute("aria-pressed", button.getAttribute("data-value") === discover[group] ? "true" : "false");
      });
      renderDiscoverResults();
      return;
    }
    var qty = event.target.closest("[data-qty-action]");
    if (qty) {
      var items = cartApi.get();
      var key = qty.getAttribute("data-key");
      var current = items.find(function (item) { return cartKey(item) === key; });
      if (!current) return;
      var variant = findVariant(current.productId, current.size);
      var stock = variant && variant.stock != null ? variant.stock : current.stock;
      var delta = qty.getAttribute("data-qty-action") === "inc" ? 1 : -1;
      if (delta < 0 && current.quantity + delta < 1) {
        askRemoveFromCart(current);
        return;
      }
      var next = cartApi.setQty(key, current.quantity + delta, stock);
      if (next.capped) showToast("لا يمكن تجاوز الكمية المتاحة (" + stock + ")");
      return;
    }
    var remove = event.target.closest("[data-remove]");
    if (remove) {
      var removeKey = remove.getAttribute("data-remove");
      var removed = cartApi.get().find(function (item) { return cartKey(item) === removeKey; });
      if (removed) askRemoveFromCart(removed);
    }
  }

  function onChange(event) {
    var input = event.target.closest("input[data-size-input]");
    if (!input) return;
    var card = input.closest("[data-product-card]");
    if (card) syncCard(card);
  }

  function onRoute() {
    if (!state.ready) return;
    var route = parseRoute();
    var section = sectionId(route);
    if (section && document.getElementById("page-home")) {
      syncChrome(route);
      var existing = document.getElementById(section);
      if (existing) existing.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      return;
    }
    render(route);
    syncChrome(route);
    if (section) {
      window.requestAnimationFrame(function () {
        var target = document.getElementById(section);
        if (target) target.scrollIntoView({ behavior: scrollBehavior(), block: "start" });
      });
      return;
    }
    window.scrollTo(0, 0);
  }

  document.addEventListener("click", onClick);
  document.addEventListener("change", onChange);
  document.addEventListener("error", function (event) {
    var img = event.target;
    if (!img || img.tagName !== "IMG" || !img.classList.contains("bottle-photo")) return;
    var host = img.parentNode;
    if (!host) return;
    var note = host.querySelector(".visual-note");
    if (note) note.remove();
    img.replaceWith(neutralPhoto(img.getAttribute("alt")));
  }, true);
  window.addEventListener("hashchange", onRoute);

  dataApi.loadProducts().then(function (products) {
    state.products = products;
    state.ready = true;
    cartApi.subscribe(function () {
      syncBadges();
      var cartPath = parseRoute().path;
      if ((cartPath === "/cart" && document.getElementById("page-cart")) || (cartPath === "/checkout" && document.getElementById("page-checkout"))) render(parseRoute());
    });
    if (!location.hash) location.hash = "/";
    else onRoute();
    syncBadges();
    if (window.AtheerAuth) {
      window.AtheerAuth.subscribe(function () {
        syncAccountLink();
        if (!state.ready) return;
        var path = parseRoute().path;
        if (path === "/account" || path === "/cart") render(parseRoute());
        syncChrome(parseRoute());
      });
    }
    if ("serviceWorker" in navigator && location.protocol.indexOf("http") === 0) {
      navigator.serviceWorker.register("sw.js").catch(function () {});
    }
  }).catch(function () {
    clear(main);
    main.appendChild(h("p", { class: "container empty-note" }, ["تعذر تحميل المنتجات."]));
  });

  document.addEventListener("scroll", function (event) {
    if (event.target && event.target.id === "collection-scroller") updateCarouselButtons();
  }, true);
  window.addEventListener("resize", updateCarouselButtons);
})();
