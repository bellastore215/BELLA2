/**
 * List prices in the catalog are whole shekels. The 20% offer is applied
 * once, from that list price, in integer agorot (1 shekel = 100 agorot).
 * The unit discount is rounded half-up, then multiplied by quantity, so a
 * line total always equals the unit price shown on the card times quantity.
 * Never pass a sale price back into these helpers.
 */
export const OFFER_PERCENT = 20;

export type PriceQuote = {
  listAgorot: number;
  discountAgorot: number;
  saleAgorot: number;
  eligible: boolean;
};

export function listShekelsToAgorot(shekels: number): number {
  if (!Number.isFinite(shekels) || shekels <= 0) return 0;
  return Math.round(shekels * 100);
}

export function quoteListPrice(shekels: number): PriceQuote {
  const listAgorot = listShekelsToAgorot(shekels);
  const discountAgorot = Math.round((listAgorot * OFFER_PERCENT) / 100);
  const saleAgorot = listAgorot - discountAgorot;
  const eligible = listAgorot > 0 && discountAgorot > 0 && saleAgorot < listAgorot;
  return { listAgorot, discountAgorot, saleAgorot, eligible };
}

export function quoteLine(shekels: number, qty: number): PriceQuote {
  const unit = quoteListPrice(shekels);
  const safeQty = Number.isFinite(qty) ? Math.max(0, Math.floor(qty)) : 0;
  return {
    listAgorot: unit.listAgorot * safeQty,
    discountAgorot: unit.discountAgorot * safeQty,
    saleAgorot: unit.saleAgorot * safeQty,
    eligible: unit.eligible && safeQty > 0,
  };
}

export function formatAgorot(agorot: number): string {
  const negative = agorot < 0;
  const abs = Math.abs(Math.trunc(agorot));
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${negative ? "-" : ""}${whole}.${frac} شيكل`;
}
