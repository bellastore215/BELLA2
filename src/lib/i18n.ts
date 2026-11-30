export type Locale = "en" | "ar";

export type Messages = {
  logo: string;
  navShop: string;
  navAbout: string;
  searchLabel: string;
  searchPlaceholder: string;
  cartLabel: string;
  languageLabel: string;
  close: string;
  decant: string;
  addToCart: string;
  added: string;
  productSize: string;
  productQty: string;
  decrease: string;
  increase: string;
  sizeLabel: string;
  shopFragrances: string;
  cartEmptyTitle: string;
  cartEmptyBody: string;
  remove: string;
  cartNote: string;
  checkoutContinue: string;
  footerNote: string;
  footerShop: string;
  footerPolicies: string;
  heroTitle: string;
  heroBody: string;
  wasPrice: string;
  offBadge: string;
  cartUpdated: string;
  cartRemoved: string;
  continueShopping: string;
  summarySubtotal: string;
  summaryDiscount: string;
  summaryShipping: string;
  summaryShippingLater: string;
  summaryTotal: string;
  colProduct: string;
  colName: string;
  colPrice: string;
  colQty: string;
  colSubtotal: string;
};

export const messages: Record<Locale, Messages> = {
  en: {
    logo: "BELLA",
    navShop: "Fragrances",
    navAbout: "About",
    searchLabel: "Search fragrances",
    searchPlaceholder: "Search decants",
    cartLabel: "Cart",
    languageLabel: "Language",
    close: "Close",
    decant: "Decant",
    addToCart: "Add to cart",
    added: "Added",
    productSize: "Size",
    productQty: "Quantity",
    decrease: "Decrease quantity",
    increase: "Increase quantity",
    sizeLabel: "Size",
    shopFragrances: "Shop fragrances",
    cartEmptyTitle: "Your cart is empty",
    cartEmptyBody: "Items stay in this browser. Nothing is purchased.",
    remove: "Remove",
    cartNote: "Sample ILS prices. No payment and no order is sent.",
    checkoutContinue: "Proceed to checkout",
    footerNote: "Bella is a preview store. Prices are display-only. No payment and no order is placed.",
    footerShop: "Shop",
    footerPolicies: "Policies",
    heroTitle: "Affordable luxury",
    heroBody: "Decants in 20, 30, and 40 ml, so a familiar fragrance can fit the day.",
    wasPrice: "Original price",
    offBadge: "20% OFF",
    cartUpdated: "Quantity updated",
    cartRemoved: "Removed from cart",
    continueShopping: "Continue shopping",
    summarySubtotal: "Subtotal",
    summaryDiscount: "Discount 20%",
    summaryShipping: "Shipping",
    summaryShippingLater: "Determined when delivery is arranged",
    summaryTotal: "Total",
    colProduct: "Product",
    colName: "Item Name",
    colPrice: "Price",
    colQty: "Quantity",
    colSubtotal: "Subtotal",
  },
  ar: {
    logo: "بيلا",
    navShop: "العطور",
    navAbout: "عن بيلا",
    searchLabel: "ابحث في العطور",
    searchPlaceholder: "ابحث في الديكَنتات",
    cartLabel: "السلة",
    languageLabel: "اللغة",
    close: "إغلاق",
    decant: "ديكَنت",
    addToCart: "أضف إلى السلة",
    added: "أُضيف",
    productSize: "الحجم",
    productQty: "الكمية",
    decrease: "إنقاص الكمية",
    increase: "زيادة الكمية",
    sizeLabel: "الحجم",
    shopFragrances: "تسوق العطور",
    cartEmptyTitle: "سلتك فارغة",
    cartEmptyBody: "ما تضيفينه يبقى في هذا المتصفح. لا يُشترى شيء.",
    remove: "حذف",
    cartNote: "المجموع يعتمد أسعاراً نموذجية بالشيكل. لا يوجد دفع أو ضريبة أو رسوم شحن لأن الطلبات لا تُرسَل.",
    checkoutContinue: "متابعة لإتمام الطلب",
    footerNote: "بيلا واجهة متجر للمعاينة. الأسعار للعرض فقط. لا يوجد دفع ولا يُنشأ أي طلب.",
    footerShop: "التسوق",
    footerPolicies: "السياسات",
    heroTitle: "فخامة في المتناول",
    heroBody: "ديكَنتات بأحجام ٢٠ و٣٠ و٤٠ مل، لعطر مألوف يناسب يومك.",
    wasPrice: "السعر قبل الخصم",
    offBadge: "20% OFF",
    cartUpdated: "تم تحديث الكمية",
    cartRemoved: "أُزيل من السلة",
    continueShopping: "متابعة التسوق",
    summarySubtotal: "المجموع الفرعي",
    summaryDiscount: "خصم ٢٠٪",
    summaryShipping: "التوصيل",
    summaryShippingLater: "تُحدَّد عند ترتيب التوصيل",
    summaryTotal: "الإجمالي",
    colProduct: "المنتج",
    colName: "اسم المنتج",
    colPrice: "السعر",
    colQty: "الكمية",
    colSubtotal: "المجموع",
  },
};

export const policyOrder = [
  { id: "about", href: "/about", ar: "عن بيلا", en: "About" },
  { id: "shipping", href: "/shipping", ar: "الشحن", en: "Shipping" },
  { id: "returns", href: "/returns", ar: "الإرجاع", en: "Returns" },
  { id: "privacy", href: "/privacy", ar: "الخصوصية", en: "Privacy" },
  { id: "faq", href: "/faq", ar: "الأسئلة الشائعة", en: "FAQ" },
] as const;
