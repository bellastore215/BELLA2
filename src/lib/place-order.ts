import { FirebaseError } from "firebase/app";
import { getFunctions, httpsCallable } from "firebase/functions";
import { FUNCTIONS_REGION, deliveryErrors, isClientRequestId, type DeliveryInput } from "@/lib/admin/domain";
import { getProduct } from "@/lib/catalog";
import { getFirebaseApp, isFirebaseConfigured } from "@/lib/firebase";

export type PlaceOrderResult =
  | { ok: true; orderId: string }
  | { ok: false; unavailable: true }
  | { ok: false; unavailable: false; message: string };

export function createClientRequestId(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function submitCheckoutOrder(input: {
  fields: DeliveryInput;
  lines: { slug: string; size: number; qty: number }[];
  clientRequestId: string;
}): Promise<PlaceOrderResult> {
  const parsed = deliveryErrors(input.fields);
  if (!parsed.value) return { ok: false, unavailable: false, message: Object.values(parsed.errors)[0] ?? "بيانات التوصيل غير مكتملة." };
  if (!isClientRequestId(input.clientRequestId)) return { ok: false, unavailable: false, message: "تعذّر تجهيز رقم الطلب." };
  if (input.lines.length === 0 || input.lines.some((line) => !getProduct(line.slug))) {
    return { ok: false, unavailable: false, message: "منتج في السلة لم يعد في الكتالوج." };
  }
  if (!isFirebaseConfigured()) return { ok: false, unavailable: true };
  try {
    const callable = httpsCallable(getFunctions(getFirebaseApp(), FUNCTIONS_REGION), "placeOrder");
    const response = await callable({ contact: input.fields, lines: input.lines, clientRequestId: input.clientRequestId });
    const data = response.data as { orderId?: unknown };
    if (!data || typeof data.orderId !== "string") return { ok: false, unavailable: false, message: "لم يُنشأ الطلب. تعذّر قراءة رقمه، والسلة بقيت كما هي." };
    return { ok: true, orderId: data.orderId };
  } catch (error) {
    const code = error instanceof FirebaseError ? error.code : "";
    if (code === "functions/not-found" || code === "functions/unavailable" || code === "functions/deadline-exceeded") {
      return { ok: false, unavailable: true };
    }
    const message = error instanceof FirebaseError ? error.message : "";
    if (!message || message === "internal" || code === "functions/internal") {
      return { ok: false, unavailable: false, message: "لم يُنشأ الطلب. تعذّر حفظه وبقيت السلة كما هي." };
    }
    return { ok: false, unavailable: false, message };
  }
}
