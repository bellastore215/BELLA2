import type { Metadata } from "next";
import { CartView } from "@/components/cart-view";

export const metadata: Metadata = {
  title: "السلة",
  description: "راجع مقاسات سديل والكميات قبل إتمام الطلب.",
  alternates: { canonical: "/cart" },
};

export default function CartPage() {
  return (
    <div className="py-8">
      <h1 className="text-3xl font-bold">السلة</h1>
      <CartView />
    </div>
  );
}
