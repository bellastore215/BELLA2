/**
 * Checkout payment boundary.
 * No gateway is configured. This file must not collect a card number,
 * expiry, or CVV, and it must not report a payment as paid.
 *
 * Real card payment needs a server the browser cannot see into.
 * That server, not this page, would read:
 *   PAYMENT_PROVIDER
 *   PAYMENT_SECRET_KEY
 *   PAYMENT_WEBHOOK_SECRET
 * A publishable key may be added later only if the provider's hosted
 * component requires one. Secret keys never belong in this file.
 */

export const paymentConfig = {
  provider: null,
  cardBrands: [],
};

export function cardPaymentReady() {
  return false;
}
