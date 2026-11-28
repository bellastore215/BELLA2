"use client";

import Link from "next/link";
import { FragranceVisual } from "@/components/fragrance-visual";
import { ProductCard } from "@/components/product-card";
import { brands, bestsellers, getProduct, SIZES } from "@/lib/catalog";
import { formatIls } from "@/lib/money";

const latin: Record<string, string> = { dior: "DIOR", gucci: "GUCCI", "giorgio-armani": "GIORGIO ARMANI" };
const sizeCopy = {
  20: "رفيق يومك",
  30: "التوازن المناسب",
  40: "المزيد مما تحب",
} as const;

export function HomeSections() {
  const loved = bestsellers();
  const examples = [
    { size: 20 as const, slug: "sauvage" },
    { size: 30 as const, slug: "miss-dior" },
    { size: 40 as const, slug: "jadore" },
  ];
  return (
    <>
      <section id="brands" className="shell scroll-mt-16 py-8 sm:py-12">
        <p className="eyebrow">تسوق حسب الدار</p>
        <h2 className="font-display mt-2 text-4xl sm:text-5xl">اكتشفي دارك المفضلة</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {brands.map((brand) => (
            <Link key={brand.slug} href={`/brand/${brand.slug}`} className="overflow-hidden rounded-lg border border-line bg-paper">
              <div className="relative aspect-[3/4] bg-[#f8e4ea]">
                <FragranceVisual src={brand.image} ready={brand.imageReady} alt={brand.imageAlt} title={latin[brand.slug]} sizes="33vw" />
                <span className="absolute top-3 start-3 rounded-md bg-paper/95 px-2 py-1 text-[11px] text-rose">ديكَنت</span>
              </div>
              <div className="p-4">
                <h3 dir="ltr" className="font-display text-2xl tracking-[0.12em]">{latin[brand.slug]}</h3>
                <p className="mt-2 text-sm text-rose">{brand.ctaAr}</p>
              </div>
            </Link>
          ))}
        </div>
      </section>
      <section className="bg-paper py-8 sm:py-12">
        <div className="shell">
          <p className="eyebrow">مختارات بيلا</p>
          <h2 className="font-display mt-2 text-4xl sm:text-5xl">الأكثر مبيعًا</h2>
          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {loved.map((product) => <ProductCard key={product.slug} product={product} />)}
          </div>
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
                <article key={size} className="rounded-lg border border-line bg-paper p-4">
                  <div className="relative mb-4 aspect-[3/4] overflow-hidden rounded-md bg-[#f8e4ea]">
                    <FragranceVisual src={product.image} ready={product.imageReady} alt={product.imageAlt} title={product.name} sizes="30vw" />
                  </div>
                  <p className="font-display text-5xl">{size} مل</p>
                  <p className="eyebrow mt-3">{sizeCopy[size]}</p>
                  <p dir="ltr" className="mt-2 text-sm">{product.name}</p>
                  <p className="mt-2 text-sm">{formatIls(product.prices[size])}</p>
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
