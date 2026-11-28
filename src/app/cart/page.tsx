import type { Metadata } from "next";
import { CartContents } from "@/components/cart-contents";

export const metadata: Metadata = { title: "سلة التسوق" };

export default function CartPage() {
  return (
    <div className="shell py-8 pb-28 sm:py-12 lg:pb-12" dir="rtl">
      <h1 className="font-display text-4xl sm:text-5xl">سلة التسوق</h1>
      <p className="mt-2 max-w-xl text-muted">راجعي عطورك المختارة وتفاصيل طلبك قبل إتمام الشراء.</p>
      <div className="mt-6"><CartContents /></div>
    </div>
  );
}
