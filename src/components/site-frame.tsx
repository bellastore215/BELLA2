"use client";

import { usePathname } from "next/navigation";
import { CartDrawer } from "@/components/cart-drawer";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { MobileBottomNavigation } from "@/components/mobile-bottom-navigation";

export function SiteFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return children;
  return (
    <>
      <Header />
      <main id="content" className="pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
      <Footer />
      <MobileBottomNavigation />
      <CartDrawer />
    </>
  );
}
