"use client";

import { useLocale } from "@/components/locale-provider";

export function Hero() {
  const { t } = useLocale();
  return (
    <section className="border-b border-line">
      <div className="shell py-4 sm:py-5">
        <p className="eyebrow">{t.logo}</p>
        <h1 className="font-display mt-1 text-3xl leading-tight sm:text-4xl">{t.heroTitle}</h1>
        <p className="mt-1 max-w-xl text-sm text-muted">{t.heroBody}</p>
      </div>
    </section>
  );
}
