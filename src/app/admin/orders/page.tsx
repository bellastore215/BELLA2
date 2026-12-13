import type { Metadata } from "next";
import { Suspense } from "react";
import { OrdersView } from "@/components/admin/orders-view";

export const metadata: Metadata = { title: "الطلبات" };

export default function OrdersPage() {
  return (
    <Suspense fallback={<p role="status">جاري فتح الطلبات…</p>}>
      <OrdersView />
    </Suspense>
  );
}
