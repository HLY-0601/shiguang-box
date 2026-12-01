/**
 * View models the app works with after `lib/sky-data.ts` cleaned the raw JSON:
 * GUID references resolved, currencies sparsified, indexes built.
 *
 * Everything here is plain data: no classes, no getters, no browser APIs. That
 * keeps it safe to serialise into Client Component props and to cache per
 * server request.
 */

import type {
  Guid,
  RawItemGroup,
  RawItemType,
  RawSpiritType,
  RawTreeRevisionType,
} from "@/types/sky-raw";

export type { Guid };

/** Every currency a node or item can cost. Order matters: it drives the chips. */
export const CURRENCY_KEYS = ["c", "ac", "sc", "ec", "h", "sh"] as const;

export type CurrencyKey = (typeof CURRENCY_KEYS)[number];

/** A cost with only the non-zero currencies kept. */
export type SparseCost = Partial<Record<CurrencyKey, number>>;

/** A cost where every currency is present, defaulting to 0. */
export type CostTotals = Record<CurrencyKey, number>;

/** Direction of a child relative to its parent on the game's 3-column grid. */
export type NodeDirection = "nw" | "n" | "ne";

export interface TreeNodeView {
  guid: Guid;
  /** The item this node grants. Owning it means the node is unlocked. */
  itemGuid: Guid;
  /** Extra items the node grants on top of `itemGuid`. */
  hiddenItemGuids: Guid[];
  cost: SparseCost;
  /** Direction from the parent; `null` for the root. */
  dir: NodeDirection | null;
  children: TreeNodeView[];
}

export interface TierView {
  guid: Guid;
  /** Rows of nodes; `null` marks a hole in the grid. */
  rows: (TreeNodeView | null)[][];
}

export interface SpiritTreeView {
  guid: Guid;
  /** Tree owner, when the dataset links one. */
  spiritGuid: Guid | null;
  /** Display name, only some trees carry one. */
  name: string | null;
  revisionType: RawTreeRevisionType | null;
  permanent: boolean;
  /** Root of a standard tree, `null` for tiered trees. */
  root: TreeNodeView | null;
  /** Tiers of a tiered tree, `null` for standard ones. */
  tiers: TierView[] | null;
}

export type VisitKind = "traveling" | "special";

/** One visit of a spirit: a travelling-spirit weekend or a special visit. */
export interface SpiritVisitRef {
  guid: Guid;
  kind: VisitKind;
  /** Inclusive `YYYY-MM-DD` in Sky time. */
  start: string;
  /** Inclusive `YYYY-MM-DD` in Sky time. */
  end: string;
  treeGuid: Guid;
}

/** A visit flattened for the "who is here now / next" timeline. */
export interface RevisitEntry extends SpiritVisitRef {
  spiritGuid: Guid;
  spiritName: string;
  spiritNameZh: string | null;
}

export interface SpiritView {
  guid: Guid;
  name: string;
  nameZh: string | null;
  type: RawSpiritType;
  imageUrl: string | null;
  seasonGuid: Guid | null;
  seasonShortName: string | null;
  seasonNameZh: string | null;
  /** Primary tree first, then revisions. */
  treeGuids: Guid[];
  visits: SpiritVisitRef[];
  /** Most recent visit, or `null` for spirits that never came back. */
  lastVisit: RevisitEntry | null;
  /** Sum of the costs of every node of the primary tree. */
  total: CostTotals;
  nodeCount: number;
}

export interface SeasonView {
  guid: Guid;
  /** 1-based chronological index, used for "season 24" style labels. */
  number: number;
  name: string;
  nameZh: string | null;
  shortName: string;
  iconUrl: string | null;
  year: number;
  /** First day, `YYYY-MM-DD`. */
  start: string;
  /** Last day, `YYYY-MM-DD`, inclusive. */
  end: string;
  spiritGuids: Guid[];
}

export type ItemSourceKind = "tree" | "shop" | "season";

/** Where an item can be obtained, so item pages can link back. */
export interface ItemSourceRef {
  kind: ItemSourceKind;
  /** GUID of the tree / shop / season. */
  guid: Guid;
  /** Human readable hint, e.g. the spirit name. */
  label: string;
}

