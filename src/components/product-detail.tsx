"use client";

import Link from "next/link";
import { useState } from "react";
import { FragranceVisual } from "@/components/fragrance-visual";
import { useCart } from "@/components/cart-provider";
import { useLocale } from "@/components/locale-provider";
import { brandName, SIZES, type Product, type Size } from "@/lib/catalog";
import { formatIls } from "@/lib/money";

export function ProductDetail({ product, initialSize }: { product: Product; initialSize?: Size }) {
  const { locale, t } = useLocale();
  const { addItem } = useCart();
  const [size, setSize] = useState<Size>(initialSize ?? 20);
  const [note, setNote] = useState("");
  return (
    <article className="shell grid gap-8 py-8 md:grid-cols-2">
      <div className="relative aspect-[3/4] overflow-hidden rounded-lg bg-[#f8e4ea]">
        <FragranceVisual src={product.image} ready={product.imageReady} alt={product.imageAlt} title={product.name} priority sizes="50vw" />
      </div>
      <div>
        <p className="eyebrow">{brandName(product.brand, locale)}</p>
        <h1 dir="ltr" className="font-display mt-2 text-5xl">{product.name}</h1>
        <p className="mt-3 text-sm text-rose">{t.decant}</p>
        <p className="mt-4 text-muted">{locale === "ar" ? product.profileAr : product.profile}</p>
        <p className="font-display mt-6 text-5xl">{formatIls(product.prices[size])}</p>
        <p className="mt-2 text-sm text-muted">سعر للعرض بالشيكل. هذه الصفحة لا تستقبل دفعاً.</p>
        <div className="mt-6 flex gap-2" role="radiogroup" aria-label={t.productSize}>
          {SIZES.map((option) => (
            <button key={option} type="button" role="radio" aria-checked={option === size} className={`min-h-11 min-w-20 rounded-md border ${option === size ? "border-rose bg-rose text-white" : "border-line"}`} onClick={() => setSize(option)}>{option} ml</button>
          ))}
        </div>
        <button type="button" className="btn btn-solid mt-8" onClick={() => { addItem({ slug: product.slug, size }); setNote(`${t.added}: ${product.name}, ${size} ml`); }}>{t.addToCart}</button>
        <p className="sr-only" aria-live="polite">{note}</p>
        <p className="mt-4 max-w-md text-sm text-muted">
          تسوّقي براحتك، وأنشئي حساب <span dir="ltr">BELLA</span> لتسهيل طلباتك القادمة.{" "}
          <Link href="/account" className="text-ink underline">إنشاء حساب اختياري</Link>
        </p>
      </div>
    </article>
  );
}
