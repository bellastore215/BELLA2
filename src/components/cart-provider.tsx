"use client";

import { findProduct, findVariant, products } from "@/lib/catalog";
import { lineCount, removeLine, setLineQty, upsertLine, type CartLine } from "@/lib/cart-math";
import { createContext, useContext, useEffect, useMemo, useState } from "react";

const KEY = "sadeel-cart-v1";
const SIZE_KEY = "sadeel-sizes-v1";

type CartContextValue = {
  lines: CartLine[];
  count: number;
  ready: boolean;
  selectedSize: (slug: string) => number | undefined;
  selectSize: (slug: string, sizeMl: 20 | 30 | 40) => void;
  add: (slug: string, qty?: number) => string | null;
  changeQty: (sku: string, qty: number) => { error?: string; needsConfirm?: boolean };
  remove: (sku: string) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function stockOf(sku: string) {
  for (const product of products) {
    const variant = product.variants.find((item) => item.sku === sku);
    if (variant) return variant.active ? variant.stock : 0;
  }
  return 0;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [sizes, setSizes] = useState<Record<string, number>>({});
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const stored = JSON.parse(localStorage.getItem(KEY) || "[]") as CartLine[];
      const storedSizes = JSON.parse(sessionStorage.getItem(SIZE_KEY) || "{}") as Record<string, number>;
      if (Array.isArray(stored)) setLines(stored);
      if (storedSizes && typeof storedSizes === "object") setSizes(storedSizes);
    } catch {
      setLines([]);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(KEY, JSON.stringify(lines));
  }, [lines, ready]);

  useEffect(() => {
    if (ready) sessionStorage.setItem(SIZE_KEY, JSON.stringify(sizes));
  }, [sizes, ready]);

  const value = useMemo<CartContextValue>(
    () => ({
      lines,
      count: lineCount(lines),
      ready,
      selectedSize: (slug) => sizes[slug],
      selectSize: (slug, sizeMl) => setSizes((current) => ({ ...current, [slug]: sizeMl })),
      add: (slug, qty = 1) => {
        const product = findProduct(slug);
        const sizeMl = sizes[slug];
        if (!product || (sizeMl !== 20 && sizeMl !== 30 && sizeMl !== 40)) {
          return "اختر المقاس أولاً";
        }
        const variant = findVariant(product, sizeMl);
        if (!variant) return "المقاس غير متاح";
        const result = upsertLine(lines, { slug, sku: variant.sku, sizeMl, qty }, stockOf);
        if (result.error) return result.error;
        setLines(result.lines);
        return null;
      },
      changeQty: (sku, qty) => {
        const result = setLineQty(lines, sku, qty, stockOf);
        if (!result.error && !result.needsConfirm) setLines(result.lines);
        return { error: result.error, needsConfirm: result.needsConfirm };
      },
      remove: (sku) => setLines(removeLine(lines, sku)),
      clear: () => setLines([]),
    }),
    [lines, ready, sizes],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart يجب أن يكون داخل CartProvider");
  return context;
}