export interface ItemView {
  guid: Guid;
  name: string;
  nameZh: string | null;
  type: RawItemType;
  icon: string;
  previewUrl: string | null;
  group: RawItemGroup | null;
  /** True for items every player starts with; excluded from progress. */
  autoUnlocked: boolean;
  sources: ItemSourceRef[];
}

export interface WardrobeCategory {
  key: string;
  /** English label; the UI translates through `nameZh`. */
  label: string;
  nameZh: string;
  /** Item types routed into this shelf. */
  types: RawItemType[];
}

/** Shelves of the item catalogue, in display order. */
export const WARDROBE_CATEGORIES: readonly WardrobeCategory[] = [
  { key: "hair", label: "Hair", nameZh: "发型", types: ["Hair"] },
  { key: "outfit", label: "Outfit", nameZh: "服装", types: ["Outfit"] },
  { key: "shoes", label: "Shoes", nameZh: "鞋子", types: ["Shoes"] },
  { key: "cape", label: "Cape", nameZh: "斗篷", types: ["Cape"] },
  { key: "mask", label: "Mask", nameZh: "面具", types: ["Mask"] },
  {
    key: "accessory",
    label: "Accessory",
    nameZh: "饰品",
    types: ["FaceAccessory", "NeckAccessory", "HairAccessory", "HeadAccessory"],
  },
  { key: "prop", label: "Prop", nameZh: "道具", types: ["Prop", "Held"] },
  { key: "furniture", label: "Furniture", nameZh: "家具", types: ["Furniture"] },
  { key: "music", label: "Music", nameZh: "乐器与乐谱", types: ["Music"] },
  {
    key: "expression",
    label: "Expression",
    nameZh: "动作",
    types: ["Emote", "Stance", "Call"],
  },
  { key: "spell", label: "Spell", nameZh: "魔法", types: ["Spell"] },
  {
    key: "other",
    label: "Other",
    nameZh: "其他",
    types: ["Special", "WingBuff", "Currency", "Quest", "Misc"],
  },
];

/** The whole dataset, indexed and ready to read. */
export interface SkyDataset {
  /** Version of the bundled data, copied into progress saves. */
  dataVersion: string;
  seasons: SeasonView[];
  seasonsByGuid: ReadonlyMap<Guid, SeasonView>;
  spirits: SpiritView[];
  spiritsByGuid: ReadonlyMap<Guid, SpiritView>;
  treesByGuid: ReadonlyMap<Guid, SpiritTreeView>;
  itemsByGuid: ReadonlyMap<Guid, ItemView>;
  /** Every visit (travelling spirits + special visits), sorted by start date. */
  revisits: RevisitEntry[];
  events: EventView[];
  eventsByGuid: ReadonlyMap<Guid, EventView>;
  /** Every run of every event, newest first. */
  eventInstances: EventInstanceView[];
  shopsByGuid: ReadonlyMap<Guid, ShopView>;
  /** Items owned from the start; never part of progress. */
  autoUnlocked: Guid[];
}


/** A shop: an event store, a permanent counter, or a spirit's own stall. */
export interface ShopView {
  guid: Guid;
  type: string;
  name: string | null;
  permanent: boolean;
  spiritGuid: Guid | null;
  /** GUID into the item lists, for shops that sell for currency. */
  itemListGuid: Guid | null;
}

export interface EventInstanceView {
  guid: Guid;
  eventGuid: Guid;
  eventName: string;
  eventNameZh: string | null;
  /** First day, `YYYY-MM-DD`. */
  start: string;
  /** Last day, `YYYY-MM-DD`, inclusive. */
  end: string;
  shopGuids: Guid[];
  /** Spirits present during this run of the event. */
  spiritGuids: Guid[];
  /** Trees those spirits sit behind. */
  treeGuids: Guid[];
}

export interface EventView {
  guid: Guid;
  name: string;
  nameZh: string | null;
  shortName: string | null;
  imageUrl: string | null;
  recurring: boolean;
  instanceGuids: Guid[];
}

/** Shape of the progress file in localStorage / exported JSON. */
export interface ProgressSave {
  version: 1;
  /** Data version the save was written against. */
  dataVersion: string;
  /** ISO timestamp of the last edit, `""` for a fresh save. */
  updatedAt: string;
  ownedItems: Guid[];
}
