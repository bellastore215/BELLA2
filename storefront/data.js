/**
 * Development catalog only.
 * Prices, availability, descriptions, and photos are placeholders.
 * They are not confirmed offers and do not imply affiliation with any brand.
 */

const photo = (id) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=900&q=80`;

export const BRANDS = [
  {
    slug: "gucci",
    name: "Gucci",
    nameAr: "غوتشي",
    aliases: [],
    image: "assets/brand-light.jpg",
    imageAlt: "صورة توضيحية محايدة لزجاجات عطر بلا شعار، وليست صورة رسمية للعلامة",
  },
  {
    slug: "dior",
    name: "Dior",
    nameAr: "ديور",
    aliases: [],
    image: "assets/brand-amber.jpg",
    imageAlt: "صورة توضيحية محايدة لزجاجات عطر كهرمانية بلا شعار، وليست صورة رسمية للعلامة",
  },
  {
    slug: "giorgio-armani",
    name: "Giorgio Armani",
    nameAr: "جورجيو أرماني",
    aliases: ["armani"],
    image: "assets/brand-smoke.jpg",
    imageAlt: "صورة توضيحية محايدة لزجاجة عطر داكنة بلا شعار، وليست صورة رسمية للعلامة",
  },
];

const demoSummary = "وصف تجريبي لعرض البطاقة، وليس نشرة العطر الرسمية.";

function sizes(prices, unavailable = []) {
  return [20, 30, 40].map((ml, index) => ({
    ml,
    price: prices[index],
    available: !unavailable.includes(ml),
  }));
}

export const PRODUCTS = [
  {
    id: "gucci-bloom",
    name: "Bloom",
    brand: "Gucci",
    brandSlug: "gucci",
    brandAr: "غوتشي",
    keywords: "bloom بلوم غوتشي gucci",
    summary: demoSummary,
    image: "assets/perfume-blush.jpg",
    imageAlt: "صورة توضيحية لزجاجة عطر زهرية بلا شعار، وليست التصوير الرسمي للمنتج",
    sizes: sizes([48, 64, 80]),
  },
  {
    id: "dior-sauvage",
    name: "Sauvage",
    brand: "Dior",
    brandSlug: "dior",
    brandAr: "ديور",
    keywords: "sauvage سوفاج ديور dior",
    summary: "نص تجريبي قصير يظهر مكان وصف العطر داخل البطاقة.",
    image: "assets/perfume-lilac.jpg",
    imageAlt: "صورة توضيحية لزجاجة عطر زرقاء بلا شعار، وليست صورة رسمية للمنتج",
    sizes: sizes([52, 70, 88]),
  },
  {
    id: "acqua-di-gio",
    name: "Acqua di Giò",
    brand: "Giorgio Armani",
    brandSlug: "giorgio-armani",
    brandAr: "جورجيو أرماني",
    keywords: "acqua di gio acqua di giò اكوا ارماني armani giorgio",
    summary: "نص تجريبي قابل للاستبدال عند توفر وصف معتمد.",
    image: "assets/perfume-clear.jpg",
    imageAlt: "صورة توضيحية لزجاجة عطر فاتحة بلا شعار، وليست صورة رسمية للمنتج",
    sizes: sizes([44, 60, 76]),
  },
  {
    id: "gucci-guilty",
    name: "Guilty",
    brand: "Gucci",
    brandSlug: "gucci",
    brandAr: "غوتشي",
    keywords: "guilty جيلتي غوتشي gucci",
    summary: "نص تجريبي لعرض البطاقة فقط.",
    image: "assets/perfume-plum.jpg",
    imageAlt: "صورة توضيحية لزجاجة عطر داكنة بغطاء ذهبي بلا شعار، وليست صورة رسمية للمنتج",
    sizes: sizes([46, 62, 78], [40]),
  },
  {
    id: "miss-dior",
    name: "Miss Dior",
    brand: "Dior",
    brandSlug: "dior",
    brandAr: "ديور",
    keywords: "miss dior مس ديور dior",
    summary: "وصف تجريبي مختصر، وليس تعريفاً رسمياً بالعطر.",
    image: "assets/perfume-mauve.jpg",
    imageAlt: "صورة توضيحية لزجاجة عطر وردية بلا شعار، وليست صورة رسمية للمنتج",
    sizes: sizes([50, 68, 84]),
  },
  {
    id: "armani-code",
    name: "Code",
    brand: "Giorgio Armani",
    brandSlug: "giorgio-armani",
    brandAr: "جورجيو أرماني",
    keywords: "code كود ارماني armani giorgio",
    summary: "نص بديل تجريبي حتى يتوفر الوصف المعتمد.",
    image: "assets/perfume-amethyst.jpg",
    imageAlt: "صورة توضيحية لزجاجة عطر بنية بلا شعار، وليست صورة رسمية للمنتج",
    sizes: sizes([47, 63, 79]),
  },
];

export const PAGES = {
  shipping: {
    title: "الشحن والإرجاع",
    paragraphs: [
      "هذه صفحة نائبة. تفاصيل الشحن والإرجاع لم تُعتمد بعد وستنشر هنا عند توفرها.",
      "لا توجد حالياً مدد توصيل، أو رسوم شحن، أو شروط إرجاع يمكن الاعتماد عليها.",
    ],
  },
  privacy: {
    title: "سياسة الخصوصية",
    paragraphs: [
      "نص سياسة الخصوصية لم يُعتمد بعد. هذه الصفحة للتوضيح فقط.",
      "هذه النسخة التجريبية لا ترسل بيانات البحث أو السلة إلى خادم. السلة تبقى في متصفحك فقط.",
    ],
  },
  terms: {
    title: "الشروط والأحكام",
    paragraphs: [
      "الشروط والأحكام المعتمدة غير منشورة بعد.",
      "النص الحالي عنصر نائب وليس اتفاقاً نافذاً، والأسعار المعروضة ليست عروضاً مؤكدة.",
    ],
  },
  contact: {
    title: "تواصل معنا",
    paragraphs: [
      "بيانات التواصل غير مضافة بعد.",
      "لا يتوفر في هذه النسخة رقم هاتف، أو بريد إلكتروني، أو عنوان.",
    ],
  },
};

export function findProduct(id) {
  return PRODUCTS.find((product) => product.id === id) || null;
}

export function findBrand(slug) {
  return BRANDS.find((brand) => brand.slug === slug || brand.aliases.includes(slug)) || null;
}

export function filterProducts({ brand, size, q } = {}) {
  const query = (q || "").trim().toLowerCase();
  return PRODUCTS.filter((product) => {
    if (brand && product.brandSlug !== brand) return false;
    if (size && !product.sizes.some((entry) => entry.ml === size)) return false;
    if (!query) return true;
    const haystack = [product.name, product.brand, product.brandAr, product.summary, product.keywords]
      .join(" ")
      .toLowerCase();
    return haystack.includes(query);
  });
}

export function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
