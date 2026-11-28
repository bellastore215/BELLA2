"use client";

import Link from "next/link";
import { useState } from "react";
import { FragranceVisual } from "@/components/fragrance-visual";
import { useCart } from "@/components/cart-provider";
import { useLocale } from "@/components/locale-provider";
import { brandName, SIZES, type Product, type Size } from "@/lib/catalog";
import { formatIls } from "@/lib/money";

export function ProductCard({ product, size }: { product: Product; size?: Size }) {
  const { locale, t } = useLocale();
  const { addItem } = useCart();
  const [selected, setSelected] = useState<Size>(size ?? 20);
  const href = `/product/${product.slug}?size=${selected}`;
  return (
    <article className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-line bg-paper">
      <Link href={href} className="relative block aspect-[3/4] bg-[#f8e4ea]">
        <FragranceVisual src={product.image} ready={product.imageReady} alt={product.imageAlt} title={product.name} sizes="33vw" />
        <span className="absolute top-3 start-3 rounded-md bg-paper/95 px-2 py-1 text-[11px] text-rose">{t.decant}</span>
      </Link>
      <div className="flex flex-1 flex-col p-4">
        <p className="text-xs text-muted">{brandName(product.brand, locale)}</p>
        <h3 dir="ltr" className="font-display text-3xl leading-none"><Link href={href}>{product.name}</Link></h3>
        <p className="mt-3 text-sm">{formatIls(product.prices[selected])}</p>
        <div className="mt-3 flex gap-2" role="radiogroup" aria-label={t.productSize}>
          {SIZES.map((option) => (
            <button key={option} type="button" role="radio" aria-checked={option === selected} className={`min-h-11 flex-1 rounded-md border text-sm ${option === selected ? "border-rose bg-rose text-white" : "border-line"}`} onClick={() => setSelected(option)}>
              {option} ml
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-solid mt-4 w-full" onClick={() => addItem({ slug: product.slug, size: selected })}>{t.addToCart}</button>
        <p className="mt-4 text-sm text-muted">
          تسوّقي براحتك، وأنشئي حساب <span dir="ltr">BELLA</span> لتسهيل طلباتك القادمة.{" "}
          <Link href="/account" className="text-ink underline-offset-4 hover:underline">إنشاء حساب اختياري</Link>
        </p>
      </div>
    </article>
  );
}
