import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Noto_Naskh_Arabic, Outfit } from "next/font/google";
import { CartDrawer } from "@/components/cart-drawer";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { MobileBottomNavigation } from "@/components/mobile-bottom-navigation";
import { Providers } from "@/components/providers";
import "./globals.css";

const outfit = Outfit({ subsets: ["latin"], variable: "--font-outfit", display: "swap" });
const display = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600", "700"], variable: "--font-display", display: "swap" });
const arabic = Noto_Naskh_Arabic({ subsets: ["arabic"], weight: ["500", "600", "700"], variable: "--font-arabic", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Bella — Fragrance Decants", template: "%s · Bella" },
  description: "Preview storefront for fragrance decants in 20, 30, and 40 ml. Display prices in ILS. No checkout payment.",
};

export const viewport: Viewport = { themeColor: "#f7f3eb", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning className={`${outfit.variable} ${display.variable} ${arabic.variable} h-full antialiased`}>
      <body className="min-h-full">
        <script dangerouslySetInnerHTML={{ __html: 'try{var l=localStorage.getItem("bella-locale");if(l==="en"){document.documentElement.lang="en";document.documentElement.dir="ltr";}}catch(e){}' }} />
        <Providers>
          <Header />
          <main id="content" className="pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:pb-0">{children}</main>
          <Footer />
          <MobileBottomNavigation />
          <CartDrawer />
        </Providers>
      </body>
    </html>
  );
}
