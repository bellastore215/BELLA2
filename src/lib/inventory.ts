import { products } from "@/lib/catalog";

const stock = new Map<string, number>();

function seed() {
  if (stock.size > 0) return;
  for (const product of products) {
    for (const variant of product.variants) {
      stock.set(variant.sku, variant.stock);
    }
  }
}

export function availableStock(sku: string): number {
  seed();
  return stock.get(sku) ?? 0;
}

/** Process-local reservation for the demo server. Resets when the server restarts. */
export function reserveStock(lines: { sku: string; qty: number }[]): { ok: true } | { ok: false; sku: string } {
  seed();
  for (const line of lines) {
    if ((stock.get(line.sku) ?? 0) < line.qty) return { ok: false, sku: line.sku };
  }
  for (const line of lines) {
    stock.set(line.sku, (stock.get(line.sku) ?? 0) - line.qty);
  }
  return { ok: true };
}
