"use client";

import Link from "next/link";
import { useState } from "react";
import { BottleArt } from "@/components/bottle-art";
import { useCart } from "@/components/cart-provider";
import { PricePair } from "@/components/price-pair";
import type { Product } from "@/lib/catalog";
import { track } from "@/lib/analytics";

export function ProductCard({ product }: { product: Product }) {
  const cart = useCart();
  const selected = cart.selectedSize(product.slug);
  const variant = product.variants.find((item) => item.sizeMl === selected);
  const [message, setMessage] = useState("");

  return (
    <article className="flex flex-col gap-3 rounded-3xl bg-white p-3">
      <Link href={`/product/${product.slug}`} className="block overflow-hidden rounded-2xl">
        <BottleArt tone={product.tone} title={product.title} />
      </Link>
      <div className="flex flex-1 flex-col gap-3">
        <p className="text-sm text-[var(--champagne)]">{product.brandName}</p>
        <h3 className="text-xl font-bold">
          <Link href={`/product/${product.slug}`}>{product.title}</Link>
        </h3>
        <p className="text-sm text-neutral-600">{product.summary} ليست زجاجة أصلية مختومة.</p>
        {variant ? (
          <PricePair sellingMinor={variant.priceMinor} emphasis />
        ) : (
          <p className="text-sm text-neutral-500">اختر المقاس لعرض السعر</p>
        )}
        <div className="grid gap-2" role="group" aria-label={`قارن مقاسات ${product.title}`}>
          {product.variants.map((item) => {
            const disabled = !item.active || item.stock <= 0;
            const pressed = selected === item.sizeMl;
            return (
              <button
                key={item.sku}
                type="button"
                disabled={disabled}
                aria-pressed={pressed}
                onClick={() => {
                  cart.selectSize(product.slug, item.sizeMl);
                  track("select_variant", { slug: product.slug, sku: item.sku, sizeMl: item.sizeMl });
                }}
                className={`flex items-center justify-between gap-2 rounded-2xl border px-3 py-2 text-start ${pressed ? "border-[var(--charcoal)] bg-white" : "border-transparent bg-[var(--ivory)]"} disabled:opacity-50`}
              >
                <span className="font-bold">
                  {item.sizeMl} مل{disabled ? " · نفد" : ""}
                  {pressed ? " · محدد" : ""}
                </span>
                <PricePair sellingMinor={item.priceMinor} />
              </button>
            );
          })}
        </div>
        <p className="min-h-5 text-sm text-[#8a3b2a]" role="status">
          {message}
        </p>
        <button
          type="button"
          className="mt-auto rounded-full bg-[var(--charcoal)] px-4 py-3 font-bold text-[var(--ivory)]"
          onClick={() => {
            const error = cart.add(product.slug, 1);
            if (error) {
              setMessage(error);
              return;
            }
            setMessage("");
            track("add_to_cart", { slug: product.slug, sku: variant?.sku, sizeMl: selected });
          }}
        >
          أضف إلى السلة
        </button>
      </div>
    </article>
  );
}
