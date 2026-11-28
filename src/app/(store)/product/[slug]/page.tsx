import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ProductDetail } from "@/components/product-detail";
import { findProduct, products } from "@/lib/catalog";
import { CURRENCY, formatMinor } from "@/lib/money";

type Params = { slug: string };

export function generateStaticParams() {
  return products.map((product) => ({ slug: product.slug }));
}

export async function generateMetadata({ params }: { params: Promise<Params> }): Promise<Metadata> {
  const { slug } = await params;
  const product = findProduct(slug);
  if (!product) return { title: "المنتج غير موجود" };
  return {
    title: product.title,
    description: `${product.summary} عبوة تقسيم مستوحاة من ${product.inspiredBy}.`,
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: { title: product.title, description: product.summary, url: `/product/${product.slug}` },
  };
}

export default async function ProductPage({ params }: { params: Promise<Params> }) {
  const { slug } = await params;
  const product = findProduct(slug);
  if (!product) notFound();
  const related = products.filter((item) => item.slug !== product.slug && item.brandSlug === product.brandSlug).slice(0, 3);
  const offers = product.variants
    .filter((variant) => variant.stock > 0)
    .map((variant) => ({
      "@type": "Offer",
      sku: variant.sku,
      priceCurrency: CURRENCY,
      price: (variant.priceMinor / 100).toFixed(2),
      availability: "https://schema.org/InStock",
      name: `${product.title} ${variant.sizeMl} مل`,
    }));
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: `${product.description} بيانات العرض تجريبية والعملة غير مؤكدة من التاجر.`,
    brand: { "@type": "Brand", name: "سديل" },
    offers,
  };
  return (
    <div className="py-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <ProductDetail product={product} related={related} />
      <p className="sr-only">أقل سعر بيع {formatMinor(Math.min(...product.variants.map((variant) => variant.priceMinor)))}</p>
      <p className="mt-6 text-sm">
        <Link href={`/brands/${product.brandSlug}`}>المزيد من مجموعة {product.brandName}</Link>
      </p>
    </div>
  );
}
