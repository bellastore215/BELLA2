"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { adminLoginErrors } from "@/lib/admin/domain";
import { sendAdminPasswordReset, signInAdmin, signOutAdmin, useAdminSession } from "@/lib/admin/session";

export function LoginForm() {
  const router = useRouter();
  const session = useAdminSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(false);
  const [visible, setVisible] = useState(false);
  const [pending, setPending] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ email?: string; password?: string }>({});
  const [formError, setFormError] = useState("");
  const [resetMessage, setResetMessage] = useState("");
  const [resetError, setResetError] = useState("");

  useEffect(() => {
    if (session.status === "ready") router.replace("/admin");
  }, [router, session.status]);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    setFormError("");
    const parsed = adminLoginErrors(email, password);
    setFieldErrors(parsed.errors);
    if (!parsed.value) return;
    setPending(true);
    const result = await signInAdmin({ email, password, remember });
    setPending(false);
    if (!result.ok) setFormError(result.message);
  }

  async function onReset(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (resetPending) return;
    setResetError("");
    setResetMessage("");
    setResetPending(true);
    const result = await sendAdminPasswordReset(email);
    setResetPending(false);
    if (result.ok) setResetMessage(result.message);
    else setResetError(result.message);
  }

  if (session.status === "unknown") return <p className="p-8" role="status">جاري التحقق من الجلسة…</p>;
  if (session.status === "ready") return <p className="p-8" role="status">جاري فتح لوحة التحكم…</p>;

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-10">
      <p className="text-sm text-gold">إدارة بيلا</p>
      <h1 className="font-display mt-2 text-5xl" dir="ltr">BELLA</h1>
      <p className="mt-3 text-sm text-muted">دخول الموظفات فقط. لا يوجد إنشاء حساب من هذه الصفحة.</p>
      {session.status === "unconfigured" ? <p className="mt-4 text-sale" role="alert">إعداد Firebase غير موجود في هذه النسخة.</p> : null}
      {session.status === "error" ? <p className="mt-4 text-sale" role="alert">{session.message}</p> : null}
      {session.status === "denied" ? (
        <div className="mt-4 rounded-md border border-line bg-paper p-4">
          <p role="alert">تم الدخول، لكن هذا البريد ليس حساب إدارة مفعّلاً.</p>
          <button type="button" className="btn btn-line mt-3" onClick={() => { void signOutAdmin(); }}>تسجيل الخروج</button>
        </div>
      ) : null}
      <form className="mt-6 space-y-4" onSubmit={onSubmit} noValidate>
        <div>
          <label htmlFor="admin-email">البريد الإلكتروني</label>
          <input id="admin-email" type="email" autoComplete="username" value={email} aria-invalid={Boolean(fieldErrors.email) || undefined} onChange={(event) => setEmail(event.target.value)} className="mt-1 h-12 w-full rounded-md border border-line bg-paper px-3" />
          {fieldErrors.email ? <p className="mt-1 text-sm text-sale" role="alert">{fieldErrors.email}</p> : null}
        </div>
        <div>
          <label htmlFor="admin-password">كلمة المرور</label>
          <div className="mt-1 flex gap-2">
            <input id="admin-password" type={visible ? "text" : "password"} autoComplete="current-password" value={password} aria-invalid={Boolean(fieldErrors.password) || undefined} onChange={(event) => setPassword(event.target.value)} className="h-12 min-w-0 flex-1 rounded-md border border-line bg-paper px-3" />
            <button type="button" className="btn btn-line" aria-pressed={visible} onClick={() => setVisible((current) => !current)}>{visible ? "إخفاء" : "إظهار"}</button>
          </div>
          {fieldErrors.password ? <p className="mt-1 text-sm text-sale" role="alert">{fieldErrors.password}</p> : null}
        </div>
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={remember} onChange={(event) => setRemember(event.target.checked)} />
          تذكرني على هذا الجهاز
        </label>
        {formError ? <p className="text-sm text-sale" role="alert">{formError}</p> : null}
        <button type="submit" className="btn btn-solid w-full" disabled={pending} aria-busy={pending}>{pending ? "جاري الدخول…" : "دخول"}</button>
      </form>
      <button type="button" className="mt-4 text-start text-sm underline" onClick={() => setShowReset((current) => !current)}>نسيت كلمة المرور</button>
      {showReset ? (
        <form className="mt-3 space-y-3" onSubmit={onReset}>
          <p className="text-sm text-muted">تُستخدم رسالة Firebase الحقيقية. لا نؤكد أن البريد موجود.</p>
          {resetMessage ? <p className="text-sm" role="status">{resetMessage}</p> : null}
          {resetError ? <p className="text-sm text-sale" role="alert">{resetError}</p> : null}
          <button type="submit" className="btn btn-line" disabled={resetPending} aria-busy={resetPending}>{resetPending ? "جاري الإرسال…" : "إرسال رابط التعيين"}</button>
        </form>
      ) : null}
    </div>
  );
}
