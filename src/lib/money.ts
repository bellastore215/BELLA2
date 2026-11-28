/** Demo currency until the merchant confirms. Amounts are integer halalas. */
export const CURRENCY = "SAR" as const;
export const CURRENCY_LABEL = "ر.س";
export const CURRENCY_IS_CONFIRMED = false;

const formatter = new Intl.NumberFormat("ar", {
  numberingSystem: "latn",
  style: "currency",
  currency: CURRENCY,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function assertMinor(amount: number): number {
  if (!Number.isInteger(amount) || amount < 0) {
    throw new Error("المبلغ يجب أن يكون وحدات صحيحة غير سالبة");
  }
  return amount;
}

/** Display-only reference price: 20% above the selling price, rounded to one halala. */
export function referenceMinor(sellingMinor: number): number {
  return Math.round(assertMinor(sellingMinor) * 1.2);
}

export function formatMinor(amount: number): string {
  return formatter.format(assertMinor(amount) / 100);
}
