"use client";

import Link from "next/link";
import { useState } from "react";
import { BottleArt } from "@/components/bottle-art";
import { useCart } from "@/components/cart-provider";
import { PricePair } from "@/components/price-pair";
import { findProduct, findVariantBySku } from "@/lib/catalog";
import { formatMinor } from "@/lib/money";

export function CartView() {
  const cart = useCart();
  const [pendingSku, setPendingSku] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const rows = cart.lines
    .map((line) => {
      const match = findVariantBySku(line.sku);
      const product = findProduct(line.slug);
      if (!match || !product) return null;
      return { line, product, variant: match.variant, total: match.variant.priceMinor * line.qty };
    })
    .filter((row): row is NonNullable<typeof row> => row !== null);

  if (!cart.ready) return <p className="mt-6">جارٍ تحميل السلة…</p>;
  if (rows.length === 0) {
    return (
      <div className="mt-8 rounded-3xl bg-white p-8 text-center">
        <h2 className="text-2xl font-bold">سلتك فارغة</h2>
        <p className="mt-2 text-neutral-600">لم تضف أي ديكانت بعد. قارن المقاسات واختر ما يناسب ميزانيتك.</p>
        <Link href="/shop" className="mt-4 inline-flex rounded-full bg-[var(--charcoal)] px-5 py-3 font-bold text-[var(--ivory)]">
          متابعة التسوق
        </Link>
      </div>
    );
  }

  const subtotal = rows.reduce((sum, row) => sum + row.total, 0);
  const pending = rows.find((row) => row.line.sku === pendingSku);

  return (
    <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="overflow-x-auto">
        <table className="w-full border-separate border-spacing-0 text-sm">
          <caption className="sr-only">محتويات السلة</caption>
          <thead className="text-neutral-500">
            <tr>
              <th className="px-2 py-3 text-start font-medium">الصورة</th>
              <th className="px-2 py-3 text-start font-medium">المنتج والمقاس</th>
              <th className="px-2 py-3 text-start font-medium">سعر الوحدة</th>
              <th className="px-2 py-3 text-start font-medium">الكمية</th>
              <th className="px-2 py-3 text-start font-medium">الإجمالي</th>
              <th className="px-2 py-3">
                <span className="sr-only">إزالة</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.line.sku}>
                <td className="w-16 px-2 py-3">
                  <div className="w-16 overflow-hidden rounded-xl">
                    <BottleArt tone={row.product.tone} title="" />
                  </div>
                </td>
                <td className="px-2 py-3">
                  <strong className="block">{row.product.title}</strong>
                  <span className="text-neutral-500">
                    {row.line.sizeMl} مل · {row.product.brandName}
                  </span>
                </td>
                <td className="px-2 py-3">
                  <PricePair sellingMinor={row.variant.priceMinor} />
                </td>
                <td className="px-2 py-3">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      aria-label={`إنقاص كمية ${row.product.title} ${row.line.sizeMl} مل`}
                      className="h-9 w-9 rounded-full bg-white"
                      onClick={() => {
                        const result = cart.changeQty(row.line.sku, row.line.qty - 1);
                        if (result.needsConfirm) setPendingSku(row.line.sku);
                        setMessage(result.error ?? "");
                      }}
                    >
                      −
                    </button>
                    <span>{row.line.qty}</span>
                    <button
                      type="button"
                      aria-label={`زيادة كمية ${row.product.title} ${row.line.sizeMl} مل`}
                      className="h-9 w-9 rounded-full bg-white"
                      onClick={() => {
                        const result = cart.changeQty(row.line.sku, row.line.qty + 1);
                        setMessage(result.error ?? "");
                      }}
                    >
                      +
                    </button>
                  </div>
                </td>
                <td className="px-2 py-3 font-bold">{formatMinor(row.total)}</td>
                <td className="px-2 py-3">
                  <button type="button" className="underline" aria-label={`حذف ${row.product.title} ${row.line.sizeMl} مل`} onClick={() => cart.remove(row.line.sku)}>
                    حذف
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-sm text-[#8a3b2a]" role="status">
          {message}
        </p>
      </div>
      <aside className="h-fit rounded-3xl bg-[var(--charcoal)] p-5 text-[var(--ivory)]">
        <div className="flex justify-between">
          <span>المجموع الفرعي</span>
          <strong>{formatMinor(subtotal)}</strong>
        </div>
        <p className="mt-3 text-sm text-[var(--ivory)]/80">رسوم التوصيل والخصم يُحسبان في إتمام الطلب على الخادم. السعر المشطوب لا يدخل في المجموع.</p>
        <Link href="/checkout" className="mt-4 block rounded-full bg-[var(--ivory)] py-3 text-center font-bold text-[var(--charcoal)]">
          إتمام الطلب
        </Link>
      </aside>
      {pending ? (
        <div role="dialog" aria-modal="true" aria-labelledby="remove-title" className="fixed inset-0 z-30 grid place-items-center bg-black/40 p-4">
          <div className="w-full max-w-md rounded-3xl bg-white p-6 text-[var(--charcoal)]">
            <h2 id="remove-title" className="text-xl font-bold">
              إزالة المنتج؟
            </h2>
            <p className="mt-2">
              إنقاص الكمية سيصل إلى صفر. هل تريد إزالة {pending.product.title} {pending.line.sizeMl} مل من السلة؟
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="rounded-full bg-[var(--charcoal)] px-4 py-2 text-[var(--ivory)]"
                onClick={() => {
                  cart.remove(pending.line.sku);
                  setPendingSku(null);
                }}
              >
                إزالة المنتج
              </button>
              <button type="button" className="rounded-full border px-4 py-2" onClick={() => setPendingSku(null)}>
                إلغاء
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
