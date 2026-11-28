import type { Metadata } from "next";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/product-detail";
import { getProduct, parseSize, products } from "@/lib/catalog";

type Props = { params: Promise<{ slug: string }>; searchParams?: Promise<{ size?: string | string[] }> };

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  return { title: product ? `${product.name} decant` : "Decant" };
}

async function Body({ params, searchParams }: Props) {
  const { slug } = await params;
  const query = searchParams ? await searchParams : {};
  const raw = Array.isArray(query.size) ? query.size[0] : query.size;
  const product = getProduct(slug);
  if (!product) notFound();
  return <ProductDetail product={product} initialSize={parseSize(raw)} />;
}

export default function ProductPage({ params, searchParams }: Props) {
  return (
    <Suspense fallback={<div className="shell py-14">...</div>}>
      <Body params={params} searchParams={searchParams} />
    </Suspense>
  );
}
