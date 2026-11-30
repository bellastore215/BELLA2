"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ProductCard } from "@/components/product-card";
import { brands, products, type Size } from "@/lib/catalog";

export function CatalogView({ initialQuery = "", initialBrand = "", initialSize, focusSearch = false }: { initialQuery?: string; initialBrand?: string; initialSize?: Size; focusSearch?: boolean }) {
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [brand, setBrand] = useState(initialBrand);
  const [size, setSize] = useState<Size | undefined>(initialSize);
  const [source, setSource] = useState({ initialQuery, initialBrand, initialSize });
  if (source.initialQuery !== initialQuery || source.initialBrand !== initialBrand || source.initialSize !== initialSize) {
    setSource({ initialQuery, initialBrand, initialSize });
    setQuery(initialQuery);
    setBrand(initialBrand);
    setSize(initialSize);
  }

  useEffect(() => {
    if (focusSearch) document.getElementById("catalog-search")?.focus();
  }, [focusSearch]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return products.filter((product) => {
      if (brand && product.brand !== brand) return false;
      if (!needle) return true;
      const house = brands.find((item) => item.slug === product.brand);
      return [product.name, house?.name, house?.nameAr].join(" ").toLowerCase().includes(needle);
    });
  }, [query, brand]);

  function update(nextQuery: string, nextBrand: string, nextSize: Size | undefined) {
    setQuery(nextQuery);
    setBrand(nextBrand);
    setSize(nextSize);
    const params = new URLSearchParams();
    if (nextQuery.trim()) params.set("q", nextQuery.trim());
    if (nextBrand) params.set("brand", nextBrand);
    if (nextSize) params.set("size", String(nextSize));
    router.replace(params.size ? `/catalog?${params}` : "/catalog", { scroll: false });
  }

  return (
    <div className="shell py-10">
      <h1 className="font-display text-5xl">الكتالوج</h1>
      <p className="mt-3 text-muted">ديكَنتات بأحجام ٢٠ و٣٠ و٤٠ مل. الأسعار نموذجية بالشيكل.</p>
      <label htmlFor="catalog-search" className="eyebrow mt-8 block">البحث</label>
      <input id="catalog-search" value={query} onChange={(event) => update(event.target.value, brand, size)} className="mt-3 h-12 w-full rounded-md border border-line bg-paper px-4" type="search" />
      <div className="mt-4 flex gap-2 overflow-x-auto">
        <Chip active={!size} onClick={() => update(query, brand, undefined)}>كل الأحجام</Chip>
        {([20, 30, 40] as const).map((option) => <Chip key={option} active={size === option} onClick={() => update(query, brand, option)}><span dir="ltr">{option} ml</span></Chip>)}
      </div>
      <div className="mt-3 flex gap-2 overflow-x-auto">
        <Chip active={!brand} onClick={() => update(query, "", size)}>كل الدور</Chip>
        {brands.map((item) => <Chip key={item.slug} active={brand === item.slug} onClick={() => update(query, item.slug, size)}>{item.nameAr}</Chip>)}
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {filtered.map((product) => <ProductCard key={`${product.slug}-${size ?? "any"}`} product={product} size={size} />)}
      </div>
    </div>
  );
}

function Chip({ active, onClick, children }: { active: boolean; onClick: () => void; children: React.ReactNode }) {
  return <button type="button" aria-pressed={active} onClick={onClick} className={`min-h-11 shrink-0 rounded-md border px-4 text-sm ${active ? "border-black bg-black text-ivory" : "border-line bg-paper"}`}>{children}</button>;
}
