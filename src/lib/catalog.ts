import { CURRENCY } from "@/lib/money";

export const SIZES = [20, 30, 40] as const;
export type SizeMl = (typeof SIZES)[number];

export type Variant = {
  sizeMl: SizeMl;
  sku: string;
  /** Selling price in halalas. Never derived from the reference price. */
  priceMinor: number;
  stock: number;
  active: boolean;
};

export type Product = {
  slug: string;
  title: string;
  summary: string;
  description: string;
  brandName: string;
  brandSlug: string;
  /** Browsing label only. Not a verified note pyramid. */
  family: string;
  familySlug: string;
  inspiredBy: string;
  tone: string;
  variants: Variant[];
};

export type Brand = {
  slug: string;
  name: string;
  blurb: string;
};

export type Collection = {
  slug: string;
  title: string;
  blurb: string;
  match: (product: Product) => boolean;
};

export const brands: Brand[] = [
  {
    slug: "gucci",
    name: "غوتشي",
    blurb: "عبوات تقسيم مستوحاة من عطور غوتشي. سديل ليس متجراً رسمياً للعلامة.",
  },
  {
    slug: "dior",
    name: "ديور",
    blurb: "عبوات تقسيم مستوحاة من عطور ديور. سديل ليس متجراً رسمياً للعلامة.",
  },
  {
    slug: "armani",
    name: "أرماني",
    blurb: "عبوات تقسيم مستوحاة من عطور أرماني. سديل ليس متجراً رسمياً للعلامة.",
  },
];

export const collections: Collection[] = [
  {
    slug: "floral",
    title: "زهرية",
    blurb: "تصنيف للتصفح فقط، وليس هرم مكونات معتمد.",
    match: (product) => product.familySlug === "floral",
  },
  {
    slug: "woody",
    title: "خشبية",
    blurb: "تصنيف للتصفح فقط، وليس هرم مكونات معتمد.",
    match: (product) => product.familySlug === "woody",
  },
  {
    slug: "fresh",
    title: "منعشة",
    blurb: "تصنيف للتصفح فقط، وليس هرم مكونات معتمد.",
    match: (product) => product.familySlug === "fresh",
  },
];

function variants(
  prefix: string,
  prices: [number, number, number],
  stock: [number, number, number] = [12, 9, 6],
): Variant[] {
  return SIZES.map((sizeMl, index) => ({
    sizeMl,
    sku: `${prefix}-${sizeMl}`,
    priceMinor: prices[index],
    stock: stock[index],
    active: true,
  }));
}

/** Clearly identified demo fixtures. Not live inventory. */
export const products: Product[] = [
  {
    slug: "bloom",
    title: "بلوم",
    summary: "ديكانت زهري ناعم للاستخدام اليومي.",
    description:
      "عبوة تقسيم تُعبأ في سديل برائحة زهرية مستوحاة من عطر يحمل اسم العلامة. ليست زجاجة مصنع مختومة.",
    brandName: "غوتشي",
    brandSlug: "gucci",
    family: "زهري",
    familySlug: "floral",
    inspiredBy: "عطر زهري من غوتشي",
    tone: "#c4a484",
    variants: variants("BLM", [8900, 11900, 14900]),
  },
  {
    slug: "oud-veil",
    title: "حجاب العود",
    summary: "ديكانت خشبي دافئ بكثافة هادئة.",
    description:
      "إعادة تعبئة في عبوة سديل. الرائحة مستوحاة من طابع خشبي مرتبط بغوتشي، دون ادّعاء أنها الزجاجة الأصلية.",
    brandName: "غوتشي",
    brandSlug: "gucci",
    family: "خشبي",
    familySlug: "woody",
    inspiredBy: "عطر خشبي من غوتشي",
    tone: "#8d6b4a",
    variants: variants("OUD", [9900, 12900, 15900]),
  },
  {
    slug: "night-musk",
    title: "مسك الليل",
    summary: "ديكانت مسكي للمساء.",
    description:
      "عبوة تقسيم من سديل مستوحاة من طابع مسكي يُذكر بديور. التركيز غير معروض لأنه غير موثّق في بيانات العرض.",
    brandName: "ديور",
    brandSlug: "dior",
    family: "زهري",
    familySlug: "floral",
    inspiredBy: "عطر مسكي من ديور",
    tone: "#b7a0b8",
    variants: variants("MSK", [10900, 13900, 16900]),
  },
  {
    slug: "citrus-air",
    title: "نسيم الحمض",
    summary: "ديكانت حمضي خفيف للنهار.",
    description:
      "إعادة تعبئة منعشة. سديل يبيع عبوات تقسيم وليس الزجاجة المختومة من ديور.",
    brandName: "ديور",
    brandSlug: "dior",
    family: "منعش",
    familySlug: "fresh",
    inspiredBy: "عطر حمضي من ديور",
    tone: "#d7c07a",
    variants: variants("CTR", [7900, 10900, 13900]),
  },
  {
    slug: "amber-line",
    title: "خط العنبر",
    summary: "ديكانت عنبري بقوام ناعم.",
    description:
      "عبوة سديل مستوحاة من طابع عنبري يُربط بأرماني. ليست منتجاً رسمياً للدار.",
    brandName: "أرماني",
    brandSlug: "armani",
    family: "خشبي",
    familySlug: "woody",
    inspiredBy: "عطر عنبري من أرماني",
    tone: "#a97845",
    variants: variants("AMB", [9400, 12400, 15400]),
  },
  {
    slug: "sea-salt",
    title: "ملح البحر",
    summary: "ديكانت مائي خفيف.",
    description:
      "إعادة تعبئة بطابع مائي مستوحى من عطر يُذكر بأرماني. مقاس ٤٠ مل غير متاح في بيانات العرض.",
    brandName: "أرماني",
    brandSlug: "armani",
    family: "منعش",
    familySlug: "fresh",
    inspiredBy: "عطر مائي من أرماني",
    tone: "#8eab9a",
    variants: variants("SEA", [8400, 11400, 14400], [8, 4, 0]),
  },
];

export function findProduct(slug: string): Product | undefined {
  return products.find((product) => product.slug === slug);
}

export function findVariant(product: Product, sizeMl: number): Variant | undefined {
  return product.variants.find((variant) => variant.sizeMl === sizeMl && variant.active);
}

export function findVariantBySku(sku: string): { product: Product; variant: Variant } | undefined {
  for (const product of products) {
    const variant = product.variants.find((item) => item.sku === sku);
    if (variant) return { product, variant };
  }
  return undefined;
}

export function sellingPrice(product: Product, sizeMl: number): number | undefined {
  return findVariant(product, sizeMl)?.priceMinor;
}

export const catalogMeta = {
  fixture: true,
  currency: CURRENCY,
};
