/**
 * Data transfer objects: what server selectors hand to Client Components.
 *
 * These are deliberately small and JSON-safe. Progress nodes are sent as
 * `{ i, cost }` pairs instead of full `TreeNodeView`s because the client
 * already has the layout and only needs the item GUID + price to tick things
 * off.
 */

import type {
  CostTotals,
  Guid,
  RevisitEntry,
  SparseCost,
  SpiritTreeView,
  SpiritView,
} from "@/types/sky";
import type {
  RawItemGroup,
  RawItemType,
  RawSpiritType,
  RawTreeRevisionType,
} from "@/types/sky-raw";

export type { Guid };

/** One tickable node: item GUID plus its price. */
export interface ProgressNode {
  /** Item GUID that must be owned for this node to count. */
  i: Guid;
  cost: SparseCost;
  /** Extra items granted by the same node. */
  h?: Guid[];
}

export interface DetailItem {
  guid: Guid;
  name: string;
  nameZh: string | null;
  icon: string;
  type: RawItemType;
  group: RawItemGroup | null;
}

export interface SeasonOption {
  guid: Guid;
  number: number;
  shortName: string;
  nameZh: string | null;
}

export interface SpiritListItem {
  guid: Guid;
  name: string;
  nameZh: string | null;
  type: RawSpiritType;
  imageUrl: string | null;
  seasonGuid: Guid | null;
  seasonShortName: string | null;
  seasonNameZh: string | null;
  seasonNumber: number | null;
  /** Total cost of the spirit's main tree. */
  total: CostTotals;
  /** Item GUIDs of the main tree, used for the catalogue progress ring. */
  itemGuids: Guid[];
  visitCount: number;
  lastVisit: RevisitEntry | null;
}

export interface SpiritTreeOption {
  guid: Guid;
  name: string | null;
  revisionType: RawTreeRevisionType | null;
  nodeCount: number;
}

export interface SpiritDetailData {
  spirit: SpiritView;
  trees: SpiritTreeOption[];
  /** Full tree structures, so the client can lay them out and tick nodes. */
  treeViews: SpiritTreeView[];
  /** Items granted by the main tree, for the "what do I get" grid. */
  items: DetailItem[];
  /** Every item referenced by any node of any tree, keyed by GUID. */
  nodesItems: Record<Guid, DetailItem>;
  visits: RevisitEntry[];
}

export interface SearchEntry {
  guid: Guid;
  /** Lowercased haystack: name, zh name and type label. */
  text: string;
  kind: "spirit" | "item" | "season";
}

export interface SearchIndex {
  entries: SearchEntry[];
}

export interface SpiritsPageData {
  spirits: SpiritListItem[];
  seasons: SeasonOption[];
  revisits: RevisitEntry[];
  /** Node lists for the most recent revisits, keyed by visit GUID. */
  recentRevisitNodes: Record<Guid, ProgressNode[]>;
  autoUnlocked: Guid[];
}

/** One shop row inside an event instance. */
export interface EventShopItem {
  guid: Guid;
  name: string;
  type: string;
  permanent: boolean;
}

/** One run of an event, ready to render. */
export interface EventInstanceItem {
  guid: Guid;
  eventGuid: Guid;
  eventName: string;
  eventNameZh: string | null;
  start: string;
  end: string;
  /** True when today (Sky time) falls inside `[start, end]`. */
  live: boolean;
  /** Days from today until `end`; 0 when today is the last day. */
  daysLeft: number;
  shops: EventShopItem[];
  spiritCount: number;
  treeCount: number;
}

export interface EventListItem {
  guid: Guid;
  name: string;
  nameZh: string | null;
  imageUrl: string | null;
  recurring: boolean;
  /** Newest first. */
  instances: EventInstanceItem[];
  /** Shop names across every run, deduped. */
  shopNames: string[];
}

export interface EventsPageData {
  events: EventListItem[];
  /** Instances running right now, longest-running first. */
  live: EventInstanceItem[];
  /** Most recent finished instances, newest first. */
  upcoming: EventInstanceItem[];
  totalInstances: number;
  totalShops: number;
}
