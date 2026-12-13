"use client";

import { TIME_ZONE } from "@/lib/admin/domain";
import { formatAgorot } from "@/lib/money";

export function DateRange({ startDate, endDate, onChange }: { startDate: string; endDate: string; onChange: (next: { startDate: string; endDate: string }) => void }) {
  return (
    <div className="no-print flex flex-wrap gap-3">
      <label className="text-sm">من
        <input type="date" value={startDate} onChange={(event) => onChange({ startDate: event.target.value, endDate })} className="ms-2 h-11 rounded-md border border-line bg-paper px-2" />
      </label>
      <label className="text-sm">إلى
        <input type="date" value={endDate} onChange={(event) => onChange({ startDate, endDate: event.target.value })} className="ms-2 h-11 rounded-md border border-line bg-paper px-2" />
      </label>
    </div>
  );
}

export function LoadingNote() {
  return <p role="status">جاري التحميل…</p>;
}

export function ErrorNote({ message }: { message: string }) {
  return <p className="text-sale" role="alert">{message}</p>;
}

export function EmptyNote({ message }: { message: string }) {
  return <p role="status">{message}</p>;
}

export function Money({ agorot }: { agorot: number }) {
  return <span dir="ltr">{formatAgorot(agorot)}</span>;
}

export function formatWhen(ms: number | null): string {
  if (ms === null) return "غير معروف";
  return new Intl.DateTimeFormat("ar", { dateStyle: "medium", timeStyle: "short", timeZone: TIME_ZONE }).format(new Date(ms));
}

export function downloadCsv(filename: string, csv: string) {
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
