"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { getProduct, SIZES, type Size } from "@/lib/catalog";
import { quoteLine } from "@/lib/money";

const STORAGE_KEY = "bella-cart";
const MAX_QTY = 9;

export type CartItem = { slug: string; size: Size; qty: number };

export type CartFeedback =
  | { type: "added"; slug: string; size: Size }
  | { type: "updated"; slug: string; size: Size; qty: number }
  | { type: "removed"; slug: string; size: Size };

type CartContextValue = {
  items: CartItem[];
  count: number;
  listAgorot: number;
  discountAgorot: number;
  saleAgorot: number;
  ready: boolean;
  open: boolean;
  feedback: CartFeedback | null;
  setOpen: (open: boolean) => void;
  addItem: (item: { slug: string; size: Size; qty?: number }) => void;
  setQty: (slug: string, size: Size, qty: number) => void;
  remove: (slug: string, size: Size) => void;
  clear: () => void;
};

const CartContext = createContext<CartContextValue | null>(null);

function isSize(value: unknown): value is Size {
  return SIZES.includes(value as Size);
}

function sanitize(value: unknown): CartItem[] {
  if (!Array.isArray(value)) return [];
  const items: CartItem[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object") continue;
    const slug = "slug" in entry && typeof entry.slug === "string" ? entry.slug : "";
    const size = "size" in entry ? entry.size : undefined;
    const qty = "qty" in entry ? Number(entry.qty) : 1;
    if (!getProduct(slug) || !isSize(size)) continue;
    items.push({ slug, size, qty: Math.min(MAX_QTY, Math.max(1, Math.floor(qty) || 1)) });
  }
  return items;
}

function totalsFor(items: CartItem[]) {
  return items.reduce(
    (sum, item) => {
      const product = getProduct(item.slug);
      if (!product) return sum;
      const line = quoteLine(product.prices[item.size], item.qty);
      sum.listAgorot += line.listAgorot;
      sum.discountAgorot += line.discountAgorot;
      sum.saleAgorot += line.saleAgorot;
      return sum;
    },
    { listAgorot: 0, discountAgorot: 0, saleAgorot: 0 },
  );
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);
  const [feedback, setFeedback] = useState<CartFeedback | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        setItems(sanitize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]")));
      } catch {
        setItems([]);
      }
      setReady(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, ready]);

  const addItem = useCallback<CartContextValue["addItem"]>(({ slug, size, qty = 1 }) => {
    if (!getProduct(slug) || !isSize(size)) return;
    const addQty = Math.min(MAX_QTY, Math.max(1, Math.floor(qty) || 1));
    setItems((current) => {
      const next = current.map((item) => ({ ...item }));
      const match = next.find((item) => item.slug === slug && item.size === size);
      if (match) {
        match.qty = Math.min(MAX_QTY, match.qty + addQty);
        return next;
      }
      return [...next, { slug, size, qty: addQty }];
    });
    setFeedback({ type: "added", slug, size });
    setOpen(true);
  }, []);

  const setQty = useCallback<CartContextValue["setQty"]>((slug, size, qty) => {
    const nextQty = Math.floor(qty);
    if (!Number.isFinite(nextQty) || nextQty <= 0) {
      setItems((current) => current.filter((item) => !(item.slug === slug && item.size === size)));
      setFeedback({ type: "removed", slug, size });
      return;
    }
    const capped = Math.min(MAX_QTY, nextQty);
    setItems((current) =>
      current.map((item) => (item.slug === slug && item.size === size ? { ...item, qty: capped } : item)),
    );
    setFeedback({ type: "updated", slug, size, qty: capped });
  }, []);

  const clear = useCallback(() => {
    setItems([]);
    setFeedback(null);
    setOpen(false);
  }, []);

  const remove = useCallback<CartContextValue["remove"]>((slug, size) => {
    setItems((current) => current.filter((item) => !(item.slug === slug && item.size === size)));
    setFeedback({ type: "removed", slug, size });
  }, []);

  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const totals = totalsFor(items);

  const value = useMemo(
    () => ({
      items,
      count,
      listAgorot: totals.listAgorot,
      discountAgorot: totals.discountAgorot,
      saleAgorot: totals.saleAgorot,
      ready,
      open,
      feedback,
      setOpen,
      addItem,
      setQty,
      remove,
      clear,
    }),
    [items, count, totals.listAgorot, totals.discountAgorot, totals.saleAgorot, ready, open, feedback, addItem, setQty, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}
