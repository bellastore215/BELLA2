"use client";

import { useEffect, useState } from "react";
import { EmptyNote, ErrorNote, LoadingNote, formatWhen } from "@/components/admin/states";
import { loadCustomers, staffMessage } from "@/lib/admin/data";
import type { CustomerRecord } from "@/lib/admin/domain";

export function CustomersView() {
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [message, setMessage] = useState("");
  const [rows, setRows] = useState<CustomerRecord[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [invalid, setInvalid] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadCustomers()
      .then((result) => {
        if (cancelled) return;
        setRows(result.rows);
        setTotal(result.total);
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
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl">العملاء</h1>
      <p className="text-sm text-muted">هذه حسابات التسجيل في المتجر فقط. طلبات الزائرات بلا حساب تظهر في الطلبات ولا تُحوَّل هنا إلى عملاء.</p>
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" ? <ErrorNote message={message} /> : null}
      {invalid > 0 ? <ErrorNote message={`حسابات غير مقروءة: ${invalid}`} /> : null}
      {status === "ready" ? <p>عدد الحسابات في السجل: {total}</p> : null}
      {status === "ready" && total !== null && total > rows.length + invalid ? <p className="text-sm text-muted">القائمة تعرض أحدث {rows.length} حساباً من {total}.</p> : null}
      {status === "ready" && rows.length === 0 ? <EmptyNote message="لا حسابات عملاء محفوظة." /> : null}
      {rows.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="admin-table">
            <thead><tr><th>الاسم</th><th>البريد</th><th>الجوال</th><th>التسجيل</th><th>آخر دخول</th></tr></thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.uid}>
                  <td>{row.fullName}</td>
                  <td dir="ltr">{row.email}</td>
                  <td dir="ltr">{row.phoneNumber}</td>
                  <td>{formatWhen(row.createdAtMs)}</td>
                  <td>{formatWhen(row.lastLoginAtMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}
