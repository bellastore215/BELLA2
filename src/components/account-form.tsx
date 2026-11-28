"use client";

import Link from "next/link";
import { useRef, useState } from "react";

export function AccountForm() {
  const [fields, setFields] = useState({ name: "", phone: "", email: "" });
  const [errors, setErrors] = useState<Partial<typeof fields>>({});
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);
  const lock = useRef(false);

  function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    lock.current = true;
    setPending(true);
    const next: Partial<typeof fields> = {};
    if (fields.name.trim().length < 3) next.name = "الاسم الكامل مطلوب.";
    const phone = fields.phone.replace(/[\s()-]/g, "");
    if (!/^05\d{8}$/.test(phone) && !/^\+(?:970|972)0?5\d{8}$/.test(phone)) next.phone = "أدخل رقم جوال فلسطيني.";
    if (fields.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(fields.email.trim())) next.email = "البريد الإلكتروني غير صالح.";
    setErrors(next);
    if (Object.keys(next).length === 0) setNotice("لم يُنشأ الحساب. لم يُحفظ الاسم أو رقم الجوال أو البريد، لأنه لا يوجد نظام حسابات.");
    lock.current = false;
    setPending(false);
  }

  return (
    <div className="shell py-8 sm:py-12" dir="rtl" lang="ar">
      <h1 className="font-display text-4xl sm:text-5xl">انضمي إلى عالم <span dir="ltr">BELLA</span></h1>
      <p className="mt-3 max-w-xl text-sm text-muted">التسجيل اختياري. لا توجد كلمة مرور، ولا يُحفظ شيء.</p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,28rem)_1fr]">
        <form className="space-y-4" onSubmit={onSubmit} noValidate>
          <label className="block text-sm">الاسم الكامل<input id="account-name" value={fields.name} onChange={(event) => setFields({ ...fields, name: event.target.value })} className="mt-2 h-12 w-full rounded-md border border-line bg-paper px-3" /></label>
          {errors.name ? <p className="text-sm text-rose" role="alert">{errors.name}</p> : null}
          <label className="block text-sm">رقم الجوال<input id="account-phone" value={fields.phone} onChange={(event) => setFields({ ...fields, phone: event.target.value })} className="mt-2 h-12 w-full rounded-md border border-line bg-paper px-3" /></label>
          {errors.phone ? <p className="text-sm text-rose" role="alert">{errors.phone}</p> : null}
          <label className="block text-sm">البريد الإلكتروني (اختياري)<input id="account-email" value={fields.email} onChange={(event) => setFields({ ...fields, email: event.target.value })} className="mt-2 h-12 w-full rounded-md border border-line bg-paper px-3" /></label>
          {errors.email ? <p className="text-sm text-rose" role="alert">{errors.email}</p> : null}
          {notice ? <p className="rounded-lg border border-line px-4 py-3 text-sm" role="status">{notice}</p> : null}
          <button type="submit" className="btn btn-solid" disabled={pending}>إنشاء حساب</button>
          <p><Link href="/checkout" className="text-sm underline">المتابعة كزائرة</Link></p>
          <p className="text-sm"><Link href="/privacy" className="underline">سياسة الخصوصية</Link></p>
        </form>
        <aside className="h-fit rounded-lg border border-line bg-paper p-5 text-sm text-muted">
          <h2 className="font-display text-3xl text-ink">لاحقاً، وليست متاحة الآن</h2>
          <ul className="mt-4 space-y-2">
            <li>متابعة طلباتك بسهولة</li>
            <li>حفظ بيانات التوصيل لطلباتك القادمة</li>
            <li>الوصول إلى سجل طلباتك من مكان واحد</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}
