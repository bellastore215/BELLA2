/** Merchant-configurable demo settings. Fees are fixtures until confirmed. */
export const storeSettings = {
  name: "سديل",
  currency: "SAR" as const,
  currencyConfirmed: false,
  paymentMethods: ["cod"] as const,
  deliveryZones: [
    { id: "riyadh", city: "الرياض", feeMinor: 2000 },
    { id: "jeddah", city: "جدة", feeMinor: 2500 },
    { id: "dammam", city: "الدمام", feeMinor: 2500 },
  ],
  /** Demo discount validated only on the server. Not a live promotion. */
  demoDiscount: {
    code: "SADEEL10",
    percent: 10,
    label: "رمز تجريبي — ليس عرضاً تجارياً سارياً",
  },
};

export type PaymentMethod = (typeof storeSettings.paymentMethods)[number];

export function deliveryFee(city: string): number | undefined {
  return storeSettings.deliveryZones.find((zone) => zone.city === city)?.feeMinor;
}
