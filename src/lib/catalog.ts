export const SIZES = [20, 30, 40] as const;
export type Size = (typeof SIZES)[number];
export type BrandSlug = "dior" | "gucci" | "giorgio-armani";

export type Product = {
  slug: string;
  name: string;
  brand: BrandSlug;
  image: string;
  imageReady: boolean;
  imageAlt: string;
  bestseller: boolean;
  profile: string;
  profileAr: string;
  prices: Record<Size, number>;
};

export type Brand = {
  slug: BrandSlug;
  name: string;
  nameAr: string;
  image: string;
  imageReady: boolean;
  imageAlt: string;
  lineAr: string;
  ctaAr: string;
};

export const campaignPhoto = { src: "/images/hero-campaign.jpg" };

const standIn = "صورة بديلة لديكَنت. ليست زجاجة المصنع الرسمية.";

export const brands: Brand[] = [
  {
    slug: "dior",
    name: "Dior",
    nameAr: "ديور",
    image: "",
    imageReady: false,
    imageAlt: standIn,
    lineAr: "عطور ديور كديكَنتات بأحجام ٢٠ و٣٠ و٤٠ مل.",
    ctaAr: "تسوقي ديور",
  },
  {
    slug: "gucci",
    name: "Gucci",
    nameAr: "غوتشي",
    image: "/images/brands/gucci-bloom.jpg",
    imageReady: true,
    imageAlt: "زجاجة زهرية بديلة لدار غوتشي. ليست عبوة المصنع.",
    lineAr: "عطور غوتشي كديكَنتات.",
    ctaAr: "تسوقي غوتشي",
  },
  {
    slug: "giorgio-armani",
    name: "Giorgio Armani",
    nameAr: "جورجيو أرماني",
    image: "/images/brands/giorgio-armani-acqua.jpg",
    imageReady: true,
    imageAlt: "زجاجة مائية بديلة لدار أرماني. ليست عبوة المصنع.",
    lineAr: "عطور أرماني كديكَنتات.",
    ctaAr: "تسوقي أرماني",
  },
];

export const products: Product[] = [
  {
    slug: "sauvage",
    name: "Sauvage",
    brand: "dior",
    image: "/images/products/dior-sauvage.jpg",
    imageReady: true,
    imageAlt: "زجاجة زرقاء بديلة. ليست عبوة سوفاج الرسمية. هذا ديكَنت.",
    bestseller: true,
    profile: "Fresh decant.",
    profileAr: "ديكَنت منعش. ليس زجاجة تجزئة مختومة.",
    prices: { 20: 28, 30: 39, 40: 49 },
  },
  {
    slug: "miss-dior",
    name: "Miss Dior",
    brand: "dior",
    image: "",
    imageReady: false,
    imageAlt: standIn,
    bestseller: true,
    profile: "Floral decant.",
    profileAr: "ديكَنت زهري. ليس زجاجة تجزئة مختومة.",
    prices: { 20: 34, 30: 46, 40: 58 },
  },
  {
    slug: "jadore",
    name: "J'adore",
    brand: "dior",
    image: "/images/products/dior-jadore.jpg",
    imageReady: true,
    imageAlt: "زجاجة ذهبية بديلة. ليست عبوة جادور الرسمية. هذا ديكَنت.",
    bestseller: true,
    profile: "Golden floral decant.",
    profileAr: "ديكَنت زهري ذهبي. ليس زجاجة تجزئة مختومة.",
    prices: { 20: 36, 30: 48, 40: 62 },
  },
  {
    slug: "bloom",
    name: "Bloom",
    brand: "gucci",
    image: "/images/brands/gucci-bloom.jpg",
    imageReady: true,
    imageAlt: "زجاجة زهرية بديلة. ليست عبوة بلوم الرسمية. هذا ديكَنت.",
    bestseller: false,
    profile: "Floral decant.",
    profileAr: "ديكَنت زهري. ليس زجاجة تجزئة مختومة.",
    prices: { 20: 32, 30: 44, 40: 56 },
  },
  {
    slug: "acqua-di-gio",
    name: "Acqua di Gio",
    brand: "giorgio-armani",
    image: "/images/brands/giorgio-armani-acqua.jpg",
    imageReady: true,
    imageAlt: "زجاجة مائية بديلة. ليست عبوة أكوا دي جيو الرسمية. هذا ديكَنت.",
    bestseller: false,
    profile: "Aquatic decant.",
    profileAr: "ديكَنت مائي. ليس زجاجة تجزئة مختومة.",
    prices: { 20: 28, 30: 38, 40: 48 },
  },
];

export function isBrandSlug(value: string): value is BrandSlug {
  return brands.some((brand) => brand.slug === value);
}
export function getBrand(slug: string) {
  return brands.find((brand) => brand.slug === slug);
}
export function getProduct(slug: string) {
  return products.find((product) => product.slug === slug);
}
export function productsByBrand(slug: BrandSlug) {
  return products.filter((product) => product.brand === slug);
}
export function bestsellers() {
  return products.filter((product) => product.bestseller);
}
export function brandName(slug: BrandSlug, locale: "en" | "ar") {
  const brand = getBrand(slug);
  if (!brand) return slug;
  return locale === "ar" ? brand.nameAr : brand.name;
}
export function parseSize(value: string | undefined): Size | undefined {
  const size = Number(value);
  return SIZES.includes(size as Size) ? (size as Size) : undefined;
}
