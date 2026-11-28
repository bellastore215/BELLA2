"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { getProduct, SIZES, type Size } from "@/lib/catalog";

const STORAGE_KEY = "bella-cart";

export type CartItem = { slug: string; size: Size; qty: number };

type CartContextValue = {
  items: CartItem[];
  count: number;
  subtotal: number;
  ready: boolean;
  open: boolean;
  setOpen: (open: boolean) => void;
  addItem: (item: { slug: string; size: Size; qty?: number }) => void;
  setQty: (slug: string, size: Size, qty: number) => void;
  remove: (slug: string, size: Size) => void;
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
    items.push({ slug, size, qty: Math.min(9, Math.max(1, qty || 1)) });
  }
  return items;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    try {
      setItems(sanitize(JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "[]")));
    } catch {
      setItems([]);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  }, [items, ready]);

  const addItem: CartContextValue["addItem"] = ({ slug, size, qty = 1 }) => {
    if (!getProduct(slug)) return;
    const addQty = Math.min(9, Math.max(1, qty));
    setItems((current) => {
      const next = current.map((item) => ({ ...item }));
      const match = next.find((item) => item.slug === slug && item.size === size);
      if (match) {
        match.qty = Math.min(9, match.qty + addQty);
        return next;
      }
      return [...next, { slug, size, qty: addQty }];
    });
    setOpen(true);
  };

  const setQty: CartContextValue["setQty"] = (slug, size, qty) => {
    setItems((current) => {
      if (qty <= 0) return current.filter((item) => !(item.slug === slug && item.size === size));
      return current.map((item) =>
        item.slug === slug && item.size === size ? { ...item, qty: Math.min(9, qty) } : item,
      );
    });
  };

  const remove: CartContextValue["remove"] = (slug, size) => {
    setItems((current) => current.filter((item) => !(item.slug === slug && item.size === size)));
  };

  const count = items.reduce((sum, item) => sum + item.qty, 0);
  const subtotal = items.reduce((sum, item) => {
    const product = getProduct(item.slug);
    return product ? sum + product.prices[item.size] * item.qty : sum;
  }, 0);

  const value = useMemo(
    () => ({ items, count, subtotal, ready, open, setOpen, addItem, setQty, remove }),
    [items, count, subtotal, ready, open],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}
