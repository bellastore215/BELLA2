import type { Metadata } from "next";
import { ProductsView } from "@/components/admin/products-view";

export const metadata: Metadata = { title: "المنتجات" };

export default function ProductsPage() {
  return <ProductsView />;
}
