const pages = {
  about: { title: "عن بيلا", body: "بيلا واجهة معاينة لديكَنتات عطر. لا يوجد دفع ولا يُنشأ طلب." },
  shipping: { title: "الشحن", body: "لا توجد رسوم توصيل محددة في هذه المعاينة. رسوم التوصيل غير محددة." },
  returns: { title: "الإرجاع", body: "سياسة الاستلام والاستبدال لم يؤكدها المتجر بعد. لا يُفتح زجاج مختوم للتجربة هنا." },
  privacy: { title: "الخصوصية", body: "كلمة المرور تُدار عبر تسجيل الدخول ولا تُحفظ في بيانات الحساب. الحساب يحفظ الاسم والجوال والبريد ووقت الدخول. السلة تبقى في متصفحك فقط." },
  faq: { title: "الأسئلة الشائعة", body: "الأسعار نموذجية بالشيكل. إضافة منتج إلى السلة لا ترسل طلباً ولا تخصم مبلغاً." },
} as const;

export function PolicyPage({ id }: { id: keyof typeof pages }) {
  const page = pages[id];
  return (
    <div className="shell py-12" dir="rtl">
      <h1 className="font-display text-5xl">{page.title}</h1>
      <p className="mt-4 max-w-xl text-muted">{page.body}</p>
    </div>
  );
}
