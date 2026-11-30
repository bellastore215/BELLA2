"use client";

import { useEffect } from "react";
import { CartContents } from "@/components/cart-contents";
import { useCart } from "@/components/cart-provider";
import { IconClose } from "@/components/icons";
import { useLocale } from "@/components/locale-provider";

export function CartDrawer() {
  const { open, setOpen } = useCart();
  const { t, locale } = useLocale();
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, setOpen]);
  const hidden = locale === "ar" ? "-translate-x-full" : "translate-x-full";
  return (
    <div className={open ? "fixed inset-0 z-50" : "pointer-events-none fixed inset-0 z-50"} inert={open ? undefined : true}>
      <button type="button" className={`absolute inset-0 bg-black/40 ${open ? "opacity-100" : "opacity-0"}`} aria-label={t.close} onClick={() => setOpen(false)} />
      <aside className={`absolute inset-y-0 end-0 flex w-[min(100%,26rem)] flex-col bg-ivory p-4 transition-transform motion-reduce:transition-none ${open ? "translate-x-0" : hidden}`}>
        <div className="flex items-center justify-between">
          <h2 className="font-display text-3xl">{t.cartLabel}</h2>
          <button type="button" className="inline-flex h-11 w-11 items-center justify-center" aria-label={t.close} onClick={() => setOpen(false)}><IconClose className="h-5 w-5" /></button>
        </div>
        <div className="mt-4 overflow-y-auto"><CartContents compact /></div>
      </aside>
    </div>
  );
}
