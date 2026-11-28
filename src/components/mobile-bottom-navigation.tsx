"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/components/cart-provider";
import { IconBag, IconGrid, IconHome, IconSearch } from "@/components/icons";

export function MobileBottomNavigation() {
  const pathname = usePathname();
  const { count } = useCart();
  const items = [
    { href: "/", label: "الرئيسية", icon: IconHome, active: pathname === "/" },
    { href: "/catalog?focus=search", label: "البحث", icon: IconSearch, active: false },
    { href: "/cart", label: "السلة", icon: IconBag, active: pathname === "/cart", count },
    { href: "/catalog", label: "الكتالوجات", icon: IconGrid, active: pathname.startsWith("/catalog") || pathname.startsWith("/brand") },
  ] as const;

  return (
    <nav className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-paper/95 pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="التنقل السفلي">
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const Icon = item.icon;
          const bag = item.label === "السلة";
          return (
            <li key={item.label}>
              <Link href={item.href} aria-current={item.active ? "page" : undefined} className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] ${item.active ? "text-rose" : "text-ink"}`}>
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {bag ? <span className="absolute -top-1.5 -end-2 inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-rose px-1 text-[9px] text-white">{count}</span> : null}
                </span>
                <span>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
