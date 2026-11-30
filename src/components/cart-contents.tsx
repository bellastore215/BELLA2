"use client";

import Link from "next/link";
import { FragranceVisual } from "@/components/fragrance-visual";
import { PriceTag } from "@/components/price-tag";
import { useCart, type CartFeedback } from "@/components/cart-provider";
import { useLocale } from "@/components/locale-provider";
import { brandName, getProduct, type Product, type Size } from "@/lib/catalog";
import { formatAgorot, quoteLine } from "@/lib/money";
import type { Messages } from "@/lib/i18n";

export function CartContents({ compact = false }: { compact?: boolean }) {
  const { items, setQty, remove, listAgorot, discountAgorot, saleAgorot, feedback } = useCart();
  const { locale, t } = useLocale();
  const status = feedbackText(feedback, t);

  if (items.length === 0) {
    return (
      <div className="py-6">
        <h2 className="font-display text-4xl">{t.cartEmptyTitle}</h2>
        <p className="mt-3 max-w-md text-sm text-muted">{t.cartEmptyBody}</p>
        <p role="status" aria-live="polite" className="mt-3 min-h-6 text-sm text-rose">{status}</p>
        <Link href="/catalog" className="btn btn-solid mt-6">{t.continueShopping}</Link>
      </div>
    );
  }

  const rows = items.flatMap((item) => {
    const product = getProduct(item.slug);
    if (!product) return [];
    return [{ item, product, line: quoteLine(product.prices[item.size], item.qty) }];
  });

  return (
    <div>
      <p role="status" aria-live="polite" className="min-h-6 text-sm text-rose">{status}</p>
      <ul className={compact ? "space-y-6" : "space-y-6 lg:hidden"}>
        {rows.map((row) => (
          <li key={`${row.item.slug}-${row.item.size}`} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-3">
            <Thumb product={row.product} size={row.item.size} />
            <div className="min-w-0 text-sm">
              <p dir="ltr" className="font-display text-2xl leading-none">{row.product.name}</p>
              <p className="mt-1 text-muted">{brandName(row.product.brand, locale)}</p>
              <p className="mt-1" dir="ltr">{row.item.size} ml</p>
              <div className="mt-2">
                <PriceTag shekels={row.product.prices[row.item.size]} wasLabel={t.wasPrice} />
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <Qty item={row.item} setQty={setQty} remove={remove} t={t} />
                <p className="font-semibold">
                  <span className="sr-only">{t.colSubtotal} </span>
                  <span dir="ltr">{formatAgorot(row.line.saleAgorot)}</span>
                </p>
              </div>
            </div>
          </li>
        ))}
      </ul>
      {compact ? null : (
        <div className="hidden lg:block">
          <table className="w-full border-separate border-spacing-0 text-sm">
            <thead className="text-muted">
              <tr>
                <th className="pb-3 pe-4 text-start font-normal">{t.colProduct}</th>
                <th className="pb-3 pe-4 text-start font-normal">{t.colName}</th>
                <th className="pb-3 pe-4 text-start font-normal">{t.colPrice}</th>
                <th className="pb-3 pe-4 text-start font-normal">{t.colQty}</th>
                <th className="pb-3 text-start font-normal">{t.colSubtotal}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.item.slug}-${row.item.size}`}>
                  <td className="py-4 pe-4 align-middle">
                    <Thumb product={row.product} size={row.item.size} small />
                  </td>
                  <td className="py-4 pe-4 align-middle">
                    <p dir="ltr" className="font-display text-2xl leading-none">{row.product.name}</p>
                    <p className="text-muted">{brandName(row.product.brand, locale)}</p>
                    <p dir="ltr">{row.item.size} ml</p>
                  </td>
                  <td className="py-4 pe-4 align-middle">
                    <PriceTag shekels={row.product.prices[row.item.size]} wasLabel={t.wasPrice} />
                  </td>
                  <td className="py-4 pe-4 align-middle">
                    <Qty item={row.item} setQty={setQty} remove={remove} t={t} />
                  </td>
                  <td className="py-4 align-middle font-semibold">
                    <span dir="ltr">{formatAgorot(row.line.saleAgorot)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {compact ? (
        <Link href="/cart" className="btn btn-line mt-6 w-full">{t.cartLabel}</Link>
      ) : (
        <Summary t={t} listAgorot={listAgorot} discountAgorot={discountAgorot} saleAgorot={saleAgorot} note={t.cartNote} />
      )}
      {compact ? null : <CheckoutBar total={saleAgorot} label={t.checkoutContinue} />}
    </div>
  );
}

function Summary({
  t,
  listAgorot,
  discountAgorot,
  saleAgorot,
  note,
}: {
  t: Messages;
  listAgorot: number;
  discountAgorot: number;
  saleAgorot: number;
  note: string;
}) {
  return (
    <div className="mt-8 ms-auto w-full max-w-md">
      <div className="flex justify-between gap-4 text-sm">
        <span>{t.summarySubtotal}</span>
        <span dir="ltr">{formatAgorot(listAgorot)}</span>
      </div>
      {discountAgorot > 0 ? (
        <div className="mt-2 flex justify-between gap-4 text-sm">
          <span>{t.summaryDiscount}</span>
          <span dir="ltr">−{formatAgorot(discountAgorot)}</span>
        </div>
      ) : null}
      <div className="mt-2 flex justify-between gap-4 text-sm">
        <span>{t.summaryShipping}</span>
        <span className="text-end text-muted">{t.summaryShippingLater}</span>
      </div>
      <div className="mt-4 flex items-baseline justify-between gap-4">
        <span className="font-bold">{t.summaryTotal}</span>
        <span dir="ltr" className="text-2xl font-bold">{formatAgorot(saleAgorot)}</span>
      </div>
      <p className="mt-3 text-sm text-muted">{note}</p>
      <Link href="/checkout" className="btn btn-solid mt-4 w-full">{t.checkoutContinue}</Link>
      <Link href="/catalog" className="btn btn-line mt-3 w-full">{t.continueShopping}</Link>
    </div>
  );
}

function CheckoutBar({ total, label }: { total: number; label: string }) {
  return (
    <div
      className="fixed inset-x-0 z-30 border-t border-line bg-paper/95 px-4 py-3 backdrop-blur-md lg:hidden"
      style={{ bottom: "calc(4.75rem + env(safe-area-inset-bottom))" }}
    >
      <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-3">
        <p dir="ltr" className="text-lg font-bold">{formatAgorot(total)}</p>
        <Link href="/checkout" className="btn btn-solid">{label}</Link>
      </div>
    </div>
  );
}

function Thumb({ product, size, small = false }: { product: Product; size: Size; small?: boolean }) {
  return (
    <Link
      href={`/product/${product.slug}?size=${size}`}
      className={`relative block shrink-0 overflow-hidden bg-sand ${small ? "h-16 w-14" : "h-24 w-[4.5rem]"}`}
    >
      <FragranceVisual src={product.image} ready={product.imageReady} alt={product.imageAlt} title={product.name} sizes="72px" />
    </Link>
  );
}

function Qty({
  item,
  setQty,
  remove,
  t,
}: {
  item: { slug: string; size: Size; qty: number };
  setQty: (slug: string, size: Size, qty: number) => void;
  remove: (slug: string, size: Size) => void;
  t: Pick<Messages, "decrease" | "increase" | "productQty" | "remove">;
}) {
  const atOne = item.qty <= 1;
  return (
    <div className="inline-flex items-center" role="group" aria-label={t.productQty}>
      <button
        type="button"
        className="inline-flex min-h-11 min-w-11 items-center justify-center px-2 text-sm"
        aria-label={atOne ? t.remove : t.decrease}
        onClick={() => (atOne ? remove(item.slug, item.size) : setQty(item.slug, item.size, item.qty - 1))}
      >
        {atOne ? t.remove : "−"}
      </button>
      <span className="min-w-6 text-center tabular-nums" aria-live="polite">{item.qty}</span>
      <button
        type="button"
        className="inline-flex h-11 w-11 items-center justify-center disabled:opacity-40"
        aria-label={t.increase}
        disabled={item.qty >= 9}
        onClick={() => setQty(item.slug, item.size, item.qty + 1)}
      >
        +
      </button>
    </div>
  );
}

function feedbackText(feedback: CartFeedback | null, t: Messages) {
  if (!feedback) return "";
  const product = getProduct(feedback.slug);
  const name = product?.name ?? feedback.slug;
  if (feedback.type === "added") return `${t.added}: ${name}, ${feedback.size} ml`;
  if (feedback.type === "removed") return `${t.cartRemoved}: ${name}, ${feedback.size} ml`;
  return `${t.cartUpdated}: ${name}, ${feedback.size} ml, ${feedback.qty}`;
}
