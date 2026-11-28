"use client";

import { useMemo, useState } from "react";
import { ProductCard } from "@/components/product-card";
import { brands, products } from "@/lib/catalog";

const families = [
  { slug: "floral", label: "زهري" },
  { slug: "woody", label: "خشبي" },
  { slug: "fresh", label: "منعش" },
];

export function ShopBrowser() {
  const [query, setQuery] = useState("");
  const [brand, setBrand] = useState("all");
  const [family, setFamily] = useState("all");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [maxPrice, setMaxPrice] = useState(200);
  const [sort, setSort] = useState("name");

  const visible = useMemo(() => {
    const filtered = products.filter((product) => {
      const text = `${product.title} ${product.summary} ${product.brandName}`.includes(query.trim());
      const brandOk = brand === "all" || product.brandSlug === brand;
      const familyOk = family === "all" || product.familySlug === family;
      const prices = product.variants.filter((variant) => variant.stock > 0).map((variant) => variant.priceMinor / 100);
      const available = !availableOnly || prices.length > 0;
      const priceOk = prices.length === 0 || Math.min(...prices) <= maxPrice;
      return text && brandOk && familyOk && available && priceOk;
    });
    return filtered.sort((a, b) => {
      if (sort === "price") {
        const min = (product: typeof a) => Math.min(...product.variants.map((variant) => variant.priceMinor));
        return min(a) - min(b);
      }
      return a.title.localeCompare(b.title, "ar");
    });
  }, [availableOnly, brand, family, maxPrice, query, sort]);

  return (
    <div className="mt-6 space-y-4">
      <div className="grid gap-3 md:grid-cols-4">
        <label className="text-sm">
          بحث
          <input value={query} onChange={(event) => setQuery(event.target.value)} className="mt-1 w-full rounded-2xl border bg-white px-3 py-2" placeholder="اسم العطر" />
        </label>
        <label className="text-sm">
          العلامة
          <select value={brand} onChange={(event) => setBrand(event.target.value)} className="mt-1 w-full rounded-2xl border bg-white px-3 py-2">
            <option value="all">الكل</option>
            {brands.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.name}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          العائلة
          <select value={family} onChange={(event) => setFamily(event.target.value)} className="mt-1 w-full rounded-2xl border bg-white px-3 py-2">
            <option value="all">الكل</option>
            {families.map((item) => (
              <option key={item.slug} value={item.slug}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          الترتيب
          <select value={sort} onChange={(event) => setSort(event.target.value)} className="mt-1 w-full rounded-2xl border bg-white px-3 py-2">
            <option value="name">الاسم</option>
            <option value="price">أقل سعر بيع</option>
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-4 text-sm">
        <label className="inline-flex items-center gap-2">
          <input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} />
          المتاح فقط
        </label>
        <label>
          أقصى سعر بيع يبدأ من {maxPrice} ر.س
          <input type="range" min={80} max={200} value={maxPrice} onChange={(event) => setMaxPrice(Number(event.target.value))} className="ms-2 align-middle" />
        </label>
      </div>
      {visible.length === 0 ? (
        <div className="rounded-3xl bg-white p-8 text-center">
          <h2 className="text-xl font-bold">لا توجد نتائج</h2>
          <p className="mt-2 text-neutral-600">غيّر البحث أو أزل أحد الفلاتر.</p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
