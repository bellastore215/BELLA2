"use client";

import { useEffect, useState } from "react";
import { products } from "@/lib/catalog";
import { loadCustomers, loadInventory, loadOrders, staffMessage } from "@/lib/admin/data";
import { defaultReportRange, reportWindow, stockFlags, summarizeOrders, totalsAreComplete, STATUS_LABELS, ORDER_STATUSES, REVENUE_METHOD, type OrderStatus, type RevenueSummary } from "@/lib/admin/domain";
import { DateRange, EmptyNote, ErrorNote, LoadingNote, Money } from "@/components/admin/states";

type Ready = {
  summary: RevenueSummary | null;
  byStatus: Record<OrderStatus, number> | null;
  warning: string;
  customers: number | null;
  stock: { slug: string; name: string; state: string }[];
  invalidStock: number;
};

export function DashboardView() {
  const [dates, setDates] = useState(() => defaultReportRange(Date.now()));
  const [pack, setPack] = useState<{ key: string; data: Ready } | { key: string; error: string } | null>(null);
  const key = `${dates.startDate}|${dates.endDate}`;
  const range = reportWindow(dates.startDate, dates.endDate);

  useEffect(() => {
    const nextRange = reportWindow(dates.startDate, dates.endDate);
    if (!nextRange) return;
    let cancelled = false;
    const requestKey = `${dates.startDate}|${dates.endDate}`;
    Promise.all([loadOrders(nextRange.startMs, nextRange.endMs), loadInventory(), loadCustomers()])
      .then(([orders, inventory, customers]) => {
        if (cancelled) return;
        const publish = totalsAreComplete({ fetchedAll: orders.fetchedAll, invalid: orders.invalid });
        let warning = "";
        if (!orders.fetchedAll) warning = "عدد الطلبات تجاوز حد التحميل، لذلك لا تُعرض مجاميع ناقصة.";
        else if (orders.invalid > 0) warning = `تعذّر قراءة ${orders.invalid} طلباً، لذلك لا تُعرض مجاميع قد تكون ناقصة.`;
        const stock = products.map((product) => {
          const row = inventory.rows.find((item) => item.slug === product.slug);
          if (!row) return { slug: product.slug, name: product.name, state: "غير مهيأ" };
          if (row.archived) return { slug: product.slug, name: product.name, state: "مؤرشف" };
          const flags = stockFlags(row.qty).filter((flag) => flag.flag !== "ok").map((flag) => `${flag.size} مل: ${flag.flag === "out" ? "نفد" : "منخفض"} (${flag.qty})`);
          return { slug: product.slug, name: product.name, state: flags.length ? flags.join(" · ") : "متوفر" };
        });
        const byStatus = publish ? Object.fromEntries(ORDER_STATUSES.map((status) => [status, orders.orders.filter((order) => order.status === status).length])) as Record<OrderStatus, number> : null;
        setPack({
          key: requestKey,
          data: {
            summary: publish ? summarizeOrders(orders.orders, nextRange.startMs, nextRange.endMs) : null,
            byStatus,
            warning,
            customers: customers.total,
            stock,
            invalidStock: inventory.invalid,
          },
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
  const data = pack && pack.key === key && !("error" in pack) ? pack.data : null;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-4xl">لوحة التحكم</h1>
        <p className="mt-2 text-sm text-muted">الأرقام من سجلات Firestore للفترة المحددة بتوقيت فلسطين. لا توجد قيم ثابتة.</p>
      </header>
      <DateRange startDate={dates.startDate} endDate={dates.endDate} onChange={setDates} />
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" ? <ErrorNote message={message} /> : null}
      {status === "ready" && data ? (
        <>
          {data.warning ? <ErrorNote message={data.warning} /> : null}
          <section className="grid gap-3 sm:grid-cols-3">
            <article className="admin-card"><p className="text-sm text-muted">حسابات العملاء</p><p className="mt-2 text-3xl">{data.customers ?? "—"}</p></article>
            <article className="admin-card"><p className="text-sm text-muted">طلبات الفترة</p><p className="mt-2 text-3xl">{data.summary ? data.summary.orderCount : "غير محسوبة"}</p></article>
            <article className="admin-card"><p className="text-sm text-muted">المحصّل</p><p className="mt-2 text-3xl">{data.summary ? <Money agorot={data.summary.collectedAgorot} /> : "غير محسوب"}</p></article>
          </section>
          {data.summary && data.summary.orderCount === 0 ? <EmptyNote message="لا طلبات محفوظة في هذه الفترة." /> : null}
          {data.summary && data.summary.orderCount > 0 ? (
            <>
              <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <Metric label="الإجمالي" agorot={data.summary.grossAgorot} />
                <Metric label="الخصومات" agorot={data.summary.discountAgorot} />
                <Metric label="المسلّم" agorot={data.summary.deliveredAgorot} />
                <Metric label="المحصّل" agorot={data.summary.collectedAgorot} />
                <Metric label="المردود" agorot={data.summary.refundAgorot} />
                <Metric label="الرسوم" agorot={data.summary.feeAgorot} />
              </section>
              <section className="admin-card">
                <h2 className="font-display text-3xl">الطلبات حسب الحالة</h2>
                <div className="mt-4 grid gap-2" role="img" aria-label="عدد الطلبات حسب الحالة">
                  {ORDER_STATUSES.map((statusKey) => (
                  <StatusRow key={statusKey} label={STATUS_LABELS[statusKey]} count={data.byStatus?.[statusKey] ?? 0} max={data.summary?.orderCount ?? 1} />
                ))}
                </div>
              </section>
            </>
          ) : null}
          <section className="admin-card">
            <h2 className="font-display text-3xl">المخزون</h2>
            {data.invalidStock > 0 ? <p className="mt-2 text-sale">سجلات مخزون غير مقروءة: {data.invalidStock}</p> : null}
            <ul className="mt-3 space-y-2">
              {data.stock.map((item) => <li key={item.slug}><span dir="ltr">{item.name}</span> — {item.state}</li>)}
            </ul>
          </section>
          <details className="text-sm text-muted">
            <summary className="min-h-11 cursor-pointer">طريقة حساب المبالغ</summary>
            <p className="mt-2">{REVENUE_METHOD}</p>
          </details>
        </>
      ) : null}
    </div>
  );
}

function Metric({ label, agorot }: { label: string; agorot: number }) {
  return <article className="admin-card"><p className="text-sm text-muted">{label}</p><p className="mt-2 text-2xl"><Money agorot={agorot} /></p></article>;
}

function StatusRow({ label, count, max }: { label: string; count: number; max: number }) {
  const width = Math.max(max, 1);
  return (
    <div className="grid grid-cols-[8rem_1fr_3rem] items-center gap-2 text-sm">
      <span>{label}</span>
      <span className="h-3 rounded-full bg-sand"><span className="block h-3 rounded-full bg-rose" style={{ width: `${(count / width) * 100}%` }} /></span>
      <span dir="ltr">{count}</span>
    </div>
  );
}
