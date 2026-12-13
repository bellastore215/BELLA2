"use client";

import { useEffect, useState } from "react";
import { EmptyNote, ErrorNote, LoadingNote } from "@/components/admin/states";
import { products } from "@/lib/catalog";
import { callStaff, loadInventory, staffMessage } from "@/lib/admin/data";
import { productDeletionAllowed, roleAllows, type ParsedInventory } from "@/lib/admin/domain";
import { useAdminSession } from "@/lib/admin/session";
import { formatAgorot } from "@/lib/money";

export function ProductsView() {
  const session = useAdminSession();
  const [reloadKey, setReloadKey] = useState(0);
  const [pack, setPack] = useState<{ key: number; rows: ParsedInventory[]; invalid: number } | { key: number; error: string } | null>(null);

  useEffect(() => {
    let cancelled = false;
    const requestKey = reloadKey;
    loadInventory()
      .then((result) => {
        if (!cancelled) setPack({ key: requestKey, rows: result.rows, invalid: result.invalid });
      })
      .catch((error: unknown) => {
        if (!cancelled) setPack({ key: requestKey, error: staffMessage(error) });
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const status = !pack || pack.key !== reloadKey ? "loading" : "error" in pack ? "error" : "ready";
  const message = pack && pack.key === reloadKey && "error" in pack ? pack.error : "";
  const rows = pack && pack.key === reloadKey && !("error" in pack) ? pack.rows : [];
  const invalid = pack && pack.key === reloadKey && !("error" in pack) ? pack.invalid : 0;

  if (session.status !== "ready") return null;
  const canArchive = roleAllows(session.staff.role, "products.archive");
  return (
    <div className="space-y-4">
      <h1 className="font-display text-4xl">المنتجات</h1>
      <p className="text-sm text-muted">الأسماء والأسعار من كتالوج المتجر الثابت. الحذف غير متاح{productDeletionAllowed() ? "" : "، حتى للمنتجات المرتبطة بطلبات"}، والأرشفة تُبقي السجل.</p>
      {status === "loading" ? <LoadingNote /> : null}
      {status === "error" ? <ErrorNote message={message} /> : null}
      {invalid > 0 ? <ErrorNote message={`سجلات مخزون غير مقروءة: ${invalid}`} /> : null}
      {status === "ready" && products.length === 0 ? <EmptyNote message="لا منتجات في الكتالوج." /> : null}
      <div className="grid gap-3">
        {products.map((product) => {
          const stock = rows.find((row) => row.slug === product.slug) ?? null;
          return <ProductCard key={product.slug} productName={product.name} prices={product.prices} slug={product.slug} stock={stock} canArchive={canArchive} onDone={() => setReloadKey((value) => value + 1)} />;
        })}
      </div>
    </div>
  );
}

function ProductCard({ productName, prices, slug, stock, canArchive, onDone }: { productName: string; prices: { 20: number; 30: number; 40: number }; slug: string; stock: ParsedInventory | null; canArchive: boolean; onDone: () => void }) {
  const [reason, setReason] = useState("");
  const [confirm, setConfirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const archived = stock?.archived === true;
  async function onArchive() {
    setPending(true);
    setError("");
    const result = await callStaff("setProductArchived", { slug, archived: !archived, reason, confirm });
    setPending(false);
    if (!result.ok) {
      setError(result.message);
      return;
    }
    setConfirm(false);
    onDone();
  }
  return (
    <article className="admin-card">
      <h2 className="font-display text-3xl" dir="ltr">{productName}</h2>
      <p className="mt-2 text-sm">{archived ? "مؤرشف" : stock ? "معروض" : "المخزون غير مهيأ"}</p>
      <p className="text-sm" dir="ltr">20 ml {formatAgorot(prices[20] * 100)} · 30 ml {formatAgorot(prices[30] * 100)} · 40 ml {formatAgorot(prices[40] * 100)}</p>
      {stock ? <p className="text-sm">الكميات: ٢٠ مل {stock.qty[20]} · ٣٠ مل {stock.qty[30]} · ٤٠ مل {stock.qty[40]}</p> : null}
      {canArchive ? (
        <div className="mt-3 space-y-2">
          <label className="block text-sm">سبب الأرشفة أو إعادتها
            <input value={reason} onChange={(event) => setReason(event.target.value)} className="admin-input mt-1" />
          </label>
          <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={confirm} onChange={(event) => setConfirm(event.target.checked)} />أؤكد {archived ? "إلغاء الأرشفة" : "الأرشفة"}</label>
          {error ? <ErrorNote message={error} /> : null}
          <button type="button" className="btn btn-line" disabled={pending || !confirm} onClick={() => { void onArchive(); }}>{pending ? "جاري الحفظ…" : archived ? "إلغاء الأرشفة" : "أرشفة"}</button>
        </div>
      ) : <p className="mt-2 text-sm text-muted">صلاحيتك لا تسمح بالأرشفة.</p>}
    </article>
  );
}
