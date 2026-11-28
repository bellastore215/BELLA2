import { formatMinor, referenceMinor } from "@/lib/money";

export function PricePair({ sellingMinor, emphasis = false }: { sellingMinor: number; emphasis?: boolean }) {
  const original = referenceMinor(sellingMinor);
  return (
    <span className="inline-flex flex-wrap items-baseline gap-2">
      <s className="text-sm font-medium text-neutral-500">
        <span className="sr-only">السعر المرجعي </span>
        {formatMinor(original)}
      </s>
      <strong className={emphasis ? "text-2xl font-bold" : "text-base font-bold"}>
        <span className="sr-only">سعر البيع </span>
        {formatMinor(sellingMinor)}
      </strong>
    </span>
  );
}
