"use client";

import { useEffect, useState } from "react";
import { EmptyNote, ErrorNote, LoadingNote, Money, downloadCsv, formatWhen } from "@/components/admin/states";
import { callStaff, loadSavedReports, staffMessage } from "@/lib/admin/data";
import { REVENUE_METHOD, STATUS_LABELS, reportWindow, roleAllows, toCsv, type SavedReport } from "@/lib/admin/domain";
import { useAdminSession } from "@/lib/admin/session";

export function PeriodicView() {
  const session = useAdminSession();
  const [rows, setRows] = useState<SavedReport[]>([]);
  const [status, setStatus] = useState<"loading" | "error" | "ready">("loading");
  const [message, setMessage] = useState("");
  const [invalid, setInvalid] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    loadSavedReports()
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
  const canSave = roleAllows(session.staff.role, "reports.save");
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl">التقارير الدورية</h1>
      <p className="text-sm text-muted">التقرير المحفوظ لقطة من السجلات وقت الحفظ. لا يُرسل بالبريد.</p>
      <p className="text-sm">{REVENUE_METHOD}</p>
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" ? <ErrorNote message={message} /> : null}
      {invalid > 0 ? <ErrorNote message={`تقارير غير مقروءة: ${invalid}`} /> : null}
      {canSave ? <SaveForm onDone={() => setReloadKey((value) => value + 1)} /> : <p>صلاحيتك تسمح بالعرض والتصدير والطباعة، لا بحفظ تقرير جديد.</p>}
      {status === "ready" && rows.length === 0 ? <EmptyNote message="لا تقارير محفوظة بعد." /> : null}
      {rows.map((report) => <ReportCard key={report.id} report={report} />)}
    </div>
  );
}

function SaveForm({ onDone }: { onDone: () => void }) {
  const [title, setTitle] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const window = reportWindow(startDate, endDate);
    if (!window) {
      setError("الفترة غير صالحة.");
      return;
    }
    setPending(true);
    setError("");
    const result = await callStaff("saveReport", { title, startMs: window.startMs, endMs: window.endMs, confirm });
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setConfirm(false);
    onDone();
  }
  return (
    <form className="admin-card no-print space-y-3" onSubmit={onSubmit}>
      <h2 className="font-display text-3xl">حفظ لقطة</h2>
      <label className="block text-sm">العنوان<input value={title} onChange={(event) => setTitle(event.target.value)} className="admin-input mt-1" /></label>
      <label className="block text-sm">من<input type="date" value={startDate} onChange={(event) => setStartDate(event.target.value)} className="admin-input mt-1" /></label>
      <label className="block text-sm">إلى<input type="date" value={endDate} onChange={(event) => setEndDate(event.target.value)} className="admin-input mt-1" /></label>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} />أؤكد حفظ التقرير</label>
      {error ? <ErrorNote message={error} /> : null}
      <button type="submit" className="btn btn-solid" disabled={pending || !confirm}>{pending ? "جاري الحفظ…" : "حفظ التقرير"}</button>
    </form>
  );
}

function ReportCard({ report }: { report: SavedReport }) {
  function exportCsv() {
    const csv = toCsv(
      ["الطلب", "الحالة", "القائمة", "الخصم", "البيع", "المحصّل", "المردود", "الرسوم"],
      report.rows.map((row) => [row.id, STATUS_LABELS[row.status], String(row.listAgorot), String(row.discountAgorot), String(row.saleAgorot), String(row.collectedAgorot), String(row.refundAgorot), String(row.feeAgorot)]),
    );
    downloadCsv(`bella-${report.id}.csv`, csv);
  }
  return (
    <article className="admin-card space-y-2">
      <div className="no-print flex flex-wrap justify-between gap-2">
        <h2 className="font-display text-3xl">{report.title}</h2>
        <div className="flex gap-2">
          <button type="button" className="btn btn-line" onClick={exportCsv}>CSV</button>
          <button type="button" className="btn btn-line" onClick={() => window.print()}>طباعة</button>
        </div>
      </div>
      <p className="text-sm text-muted">{formatWhen(report.createdAtMs)} · {report.rows.length} طلباً في اللقطة</p>
      <p>الإجمالي <Money agorot={report.summary.grossAgorot} /> · الخصومات <Money agorot={report.summary.discountAgorot} /> · المسلّم <Money agorot={report.summary.deliveredAgorot} /> · المحصّل <Money agorot={report.summary.collectedAgorot} /> · المردود <Money agorot={report.summary.refundAgorot} /> · الرسوم <Money agorot={report.summary.feeAgorot} /></p>
    </article>
  );
}
