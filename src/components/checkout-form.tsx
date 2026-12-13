"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { CodChoice, DeliveryNote } from "@/components/delivery-note";
import { FragranceVisual } from "@/components/fragrance-visual";
import { PriceTag } from "@/components/price-tag";
import { useCart } from "@/components/cart-provider";
import { useLocale } from "@/components/locale-provider";
import { brandName, getProduct } from "@/lib/catalog";
import { formatAgorot, quoteLine } from "@/lib/money";
import { createClientRequestId, submitCheckoutOrder } from "@/lib/place-order";

type Fields = { name: string; phone: string; city: string; area: string; address: string; email: string; notes: string; map: string; code: string };
type Errors = Partial<Record<keyof Fields, string>>;
const empty: Fields = { name: "", phone: "", city: "", area: "", address: "", email: "", notes: "", map: "", code: "" };

function validPhone(value: string) {
  const phone = value.replace(/[\s()-]/g, "");
  return /^05\d{8}$/.test(phone) || /^\+(?:970|972)0?5\d{8}$/.test(phone);
}

function validate(fields: Fields): Errors {
  const errors: Errors = {};
  if (fields.name.trim().length < 3) errors.name = "الاسم الكامل مطلوب.";
  if (!validPhone(fields.phone)) errors.phone = "أدخل رقم جوال فلسطيني: 05xxxxxxxx أو +970 أو +972 متبوعاً بالجوال.";
  if (fields.city.trim().length < 2) errors.city = "المدينة مطلوبة.";
  if (fields.area.trim().length < 2) errors.area = "الحي أو القرية مطلوب.";
  if (fields.address.trim().length < 8) errors.address = "اكتب عنواناً تفصيلياً يكفي للتوصيل.";
  if (fields.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) errors.email = "البريد الإلكتروني غير صالح.";
  if (fields.map.trim() && !/^https?:\/\/\S+$/i.test(fields.map.trim())) errors.map = "رابط الخريطة يجب أن يبدأ بـ http أو https.";
  return errors;
}

