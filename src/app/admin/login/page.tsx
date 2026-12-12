import type { Metadata } from "next";
import { LoginForm } from "@/components/admin/login-form";

export const metadata: Metadata = { title: "دخول الإدارة" };

export default function AdminLoginPage() {
  return <LoginForm />;
}
