"use client";

import Link from "next/link";
import { useState } from "react";
import { FragranceVisual } from "@/components/fragrance-visual";
import { OffBadge, PriceTag } from "@/components/price-tag";
import { useCart } from "@/components/cart-provider";
import { useLocale } from "@/components/locale-provider";
import { brandName, SIZES, type Product, type Size } from "@/lib/catalog";

export function ProductCard({ product, size }: { product: Product; size?: Size }) {
  const { locale, t } = useLocale();
  const { addItem, feedback } = useCart();
  const sizes = SIZES.filter((option) => product.prices[option] > 0);
  const [selected, setSelected] = useState<Size>(size && sizes.includes(size) ? size : sizes[0] ?? 20);
  const href = `/product/${product.slug}?size=${selected}`;
  const added = feedback?.type === "added" && feedback.slug === product.slug && feedback.size === selected;
  const status = added ? `${t.added}: ${product.name}, ${selected} ml` : "";

  return (
    <article className="flex min-w-0 flex-col bg-paper">
      <Link href={href} className="relative block aspect-[5/4] bg-sand">
        <FragranceVisual src={product.image} ready={product.imageReady} alt={product.imageAlt} title={product.name} sizes="(max-width: 1024px) 78vw, 30vw" />
        <OffBadge shekels={product.prices[selected]} label={t.offBadge} />
      </Link>
      <div className="flex flex-1 flex-col px-1 pt-3 pb-1">
        <p className="text-xs tracking-wide text-muted">{brandName(product.brand, locale)}</p>
        <h3 dir="ltr" className="font-display text-2xl leading-none">
          <Link href={href}>{product.name}</Link>
        </h3>
        <div className="mt-2">
          <PriceTag shekels={product.prices[selected]} wasLabel={t.wasPrice} />
        </div>
        <div className="mt-3 flex gap-2" role="radiogroup" aria-label={t.productSize}>
          {sizes.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              aria-checked={option === selected}
              dir="ltr"
              className={`min-h-11 flex-1 rounded-sm border text-sm ${option === selected ? "border-rose bg-rose text-white" : "border-line bg-paper"}`}
              onClick={() => setSelected(option)}
            >
              {option} ml
            </button>
          ))}
        </div>
        <button
          type="button"
          className="btn btn-solid mt-3 w-full"
          onClick={() => addItem({ slug: product.slug, size: selected })}
        >
          {t.addToCart}
        </button>
        <p role="status" aria-live="polite" className="mt-2 min-h-5 text-sm text-rose">{status}</p>
      </div>
    </article>
  );
}
