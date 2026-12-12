"use client";

import { useEffect, useState } from "react";
import { EmptyNote, ErrorNote, LoadingNote } from "@/components/admin/states";
import { callStaff, loadStaff, staffMessage } from "@/lib/admin/data";
import { ROLES, ROLE_LABELS, roleAllows, type AdminRole, type StaffProfile } from "@/lib/admin/domain";
import { useAdminSession } from "@/lib/admin/session";

export function SettingsView() {
  const session = useAdminSession();
  const [rows, setRows] = useState<StaffProfile[]>([]);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [message, setMessage] = useState("");
  const [invalid, setInvalid] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadStaff()
      .then((result) => {
        if (cancelled) return;
        setRows(result.rows);
        setInvalid(result.invalid);
        setStatus("ready");
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setStatus("error");
        setMessage(staffMessage(error));
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  if (session.status !== "ready") return null;
  const canAssign = roleAllows(session.staff.role, "settings.assignRole");
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl">الإعدادات</h1>
      <p className="text-sm text-muted">الأدوار: مشرف عام، مدير الطلبات، مدير المخزون، ومشاهد التقارير. المشاهد لا يعدّل. لا أحد يغيّر دوره بنفسه، ولا يُحذف آخر مشرف عام.</p>
      <p className="text-sm text-muted">أول مشرف يُنشأ بأمر التهيئة على الخادم بعد إنشاء المستخدم في Firebase Authentication، وليس من صفحة تسجيل المتجر. التفاصيل في ADMIN.md.</p>
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" ? <ErrorNote message={message} /> : null}
      {invalid > 0 ? <ErrorNote message={`سجلات إدارة غير مقروءة: ${invalid}`} /> : null}
      {status === "ready" && rows.length === 0 ? <EmptyNote message="لا حسابات إدارة محفوظة." /> : null}
      {rows.length > 0 ? (
        <table className="admin-table">
          <thead><tr><th>البريد</th><th>الدور</th><th>الحالة</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.uid}><td dir="ltr">{row.email}</td><td>{ROLE_LABELS[row.role]}</td><td>{row.active ? "مفعّل" : "موقوف"}</td></tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {canAssign ? <AssignForm onDone={() => setReloadKey((value) => value + 1)} /> : <p>تعيين الصلاحيات للمشرف العام فقط.</p>}
    </div>
  );
}

function AssignForm({ onDone }: { onDone: () => void }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<AdminRole>("order_manager");
  const [active, setActive] = useState(true);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState("");
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    setDone("");
    const result = await callStaff("setAdminRole", { email, role, active });
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setDone("حُفظ الدور. على صاحبة الحساب تسجيل الدخول من جديد حتى يتجدد الرمز.");
    onDone();
  }
  return (
    <form className="admin-card space-y-3" onSubmit={onSubmit}>
      <h2 className="font-display text-3xl">تعيين دور</h2>
      <label className="block text-sm">البريد الموجود في Authentication<input type="email" value={email} onChange={(event) => setEmail(event.target.value)} className="admin-input mt-1" /></label>
      <label className="block text-sm">الدور
        <select value={role} onChange={(event) => setRole(event.target.value as AdminRole)} className="mt-1">
          {ROLES.map((item) => <option key={item} value={item}>{ROLE_LABELS[item]}</option>)}
        </select>
      </label>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />الحساب مفعّل</label>
      {error ? <ErrorNote message={error} /> : null}
      {done ? <p role="status">{done}</p> : null}
      <button type="submit" className="btn btn-solid" disabled={pending}>{pending ? "جاري الحفظ…" : "حفظ الدور"}</button>
    </form>
  );
}
