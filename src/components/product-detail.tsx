"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { FragranceVisual } from "@/components/fragrance-visual";
import { OffBadge, PriceTag } from "@/components/price-tag";
import { useCart } from "@/components/cart-provider";
import { useLocale } from "@/components/locale-provider";
import { brandName, parseSize, SIZES, type Product, type Size } from "@/lib/catalog";

export function ProductDetail({ product }: { product: Product }) {
  const { locale, t } = useLocale();
  const { addItem, feedback } = useCart();
  const sizes = SIZES.filter((option) => product.prices[option] > 0);
  const [size, setSize] = useState<Size>(sizes[0] ?? 20);

  useEffect(() => {
    const parsed = parseSize(new URLSearchParams(window.location.search).get("size") ?? undefined);
    if (parsed && sizes.includes(parsed)) setSize(parsed);
  }, [product, sizes]);
  const added = feedback?.type === "added" && feedback.slug === product.slug && feedback.size === size;
  const note = added ? `${t.added}: ${product.name}, ${size} ml` : "";

  return (
    <article className="shell grid gap-8 py-8 md:grid-cols-2">
      <div className="relative aspect-square overflow-hidden bg-sand">
        <FragranceVisual src={product.image} ready={product.imageReady} alt={product.imageAlt} title={product.name} priority sizes="(max-width: 768px) 100vw, 50vw" />
        <OffBadge shekels={product.prices[size]} label={t.offBadge} />
      </div>
      <div>
        <p className="eyebrow">{brandName(product.brand, locale)}</p>
        <h1 dir="ltr" className="font-display mt-2 text-5xl">{product.name}</h1>
        <p className="mt-3 text-sm text-rose">{t.decant}</p>
        <p className="mt-4 text-muted">{locale === "ar" ? product.profileAr : product.profile}</p>
        <div className="mt-6">
          <PriceTag shekels={product.prices[size]} wasLabel={t.wasPrice} prominent />
        </div>
        <p className="mt-2 text-sm text-muted">سعر للعرض بالشيكل. هذه الصفحة لا تستقبل دفعاً.</p>
        <div className="mt-6 flex flex-wrap gap-2" role="radiogroup" aria-label={t.productSize}>
          {sizes.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={option === size}
              dir="ltr"
              className={`min-h-11 min-w-20 rounded-sm border px-3 ${option === size ? "border-rose bg-rose text-white" : "border-line"}`}
              onClick={() => setSize(option)}
            >
              {option} ml
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-solid mt-8" onClick={() => addItem({ slug: product.slug, size })}>
          {t.addToCart}
        </button>
        <p role="status" aria-live="polite" className="mt-3 min-h-6 text-sm text-rose">{note}</p>
        <p className="mt-4 max-w-md text-sm text-muted">
          تسوّقي براحتك، وأنشئي حساب <span dir="ltr">BELLA</span> لتسهيل طلباتك القادمة.{" "}
          <Link href="/account" className="text-ink underline">إنشاء حساب اختياري</Link>
        </p>
      </div>
    </article>
  );
}
