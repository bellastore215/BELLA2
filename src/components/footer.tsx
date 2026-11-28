"use client";

import Link from "next/link";
import { useLocale } from "@/components/locale-provider";
import { brands } from "@/lib/catalog";
import { policyOrder } from "@/lib/i18n";

export function Footer() {
  const { t, locale } = useLocale();
  return (
    <footer className="border-t border-line bg-paper pb-[calc(5.25rem+env(safe-area-inset-bottom))] lg:pb-0">
      <div className="shell grid gap-8 py-12 sm:grid-cols-3">
        <div>
          <p className="font-display text-3xl tracking-[0.14em]">{t.logo}</p>
          <p className="mt-3 max-w-xs text-sm text-muted">{t.footerNote}</p>
        </div>
        <div>
          <h2 className="eyebrow">{t.footerShop}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link href="/catalog" className="inline-flex min-h-11 items-center">{t.navShop}</Link></li>
            {brands.map((brand) => (
              <li key={brand.slug}><Link href={`/brand/${brand.slug}`} className="inline-flex min-h-11 items-center">{locale === "ar" ? brand.nameAr : brand.name}</Link></li>
            ))}
          </ul>
        </div>
        <div>
          <h2 className="eyebrow">{t.footerPolicies}</h2>
          <ul className="mt-3 space-y-2 text-sm">
            {policyOrder.map((item) => (
              <li key={item.id}><Link href={item.href} className="inline-flex min-h-11 items-center">{locale === "ar" ? item.ar : item.en}</Link></li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
