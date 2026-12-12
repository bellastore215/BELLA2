"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useLayoutEffect } from "react";
import { ROLE_LABELS } from "@/lib/admin/domain";
import { signOutAdmin, useAdminSession } from "@/lib/admin/session";

const links: { href: string; label: string; exact?: boolean }[] = [
  { href: "/admin", label: "لوحة التحكم", exact: true },
  { href: "/admin/orders", label: "الطلبات" },
  { href: "/admin/products", label: "المنتجات" },
  { href: "/admin/inventory", label: "المخزون" },
  { href: "/admin/customers", label: "العملاء" },
  { href: "/admin/reports", label: "التقارير والتحليلات", exact: true },
  { href: "/admin/reports/periodic", label: "التقارير الدورية" },
  { href: "/admin/notifications", label: "الإشعارات" },
  { href: "/admin/activity", label: "سجل النشاطات" },
  { href: "/admin/settings", label: "الإعدادات" },
];

function normalize(pathname: string) {
  return pathname.length > 1 && pathname.endsWith("/") ? pathname.slice(0, -1) : pathname;
}

export function AdminFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const session = useAdminSession();
  const login = normalize(pathname) === "/admin/login";

  useLayoutEffect(() => {
    const html = document.documentElement;
    const previous = { lang: html.lang, dir: html.dir };
    html.lang = "ar";
    html.dir = "rtl";
    return () => {
      html.lang = previous.lang;
      html.dir = previous.dir;
    };
  }, []);

  useEffect(() => {
    if (!login && (session.status === "signed-out" || session.status === "unconfigured")) router.replace("/admin/login");
  }, [login, router, session.status]);

  if (login) return <div className="bella-admin" dir="rtl" lang="ar">{children}</div>;
  if (session.status === "unknown" || session.status === "signed-out" || session.status === "unconfigured") {
    return <div className="bella-admin" dir="rtl" lang="ar"><p className="p-8" role="status">جاري التحقق من الصلاحية…</p></div>;
  }
  if (session.status === "error") {
    return <div className="bella-admin" dir="rtl" lang="ar"><p className="p-8 text-sale" role="alert">{session.message}</p></div>;
  }
  if (session.status === "denied") {
    return (
      <div className="bella-admin" dir="rtl" lang="ar">
        <div className="mx-auto max-w-lg p-8">
          <h1 className="font-display text-4xl">بيلا</h1>
          <p className="mt-4" role="alert">هذا الحساب ليس حساب إدارة مفعّلاً. لا يُفتح التسجيل العام للإدارة من هنا.</p>
          <button type="button" className="btn btn-solid mt-6" onClick={() => { void signOutAdmin(); }}>تسجيل الخروج</button>
        </div>
      </div>
    );
  }

  const current = normalize(pathname);
  return (
    <div className="bella-admin" dir="rtl" lang="ar">
      <div className="bella-admin-shell">
        <aside className="bella-admin-side">
          <Link href="/" dir="ltr" className="font-display px-3 text-xl tracking-[0.18em]">BELLA</Link>
          <p className="px-3 text-sm text-muted">{ROLE_LABELS[session.staff.role]}</p>
          <p className="px-3 text-sm text-muted" dir="ltr">{session.staff.email}</p>
          <nav className="mt-4 grid" aria-label="إدارة بيلا">
            {links.map((link) => {
              const active = link.exact ? current === link.href : current === link.href || current.startsWith(`${link.href}/`);
              return (
                <Link key={link.href} href={link.href} aria-current={active ? "page" : undefined}>
                  {link.label}
                </Link>
              );
            })}
          </nav>
          <button
            type="button"
            className="mt-4"
            onClick={() => {
              void signOutAdmin().then((done) => {
                if (done) router.replace("/admin/login");
              });
            }}
          >
            تسجيل الخروج
          </button>
        </aside>
        <div className="bella-admin-main">{children}</div>
      </div>
    </div>
  );
}
