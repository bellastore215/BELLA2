/**
 * Store currency and selling-price math.
 * Authoritative prices are integer minor units (agorot for ILS).
 * The reference price is actual × 1.20, rounded to the currency precision.
 * It is a calculated reference, not a historical or discounted price.
 */

export const STORE_CURRENCY = {
  code: "ILS",
  symbol: "₪",
  minorDigits: 2,
  minorPerMajor: 100,
};

export function referenceMinor(actualMinor) {
  if (!Number.isInteger(actualMinor) || actualMinor < 0) {
    throw new TypeError("Selling price must be a non-negative integer in minor units");
  }
  // actual × 1.20 = actual × 6/5, rounded half up, without binary floating point.
  return Math.floor((actualMinor * 6 + 2) / 5);
}

export function priceQuote(actualMinor) {
  const reference = referenceMinor(actualMinor);
  return {
    actualMinor,
    referenceMinor: reference,
    differenceMinor: reference - actualMinor,
  };
}

export function formatMoney(minor) {
  if (!Number.isInteger(minor)) {
    throw new TypeError("Money amount must be an integer in minor units");
  }
  const negative = minor < 0;
  const abs = Math.abs(minor);
  const whole = Math.floor(abs / STORE_CURRENCY.minorPerMajor);
  const fraction = String(abs % STORE_CURRENCY.minorPerMajor).padStart(STORE_CURRENCY.minorDigits, "0");
  return `${negative ? "-" : ""}${STORE_CURRENCY.symbol}${whole}.${fraction}`;
}

/**
 * Display an existing major-unit amount (shekels) with ₪.
 * The number is not scaled, rounded, or padded.
 */
export function formatPrice(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new TypeError("Price must be a finite number");
  }
  const negative = amount < 0;
  const abs = Math.abs(amount);
  const numeric = Number.isInteger(abs) ? String(abs) : String(abs);
  return `${negative ? "-" : ""}${STORE_CURRENCY.symbol}${numeric}`;
}

/**
 * Old reference price: selling price × 1.20, rounded half up to agorot.
 * Catalog amounts are whole shekels.
 */
export function formatReferencePrice(sellingPrice) {
  if (!Number.isInteger(sellingPrice) || sellingPrice < 0) {
    throw new TypeError("Selling price must be a non-negative integer");
  }
  const minor = referenceMinor(sellingPrice * STORE_CURRENCY.minorPerMajor);
  const whole = Math.floor(minor / STORE_CURRENCY.minorPerMajor);
  const fraction = minor % STORE_CURRENCY.minorPerMajor;
  const numeric = fraction === 0 ? String(whole) : `${whole}.${String(fraction).padStart(STORE_CURRENCY.minorDigits, "0")}`;
  return `${STORE_CURRENCY.symbol}${numeric}`;
}

export function lineTotalMinor(unitMinor, qty) {
  if (!Number.isInteger(unitMinor) || !Number.isInteger(qty) || qty < 0) {
    throw new TypeError("Invalid line total inputs");
  }
  return unitMinor * qty;
}

/**
 * Reprice a cart from the catalog. Ignores any price sent by the client.
 * Delivery is unknown until a backend provides it, so no final total is invented.
 * This is the function a checkout server must run again before payment.
 */
export function validateCheckout(items, products) {
  const lines = [];
  const blocked = [];

  for (const raw of items) {
    const product = products.find((entry) => entry.id === raw?.productId) || null;
    const size = product?.sizes.find((entry) => entry.ml === Number(raw?.size)) || null;
    const requestedQty = Math.round(Number(raw?.qty));

    if (!product || !size || !Number.isInteger(requestedQty) || requestedQty < 1) {
      blocked.push({
        productId: raw?.productId ?? "",
        size: Number(raw?.size),
        qty: requestedQty,
        reason: "invalid",
      });
      continue;
    }

    const quote = priceQuote(size.priceMinor);
    if (!size.available || size.stock === 0) {
      blocked.push({
        productId: product.id,
        variantId: size.variantId,
        size: size.ml,
        qty: requestedQty,
        reason: "unavailable",
        product,
        sizeInfo: size,
        quote,
      });
      continue;
    }

    let qty = requestedQty;
    let adjusted = false;
    if (Number.isInteger(size.stock) && qty > size.stock) {
      qty = size.stock;
      adjusted = true;
    }

    lines.push({
      productId: product.id,
      variantId: size.variantId,
      size: size.ml,
      qty,
      requestedQty,
      adjusted,
      product,
      sizeInfo: size,
      unitMinor: quote.actualMinor,
      referenceUnitMinor: quote.referenceMinor,
      lineMinor: lineTotalMinor(quote.actualMinor, qty),
    });
  }

  const subtotalMinor = lines.reduce((sum, line) => sum + line.lineMinor, 0);
  return {
    lines,
    blocked,
    subtotalMinor,
    deliveryMinor: null,
    totalMinor: null,
  };
}
