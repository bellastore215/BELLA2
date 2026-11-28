import { IconShield } from "@/components/icons";

export function DeliveryNote({ short = false }: { short?: boolean }) {
  return (
    <div className="flex gap-3 rounded-lg bg-[#f8e4ea] px-3 py-3 text-sm">
      <IconShield className="mt-0.5 h-5 w-5 shrink-0 text-rose" />
      <div>
        <p>يمكنك التحقق من طلبك قبل الاستلام</p>
        {short ? null : (
          <>
            <p className="mt-1 text-muted">تأكدي من تفاصيل طلبك عند وصوله، وفقًا لسياسة الاستلام والاستبدال المعتمدة في المتجر.</p>
            <p className="mt-1 text-muted">سياسة المعاينة هذه لم يؤكدها المتجر بعد.</p>
          </>
        )}
      </div>
    </div>
  );
}

export function CodChoice() {
  return (
    <div className="rounded-lg border-2 border-rose bg-[#f8e4ea] p-4">
      <div className="flex flex-wrap items-center gap-2">
        <input id="payment-cod" type="radio" name="payment" value="cod" checked onChange={() => undefined} className="h-4 w-4 accent-[#b85c74]" />
        <label htmlFor="payment-cod">الدفع عند الاستلام (COD)</label>
        <span className="rounded-full bg-paper px-2 py-1 text-xs text-rose">الخيار المفضل</span>
      </div>
      <p className="mt-2 text-sm">ادفعي عند استلام طلبك</p>
    </div>
  );
}
