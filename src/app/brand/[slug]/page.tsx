import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductCard } from "@/components/product-card";
import { brands, getBrand, isBrandSlug, productsByBrand } from "@/lib/catalog";

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return brands.map((brand) => ({ slug: brand.slug }));
}

export const dynamicParams = false;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return { title: getBrand(slug)?.name ?? "Brand" };
}

export default async function BrandPage({ params }: Props) {
  const { slug } = await params;
  if (!isBrandSlug(slug)) notFound();
  const brand = getBrand(slug);
  if (!brand) notFound();
  const items = productsByBrand(slug);
  return (
    <div className="shell py-10" dir="rtl">
      <p className="eyebrow">دار</p>
      <h1 dir="ltr" className="font-display mt-2 text-5xl">{brand.name}</h1>
      <p className="mt-3 text-muted">{brand.lineAr}</p>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((product) => <ProductCard key={product.slug} product={product} />)}
      </div>
    </div>
  );
}
