import type { Metadata } from "next";
import { DashboardView } from "@/components/admin/dashboard-view";

export const metadata: Metadata = { title: "لوحة التحكم" };

export default function AdminHomePage() {
  return <DashboardView />;
}
