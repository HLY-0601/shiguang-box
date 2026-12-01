/**
 * Types of the raw JSON files shipped in `data/sky` (skygame-data@1.5.3).
 *
 * These mirror the files one to one: every GUID reference is still a bare
 * string here, nothing is resolved and nothing is cleaned. `lib/sky-data.ts`
 * turns them into the view models in `types/sky.ts`.
 */

export type Guid = string;

/** A node's cost, as stored flat on the node itself. Every key is optional. */
export interface RawCost {
  /** White candles. */
  c?: number;
  /** Ascended candles. */
  ac?: number;
  /** Season candles. */
  sc?: number;
  /** Event currency. */
  ec?: number;
  /** Hearts. */
  h?: number;
  /** Season hearts. */
  sh?: number;
}

export interface RawNode extends RawCost {
  guid: Guid;
  item: Guid;
  /** Child to the north-west (one column left, one row down). */
  nw?: Guid | null;
  /** Child straight down. */
  n?: Guid | null;
  /** Child to the north-east (one column right, one row down). */
  ne?: Guid | null;
  /** Items the node grants in addition to (or instead of) its main item. */
  hiddenItems?: Guid[];
}

export interface RawSpiritTree {
  guid: Guid;
  /** Root node, absent for tiered trees. */
  node?: Guid | null;
  /** Optional display name, only present on a handful of trees. */
  name?: string;
  /** True for trees that are not bound to a single spirit. */
  permanent?: boolean;
  revisionType?: RawTreeRevisionType;
  /** First tier, present for tiered trees. */
  tier?: Guid | null;
}

export type RawTreeRevisionType =
  | "DuringSeason"
  | "AfterSeason"
  | "Limited"
  | "Patch";

export interface RawSpiritTreeTier {
  guid: Guid;
  /** Next tier in the chain, absent on the last one. */
  next?: Guid | null;
  /** Rows of node GUIDs; `null` marks a hole in the grid. */
  rows: (Guid | null)[][];
}

export type RawSpiritType =
  | "Regular"
  | "Elder"
  | "Guide"
  | "Season"
  | "Event"
  | "Special";

export interface RawSpirit {
  guid: Guid;
  type: RawSpiritType;
  name: string;
  imageUrl?: string;
  /** Primary tree. */
  tree?: Guid | null;
  /** Alternative trees (season/event revisions). */
  treeRevisions?: Guid[];
  _wiki?: { href?: string };
}

export interface RawSeason {
  guid: Guid;
  name: string;
  shortName: string;
  iconUrl?: string;
  year: number;
  /** First day, `YYYY-MM-DD`. */
  date: string;
  /** Last day, `YYYY-MM-DD` (inclusive). */
  endDate: string;
  /** Spirit GUIDs that belong to the season. */
  spirits: Guid[];
  _wiki?: { href?: string };
}

export interface RawTravelingSpirit {
  guid: Guid;
  /** Visit start, `YYYY-MM-DD`. */
  date: string;
  /** Visit end when the dataset knows it. */
  endDate?: string;
  spirit: Guid;
  tree: Guid;
}

export interface RawSpecialVisitSpirit {
  guid: Guid;
  spirit: Guid;
  tree: Guid;
}

export interface RawSpecialVisit {
  guid: Guid;
  name: string;
  date: string;
  endDate: string;
  area?: Guid;
  spirits: Guid[];
  _wiki?: { href?: string };
  _calendar?: { href?: string };
}

export type RawItemType =
  | "Special"
  | "WingBuff"
  | "Hair"
  | "Outfit"
  | "Shoes"
  | "FaceAccessory"
  | "NeckAccessory"
  | "HairAccessory"
  | "HeadAccessory"
  | "Mask"
  | "Cape"
  | "Prop"
  | "Music"
  | "Emote"
  | "Stance"
  | "Call"
  | "Held"
  | "Furniture"
  | "Spell"
  | "Quest"
  | "Currency"
  | "Misc";

export type RawItemGroup = "Elder" | "SeasonPass" | "Ultimate" | "Limited";

export interface RawItem {
  id: number;
  guid: Guid;
  type: RawItemType;
  name: string;
  icon: string;
  previewUrl?: string;
  /** Items every player owns from the start; never part of progress. */
  autoUnlocked?: boolean;
  order?: number;
  dye?: unknown;
  level?: number;
  sheet?: string;
  subtype?: string;
  group?: RawItemGroup;
  quantity?: number;
  _wiki?: { href?: string };
}

export interface RawItemListEntry {
  guid: Guid;
  item: Guid;
  /** Event currency price, when the list is a shop. */
  ec?: number;
}

export interface RawItemList {
  guid: Guid;
  items: RawItemListEntry[];
}

export interface RawArea {
  guid: Guid;
  name: string;
  imageUrl?: string;
  mapData?: unknown;
  mapShrines?: Guid[];
  connections?: { area: Guid }[];
}

export interface RawRealm {
  guid: Guid;
  name: string;
  shortName: string;
  imageUrl: string;
  areas: Guid[];
  mapData?: unknown;
  _wiki?: { href?: string };
}

/** Every dataset file is wrapped in `{ items: [] }`. */
export interface DatasetFile<T> {
  items: T[];
}

export interface RawEvent {
  guid: Guid;
  name: string;
  shortName?: string;
  imageUrl?: string;
  recurring?: boolean;
  /** GUIDs of the event's instances. */
  instances: Guid[];
  _wiki?: { href?: string };
}

export interface RawEventInstance {
  guid: Guid;
  /** Only some instances repeat the event name. */
  name?: string;
  /** First day, `YYYY-MM-DD`. */
  date: string;
  /** Last day, `YYYY-MM-DD`, inclusive. */
  endDate: string;
  shops?: Guid[];
  /** GUIDs into `event-instance-spirits`, not into `spirits`. */
  spirits?: Guid[];
  _calendar?: { href?: string };
}

export interface RawEventInstanceSpirit {
  guid: Guid;
  spirit: Guid;
  tree: Guid;
  name?: string;
}

export interface RawShop {
  guid: Guid;
  type: string;
  name?: string;
  permanent?: boolean;
  /** Spirit running the shop, when there is one. */
  spirit?: Guid | null;
  /** GUID into `item-lists`, for shops that sell items for currency. */
  itemList?: Guid | null;
  iaps?: Guid[];
}
