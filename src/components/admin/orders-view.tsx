"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { DateRange, EmptyNote, ErrorNote, LoadingNote, Money, formatWhen } from "@/components/admin/states";
import { callStaff, loadOrderDetail, loadOrders, staffMessage } from "@/lib/admin/data";
import {
  ORDER_STATUSES,
  STATUS_LABELS,
  allowedNextStatuses,
  defaultReportRange,
  orderMatchesQuery,
  parseAgorotInput,
  reportWindow,
  roleAllows,
  type HistoryEvent,
  type OrderStatus,
  type StoredOrder,
} from "@/lib/admin/domain";
import { useAdminSession } from "@/lib/admin/session";
import { createClientRequestId } from "@/lib/place-order";

export function OrdersView() {
  const session = useAdminSession();
  const params = useSearchParams();
  const router = useRouter();
  const selected = params.get("order") ?? "";
  const [dates, setDates] = useState(() => defaultReportRange(Date.now()));
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "">("");
  const [search, setSearch] = useState("");
  const [pack, setPack] = useState<{ key: string; orders: StoredOrder[]; warning: string } | { key: string; error: string } | null>(null);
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
        const warning = !result.fetchedAll ? "لم تُحمَّل كل الطلبات في هذه الفترة. ضيّقي التاريخ." : result.invalid > 0 ? `سجلات غير مقروءة: ${result.invalid}.` : "";
        setPack({ key: requestKey, orders: result.orders, warning });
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
  const warning = pack && pack.key === key && !("error" in pack) ? pack.warning : "";

  if (session.status !== "ready") return null;
  const visible = orders.filter((order) => (statusFilter ? order.status === statusFilter : true) && orderMatchesQuery(order, search));
  const canTransition = roleAllows(session.staff.role, "orders.transition");
  const canCollect = roleAllows(session.staff.role, "orders.collect");

  return (
    <div className="space-y-6">
      <header>
        <h1 className="font-display text-4xl">الطلبات</h1>
        <p className="mt-2 text-sm text-muted">الحالات تُغيَّر من الخادم فقط، مع سجل لا يُعدَّل. الخصم من المخزون يحدث مرة عند إنشاء الطلب.</p>
      </header>
      <DateRange startDate={dates.startDate} endDate={dates.endDate} onChange={setDates} />
      <div className="no-print flex flex-wrap gap-3">
        <label className="text-sm">الحالة
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value as OrderStatus | "")} className="ms-2">
            <option value="">الكل</option>
            {ORDER_STATUSES.map((item) => <option key={item} value={item}>{STATUS_LABELS[item]}</option>)}
          </select>
        </label>
        <label className="min-w-60 flex-1 text-sm">بحث
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="الاسم أو الجوال أو الرقم" className="admin-input mt-1" />
        </label>
      </div>
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" ? <ErrorNote message={message} /> : null}
      {warning ? <ErrorNote message={warning} /> : null}
      {status === "ready" && visible.length === 0 ? <EmptyNote message="لا طلبات مطابقة." /> : null}
      {status === "ready" && visible.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="admin-table">
            <thead>
              <tr><th>الطلب</th><th>الزبونة</th><th>الحالة</th><th>البيع</th><th>المحصّل</th></tr>
            </thead>
            <tbody>
              {visible.map((order) => (
                <tr key={order.id}>
                  <td><button type="button" className="underline" onClick={() => router.replace(`/admin/orders?order=${order.id}`)}>{order.id}</button></td>
                  <td>{order.name}<br /><span dir="ltr">{order.phone}</span></td>
                  <td>{STATUS_LABELS[order.status]}</td>
                  <td><Money agorot={order.saleAgorot} /></td>
                  <td><Money agorot={order.collectedAgorot} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
      {selected ? <OrderDetail orderId={selected} canTransition={canTransition} canCollect={canCollect} onClose={() => router.replace("/admin/orders")} /> : null}
    </div>
  );
}

function OrderDetail({ orderId, canTransition, canCollect, onClose }: { orderId: string; canTransition: boolean; canCollect: boolean; onClose: () => void }) {
  const [reloadKey, setReloadKey] = useState(0);
  const [pack, setPack] = useState<{ key: string; order: StoredOrder | null; history: HistoryEvent[]; invalidHistory: number } | { key: string; error: string } | null>(null);
  const key = `${orderId}|${reloadKey}`;

  useEffect(() => {
    let cancelled = false;
    const requestKey = `${orderId}|${reloadKey}`;
    loadOrderDetail(orderId)
      .then((result) => {
        if (!cancelled) setPack({ key: requestKey, order: result.order, history: result.history, invalidHistory: result.invalidHistory });
      })
      .catch((error: unknown) => {
        if (!cancelled) setPack({ key: requestKey, error: staffMessage(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [orderId, reloadKey]);

  const status = !pack || pack.key !== key ? "loading" : "error" in pack ? "error" : pack.order ? "ready" : "missing";
  const message = pack && pack.key === key && "error" in pack ? pack.error : "";
  const order = pack && pack.key === key && !("error" in pack) ? pack.order : null;
  const history = pack && pack.key === key && !("error" in pack) ? pack.history : [];
  const invalidHistory = pack && pack.key === key && !("error" in pack) ? pack.invalidHistory : 0;

  return (
    <section className="admin-card space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-3xl">تفاصيل الطلب</h2>
        <button type="button" className="btn btn-line no-print" onClick={onClose}>إغلاق</button>
      </div>
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" ? <ErrorNote message={message} /> : null}
      {status === "missing" ? <EmptyNote message="الطلب غير موجود." /> : null}
      {status === "ready" && order ? (
        <>
          <p dir="ltr" className="text-sm">{order.id}</p>
          <p>{order.name} · <span dir="ltr">{order.phone}</span> · {order.city} · {order.area}</p>
          <p>{order.address}</p>
          <p>الحالة: {STATUS_LABELS[order.status]} · الدفع عند الاستلام · الرسوم <Money agorot={order.feeAgorot} /></p>
          <ul>
            {order.lines.map((line) => (
              <li key={`${line.slug}-${line.size}`}><span dir="ltr">{line.name}</span> · {line.size} مل · الكمية {line.qty} · <Money agorot={line.saleAgorot} /></li>
            ))}
          </ul>
          <p>القائمة <Money agorot={order.listAgorot} /> · الخصم <Money agorot={order.discountAgorot} /> · البيع <Money agorot={order.saleAgorot} /> · المحصّل <Money agorot={order.collectedAgorot} /> · المردود <Money agorot={order.refundAgorot} /></p>
          <h3 className="font-display text-2xl">سجل الحالة</h3>
          {invalidHistory > 0 ? <ErrorNote message={`أحداث غير مقروءة: ${invalidHistory}`} /> : null}
          {history.length === 0 ? <EmptyNote message="لا أحداث محفوظة." /> : (
            <ol className="space-y-2">
              {history.map((event) => (
                <li key={event.id}>{formatWhen(event.atMs)} · {event.from ? STATUS_LABELS[event.from] : "—"} ← {STATUS_LABELS[event.to]} · {event.reason || "بلا سبب"} · المخزون: {event.stockAction}</li>
              ))}
            </ol>
          )}
          {canTransition ? <TransitionForm order={order} onDone={() => setReloadKey((value) => value + 1)} /> : <p className="text-sm text-muted">صلاحيتك لا تسمح بتغيير الحالة.</p>}
          {canCollect && order.status === "delivered" ? <CollectionForm order={order} onDone={() => setReloadKey((value) => value + 1)} /> : null}
        </>
      ) : null}
    </section>
  );
}

function TransitionForm({ order, onDone }: { order: StoredOrder; onDone: () => void }) {
  const next = allowedNextStatuses(order.status);
  const [to, setTo] = useState<OrderStatus | "">(next[0] ?? "");
  const [reason, setReason] = useState("");
  const [collected, setCollected] = useState("");
  const [refund, setRefund] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (next.length === 0) return <p>لا انتقال متاح من هذه الحالة.</p>;
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending || !to) return;
    setError("");
    const nextCollectedAgorot = to === "delivered" ? parseAgorotInput(collected) : null;
    const nextRefundAgorot = to === "cancelled" || to === "returned" ? parseAgorotInput(refund) : null;
    if (to === "delivered" && nextCollectedAgorot === null) {
      setError("اكتبي مبلغ التحصيل بالشيكل، أو 0.");
      return;
    }
    if ((to === "cancelled" || to === "returned") && nextRefundAgorot === null) {
      setError("اكتبي مبلغ الرد بالشيكل، أو 0.");
      return;
    }
    setPending(true);
    const result = await callStaff("transitionOrderStatus", {
      orderId: order.id,
      to,
      reason,
      confirm,
      nextCollectedAgorot,
      nextRefundAgorot,
      clientEventId: createClientRequestId(),
    });
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setConfirm(false);
    onDone();
  }
  return (
    <form className="no-print space-y-3" onSubmit={onSubmit}>
      <h3 className="font-display text-2xl">تغيير الحالة</h3>
      <label className="block text-sm">الحالة التالية
        <select value={to} onChange={(event) => setTo(event.target.value as OrderStatus)} className="mt-1">
          {next.map((item) => <option key={item} value={item}>{STATUS_LABELS[item]}</option>)}
        </select>
      </label>
      <label className="block text-sm">السبب
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={3} className="mt-1" />
      </label>
      {to === "delivered" ? (
        <label className="block text-sm">المحصّل بالشيكل
          <input value={collected} onChange={(event) => setCollected(event.target.value)} inputMode="decimal" className="admin-input mt-1" />
        </label>
      ) : null}
      {to === "cancelled" || to === "returned" ? (
        <label className="block text-sm">المردود بالشيكل
          <input value={refund} onChange={(event) => setRefund(event.target.value)} inputMode="decimal" className="admin-input mt-1" />
        </label>
      ) : null}
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} />أؤكد تغيير الحالة</label>
      {error ? <ErrorNote message={error} /> : null}
      <button type="submit" className="btn btn-solid" disabled={pending || !confirm}>{pending ? "جاري الحفظ…" : "حفظ الحالة"}</button>
    </form>
  );
}

function CollectionForm({ order, onDone }: { order: StoredOrder; onDone: () => void }) {
  const [amount, setAmount] = useState("");
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amountAgorot = parseAgorotInput(amount);
    if (amountAgorot === null) {
      setError("مبلغ التحصيل غير صالح.");
      return;
    }
    setPending(true);
    const result = await callStaff("recordCollection", { orderId: order.id, amountAgorot, reason, confirm, clientEventId: createClientRequestId() });
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    onDone();
  }
  return (
    <form className="no-print space-y-3" onSubmit={onSubmit}>
      <h3 className="font-display text-2xl">تسجيل تحصيل لاحق</h3>
      <label className="block text-sm">المبلغ الكامل المحصّل بالشيكل
        <input value={amount} onChange={(event) => setAmount(event.target.value)} inputMode="decimal" className="admin-input mt-1" />
      </label>
      <label className="block text-sm">السبب
        <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows={2} className="mt-1" />
      </label>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} />أؤكد تسجيل التحصيل</label>
      {error ? <ErrorNote message={error} /> : null}
      <button type="submit" className="btn btn-line" disabled={pending || !confirm}>{pending ? "جاري الحفظ…" : "حفظ التحصيل"}</button>
    </form>
  );
}
