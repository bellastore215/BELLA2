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
    checkoutContinue: "Continue to complete the order",
    footerNote: "Bella is a preview store. Prices are display-only. No payment and no order is placed.",
    footerShop: "Shop",
    footerPolicies: "Policies",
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
  },
};

export const policyOrder = [
  { id: "about", href: "/about", ar: "عن بيلا", en: "About" },
  { id: "shipping", href: "/shipping", ar: "الشحن", en: "Shipping" },
  { id: "returns", href: "/returns", ar: "الإرجاع", en: "Returns" },
  { id: "privacy", href: "/privacy", ar: "الخصوصية", en: "Privacy" },
  { id: "faq", href: "/faq", ar: "الأسئلة الشائعة", en: "FAQ" },
] as const;
