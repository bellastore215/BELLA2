import type { Metadata } from "next";
import { ActivityView } from "@/components/admin/activity-view";

export const metadata: Metadata = { title: "سجل النشاطات" };

export default function ActivityPage() {
  return <ActivityView />;
}
