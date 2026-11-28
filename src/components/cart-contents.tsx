"use client";

import Link from "next/link";
import { FragranceVisual } from "@/components/fragrance-visual";
import { IconUser } from "@/components/icons";
import { useCart } from "@/components/cart-provider";
import { useLocale } from "@/components/locale-provider";
import { brandName, getProduct, type Size } from "@/lib/catalog";
import { formatIls } from "@/lib/money";

export function CartContents({ compact = false }: { compact?: boolean }) {
  const { items, setQty, remove, subtotal } = useCart();
  const { locale, t } = useLocale();

  if (items.length === 0) {
    if (compact) {
      return (
        <div className="py-6">
          <h2 className="font-display text-3xl">{t.cartEmptyTitle}</h2>
          <p className="mt-3 text-sm text-muted">{t.cartEmptyBody}</p>
          <Link href="/catalog" className="btn btn-solid mt-6">{t.shopFragrances}</Link>
        </div>
      );
    }
    return (
      <div className="rounded-lg border border-line bg-paper px-6 py-10">
        <h2 className="font-display text-4xl">سلتك فارغة حاليًا</h2>
        <Link href="/catalog" className="btn btn-solid mt-6">تسوقي الآن</Link>
      </div>
    );
  }

  const rows = items.flatMap((item) => {
    const product = getProduct(item.slug);
    if (!product) return [];
    return [{ item, product, line: product.prices[item.size] * item.qty }];
  });

  return (
    <div>
      <ul className={compact ? "space-y-3" : "space-y-3 lg:hidden"}>
        {rows.map((row) => (
          <li key={`${row.item.slug}-${row.item.size}`} className="rounded-lg border border-line bg-paper p-3">
            <div className="flex gap-3">
              <Thumb product={row.product} size={row.item.size} />
              <div className="min-w-0 flex-1 text-sm">
                <p dir="ltr" className="font-display text-2xl leading-none">{row.product.name}</p>
                <p className="mt-1 text-muted">{brandName(row.product.brand, locale)}</p>
                <p className="mt-1">{row.item.size} ml</p>
                <p className="mt-1">سعر الوحدة {formatIls(row.product.prices[row.item.size])}</p>
                <p>المجموع {formatIls(row.line)}</p>
              </div>
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <Qty item={row.item} setQty={setQty} t={t} />
              <button type="button" className="min-h-11 text-sm text-muted" onClick={() => remove(row.item.slug, row.item.size)}>حذف</button>
            </div>
          </li>
        ))}
      </ul>
      {compact ? null : (
        <div className="hidden overflow-x-auto rounded-lg border border-line bg-paper lg:block">
          <table className="w-full text-sm">
            <thead className="text-muted">
              <tr className="border-b border-line">
                <th className="px-4 py-3 text-start font-normal">المنتج</th>
                <th className="px-3 py-3 text-start font-normal">الحجم</th>
                <th className="px-3 py-3 text-start font-normal">سعر الوحدة</th>
                <th className="px-3 py-3 text-start font-normal">الكمية</th>
                <th className="px-3 py-3 text-start font-normal">المجموع</th>
                <th className="px-3 py-3" />
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={`${row.item.slug}-${row.item.size}`} className="border-b border-line last:border-0">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-3">
                      <Thumb product={row.product} size={row.item.size} small />
                      <div>
                        <p dir="ltr" className="font-display text-2xl leading-none">{row.product.name}</p>
                        <p className="text-muted">{brandName(row.product.brand, locale)}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-3">{row.item.size} ml</td>
                  <td className="px-3 py-3">{formatIls(row.product.prices[row.item.size])}</td>
                  <td className="px-3 py-3"><Qty item={row.item} setQty={setQty} t={t} /></td>
                  <td className="px-3 py-3">{formatIls(row.line)}</td>
                  <td className="px-3 py-3"><button type="button" className="min-h-11" onClick={() => remove(row.item.slug, row.item.size)}>حذف</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {compact ? null : (
        <aside className="mt-5 flex items-start gap-3 rounded-lg bg-[#f8e4ea] px-4 py-3">
          <IconUser className="mt-0.5 h-5 w-5 shrink-0 text-rose" />
          <div className="text-sm">
            <p>تتسوقين معنا لأول مرة؟</p>
            <p className="mt-1 text-muted">أنشئي حساب <span dir="ltr">BELLA</span> لتسهيل طلباتك القادمة.</p>
            <Link href="/account" className="mt-1 inline-flex min-h-11 items-center underline-offset-4 hover:underline">إنشاء حساب</Link>
          </div>
        </aside>
      )}
      <div className="mt-5 ms-auto max-w-md rounded-lg border border-line bg-paper p-4">
        <Row label="مجموع المنتجات" value={formatIls(subtotal)} />
        <div className="mt-2 flex justify-between text-sm"><span>رسوم التوصيل</span><span>{formatIls(0)} <span className="text-muted">غير محددة</span></span></div>
        <div className="mt-3 flex items-baseline justify-between border-t border-line pt-3"><span>الإجمالي النهائي</span><span className="font-display text-3xl">{formatIls(subtotal)}</span></div>
        <p className="mt-3 text-sm text-muted">{t.cartNote}</p>
        <Link href="/checkout" className="btn btn-solid mt-4 w-full">{locale === "ar" ? "متابعة لإتمام الطلب" : t.checkoutContinue}<span className="ms-2">{formatIls(subtotal)}</span></Link>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return <div className="flex justify-between text-sm"><span>{label}</span><span>{value}</span></div>;
}

function Thumb({ product, size, small = false }: { product: NonNullable<ReturnType<typeof getProduct>>; size: Size; small?: boolean }) {
  return (
    <Link href={`/product/${product.slug}?size=${size}`} className={`relative shrink-0 overflow-hidden rounded-md bg-[#f8e4ea] ${small ? "h-16 w-14" : "h-24 w-[4.5rem]"}`}>
      <FragranceVisual src={product.image} ready={product.imageReady} alt="" title={product.name} sizes="72px" />
    </Link>
  );
}

function Qty({ item, setQty, t }: { item: { slug: string; size: Size; qty: number }; setQty: (slug: string, size: Size, qty: number) => void; t: { decrease: string; increase: string; productQty: string } }) {
  return (
    <div className="inline-flex items-center rounded-md border border-line" aria-label={t.productQty}>
      <button type="button" className="h-11 w-11" aria-label={t.decrease} onClick={() => setQty(item.slug, item.size, item.qty - 1)}>−</button>
      <span className="min-w-6 text-center">{item.qty}</span>
      <button type="button" className="h-11 w-11" aria-label={t.increase} onClick={() => setQty(item.slug, item.size, item.qty + 1)}>+</button>
    </div>
  );
}
