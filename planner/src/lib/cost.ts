/**
 * Currency arithmetic. Safe on server and client.
 *
 * Costs are sparse (`{ c: 12, h: 2 }`) while totals are dense (`{ c, ac, sc,
 * ec, h, sh }`), so the two are kept apart on purpose: a node tells you what it
 * costs, a total tells you how much a whole tree costs.
 */

import type { CostTotals, SparseCost } from "@/types/sky";
import { CURRENCY_KEYS } from "@/types/sky";

export function emptyTotals(): CostTotals {
  return { c: 0, ac: 0, sc: 0, ec: 0, h: 0, sh: 0 };
}

/** Adds a sparse cost into a dense total, in place. */
export function addCost(target: CostTotals, cost: SparseCost | undefined): void {
  if (!cost) return;
  for (const key of CURRENCY_KEYS) {
    const amount = cost[key];
    if (amount) target[key] += amount;
  }
}

/** Returns a new total with `cost` added; handy in `reduce`. */
export function plusCost(total: CostTotals, cost: SparseCost | undefined): CostTotals {
  const next = { ...total };
  addCost(next, cost);
  return next;
}

/** True when every currency is zero. */
export function isEmptyCost(cost: CostTotals): boolean {
  return CURRENCY_KEYS.every((key) => cost[key] === 0);
}

/** Adds up any number of sparse costs. */
export function sumCosts(costs: Iterable<SparseCost>): CostTotals {
  const total = emptyTotals();
  for (const cost of costs) addCost(total, cost);
  return total;
}

/** `total` minus `spent`, floored at zero so rounding never goes negative. */
export function subtractCost(total: CostTotals, spent: CostTotals): CostTotals {
  const next = emptyTotals();
  for (const key of CURRENCY_KEYS) next[key] = Math.max(0, total[key] - spent[key]);
  return next;
}
