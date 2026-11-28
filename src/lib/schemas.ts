import { z } from "zod";
import { storeSettings } from "@/lib/settings";

export const cartLineSchema = z.object({
  sku: z.string().min(1),
  qty: z.number().int().positive().max(20),
});

export const checkoutSchema = z.object({
  idempotencyKey: z.string().uuid(),
  name: z.string().trim().min(2, "اكتب الاسم").max(80),
  phone: z
    .string()
    .trim()
    .regex(/^05\d{8}$/, "اكتب جوالاً سعودياً من ١٠ أرقام يبدأ بـ 05"),
  city: z.string().refine((city) => storeSettings.deliveryZones.some((zone) => zone.city === city), {
    message: "اختر مدينة التوصيل",
  }),
  area: z.string().trim().min(2, "اكتب الحي").max(80),
  address: z.string().trim().min(4, "اكتب العنوان").max(200),
  notes: z.string().trim().max(240).optional().default(""),
  paymentMethod: z.literal("cod"),
  discountCode: z.string().trim().max(40).optional().default(""),
  items: z.array(cartLineSchema).min(1, "السلة فارغة"),
});

export type CheckoutInput = z.infer<typeof checkoutSchema>;
