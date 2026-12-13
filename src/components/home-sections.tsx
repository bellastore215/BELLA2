"use client";

import Link from "next/link";
import { FragranceVisual } from "@/components/fragrance-visual";
import { PriceTag } from "@/components/price-tag";
import { ProductCard } from "@/components/product-card";
import { useLocale } from "@/components/locale-provider";
import { brands, getProduct, products, SIZES } from "@/lib/catalog";

const latin: Record<string, string> = { dior: "DIOR", gucci: "GUCCI", "giorgio-armani": "GIORGIO ARMANI" };
const sizeCopy = {
  20: "رفيق يومك",
  30: "التوازن المناسب",
  40: "المزيد مما تحب",
} as const;

export function HomeSections() {
  const { t } = useLocale();
  const examples = [
    { size: 20 as const, slug: "sauvage" },
    { size: 30 as const, slug: "miss-dior" },
    { size: 40 as const, slug: "jadore" },
  ];

  return (
    <>
      <section aria-labelledby="home-products" className="shell pt-4 pb-8">
        <h2 id="home-products" className="sr-only">{t.shopFragrances}</h2>
        <div className="grid grid-cols-[minmax(0,1fr)_5.75rem] items-start gap-3 md:hidden">
          <ProductCard product={products[0]} />
          <div className="overflow-hidden" aria-hidden="true" inert>
            <div className="w-[16rem]">
              <ProductCard product={products[1]} />
            </div>
          </div>
        </div>
        <div className="mt-6 grid gap-6 md:hidden">
          {products.slice(1).map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
        <div className="hidden md:grid md:grid-cols-2 md:gap-5 lg:grid-cols-3 lg:gap-6">
          {products.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </section>
      <section id="brands" className="shell scroll-mt-16 py-8 sm:py-12">
        <p className="eyebrow">تسوق حسب الدار</p>
        <h2 className="font-display mt-2 text-4xl sm:text-5xl">اكتشفي دارك المفضلة</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {brands.map((brand) => (
            <Link key={brand.slug} href={`/brand/${brand.slug}`} className="overflow-hidden bg-paper">
              <div className="relative aspect-[3/4] bg-sand">
                <FragranceVisual src={brand.image} ready={brand.imageReady} alt={brand.imageAlt} title={latin[brand.slug]} sizes="33vw" />
                <span className="absolute top-3 start-3 bg-paper/95 px-2 py-1 text-[11px] text-rose">ديكَنت</span>
              </div>
              <div className="p-4">
                <h3 dir="ltr" className="font-display text-2xl tracking-[0.12em]">{latin[brand.slug]}</h3>
                <p className="mt-2 text-sm text-rose">{brand.ctaAr}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="bg-ivory-deep py-8 sm:py-12">
        <div className="shell">
          <p className="eyebrow">اعثر على مقاسك</p>
          <h2 className="font-display mt-2 text-4xl sm:text-5xl">اختر الحجم المناسب لك</h2>
          <p className="mt-3 text-muted">ثلاثة أحجام، نفس الرائحة الفاخرة.</p>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {examples.map(({ size, slug }) => {
              const product = getProduct(slug);
              if (!product) return null;
              return (
                <article key={size} className="bg-paper p-4">
                  <div className="relative mb-4 aspect-square overflow-hidden bg-sand">
                    <FragranceVisual src={product.image} ready={product.imageReady} alt={product.imageAlt} title={product.name} sizes="30vw" />
                  </div>
                  <p className="font-display text-5xl">{size} مل</p>
                  <p className="eyebrow mt-3">{sizeCopy[size]}</p>
                  <p dir="ltr" className="mt-2 text-sm">{product.name}</p>
                  <div className="mt-2">
                    <PriceTag shekels={product.prices[size]} wasLabel={t.wasPrice} />
                  </div>
                  <p className="mt-1 text-xs text-muted">ديكَنت</p>
                  <Link href={`/catalog?size=${size}`} className="btn btn-solid mt-4 w-full">تسوقي هذا الحجم</Link>
                </article>
              );
            })}
          </div>
          <p className="sr-only">{SIZES.join(" ")}</p>
        </div>
      </section>
    </>
  );
}
