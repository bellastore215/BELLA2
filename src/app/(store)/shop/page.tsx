import type { Metadata } from "next";
import { ShopBrowser } from "@/components/shop-browser";

export const metadata: Metadata = {
  title: "المتجر",
  description: "تصفح ديكانت سديل حسب العلامة والعائلة والمقاس.",
  alternates: { canonical: "/shop" },
};

export default function ShopPage() {
  return (
    <div className="py-8">
      <h1 className="text-3xl font-bold">المتجر</h1>
      <p className="mt-2 text-neutral-600">قارن ٢٠ و٣٠ و٤٠ مل، ثم أضف المقاس الذي اخترته.</p>
      <ShopBrowser />
    </div>
  );
}
