"use client";

import { useEffect, useState } from "react";
import { EmptyNote, ErrorNote, LoadingNote, formatWhen } from "@/components/admin/states";
import { loadActivity, staffMessage } from "@/lib/admin/data";
import type { ActivityRecord } from "@/lib/admin/domain";

export function ActivityView() {
  const [rows, setRows] = useState<ActivityRecord[]>([]);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [message, setMessage] = useState("");
  const [invalid, setInvalid] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadActivity()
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
  }, []);

  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl">سجل النشاطات</h1>
      <p className="text-sm text-muted">السجل يُكتب من الخادم ولا يُحدَّث ولا يُحذف من لوحة الإدارة.</p>
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" ? <ErrorNote message={message} /> : null}
      {invalid > 0 ? <ErrorNote message={`أحداث غير مقروءة: ${invalid}`} /> : null}
      {status === "ready" && rows.length === 0 ? <EmptyNote message="لا نشاط محفوظ بعد." /> : null}
      <ul className="space-y-2">
        {rows.map((row) => (
          <li key={row.id} className="admin-card">
            <p>{row.summary}</p>
            <p className="text-sm text-muted">{formatWhen(row.atMs)} · {row.action} · {row.entityId}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
