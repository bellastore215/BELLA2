import Link from "next/link";
import { ProductCard } from "@/components/product-card";
import { brands, products } from "@/lib/catalog";
import { storeSettings } from "@/lib/settings";

export default function HomePage() {
  return (
    <div className="space-y-14 py-8">
      <section className="grid items-center gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <p className="text-sm text-[var(--champagne)]">عبوات تقسيم · ليست زجاجات مختومة</p>
          <h1 className="text-4xl font-bold leading-tight md:text-5xl">عطورك المفضلة بمقاس يناسبك</h1>
          <p className="text-lg text-neutral-700">
            سديل يجهّز ديكانت ٢٠ و٣٠ و٤٠ مل مستوحى من عطور غوتشي وديور وأرماني. اختر المقاس بعد مقارنة السعر، ثم أضفه إلى السلة.
          </p>
          <Link href="/shop" className="inline-flex rounded-full bg-[var(--charcoal)] px-6 py-3 font-bold text-[var(--ivory)]">
            تسوّق العطور
          </Link>
        </div>
        <div className="rounded-[2rem] bg-white p-6">
          <p className="text-sm text-neutral-500">بيانات العرض تجريبية والعملة الافتراضية {storeSettings.currency} إلى أن يؤكدها المتجر.</p>
          <ul className="mt-4 space-y-3 text-lg">
            <li>٢٠ مل للتجربة</li>
            <li>٣٠ مل للاستخدام المعتاد</li>
            <li>٤٠ مل إذا أردت كمية أكبر</li>
          </ul>
        </div>
      </section>

      <section>
        <h2 className="mb-4 text-2xl font-bold">المجموعات</h2>
        <div className="grid gap-3 md:grid-cols-3">
          {brands.map((brand) => (
            <Link key={brand.slug} href={`/brands/${brand.slug}`} className="rounded-3xl bg-white p-5">
              <h3 className="text-xl font-bold">{brand.name}</h3>
              <p className="mt-2 text-sm text-neutral-600">{brand.blurb}</p>
            </Link>
          ))}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between">
          <h2 className="text-2xl font-bold">مختارات</h2>
          <Link href="/shop">كل المنتجات</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {products.slice(0, 3).map((product) => (
            <ProductCard key={product.slug} product={product} />
          ))}
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          ["مقاس واضح", "لا يُضاف منتج قبل اختيار ٢٠ أو ٣٠ أو ٤٠ مل."],
          ["سعر البيع هو المعتمد", "السعر المشطوب مرجعي للعرض ولا يدخل في السلة أو الطلب."],
          ["توصيل عند التأكيد", "رسوم المدن التجريبية تظهر قبل تأكيد الطلب. لا يوجد دفع إلكتروني مفعّل."],
        ].map(([title, body]) => (
          <article key={title} className="rounded-3xl bg-white p-5">
            <h3 className="font-bold">{title}</h3>
            <p className="mt-2 text-sm text-neutral-600">{body}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
