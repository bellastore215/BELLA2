"use client";

import Link from "next/link";
import { useState } from "react";
import { registerCustomer, signInCustomer, signOutCustomer, useCustomerSession } from "@/lib/customer-session";
import type { AccountErrors } from "@/lib/customer-profile";

const fieldClass = "mt-2 h-12 w-full rounded-md border border-line bg-paper px-3";

function formatWhen(value: string | null) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function AccountForm() {
  const session = useCustomerSession();
  const [mode, setMode] = useState<"create" | "sign-in">("create");
  const [fields, setFields] = useState({ fullName: "", phoneNumber: "", email: "", password: "" });
  const [errors, setErrors] = useState<AccountErrors>({});
  const [notice, setNotice] = useState("");
  const [pending, setPending] = useState(false);

  if (session.status === "unknown") {
    return (
      <div className="shell py-8 sm:py-12" dir="rtl" lang="ar">
        <p role="status">جاري التحقق من الحساب…</p>
      </div>
    );
  }

  if (session.status === "signed-in") {
    const customer = session.customer;
    const lastLogin = formatWhen(customer?.lastLoginAt ?? null);
    return (
      <div className="shell py-8 sm:py-12" dir="rtl" lang="ar">
        <h1 className="font-display text-4xl sm:text-5xl">{customer ? `مرحباً، ${customer.fullName}` : "حسابي"}</h1>
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,28rem)_1fr]">
          <section className="space-y-4 text-sm" aria-live="polite">
            {session.profileError ? <p className="text-sale" role="alert">{session.profileError}</p> : null}
            {!customer && !session.profileError ? <p role="status">جاري فتح الحساب…</p> : null}
            {customer?.phoneNumber ? <p>الجوال <span dir="ltr" className="inline-block">{customer.phoneNumber}</span></p> : null}
            <p>
              البريد الإلكتروني <span dir="ltr" className="inline-block">{customer?.email || session.email}</span>
            </p>
            <p>طريقة الدخول: كلمة المرور</p>
            {lastLogin ? <p>آخر دخول: {lastLogin}</p> : null}
            {notice ? <p className="text-sm text-sale" role="alert">{notice}</p> : null}
            <button
              type="button"
              className="btn btn-solid"
              onClick={() => {
                void signOutCustomer().then((signedOut) => {
                  if (!signedOut) setNotice("تعذّر تسجيل الخروج.");
                });
              }}
            >
              تسجيل الخروج
            </button>
          </section>
          <AccountAside />
        </div>
      </div>
    );
  }

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setPending(true);
    setNotice("");
    setErrors({});
    const result = mode === "create"
      ? await registerCustomer(fields)
      : await signInCustomer({ email: fields.email, password: fields.password });
    if (!result.ok) {
      setErrors(result.errors);
      setNotice(result.form ?? "");
    }
    setPending(false);
  }

  return (
    <div className="shell py-8 sm:py-12" dir="rtl" lang="ar">
      <h1 className="font-display text-4xl sm:text-5xl">انضمي إلى عالم <span dir="ltr">BELLA</span></h1>
      <p className="mt-3 max-w-xl text-sm text-muted">
        {mode === "create"
          ? "أنشئي حساباً بالاسم والجوال والبريد وكلمة المرور. نحفظ اسمك وجوالك وبريدك مع حسابكِ فقط."
          : "سجّلي الدخول بالبريد وكلمة المرور."}
      </p>
      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,28rem)_1fr]">
        <form className="space-y-4" onSubmit={onSubmit} noValidate aria-busy={pending}>
          {mode === "create" ? (
            <label className="block text-sm">
              الاسم الكامل
              <input
                id="account-name"
                name="fullName"
                autoComplete="name"
                value={fields.fullName}
                onChange={(event) => setFields({ ...fields, fullName: event.target.value })}
                className={fieldClass}
                aria-invalid={Boolean(errors.fullName)}
              />
            </label>
          ) : null}
          {errors.fullName ? <p className="text-sm text-sale" role="alert">{errors.fullName}</p> : null}
          {mode === "create" ? (
            <label className="block text-sm">
              رقم الجوال
              <input
                id="account-phone"
                name="phoneNumber"
                type="tel"
                dir="ltr"
                autoComplete="tel"
                inputMode="tel"
                value={fields.phoneNumber}
                onChange={(event) => setFields({ ...fields, phoneNumber: event.target.value })}
                className={`${fieldClass} text-left`}
                aria-invalid={Boolean(errors.phoneNumber)}
              />
            </label>
          ) : null}
          {errors.phoneNumber ? <p className="text-sm text-sale" role="alert">{errors.phoneNumber}</p> : null}
          <label className="block text-sm">
            البريد الإلكتروني
            <input
              id="account-email"
              name="email"
              type="email"
              dir="ltr"
              autoComplete="email"
              value={fields.email}
              onChange={(event) => setFields({ ...fields, email: event.target.value })}
              className={`${fieldClass} text-left`}
              aria-invalid={Boolean(errors.email)}
            />
          </label>
          {errors.email ? <p className="text-sm text-sale" role="alert">{errors.email}</p> : null}
          <label className="block text-sm">
            كلمة المرور
            <input
              id="account-password"
              name="password"
              type="password"
              dir="ltr"
              autoComplete={mode === "create" ? "new-password" : "current-password"}
              value={fields.password}
              onChange={(event) => setFields({ ...fields, password: event.target.value })}
              className={`${fieldClass} text-left`}
              aria-invalid={Boolean(errors.password)}
            />
          </label>
          {errors.password ? <p className="text-sm text-sale" role="alert">{errors.password}</p> : null}
          {notice ? <p className="rounded-lg border border-line px-4 py-3 text-sm" role="alert">{notice}</p> : null}
          <button type="submit" className="btn btn-solid" disabled={pending}>
            {mode === "create" ? "إنشاء حساب" : "تسجيل الدخول"}
          </button>
          <p>
            <button
              type="button"
              className="text-sm underline"
              onClick={() => {
                setMode(mode === "create" ? "sign-in" : "create");
                setErrors({});
                setNotice("");
                setFields({ ...fields, password: "" });
              }}
            >
              {mode === "create" ? "لديك حساب؟ سجّلي الدخول" : "حساب جديد"}
            </button>
          </p>
          <p><Link href="/checkout" className="text-sm underline">المتابعة كزائرة</Link></p>
          <p className="text-sm"><Link href="/privacy" className="underline">سياسة الخصوصية</Link></p>
        </form>
        <AccountAside />
      </div>
    </div>
  );
}

function AccountAside() {
  return (
    <aside className="h-fit rounded-lg border border-line bg-paper p-5 text-sm text-muted">
      <h2 className="font-display text-3xl text-ink">حسابكِ</h2>
      <ul className="mt-4 space-y-2">
        <li>الاسم والجوال والبريد ووقت الدخول تُحفظ في حسابك.</li>
        <li>كلمة المرور لا تُكتب في بيانات الحساب.</li>
        <li>متابعة الطلبات ليست متاحة بعد.</li>
      </ul>
    </aside>
  );
}
