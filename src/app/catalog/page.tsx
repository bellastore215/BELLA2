import type { Metadata } from "next";
import { Suspense } from "react";
import { CatalogView } from "@/components/catalog-view";
import { isBrandSlug, parseSize } from "@/lib/catalog";

export const metadata: Metadata = { title: "Catalog" };

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] ?? "" : value ?? "";
}

async function CatalogResults({ searchParams }: { searchParams: Promise<{ q?: string | string[]; brand?: string | string[]; size?: string | string[]; focus?: string | string[] }> }) {
  const params = await searchParams;
  const brand = first(params.brand);
  return (
    <CatalogView
      initialQuery={first(params.q)}
      initialBrand={isBrandSlug(brand) ? brand : ""}
      initialSize={parseSize(first(params.size))}
      focusSearch={first(params.focus) === "search"}
    />
  );
}

export default function CatalogPage({ searchParams }: { searchParams: Promise<{ q?: string | string[]; brand?: string | string[]; size?: string | string[]; focus?: string | string[] }> }) {
  return (
    <Suspense fallback={<div className="shell py-14">...</div>}>
      <CatalogResults searchParams={searchParams} />
    </Suspense>
  );
}
