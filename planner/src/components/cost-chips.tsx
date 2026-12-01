import type { CostTotals, CurrencyKey } from "@/types/sky";
import { CURRENCY_KEYS } from "@/types/sky";

/** Short Chinese names for the six currencies. */
export const CURRENCY_LABELS: Record<CurrencyKey, string> = {
  c: "蜡烛",
  ac: "升华",
  sc: "季蜡",
  ec: "活动",
  h: "爱心",
  sh: "季心",
};

/** Renders the non-zero currencies of a cost as `12蜡烛 · 2爱心`. */
export function CostChips({
  cost,
  empty = "免费",
}: {
  cost: CostTotals | Record<string, number | undefined>;
  empty?: string;
}) {
  const parts = CURRENCY_KEYS.filter((key) => {
    const value = (cost as Record<string, number | undefined>)[key];
    return typeof value === "number" && value > 0;
  });

  if (parts.length === 0) return <span className="cost">{empty}</span>;

  return (
    <span className="cost-strip">
      {parts.map((key) => (
        <span className="cost" key={key}>
          <b>{(cost as Record<string, number>)[key]}</b>
          {CURRENCY_LABELS[key]}
        </span>
      ))}
    </span>
  );
}
