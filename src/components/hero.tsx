"use client";

import Image from "next/image";
import Link from "next/link";
import { campaignPhoto } from "@/lib/catalog";

export function Hero() {
  return (
    <section className="bg-[#f8e4ea]">
      <div className="shell py-6 sm:py-8">
        <div dir="rtl">
          <p className="eyebrow">بيلا</p>
          <h1 className="font-display mt-2 text-[2.5rem] leading-[1.12] sm:text-6xl">شخصيتك بعلبة</h1>
          <p className="mt-3 max-w-md text-muted">عطرك المفضل بأحجام تناسب أسلوب حياتك وميزانيتك.</p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Link href="/catalog" className="btn btn-solid">تسوقي الآن</Link>
            <a href="#brands" className="btn btn-line">اكتشفي البراندات</a>
          </div>
        </div>
        <div className="relative mt-6 aspect-[3/2] w-full overflow-hidden rounded-lg bg-[#f8e4ea] lg:aspect-[2.3/1]">
          <Image src={campaignPhoto.src} alt="امرأة ترش عطراً على عنقها بإضاءة وردية" fill priority sizes="(max-width: 1120px) 100vw, 1120px" className="object-contain object-center" />
        </div>
      </div>
    </section>
  );
}
