"use server";

import { placeDemoOrder } from "@/lib/orders";

export async function submitCheckout(input: unknown) {
  const result = placeDemoOrder(input);
  if (!result.ok) return { ok: false as const, message: result.message };
  return {
    ok: true as const,
    id: result.order.id,
    token: result.order.token,
    totalMinor: result.order.totalMinor,
  };
}
