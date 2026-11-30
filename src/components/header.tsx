"use client";

import Link from "next/link";
import { useState } from "react";
import { useCart } from "@/components/cart-provider";
import { IconBag, IconClose, IconMenu, IconSearch } from "@/components/icons";
import { useLocale } from "@/components/locale-provider";
import type { Locale } from "@/lib/i18n";

export function Header() {
  const { t, locale, setLocale } = useLocale();
  const { count, setOpen } = useCart();
  const [menu, setMenu] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-line bg-paper/90 backdrop-blur-md">
      <div className="relative mx-auto grid h-14 w-full max-w-[1120px] grid-cols-[1fr_auto_1fr] items-center px-3 sm:px-4">
        <div className="flex items-center">
          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center lg:hidden"
            aria-expanded={menu}
            aria-label={menu ? t.close : t.navShop}
            onClick={() => setMenu((open) => !open)}
          >
            {menu ? <IconClose className="h-5 w-5" /> : <IconMenu className="h-5 w-5" />}
          </button>
          <nav className="hidden items-center gap-5 lg:flex" aria-label="Primary">
            <Link href="/catalog" className="inline-flex min-h-11 items-center text-sm hover:text-rose">{t.navShop}</Link>
            <Link href="/about" className="inline-flex min-h-11 items-center text-sm hover:text-rose">{t.navAbout}</Link>
            <Link href="/account" className="inline-flex min-h-11 items-center text-sm hover:text-rose">حسابي</Link>
          </nav>
        </div>
        <Link href="/" dir="ltr" className="font-display inline-flex h-11 items-center px-2 text-xl tracking-[0.22em]">BELLA</Link>
        <div className="flex items-center justify-end gap-1">
          <div className="hidden h-11 items-center overflow-hidden rounded-md border border-line lg:flex" role="group" aria-label={t.languageLabel}>
            <LocaleButton locale={locale} value="en" setLocale={setLocale}>EN</LocaleButton>
            <LocaleButton locale={locale} value="ar" setLocale={setLocale}>عربي</LocaleButton>
          </div>
          <form action="/catalog" role="search" className="hidden lg:block">
            <label htmlFor="header-search" className="sr-only">{t.searchLabel}</label>
            <input id="header-search" name="q" type="search" placeholder={t.searchPlaceholder} className="h-11 w-40 rounded-md border border-line bg-paper px-3 lg:w-48" />
          </form>
          <Link href="/catalog?focus=search" className="inline-flex h-11 w-11 items-center justify-center lg:hidden" aria-label={t.searchLabel}>
            <IconSearch className="h-5 w-5" />
          </Link>
          <button type="button" className="relative inline-flex h-11 w-11 items-center justify-center" aria-label={`${t.cartLabel} (${count})`} onClick={() => setOpen(true)}>
            <IconBag className="h-5 w-5" />
            <span aria-live="polite" className="absolute top-1 end-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-rose px-1 text-[10px] text-white">{count}</span>
          </button>
        </div>
      </div>
      {menu ? (
        <div className="border-t border-line bg-paper px-4 py-4 lg:hidden">
          <nav className="grid gap-1">
            <Link href="/catalog" className="inline-flex min-h-11 items-center" onClick={() => setMenu(false)}>{t.navShop}</Link>
            <Link href="/about" className="inline-flex min-h-11 items-center" onClick={() => setMenu(false)}>{t.navAbout}</Link>
            <Link href="/account" className="inline-flex min-h-11 items-center" onClick={() => setMenu(false)}>حسابي</Link>
          </nav>
          <div className="mt-3 flex h-11 w-fit overflow-hidden rounded-md border border-line">
            <LocaleButton locale={locale} value="en" setLocale={setLocale}>EN</LocaleButton>
            <LocaleButton locale={locale} value="ar" setLocale={setLocale}>عربي</LocaleButton>
          </div>
        </div>
      ) : null}
    </header>
  );
}

function LocaleButton({ locale, value, setLocale, children }: { locale: Locale; value: Locale; setLocale: (locale: Locale) => void; children: React.ReactNode }) {
  return (
    <button type="button" className={`h-11 min-w-11 px-2 text-sm ${locale === value ? "bg-rose text-white" : ""}`} aria-pressed={locale === value} onClick={() => setLocale(value)}>
      {children}
    </button>
  );
}
