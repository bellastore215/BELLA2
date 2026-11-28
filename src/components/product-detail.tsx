"use client";

import { useEffect, useState } from "react";
import { BottleArt } from "@/components/bottle-art";
import { useCart } from "@/components/cart-provider";
import { PricePair } from "@/components/price-pair";
import { ProductCard } from "@/components/product-card";
import type { Product } from "@/lib/catalog";
import { track } from "@/lib/analytics";

export function ProductDetail({ product, related }: { product: Product; related: Product[] }) {
  const cart = useCart();
  const selected = cart.selectedSize(product.slug);
  const variant = product.variants.find((item) => item.sizeMl === selected);
  const [qty, setQty] = useState(1);
  const [message, setMessage] = useState("");

  useEffect(() => {
    track("view_item", { slug: product.slug });
  }, [product.slug]);

  const max = variant && variant.stock > 0 ? variant.stock : 1;

  return (
    <div className="space-y-10">
      <div className="grid gap-8 md:grid-cols-2">
        <BottleArt tone={product.tone} title={product.title} />
        <div className="space-y-4">
          <p className="text-[var(--champagne)]">{product.brandName}</p>
          <h1 className="text-4xl font-bold">{product.title}</h1>
          <p className="rounded-2xl bg-white p-4 text-sm">
            ديكانت / إعادة تعبئة مستوحاة من {product.inspiredBy}. ليست زجاجة مصنع مختومة، وسديل ليس بائعاً رسمياً لـ {product.brandName}.
          </p>
          <p>{product.description}</p>
          <p className="text-sm text-neutral-600">العائلة للتصفح: {product.family}. مكونات العطر والتركيز غير معروضة لأنها غير موثّقة.</p>
          {variant ? <PricePair sellingMinor={variant.priceMinor} emphasis /> : <p>قارن المقاسات ثم اختر واحداً.</p>}
          <div className="grid gap-2 md:grid-cols-3" role="group" aria-label="مقارنة المقاسات">
            {product.variants.map((item) => {
              const disabled = item.stock <= 0;
              const pressed = selected === item.sizeMl;
              return (
                <button
                  key={item.sku}
                  type="button"
                  disabled={disabled}
                  aria-pressed={pressed}
                  onClick={() => {
                    cart.selectSize(product.slug, item.sizeMl);
                    setQty(1);
                    track("select_variant", { slug: product.slug, sku: item.sku, sizeMl: item.sizeMl });
                  }}
                  className={`rounded-2xl border p-3 text-start ${pressed ? "border-[var(--charcoal)] bg-white" : "bg-[var(--ivory)]"} disabled:opacity-50`}
                >
                  <span className="block font-bold">
                    {item.sizeMl} مل{disabled ? " · نفد" : ""}
                  </span>
                  <PricePair sellingMinor={item.priceMinor} />
                  <span className="mt-1 block text-xs text-neutral-500">المتوفر في العرض: {item.stock}</span>
                </button>
              );
            })}
          </div>
          <p className="text-sm">{variant ? `المقاس المحدد ${variant.sizeMl} مل · ${variant.sku}` : "لم يُختر مقاس بعد."}</p>
          <div className="flex items-center gap-3">
            <button type="button" aria-label="إنقاص الكمية" className="h-10 w-10 rounded-full bg-white" onClick={() => setQty((value) => Math.max(1, value - 1))}>
              −
            </button>
            <span>{qty}</span>
            <button
              type="button"
              aria-label="زيادة الكمية"
              className="h-10 w-10 rounded-full bg-white"
              onClick={() => {
                setQty((value) => {
                  if (value >= max) {
                    setMessage(`المتوفر ${max} فقط`);
                    return value;
                  }
                  return value + 1;
                });
              }}
            >
              +
            </button>
          </div>
          <p className="min-h-5 text-sm text-[#8a3b2a]" role="status">
            {message}
          </p>
          <button
            type="button"
            className="rounded-full bg-[var(--charcoal)] px-6 py-3 font-bold text-[var(--ivory)]"
            onClick={() => {
              const error = cart.add(product.slug, qty);
              setMessage(error ?? "أُضيف إلى السلة");
              if (!error) track("add_to_cart", { slug: product.slug, sku: variant?.sku, sizeMl: selected, qty });
            }}
          >
            أضف إلى السلة
          </button>
        </div>
      </div>
      {related.length > 0 ? (
        <section>
          <h2 className="mb-4 text-2xl font-bold">خيارات قريبة</h2>
          <div className="grid gap-4 md:grid-cols-3">
            {related.map((item) => (
              <ProductCard key={item.slug} product={item} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
