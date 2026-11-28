import { findVariantBySku } from "@/lib/catalog";
import { availableStock, reserveStock } from "@/lib/inventory";
import { checkoutSchema, type CheckoutInput } from "@/lib/schemas";
import { deliveryFee, storeSettings } from "@/lib/settings";

export type PricedLine = {
  sku: string;
  title: string;
  sizeMl: number;
  qty: number;
  unitPriceMinor: number;
  lineTotalMinor: number;
};

export type DemoOrder = {
  id: string;
  token: string;
  createdAt: string;
  status: "demo_not_fulfilled";
  paymentStatus: "not_captured";
  paymentMethod: "cod";
  customer: {
    name: string;
    phone: string;
    city: string;
    area: string;
    address: string;
    notes: string;
  };
  items: PricedLine[];
  subtotalMinor: number;
  discountMinor: number;
  deliveryMinor: number;
  totalMinor: number;
  currency: "ILS";
  notice: string;
};

const seenKeys = new Set<string>();
const orders = new Map<string, DemoOrder>();

function priceLines(items: CheckoutInput["items"]): { ok: true; lines: PricedLine[] } | { ok: false; message: string } {
  const lines: PricedLine[] = [];
  for (const item of items) {
    const match = findVariantBySku(item.sku);
    if (!match || !match.variant.active) {
      return { ok: false, message: "أحد المنتجات لم يعد متاحاً" };
    }
    if (item.qty > availableStock(match.variant.sku)) {
      return { ok: false, message: `الكمية المطلوبة أعلى من المتاح لـ ${match.product.title}` };
    }
    const unitPriceMinor = match.variant.priceMinor;
    lines.push({
      sku: match.variant.sku,
      title: match.product.title,
      sizeMl: match.variant.sizeMl,
      qty: item.qty,
      unitPriceMinor,
      lineTotalMinor: unitPriceMinor * item.qty,
    });
  }
  return { ok: true, lines };
}

export function placeDemoOrder(input: unknown): { ok: true; order: DemoOrder } | { ok: false; message: string } {
  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "تحقق من البيانات" };
  }
  const data = parsed.data;
  if (seenKeys.has(data.idempotencyKey)) {
    return { ok: false, message: "تم إرسال هذا الطلب من قبل" };
  }
  const priced = priceLines(data.items);
  if (!priced.ok) return priced;
  const fee = deliveryFee(data.city);
  if (fee === undefined) return { ok: false, message: "مدينة التوصيل غير مهيأة" };
  const subtotalMinor = priced.lines.reduce((sum, line) => sum + line.lineTotalMinor, 0);
  let discountMinor = 0;
  if (data.discountCode) {
    if (data.discountCode.toUpperCase() !== storeSettings.demoDiscount.code) {
      return { ok: false, message: "رمز الخصم غير صالح" };
    }
    discountMinor = Math.round((subtotalMinor * storeSettings.demoDiscount.percent) / 100);
  }
  const totalMinor = subtotalMinor - discountMinor + fee;
  const reserved = reserveStock(priced.lines.map((line) => ({ sku: line.sku, qty: line.qty })));
  if (!reserved.ok) return { ok: false, message: "الكمية لم تعد متاحة" };
  seenKeys.add(data.idempotencyKey);
  const id = crypto.randomUUID();
  const token = crypto.randomUUID();
  const order: DemoOrder = {
    id,
    token,
    createdAt: new Date().toISOString(),
    status: "demo_not_fulfilled",
    paymentStatus: "not_captured",
    paymentMethod: "cod",
    customer: {
      name: data.name,
      phone: data.phone,
      city: data.city,
      area: data.area,
      address: data.address,
      notes: data.notes,
    },
    items: priced.lines,
    subtotalMinor,
    discountMinor,
    deliveryMinor: fee,
    totalMinor,
    currency: "ILS",
    notice:
      "طلب تجريبي محفوظ على هذا الخادم مؤقتاً. لم يُحصَّل أي مبلغ ولن يُشحن. الدفع عند الاستلام غير مفعّل كعملية دفع حقيقية.",
  };
  orders.set(id, order);
  return { ok: true, order };
}

export function readDemoOrder(id: string, token: string): DemoOrder | undefined {
  const order = orders.get(id);
  if (!order || order.token !== token) return undefined;
  return order;
}
