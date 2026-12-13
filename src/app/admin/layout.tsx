import type { Metadata } from "next";
import { AdminFrame } from "@/components/admin/admin-frame";
import "./admin.css";

export const metadata: Metadata = { title: "إدارة بيلا" };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <AdminFrame>{children}</AdminFrame>;
}
