/* Development catalog.
   Replace loadProducts() with a real API response.
   Prices and stock are mock values for interface development.
   They are not real prices, inventory, reviews, or sales figures.
   price values scale in proportion to volume so the UI does not
   imply a bulk discount.
   Fragrance family and occasion are intentionally absent because
   those classifications have not been verified.
   featured marks editorial placement on the landing page, not sales rank.
   aliases are search helpers only and are not displayed as official names. */
(function () {
  var brands = [
    { id: "gucci", name: "Gucci", aliases: ["غوتشي", "قوتشي", "gucci"] },
    { id: "dior", name: "Dior", aliases: ["ديور", "dior"] },
    {
      id: "armani",
      name: "Giorgio Armani",
      aliases: ["ارماني", "أرماني", "جورجيو ارماني", "جورجيو أرماني", "armani", "giorgio"]
    }
  ];

  var products = [
    product("gucci-bloom", "Bloom", "gucci", "#E8B4C4", true, ["بلوم", "bloom"], [
      variant(20, 36, true),
      variant(30, 54, true),
      variant(40, 72, true)
    ], {
      description: "تقطير باسم Bloom من Gucci. ليس عبوة المصنع المختومة. التركيز ومصدر السائل غير موثّقين بعد.",
      image: "public/images/perfumes/gucci-bloom.png?v=2",
      imageAlt: "صورة فوتوغرافية لعبوة Gucci Bloom بين الزهور للمرجع فقط. المنتج تقطير وليس عبوة مختومة",
      imageReference: false
    }),
    product("dior-sauvage", "Sauvage", "dior", "#6E8B8B", true, ["سوفاج", "sauvage"], [
      variant(20, 44, true),
      variant(30, 66, true),
      variant(40, 88, true)
    ], {
      description: "تقطير باسم Sauvage من Dior. ليس عبوة المصنع المختومة. التركيز ومصدر السائل غير موثّقين بعد.",
      image: "public/images/perfumes/dior-sauvage.jpg?v=2",
      imageAlt: "صورة فوتوغرافية لعبوة Dior Sauvage للمرجع فقط. المنتج تقطير وليس عبوة مختومة",
      imageReference: true
    }),
    product("armani-acqua", "Acqua di Giò", "armani", "#7EAEA9", true, ["اكوا دي جيو", "acqua", "gio"], [
      variant(20, 38, true),
      variant(30, 57, true),
      variant(40, 76, true)
    ], {
      description: "تقطير باسم Acqua di Giò من Giorgio Armani. الصورة لعبوة أصلية للمرجع فقط، والمنتج ليس عبوة مختومة.",
      image: "public/images/perfumes/armani-acqua.jpg?v=2",
      imageAlt: "صورة فوتوغرافية لعبوة Acqua di Giò من Giorgio Armani للمرجع فقط. المنتج تقطير وليس عبوة مختومة",
      imageReference: true
    }),
    product("dior-miss", "Miss Dior", "dior", "#E4C2C6", true, ["ميس ديور", "miss"], [
      variant(20, 42, true),
      variant(30, 63, true),
      variant(40, 84, true)
    ], {
      description: "تقطير باسم Miss Dior من Dior. الصورة لعبوة أصلية للمرجع فقط، والمنتج ليس عبوة مختومة.",
      image: "public/images/perfumes/dior-miss.jpg?v=2",
      imageAlt: "صورة فوتوغرافية لعبوة Miss Dior للمرجع فقط. المنتج تقطير وليس عبوة مختومة",
      imageReference: true
    }),
    product("gucci-guilty", "Guilty", "gucci", "#C6A15A", true, ["جيلتي", "guilty"], [
      variant(20, 40, true),
      variant(30, 60, true),
      variant(40, 80, true)
    ], {
      description: "تقطير باسم Guilty من Gucci. ليس عبوة المصنع المختومة. التركيز ومصدر السائل غير موثّقين بعد.",
      image: "public/images/perfumes/gucci-guilty.jpg?v=3",
      imageAlt: "صورة فوتوغرافية لعبوة Gucci Guilty للمرجع فقط. المنتج تقطير وليس عبوة مختومة",
      imageReference: true
    }),
    product("armani-si", "Sì", "armani", "#8E4458", true, ["سي", "si"], [
      variant(20, 40, true),
      variant(30, 60, true),
      variant(40, 80, true)
    ], {
      description: "تقطير باسم Sì من Giorgio Armani. ليس عبوة المصنع المختومة. التركيز ومصدر السائل غير موثّقين بعد.",
      image: "public/images/perfumes/armani-si.jpg?v=3",
      imageAlt: "صورة فوتوغرافية لعبوة Giorgio Armani Sì للمرجع فقط. المنتج تقطير وليس عبوة مختومة",
      imageReference: true
    }),
    product("gucci-flora", "Flora", "gucci", "#8AA37A", false, ["فلورا", "flora"], [
      variant(20, 34, true),
      variant(30, 51, true),
      variant(40, 68, true)
    ], {
      description: "تقطير باسم Flora من Gucci. ليس عبوة المصنع المختومة. التركيز ومصدر السائل غير موثّقين بعد.",
      image: "public/images/perfumes/gucci-flora.jpg?v=2",
      imageAlt: "صورة فوتوغرافية لعبوة Gucci Flora للمرجع فقط. المنتج تقطير وليس عبوة مختومة",
      imageReference: true
    }),
    product("dior-jadore", "J'adore", "dior", "#D4B483", false, ["جادور", "jadore"], [
      variant(20, 46, true),
      variant(30, 69, true),
      variant(40, 92, true)
    ], {
      description: "تقطير باسم J'adore من Dior. ليس عبوة المصنع المختومة. التركيز ومصدر السائل غير موثّقين بعد.",
      image: "public/images/perfumes/dior-jadore.jpg?v=2",
      imageAlt: "صورة فوتوغرافية لعبوة Dior J'adore للمرجع فقط. المنتج تقطير وليس عبوة مختومة",
      imageReference: true
    }),
    product("armani-code", "Code", "armani", "#A68B64", false, ["كود", "code"], [
      variant(20, 36, true),
      variant(30, 54, true),
      variant(40, 72, false)
    ], {
      description: "تقطير باسم Code من Giorgio Armani. ليس عبوة المصنع المختومة. التركيز ومصدر السائل غير موثّقين بعد.",
      image: "public/images/perfumes/armani-code.jpg?v=2",
      imageAlt: "صورة فوتوغرافية لعبوة عطر للمرجع فقط. المنتج تقطير باسم Code وليس عبوة مختومة",
      imageReference: true
    })
  ];

  function product(id, name, brandId, liquid, featured, aliases, variants, extra) {
    extra = extra || {};
    return {
      id: id,
      name: name,
      brandId: brandId,
      liquid: liquid,
      featured: featured,
      aliases: aliases,
      description: extra.description || "",
      descriptionVerified: !!extra.description,
      image: extra.image || "",
      imageAlt: extra.imageAlt || "",
      imageReference: extra.imageReference === true,
      variants: variants.map(function (item) {
        item.id = id + "-" + item.size;
        item.sku = id + "-" + item.size + "ml";
        return item;
      })
    };
  }

  function variant(size, price, inStock) {
    var stock = inStock ? 5 : 0;
    return {
      id: String(size),
      size: size,
      price: price,
      stock: stock,
      inStock: stock > 0,
      mock: true,
      /* Declared reference = selling × 1.20. Not a previous transaction price. */
      referencePrice: Math.round(price * 1.2 * 100) / 100,
      referenceVerified: true,
      referenceBasis: "selling-x-1.20",
      sku: size + "ml"
    };
  }

  function loadProducts() {
    return Promise.resolve(JSON.parse(JSON.stringify(products)));
  }

  window.PerfumeData = {
    store: {
      name: "ELORA",
      currencyLabel: "₪",
      currencyCode: "ILS",
      contact: null,
      social: [],
      payments: ["cod", "card"],
      paymentProvider: null,
      deliveryFee: 20,
      governorates: [
        "القدس",
        "رام الله والبيرة",
        "بيت لحم",
        "الخليل",
        "أريحا والأغوار",
        "نابلس",
        "جنين",
        "طولكرم",
        "قلقيلية",
        "سلفيت",
        "طوباس",
        "غزة",
        "شمال غزة",
        "دير البلح",
        "خان يونس",
        "رفح"
      ]
    },
    brands: brands,
    families: [
      { id: "floral", label: "زهري" },
      { id: "woody", label: "خشبي" },
      { id: "fresh", label: "منعش / حمضي" },
      { id: "oriental", label: "شرقي / عنبري" }
    ],
    occasions: [
      { id: "daily", label: "استخدام يومي" },
      { id: "evening", label: "سهرات" },
      { id: "special", label: "مناسبات خاصة" }
    ],
    loadProducts: loadProducts
  };
})();
