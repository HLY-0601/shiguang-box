/** Pure helpers for walking spirit trees and computing progress. Safe on server and client. */

import { addCost, emptyTotals } from "@/lib/cost";
import type {
  CostTotals,
  Guid,
  SpiritTreeView,
  TreeNodeView,
} from "@/types/sky";

/** Depth-first list of every node of a tree (standard or tiered). */
export function flattenNodes(tree: SpiritTreeView): TreeNodeView[] {
  const result: TreeNodeView[] = [];

  const visit = (node: TreeNodeView): void => {
    result.push(node);
    for (const child of node.children) visit(child);
  };

  if (tree.root) visit(tree.root);
  if (tree.tiers) {
    for (const tier of tree.tiers) {
      for (const row of tier.rows) {
        for (const node of row) if (node) visit(node);
      }
    }
  }
  return result;
}

/** A node counts as unlocked when the item it gives is owned. */
export function isNodeOwned(
  node: TreeNodeView,
  owned: ReadonlySet<Guid>,
): boolean {
  return owned.has(node.itemGuid);
}

export interface TreeProgress {
  totalNodes: number;
  ownedNodes: number;
  /** Cost of the nodes that are not unlocked yet. */
  remaining: CostTotals;
  /** Cost of the nodes that are already unlocked. */
  spent: CostTotals;
  /** Cost of the whole tree. */
  total: CostTotals;
}

export function computeProgress(
  nodes: readonly TreeNodeView[],
  owned: ReadonlySet<Guid>,
): TreeProgress {
  const remaining = emptyTotals();
  const spent = emptyTotals();
  const total = emptyTotals();
  let ownedNodes = 0;

  for (const node of nodes) {
    addCost(total, node.cost);
    if (isNodeOwned(node, owned)) {
      ownedNodes += 1;
      addCost(spent, node.cost);
    } else {
      addCost(remaining, node.cost);
    }
  }

  return { totalNodes: nodes.length, ownedNodes, remaining, spent, total };
}

export function computeTreeProgress(
  tree: SpiritTreeView,
  owned: ReadonlySet<Guid>,
): TreeProgress {
  return computeProgress(flattenNodes(tree), owned);
}
