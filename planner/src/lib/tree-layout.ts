/**
 * Layout of a standard spirit tree on the game's 3-column grid.
 *
 * Every child sits one row below its parent and one column to the left
 * (`nw`), the same (`n`) or right (`ne`). The dataset's trees never overlap
 * and are at most 3 columns wide, so positions are computed directly from the
 * directions, with no collision handling.
 *
 * Positions are computed from the FULL tree, so collapsing a branch never
 * shifts the nodes that stay visible.
 */

import type { Guid, NodeDirection, TreeNodeView } from "@/types/sky";

export const GRID_COLUMNS = 3;

const DIRECTION_OFFSET: Record<NodeDirection, number> = { nw: -1, n: 0, ne: 1 };

export interface PositionedNode {
  node: TreeNodeView;
  /** Column in grid units (may be fractional when the tree is narrower than 3 columns). */
  col: number;
  row: number;
  /** Number of descendants hidden while this node is collapsed. */
  hiddenCount: number;
}

export interface PositionedEdge {
  key: string;
  fromCol: number;
  fromRow: number;
  toCol: number;
  toRow: number;
}

export interface TreeLayout {
  nodes: PositionedNode[];
  edges: PositionedEdge[];
  /** Number of rows needed to show the visible nodes. */
  rows: number;
}

function countDescendants(node: TreeNodeView): number {
  return node.children.reduce(
    (sum, child) => sum + 1 + countDescendants(child),
    0,
  );
}

interface RawPlacement {
  node: TreeNodeView;
  x: number;
  row: number;
  parent: RawPlacement | null;
  /** True when an ancestor is collapsed. */
  hidden: boolean;
}

export function layoutStandardTree(
  root: TreeNodeView,
  collapsed: ReadonlySet<Guid>,
): TreeLayout {
  const placements: RawPlacement[] = [];

  const visit = (
    node: TreeNodeView,
    x: number,
    row: number,
    parent: RawPlacement | null,
    hidden: boolean,
  ): void => {
    const placement: RawPlacement = { node, x, row, parent, hidden };
    placements.push(placement);
    const childrenHidden = hidden || collapsed.has(node.guid);
    for (const child of node.children) {
      const offset = DIRECTION_OFFSET[child.dir ?? "n"];
      visit(child, x + offset, row + 1, placement, childrenHidden);
    }
  };
  visit(root, 0, 0, null, false);

  // Normalise to start at column 0 and centre narrow trees inside the 3 columns.
  const xs = placements.map((p) => p.x);
  const minX = Math.min(...xs);
  const width = Math.max(...xs) - minX + 1;
  const shift = -minX + Math.max(0, (GRID_COLUMNS - width) / 2);

  const visible = placements.filter((p) => !p.hidden);
  const positionOf = new Map<RawPlacement, PositionedNode>();
  const nodes: PositionedNode[] = visible.map((p) => {
    const positioned: PositionedNode = {
      node: p.node,
      col: p.x + shift,
      row: p.row,
      hiddenCount: collapsed.has(p.node.guid) ? countDescendants(p.node) : 0,
    };
    positionOf.set(p, positioned);
    return positioned;
  });

  const edges: PositionedEdge[] = [];
  for (const placement of visible) {
    if (!placement.parent) continue;
    const from = positionOf.get(placement.parent);
    const to = positionOf.get(placement);
    // A collapsed ancestor hides the whole branch, so both ends must exist.
    if (!from || !to) continue;
    edges.push({
      key: `${placement.parent.node.guid}>${placement.node.guid}`,
      fromCol: from.col,
      fromRow: from.row,
      toCol: to.col,
      toRow: to.row,
    });
  }

  const rows = visible.reduce((max, p) => Math.max(max, p.row), 0) + 1;

  return { nodes, edges, rows };
}

/**
 * Tiered trees (season guides, some elders) stack one {@link TierView} below
 * the previous one. Each tier keeps its own grid, and tiers can be collapsed
 * as a whole, so layout is just the concatenation with an offset per tier.
 */
type NodeRow = readonly (TreeNodeView | null)[];
type TierRows = readonly NodeRow[];

export function layoutTieredTree(
  tiers: readonly TierRows[],
  collapsed: ReadonlySet<Guid>,
): TreeLayout {
  const nodes: PositionedNode[] = [];
  let rowOffset = 0;

  for (const rows of tiers) {
    const columns = rows.reduce((max, row) => Math.max(max, row.length), 0);
    for (let r = 0; r < rows.length; r += 1) {
      const row = rows[r];
      for (let c = 0; c < row.length; c += 1) {
        const node = row[c];
        if (!node) continue;
        nodes.push({
          node,
          col: c + Math.max(0, (GRID_COLUMNS - columns) / 2),
          row: rowOffset + r,
          hiddenCount: collapsed.has(node.guid) ? countDescendants(node) : 0,
        });
      }
    }
    rowOffset += rows.length;
  }

  return { nodes, edges: [], rows: rowOffset };
}
