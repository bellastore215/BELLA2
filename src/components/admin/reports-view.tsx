"use client";

import { useEffect, useState } from "react";
import { DateRange, EmptyNote, ErrorNote, LoadingNote, Money, downloadCsv } from "@/components/admin/states";
import { loadOrders, staffMessage } from "@/lib/admin/data";
import { REVENUE_METHOD, STATUS_LABELS, defaultReportRange, reportWindow, roleAllows, summarizeOrders, toCsv, totalsAreComplete, type RevenueSummary, type StoredOrder } from "@/lib/admin/domain";
import { useAdminSession } from "@/lib/admin/session";

export function ReportsView() {
  const session = useAdminSession();
  const [dates, setDates] = useState(() => defaultReportRange(Date.now()));
  const [pack, setPack] = useState<{ key: string; orders: StoredOrder[]; summary: RevenueSummary | null; warning: string } | { key: string; error: string } | null>(null);
  const key = `${dates.startDate}|${dates.endDate}`;
  const range = reportWindow(dates.startDate, dates.endDate);

  useEffect(() => {
    const nextRange = reportWindow(dates.startDate, dates.endDate);
    if (!nextRange) return;
    let cancelled = false;
    const requestKey = `${dates.startDate}|${dates.endDate}`;
    loadOrders(nextRange.startMs, nextRange.endMs)
      .then((result) => {
        if (cancelled) return;
        const publish = totalsAreComplete({ fetchedAll: result.fetchedAll, invalid: result.invalid });
        setPack({
          key: requestKey,
          orders: result.orders,
          summary: publish ? summarizeOrders(result.orders, nextRange.startMs, nextRange.endMs) : null,
          warning: !result.fetchedAll ? "الفترة أوسع من حد التحميل، والتصدير متوقف حتى تضيق." : result.invalid ? "توجد سجلات غير مقروءة، والتصدير متوقف." : "",
        });
      })
      .catch((error: unknown) => {
        if (!cancelled) setPack({ key: requestKey, error: staffMessage(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [dates.startDate, dates.endDate]);

  const status = !range ? "error" : !pack || pack.key !== key ? "loading" : "error" in pack ? "error" : "ready";
  const message = !range ? "الفترة غير صالحة." : pack && "error" in pack && pack.key === key ? pack.error : "";
  const orders = pack && pack.key === key && !("error" in pack) ? pack.orders : [];
  const summary = pack && pack.key === key && !("error" in pack) ? pack.summary : null;
  const warning = pack && pack.key === key && !("error" in pack) ? pack.warning : "";

  if (session.status !== "ready") return null;
  const canExport = roleAllows(session.staff.role, "reports.export") && summary !== null;
  function exportCsv() {
    if (!summary) return;
    const csv = toCsv(
      ["الطلب", "الحالة", "القائمة", "الخصم", "البيع", "المحصّل", "المردود", "الرسوم"],
      orders.map((order) => [order.id, STATUS_LABELS[order.status], String(order.listAgorot), String(order.discountAgorot), String(order.saleAgorot), String(order.collectedAgorot), String(order.refundAgorot), String(order.feeAgorot)]),
    );
    downloadCsv(`bella-report-${dates.startDate}-${dates.endDate}.csv`, csv);
  }

  return (
    <div className="space-y-4">
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-4xl">التقارير والتحليلات</h1>
        <div className="flex gap-2">
          <button type="button" className="btn btn-line" disabled={!canExport} onClick={exportCsv}>تصدير CSV</button>
          <button type="button" className="btn btn-line" onClick={() => window.print()}>طباعة</button>
        </div>
      </div>
      <DateRange startDate={dates.startDate} endDate={dates.endDate} onChange={setDates} />
      <p className="text-sm">{REVENUE_METHOD}</p>
      <p className="text-sm text-muted">لا يُرسل التقرير بالبريد. لا يوجد ناقل بريد في المشروع.</p>
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" ? <ErrorNote message={message} /> : null}
      {warning ? <ErrorNote message={warning} /> : null}
      {summary && summary.orderCount === 0 ? <EmptyNote message="لا طلبات في هذه الفترة." /> : null}
      {summary && summary.orderCount > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Figure label="الإجمالي" agorot={summary.grossAgorot} />
          <Figure label="الخصومات" agorot={summary.discountAgorot} />
          <Figure label="المسلّم" agorot={summary.deliveredAgorot} />
          <Figure label="المحصّل" agorot={summary.collectedAgorot} />
          <Figure label="المردود" agorot={summary.refundAgorot} />
          <Figure label="الرسوم" agorot={summary.feeAgorot} />
        </div>
      ) : null}
    </div>
  );
}

function Figure({ label, agorot }: { label: string; agorot: number }) {
  return <article className="admin-card"><p className="text-sm text-muted">{label}</p><p className="mt-2 text-2xl"><Money agorot={agorot} /></p></article>;
}
