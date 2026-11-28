"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, ShoppingBag, Store, UserRound } from "lucide-react";
import { useCart } from "@/components/cart-provider";

const links = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/shop", label: "المتجر", icon: Store },
  { href: "/cart", label: "السلة", icon: ShoppingBag },
  { href: "/account", label: "حسابي", icon: UserRound },
];

export function StoreShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { count } = useCart();
  return (
    <div className="min-h-screen pb-24">
      <header className="sticky top-0 z-20 border-b border-black/5 bg-[var(--ivory)]/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4">
          <Link href="/" className="text-2xl font-bold">
            سديل
          </Link>
          <nav className="hidden gap-6 md:flex" aria-label="التنقل الرئيسي">
            <Link href="/shop">المتجر</Link>
            <Link href="/about">عن سديل</Link>
            <Link href="/faq">الأسئلة</Link>
            <Link href="/contact">تواصل</Link>
          </nav>
          <Link href="/cart" className="relative rounded-full border border-[var(--charcoal)] px-4 py-2 font-bold">
            السلة
            <span className="ms-2 inline-flex min-w-6 justify-center rounded-full bg-[var(--champagne)] px-1 text-sm text-[var(--charcoal)]">
              {count}
            </span>
          </Link>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4">{children}</main>
      <footer className="mx-auto mt-16 max-w-6xl px-4 pb-8 text-sm text-neutral-600">
        <p>سديل يبيع عبوات تقسيم (ديكانت) مستوحاة من عطور العلامات. ليس بائعاً رسمياً لغوتشي أو ديور أو أرماني.</p>
        <div className="mt-3 flex flex-wrap gap-4">
          <Link href="/legal/privacy">الخصوصية</Link>
          <Link href="/legal/terms">الشروط</Link>
          <Link href="/faq">التوصيل والأسئلة</Link>
        </div>
      </footer>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-black/10 bg-white md:hidden" aria-label="تنقل الجوال">
        {links.map((link) => {
          const Icon = link.icon;
          const active = pathname === link.href;
          return (
            <Link key={link.href} href={link.href} className={`flex flex-col items-center gap-1 py-2 text-xs ${active ? "font-bold" : ""}`}>
              <Icon size={18} aria-hidden />
              {link.label}
              {link.href === "/cart" ? <span className="sr-only">، {count} منتج</span> : null}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
