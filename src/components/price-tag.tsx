import { formatAgorot, quoteListPrice } from "@/lib/money";

export function PriceTag({
  shekels,
  wasLabel,
  prominent = false,
}: {
  shekels: number;
  wasLabel: string;
  prominent?: boolean;
}) {
  const quote = quoteListPrice(shekels);
  return (
    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
      {quote.eligible ? (
        <s className="text-sale text-sm font-normal line-through decoration-sale decoration-2">
          <span className="sr-only">{wasLabel} </span>
          <span dir="ltr">{formatAgorot(quote.listAgorot)}</span>
        </s>
      ) : null}
      <span dir="ltr" className={prominent ? "text-3xl font-bold tabular-nums" : "text-lg font-bold tabular-nums"}>
        {formatAgorot(quote.saleAgorot)}
      </span>
    </p>
  );
}

export function OffBadge({ shekels, label }: { shekels: number; label: string }) {
  const quote = quoteListPrice(shekels);
  if (!quote.eligible) return null;
  return (
    <span dir="ltr" className="absolute top-3 end-3 rounded-sm bg-rose px-2 py-1 text-[11px] tracking-wide text-white">
      {label}
    </span>
  );
}
