"use client";

import { useEffect, useState } from "react";
import { EmptyNote, ErrorNote, LoadingNote, formatWhen } from "@/components/admin/states";
import { loadNotifications, markNotificationRead, staffMessage } from "@/lib/admin/data";
import { isUnread, roleAllows, type NotificationRecord } from "@/lib/admin/domain";
import { useAdminSession } from "@/lib/admin/session";

export function NotificationsView() {
  const session = useAdminSession();
  const [rows, setRows] = useState<NotificationRecord[]>([]);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [message, setMessage] = useState("");
  const [invalid, setInvalid] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadNotifications()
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
  const canMark = roleAllows(session.staff.role, "notifications.markRead");
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl">الإشعارات</h1>
      <p className="text-sm text-muted">تُنشأ من الخادم عند الطلبات والمخزون. التعليم كمقروء يكتب وقتك فقط، ولا يغيّر نص الإشعار.</p>
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" || message ? <ErrorNote message={message} /> : null}
      {invalid > 0 ? <ErrorNote message={`إشعارات غير مقروءة كنص: ${invalid}`} /> : null}
      {status === "ready" && rows.length === 0 ? <EmptyNote message="لا إشعارات محفوظة. تظهر بعد نشر الدوال وحدوث طلب أو حركة مخزون." /> : null}
      <ul className="space-y-3">
        {rows.map((row) => {
          const unread = isUnread(row, session.staff.uid);
          return (
            <li key={row.id} className="admin-card">
              <p className="font-bold">{row.title}</p>
              <p>{row.body}</p>
              <p className="text-sm text-muted">{formatWhen(row.createdAtMs)} · {unread ? "غير مقروء" : "مقروء"}</p>
              {canMark && unread ? (
                <button
                  type="button"
                  className="btn btn-line mt-2"
                  onClick={() => {
                    void markNotificationRead(row.id, session.staff.uid).then(() => setReloadKey((value) => value + 1)).catch((error: unknown) => setMessage(staffMessage(error)));
                  }}
                >
                  تعليم كمقروء
                </button>
              ) : null}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
