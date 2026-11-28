"use client";

import Image from "next/image";
import { useLocale } from "@/components/locale-provider";

export function FragranceVisual({
  src,
  ready,
  alt,
  title,
  priority = false,
  sizes,
}: {
  src: string;
  ready: boolean;
  alt: string;
  title: string;
  priority?: boolean;
  sizes: string;
}) {
  const { t } = useLocale();
  if (!ready || !src) {
    return (
      <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#f8e4ea] p-3 text-center">
        <p className="eyebrow">{t.decant}</p>
        <p dir="ltr" className="font-display text-2xl text-ink">{title}</p>
      </div>
    );
  }
  return (
    <Image src={src} alt={alt} fill priority={priority} sizes={sizes} className="object-contain object-center" />
  );
}
