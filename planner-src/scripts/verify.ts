/**
 * Smoke test for the data layer. Run with:
 *   npm run verify
 *
 * It builds the dataset from `data/sky`, prints what came out, and exercises
 * the pure helpers (progress round-trip, layout, Sky-time maths). No test
 * framework needed: any thrown error fails the run.
 */

import assert from "node:assert/strict";

import { getSkyData } from "@/lib/sky-data";
import {
  getSpiritDetailData,
  getSpiritGuidsWithTrees,
  getSpiritsPageData,
  getSearchIndex,
} from "@/lib/sky-selectors";
import { computeProgress, flattenNodes } from "@/lib/tree";
import { layoutStandardTree, layoutTieredTree } from "@/lib/tree-layout";
import { emptyProgress, parseProgress, serializeProgress, withItemsOwned } from "@/lib/progress";
import { addDays, nextTravelingStart, skyToday, travelingSpiritEnd } from "@/lib/sky-date";
import { DATA_VERSION } from "@/lib/data-version";
import { CURRENCY_KEYS } from "@/types/sky";

const data = getSkyData();

const nodeCount = [...data.treesByGuid.values()].reduce(
  (sum, tree) => sum + flattenNodes(tree).length,
  0,
);
const tiered = [...data.treesByGuid.values()].filter((tree) => tree.tiers);
const rootless = [...data.treesByGuid.values()].filter(
  (tree) => !tree.root && !tree.tiers,
);
const orphanTrees = [...data.treesByGuid.values()].filter((tree) => !tree.spiritGuid);

console.log("=== dataset");
console.log("dataVersion      ", data.dataVersion);
console.log("seasons          ", data.seasons.length);
console.log("spirits          ", data.spirits.length, `(with trees ${getSpiritGuidsWithTrees().length})`);
console.log("trees            ", data.treesByGuid.size, `(tiered ${tiered.length})`);
console.log("tree nodes       ", nodeCount);
console.log("items            ", data.itemsByGuid.size, `(auto-unlocked ${data.autoUnlocked.length})`);
console.log("revisits         ", data.revisits.length);
console.log("rootless trees   ", rootless.length);
console.log("trees w/o spirit ", orphanTrees.length, "(event shop trees, no spirit)");

assert.ok(data.seasons.length > 30, "seasons should be indexed");
assert.ok(data.treesByGuid.size > 600, "trees should be indexed");
assert.ok(nodeCount > 6000, "nodes should be reachable from trees");
assert.equal(rootless.length, 0, "every tree must have a root or tiers");
// The remainder belong to event instances, which this dataset build does not load.
assert.ok(orphanTrees.length < 120, "most trees should resolve to a spirit");

// --- one concrete tree, end to end -----------------------------------
const spirit = data.spirits.find(
  (entry) => entry.treeGuids.length > 0 && entry.nodeCount > 0 && entry.total.c > 0,
);
assert.ok(spirit, "need one spirit with a paid tree");
const tree = data.treesByGuid.get(spirit.treeGuids[0]);
assert.ok(tree, "spirit main tree must exist");

const nodesOfTree = flattenNodes(tree);
const emptyOwned = new Set<string>();
const progressAll = computeProgress(nodesOfTree, emptyOwned);
const paidNode = nodesOfTree.find((node) => Object.keys(node.cost).length > 0);
assert.ok(paidNode, "tree should contain at least one priced node");
const ownedFirst = computeProgress(nodesOfTree, new Set([paidNode.itemGuid]));

console.log("\n=== tree sample");
console.log("spirit           ", spirit.name, spirit.nameZh ?? "");
console.log("nodes            ", progressAll.totalNodes);
console.log("total cost       ", formatCost(progressAll.total));
console.log("remaining (none) ", formatCost(progressAll.remaining));
console.log("after owning one ", formatCost(ownedFirst.remaining), `(1 node, ${formatCost(paidNode.cost)})`);

assert.deepEqual(progressAll.remaining, progressAll.total);
assert.equal(progressAll.ownedNodes, 0);
assert.equal(ownedFirst.ownedNodes, 1);
assert.ok(ownedFirst.remaining.c + ownedFirst.spent.c === progressAll.total.c);

// --- layout ----------------------------------------------------------
if (tree.root) {
  const layout = layoutStandardTree(tree.root, new Set());
  console.log("\n=== layout (standard)");
  console.log("nodes            ", layout.nodes.length);
  console.log("edges            ", layout.edges.length);
  console.log("rows             ", layout.rows);
  assert.equal(layout.nodes.length, progressAll.totalNodes);
  assert.equal(layout.rows, Math.max(...layout.nodes.map((node) => node.row)) + 1);
} else if (tree.tiers) {
  const layout = layoutTieredTree(
    tree.tiers.map((tier) => tier.rows),
    new Set(),
  );
  console.log("\n=== layout (tiered)");
  console.log("nodes            ", layout.nodes.length);
  console.log("rows             ", layout.rows);
  assert.ok(layout.nodes.length > 0);
}

// --- Sky time --------------------------------------------------------
const today = skyToday();
// Special visits run on their own schedule; the 14-day cycle is travelling only.
const lastVisit = [...data.revisits].reverse().find((visit) => visit.kind === "traveling");
assert.ok(lastVisit, "dataset should contain travelling-spirit visits");
const nextStart = nextTravelingStart(lastVisit.start, today);

console.log("\n=== sky time");
console.log("today (PT)       ", today);
console.log("last visit       ", lastVisit.start, "->", lastVisit.end, lastVisit.spiritName);
console.log("next visit guess ", nextStart, "->", travelingSpiritEnd(nextStart));

assert.match(today, /^\d{4}-\d{2}-\d{2}$/);
assert.ok(nextStart >= today, "next visit must not be in the past");
assert.equal(travelingSpiritEnd(nextStart), addDays(nextStart, 3));

// --- progress file ---------------------------------------------------
const empty = emptyProgress(DATA_VERSION);
const grown = withItemsOwned(empty, [nodesOfTree[0].itemGuid], true, DATA_VERSION);
const restored = parseProgress(serializeProgress(grown));

console.log("\n=== progress file");
console.log("owned after edit ", grown.ownedItems.length);
assert.ok(restored.ok, "round-trip must parse");
assert.deepEqual(restored.save.ownedItems, grown.ownedItems);
assert.equal(parseProgress("{}").ok, false);
assert.equal(parseProgress('{"version":1,"ownedItems":["bad"]}').ok, false);
assert.equal(parseProgress('{"version":2,"ownedItems":[]}').ok, false);
console.log("rejects bad input", "ok");

// --- selectors -------------------------------------------------------
const page = getSpiritsPageData();
const detail = getSpiritDetailData(spirit.guid);
const search = getSearchIndex();

console.log("\n=== selectors");
console.log("catalogue spines ", page.spirits.length);
console.log("season options   ", page.seasons.length);
console.log("recent revisit   ", Object.keys(page.recentRevisitNodes).length);
console.log("detail items     ", detail?.items.length ?? 0);
console.log("search entries   ", search.entries.length);

assert.ok(page.spirits.every((entry) => entry.itemGuids.length >= 0));
assert.ok(detail && detail.trees.length > 0);
assert.equal(getSpiritDetailData("nope-nope-nope"), null);

console.log("\nOK — data layer built and verified.");

function formatCost(cost: Record<string, number>): string {
  const parts = CURRENCY_KEYS.filter((key) => cost[key]).map(
    (key) => `${key}=${cost[key]}`,
  );
  return parts.length ? parts.join(" ") : "0";
}
