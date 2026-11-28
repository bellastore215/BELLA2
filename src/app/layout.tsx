import type { Metadata, Viewport } from "next";
import { Cairo } from "next/font/google";
import { CartProvider } from "@/components/cart-provider";
import { OfflineBanner } from "@/components/offline-banner";
import { ServiceWorkerRegister } from "@/components/service-worker";
import "./globals.css";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});

const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: "سديل | عبوات تقسيم عطور",
    template: "%s | سديل",
  },
  description: "متجر سديل لعبوات تقسيم العطور بمقاسات ٢٠ و٣٠ و٤٠ مل. لسنا بائعاً رسمياً للعلامات التجارية.",
  applicationName: "سديل",
  alternates: { canonical: "/" },
  openGraph: {
    title: "سديل | عبوات تقسيم عطور",
    description: "ديكانت بمقاسات ٢٠ و٣٠ و٤٠ مل، مع سعر بيع واضح وسعر مرجعي للعرض فقط.",
    locale: "ar",
    type: "website",
    url: "/",
  },
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#171717",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="ar" dir="rtl" className={cairo.variable}>
      <body>
        <CartProvider>
          <OfflineBanner />
          <ServiceWorkerRegister />
          {children}
        </CartProvider>
      </body>
    </html>
  );
}
