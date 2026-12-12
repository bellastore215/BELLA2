import type { Metadata } from "next";
import { PeriodicView } from "@/components/admin/periodic-view";

export const metadata: Metadata = { title: "التقارير الدورية" };

export default function PeriodicReportsPage() {
  return <PeriodicView />;
}