export function CheckoutForm() {
  const { items, listAgorot, discountAgorot, saleAgorot, ready, clear } = useCart();
  const { locale, t } = useLocale();
  const [fields, setFields] = useState<Fields>(empty);
  const [errors, setErrors] = useState<Errors>({});
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const [guestPrompt, setGuestPrompt] = useState(true);
  const lock = useRef(false);
  const requestId = useRef<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    setNotice("");
    const nextErrors = validate(fields);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) {
      lock.current = false;
      setPending(false);
      return;
    }
    if (!requestId.current) requestId.current = createClientRequestId();
    const result = await submitCheckoutOrder({
      fields,
      lines: items.map((item) => ({ slug: item.slug, size: item.size, qty: item.qty })),
      clientRequestId: requestId.current,
    });
    if (result.ok) {
      clear();
      requestId.current = null;
      setNotice(`تم حفظ الطلب برقم ${result.orderId}. الدفع عند الاستلام فقط، ولم يُحصَّل أي مبلغ عبر الإنترنت.`);
    } else if (result.unavailable) {
      setNotice("لم يُنشأ الطلب. لا يوجد خادم يستقبل الطلبات، ولم يُرسل شيء. السلة بقيت كما هي.");
    } else {
      setNotice(result.message);
    }
    lock.current = false;
    setPending(false);
  }

  if (!ready) return <div className="shell py-10" dir="rtl">جاري قراءة السلة…</div>;
  if (items.length === 0) {
    return (
      <div className="shell py-10" dir="rtl">
        <h1 className="font-display text-4xl">السلة فارغة</h1>
        <p className="mt-3 text-muted">أضيفي عطراً من الكتالوج قبل كتابة عنوان التوصيل.</p>
        <div className="mt-6 flex gap-3">
          <Link href="/catalog" className="btn btn-solid">الكتالوج</Link>
          <Link href="/cart" className="btn btn-line">العودة إلى السلة</Link>
        </div>
      </div>
    );
  }

  const lines = items.flatMap((item) => {
    const product = getProduct(item.slug);
    return product ? [{ item, product, line: quoteLine(product.prices[item.size], item.qty) }] : [];
  });

  return (
    <div className="shell py-8 sm:py-12" dir="rtl" lang="ar">
      <nav aria-label="خطوات الطلب" className="text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-2">
          <li><Link href="/cart">السلة</Link></li>
          <li aria-hidden="true">←</li>
          <li aria-current="step" className="text-ink">معلومات التوصيل</li>
          <li aria-hidden="true">←</li>
          <li>تأكيد الطلب</li>
        </ol>
      </nav>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-4xl sm:text-5xl">معلومات التوصيل</h1>
        <Link href="/cart" className="btn btn-line">العودة إلى السلة</Link>
      </div>
      <p className="mt-3 max-w-2xl text-sm text-muted">الدفع عند الاستلام هو الطريقة الوحيدة، ولا يوجد دفع عبر الإنترنت. يُحفظ الطلب فقط إذا قبلته خدمة الطلبات والمخزون؛ وإلا تبقى السلة كما هي ولا يُرسل شيء.</p>
      {guestPrompt ? (
        <aside className="mt-6 rounded-lg border border-line bg-paper p-4">
          <p>أول مرة تتسوقي من <span dir="ltr">BELLA</span>؟</p>
          <p className="mt-2 text-sm text-muted">أنشئي حسابك لتسهيل طلباتك القادمة ومتابعة طلباتك من مكان واحد.</p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link href="/account" className="btn btn-line">إنشاء حساب</Link>
            <button type="button" className="btn btn-line" onClick={() => setGuestPrompt(false)}>المتابعة كزائرة</button>
          </div>
        </aside>
      ) : null}
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          <CodChoice />
          <DeliveryNote />
          <Field id="checkout-name" label="الاسم الكامل" value={fields.name} error={errors.name} onChange={(value) => setFields({ ...fields, name: value })} />
          <Field id="checkout-phone" label="رقم الجوال" value={fields.phone} error={errors.phone} hint="05xxxxxxxx أو +970 أو +972" onChange={(value) => setFields({ ...fields, phone: value })} />
          <Field id="checkout-city" label="المدينة" value={fields.city} error={errors.city} onChange={(value) => setFields({ ...fields, city: value })} />
          <Field id="checkout-area" label="الحي أو القرية" value={fields.area} error={errors.area} onChange={(value) => setFields({ ...fields, area: value })} />
          <Field id="checkout-address" label="العنوان التفصيلي" value={fields.address} error={errors.address} multiline onChange={(value) => setFields({ ...fields, address: value })} />
          <Field id="checkout-email" label="البريد الإلكتروني" value={fields.email} error={errors.email} optional onChange={(value) => setFields({ ...fields, email: value })} />
          <Field id="checkout-notes" label="ملاحظات للتوصيل" value={fields.notes} error={errors.notes} optional multiline onChange={(value) => setFields({ ...fields, notes: value })} />
          <Field id="checkout-map" label="رابط الخريطة" value={fields.map} error={errors.map} optional onChange={(value) => setFields({ ...fields, map: value })} />
          <details className="rounded-lg border border-line bg-paper px-4 py-3">
            <summary className="min-h-11 cursor-pointer">لديك كود خصم؟</summary>
            <input value={fields.code} onChange={(event) => setFields({ ...fields, code: event.target.value })} className="mt-3 h-12 w-full rounded-md border border-line px-3" />
            <p className="mt-2 text-sm text-muted">لا يوجد نظام أكواد، لذلك لا يُخصم أي مبلغ.</p>
          </details>
          <p className="text-sm text-muted">البيانات لترتيب التوصيل فقط. لا نطلب كلمة مرور أو رقم هوية أو حساباً.</p>
          <p className="text-sm"><Link href="/shipping" className="underline">الشحن</Link> · <Link href="/returns" className="underline">الإرجاع</Link></p>
          {notice ? <p className="rounded-lg border border-line bg-ivory px-4 py-3 text-sm" role="status">{notice}</p> : null}
          <DeliveryNote short />
          <p className="text-sm text-muted">الدفع عند الاستلام متاح للطلبات المؤهلة.</p>
          <div className="flex flex-wrap items-center gap-4">
            <button type="submit" className="btn btn-solid" disabled={pending}>تأكيد الطلب</button>
            <p dir="ltr" className="text-3xl font-bold">{formatAgorot(saleAgorot)}</p>
          </div>
        </form>
        <aside className="h-fit rounded-lg border border-line bg-paper p-4">
          <h2 className="font-display text-3xl">ملخص السلة</h2>
          <ul className="mt-4 divide-y divide-line">
            {lines.map((entry) => (
              <li key={`${entry.item.slug}-${entry.item.size}`} className="flex gap-3 py-3 text-sm">
                <div className="relative h-20 w-16 shrink-0 overflow-hidden bg-sand">
                  <FragranceVisual src={entry.product.image} ready={entry.product.imageReady} alt="" title={entry.product.name} sizes="64px" />
                </div>
                <div>
                  <p dir="ltr" className="font-display text-2xl leading-none">{entry.product.name}</p>
                  <p className="text-muted">{brandName(entry.product.brand, locale)}</p>
                  <p><span dir="ltr">{entry.item.size} ml</span> · الكمية {entry.item.qty}</p>
                  <PriceTag shekels={entry.product.prices[entry.item.size]} wasLabel={t.wasPrice} />
                  <p>المجموع <span dir="ltr">{formatAgorot(entry.line.saleAgorot)}</span></p>
                </div>
              </li>
            ))}
          </ul>
          <div className="mt-4 space-y-2 border-t border-line pt-4 text-sm">
            <div className="flex justify-between gap-4"><span>{t.summarySubtotal}</span><span dir="ltr">{formatAgorot(listAgorot)}</span></div>
            {discountAgorot > 0 ? (
              <div className="flex justify-between gap-4"><span>{t.summaryDiscount}</span><span dir="ltr">−{formatAgorot(discountAgorot)}</span></div>
            ) : null}
            <div className="flex justify-between gap-4"><span>{t.summaryShipping}</span><span className="text-end text-muted">{t.summaryShippingLater}</span></div>
            <div className="flex justify-between gap-4"><span className="font-bold">{t.summaryTotal}</span><span dir="ltr" className="text-3xl font-bold">{formatAgorot(saleAgorot)}</span></div>
          </div>
        </aside>
      </div>
    </div>
  );
}

function Field({ id, label, value, error, onChange, optional, multiline, hint }: { id: string; label: string; value: string; error?: string; onChange: (value: string) => void; optional?: boolean; multiline?: boolean; hint?: string }) {
  return (
    <div>
      <label htmlFor={id} className="text-sm">{label}{optional ? <span className="text-muted"> (اختياري)</span> : null}</label>
      {multiline ? (
        <textarea id={id} value={value} rows={3} aria-invalid={Boolean(error) || undefined} onChange={(event) => onChange(event.target.value)} className="mt-2 w-full rounded-md border border-line bg-paper px-3 py-3" />
      ) : (
        <input id={id} value={value} aria-invalid={Boolean(error) || undefined} onChange={(event) => onChange(event.target.value)} className="mt-2 h-12 w-full rounded-md border border-line bg-paper px-3" />
      )}
      {hint && !error ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
      {error ? <p className="mt-1 text-sm text-sale" role="alert">{error}</p> : null}
    </div>
  );
}
