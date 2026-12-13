import type { Metadata } from "next";
import { InventoryView } from "@/components/admin/inventory-view";

export const metadata: Metadata = { title: "المخزون" };

export default function InventoryPage() {
  return <InventoryView />;
}
