import type { Metadata } from "next";
import { ReportsView } from "@/components/admin/reports-view";

export const metadata: Metadata = { title: "التقارير والتحليلات" };

export default function ReportsPage() {
  return <ReportsView />;
}
