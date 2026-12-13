"use client";

import { useEffect, useState } from "react";
import { EmptyNote, ErrorNote, LoadingNote, formatWhen } from "@/components/admin/states";
import { products } from "@/lib/catalog";
import { callStaff, loadInventory, loadMovements, staffMessage } from "@/lib/admin/data";
import { SIZES, roleAllows, stockFlags, type MovementRecord, type ParsedInventory } from "@/lib/admin/domain";
import { useAdminSession } from "@/lib/admin/session";

export function InventoryView() {
  const session = useAdminSession();
  const [slug, setSlug] = useState(products[0]?.slug ?? "");
  const [reloadKey, setReloadKey] = useState(0);
  const [pack, setPack] = useState<{ key: string; rows: ParsedInventory[]; movements: MovementRecord[]; invalid: number } | { key: string; error: string } | null>(null);
  const key = `${slug}|${reloadKey}`;

  useEffect(() => {
    let cancelled = false;
    const requestKey = `${slug}|${reloadKey}`;
    Promise.all([loadInventory(), slug ? loadMovements(slug) : Promise.resolve({ rows: [] as MovementRecord[], invalid: 0 })])
      .then(([inventory, movement]) => {
        if (!cancelled) setPack({ key: requestKey, rows: inventory.rows, movements: movement.rows, invalid: inventory.invalid + movement.invalid });
      })
      .catch((error: unknown) => {
        if (!cancelled) setPack({ key: requestKey, error: staffMessage(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [slug, reloadKey]);

  const status = !pack || pack.key !== key ? "loading" : "error" in pack ? "error" : "ready";
  const message = pack && pack.key === key && "error" in pack ? pack.error : "";
  const rows = pack && pack.key === key && !("error" in pack) ? pack.rows : [];
  const movements = pack && pack.key === key && !("error" in pack) ? pack.movements : [];
  const invalid = pack && pack.key === key && !("error" in pack) ? pack.invalid : 0;

  if (session.status !== "ready") return null;
  const current = rows.find((row) => row.slug === slug) ?? null;
  const canAdjust = roleAllows(session.staff.role, "inventory.adjust");
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl">المخزون</h1>
      <p className="text-sm text-muted">الكميات لكل مقاس ٢٠ و٣٠ و٤٠ مل. غياب السجل يعني أن المخزون غير مهيأ، وليس صفراً. البيع يُرفض إذا كانت الكمية غير كافية.</p>
      <label className="block text-sm">المنتج
        <select value={slug} onChange={(event) => setSlug(event.target.value)} className="mt-1">
          {products.map((product) => <option key={product.slug} value={product.slug}>{product.name}</option>)}
        </select>
      </label>
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" ? <ErrorNote message={message} /> : null}
      {invalid > 0 ? <ErrorNote message={`سجلات غير مقروءة: ${invalid}`} /> : null}
      {status === "ready" && !current ? <EmptyNote message="لا سجل مخزون لهذا المنتج بعد." /> : null}
      {current ? (
        <ul>
          {stockFlags(current.qty).map((flag) => <li key={flag.size}>{flag.size} مل: {flag.qty} ({flag.flag === "out" ? "نفد" : flag.flag === "low" ? "منخفض" : "متوفر"})</li>)}
        </ul>
      ) : null}
      {canAdjust ? <AdjustForm slug={slug} current={current} onDone={() => setReloadKey((value) => value + 1)} /> : <p className="text-sm text-muted">صلاحيتك لا تسمح بتعديل الكميات.</p>}
      <h2 className="font-display text-3xl">حركات المخزون</h2>
      {status === "ready" && movements.length === 0 ? <EmptyNote message="لا حركات محفوظة." /> : null}
      <ul className="space-y-2">
        {movements.map((movement) => (
          <li key={movement.id}>{formatWhen(movement.atMs)} · {movement.size} مل · {movement.before} ← {movement.after} ({movement.delta > 0 ? "+" : ""}{movement.delta}) · {movement.reason}</li>
        ))}
      </ul>
    </div>
  );
}

function AdjustForm({ slug, current, onDone }: { slug: string; current: ParsedInventory | null; onDone: () => void }) {
  const stockKey = `${slug}:${current?.qty[20] ?? ""}:${current?.qty[30] ?? ""}:${current?.qty[40] ?? ""}`;
  const [seenKey, setSeenKey] = useState(stockKey);
  const [quantities, setQuantities] = useState<Record<"20" | "30" | "40", string>>({
    "20": current ? String(current.qty[20]) : "",
    "30": current ? String(current.qty[30]) : "",
    "40": current ? String(current.qty[40]) : "",
  });
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  if (seenKey !== stockKey) {
    setSeenKey(stockKey);
    setQuantities({
      "20": current ? String(current.qty[20]) : "",
      "30": current ? String(current.qty[30]) : "",
      "40": current ? String(current.qty[40]) : "",
    });
  }
  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const next = { 20: Number(quantities["20"]), 30: Number(quantities["30"]), 40: Number(quantities["40"]) };
    if (SIZES.some((size) => quantities[String(size) as "20" | "30" | "40"].trim() === "" || !Number.isInteger(next[size]))) {
      setError("اكتبي كمية صحيحة لكل مقاس.");
      return;
    }
    setPending(true);
    setError("");
    const result = await callStaff("adjustStock", { slug, quantities: { "20": next[20], "30": next[30], "40": next[40] }, reason, confirm });
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setConfirm(false);
    onDone();
  }
  return (
    <form className="admin-card space-y-3" onSubmit={onSubmit}>
      <h2 className="font-display text-3xl">تعديل الكميات</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        {SIZES.map((size) => (
          <label key={size} className="text-sm">{size} مل
            <input value={quantities[String(size) as "20" | "30" | "40"]} onChange={(event) => setQuantities({ ...quantities, [String(size)]: event.target.value })} inputMode="numeric" className="admin-input mt-1" />
          </label>
        ))}
      </div>
      <label className="block text-sm">سبب الحركة
        <input value={reason} onChange={(event) => setReason(event.target.value)} className="admin-input mt-1" />
      </label>
      <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} />أؤكد تعديل المخزون</label>
      {error ? <ErrorNote message={error} /> : null}
      <button type="submit" className="btn btn-solid" disabled={pending || !confirm}>{pending ? "جاري الحفظ…" : "حفظ الكميات"}</button>
    </form>
  );
}
