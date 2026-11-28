export type CartLine = {
  slug: string;
  sku: string;
  sizeMl: 20 | 30 | 40;
  qty: number;
};

export type StockLookup = (sku: string) => number;

export function upsertLine(
  lines: CartLine[],
  next: CartLine,
  stockOf: StockLookup,
): { lines: CartLine[]; error?: string } {
  if (!Number.isInteger(next.qty) || next.qty < 1) {
    return { lines, error: "الكمية غير صالحة" };
  }
  const stock = stockOf(next.sku);
  if (stock <= 0) return { lines, error: "المقاس غير متوفر" };
  const existing = lines.find((line) => line.sku === next.sku);
  const merged = (existing?.qty ?? 0) + next.qty;
  if (merged > stock) {
    return { lines, error: `المتوفر ${stock} فقط` };
  }
  if (!existing) return { lines: [...lines, { ...next }] };
  return {
    lines: lines.map((line) => (line.sku === next.sku ? { ...line, qty: merged } : line)),
  };
}

export function setLineQty(
  lines: CartLine[],
  sku: string,
  qty: number,
  stockOf: StockLookup,
): { lines: CartLine[]; error?: string; needsConfirm?: boolean } {
  const current = lines.find((line) => line.sku === sku);
  if (!current) return { lines };
  if (qty <= 0) return { lines, needsConfirm: true };
  if (!Number.isInteger(qty)) return { lines, error: "الكمية غير صالحة" };
  const stock = stockOf(sku);
  if (qty > stock) return { lines, error: `المتوفر ${stock} فقط` };
  return { lines: lines.map((line) => (line.sku === sku ? { ...line, qty } : line)) };
}

export function removeLine(lines: CartLine[], sku: string): CartLine[] {
  return lines.filter((line) => line.sku !== sku);
}

export function lineCount(lines: CartLine[]): number {
  return lines.reduce((sum, line) => sum + line.qty, 0);
}
