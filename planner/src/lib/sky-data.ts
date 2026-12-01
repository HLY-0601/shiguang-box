/**
 * SkyGame-Data preprocessing: loads the raw JSON from `data/sky`, cleans it,
 * resolves GUID references and builds the indexed view models in
 * `types/sky.ts`.
 *
 * Server-only on purpose: the raw dataset is ~1.7 MB and must never end up in a
 * client bundle. Server Components call `getSkyData()` (or the slim selectors
 * in `lib/sky-selectors.ts`) at build time and pass only the data a page needs
 * to Client Components.
 */

import "server-only";

import areasJson from "@data/sky/areas.json";
import eventInstanceSpiritsJson from "@data/sky/event-instance-spirits.json";
import eventInstancesJson from "@data/sky/event-instances.json";
import eventsJson from "@data/sky/events.json";
import itemListsJson from "@data/sky/item-lists.json";
import itemsJson from "@data/sky/items.json";
import nodesJson from "@data/sky/nodes.json";
import realmsJson from "@data/sky/realms.json";
import seasonsJson from "@data/sky/seasons.json";
import specialVisitSpiritsJson from "@data/sky/special-visit-spirits.json";
import specialVisitsJson from "@data/sky/special-visits.json";
import spiritTreeTiersJson from "@data/sky/spirit-tree-tiers.json";
import spiritTreesJson from "@data/sky/spirit-trees.json";
import shopsJson from "@data/sky/shops.json";
import spiritsJson from "@data/sky/spirits.json";
import travelingSpiritsJson from "@data/sky/traveling-spirits.json";
import zhNamesJson from "@data/i18n/zh-names.json";

import { addCost, emptyTotals } from "@/lib/cost";
import { DATA_VERSION } from "@/lib/data-version";
import { travelingSpiritEnd } from "@/lib/sky-date";
import { flattenNodes } from "@/lib/tree";
import type {
  CostTotals,
  EventInstanceView,
  EventView,
  Guid,
  ItemSourceRef,
  ItemView,
  NodeDirection,
  RevisitEntry,
  SeasonView,
  ShopView,
  SkyDataset,
  SparseCost,
  SpiritTreeView,
  SpiritView,
  SpiritVisitRef,
  TierView,
  TreeNodeView,
} from "@/types/sky";
import { CURRENCY_KEYS } from "@/types/sky";
import type {
  RawArea,
  RawCost,
  RawEvent,
  RawEventInstance,
  RawEventInstanceSpirit,
  RawItem,
  RawItemList,
  RawNode,
  RawRealm,
  RawSeason,
  RawShop,
  RawSpecialVisit,
  RawSpecialVisitSpirit,
  RawSpirit,
  RawSpiritTree,
  RawSpiritTreeTier,
  RawTravelingSpirit,
} from "@/types/sky-raw";

// ---------------------------------------------------------------- Loading

function itemsOf<T>(json: unknown, file: string): T[] {
  if (
    typeof json === "object" &&
    json !== null &&
    "items" in json &&
    Array.isArray((json as { items: unknown }).items)
  ) {
    return (json as { items: T[] }).items;
  }
  throw new Error(`Invalid dataset file: ${file} (expected { items: [] })`);
}

interface ZhNames {
  seasons: Record<string, string>;
  spirits: Record<string, string>;
  items: Record<string, string>;
  events: Record<string, string>;
}

function readZhNames(json: unknown): ZhNames {
  const obj = (typeof json === "object" && json !== null ? json : {}) as Partial<
    Record<keyof ZhNames, Record<string, string>>
  >;
  return {
    seasons: obj.seasons ?? {},
    spirits: obj.spirits ?? {},
    items: obj.items ?? {},
    events: obj.events ?? {},
  };
}

// --------------------------------------------------------------- Cleaning

/** Keeps only currencies > 0 so payloads stay small. */
function sparseCost(raw: RawCost): SparseCost {
  const cost: SparseCost = {};
  for (const key of CURRENCY_KEYS) {
    const amount = raw[key];
    if (typeof amount === "number" && amount > 0) cost[key] = amount;
  }
  return cost;
}

function uniqueGuids(guids: readonly (Guid | null | undefined)[]): Guid[] {
  const seen = new Set<Guid>();
  const result: Guid[] = [];
  for (const guid of guids) {
    if (!guid || seen.has(guid)) continue;
    seen.add(guid);
    result.push(guid);
  }
  return result;
}

/**
 * Fandom blocks hot-linking (`static.wikia.nocookie.net` answers 503 to a bare
 * request), so spirit art is routed through the same image proxy the rest of
 * the Sky community uses.
 */
function proxied(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.includes("static.wikia.nocookie.net")) {
    return `https://images.weserv.nl/?url=${url.replace(/^https?:\/\//, "")}`;
  }
  return url;
}

// ----------------------------------------------------------------- Build

interface RawIndex {
  nodes: Map<Guid, RawNode>;
  trees: Map<Guid, RawSpiritTree>;
  tiers: Map<Guid, RawSpiritTreeTier>;
  spirits: Map<Guid, RawSpirit>;
  items: Map<Guid, RawItem>;
  /** Tree GUID -> owning spirit, resolved from `spirit.tree` and revisions. */
  spiritByTree: Map<Guid, RawSpirit>;
  /** Spirit GUID -> season, resolved from `season.spirits`. */
  seasonBySpirit: Map<Guid, RawSeason>;
}

function indexRaw(): RawIndex {
  const nodes = itemsOf<RawNode>(nodesJson, "nodes.json");
  const trees = itemsOf<RawSpiritTree>(spiritTreesJson, "spirit-trees.json");
  const tiers = itemsOf<RawSpiritTreeTier>(
    spiritTreeTiersJson,
    "spirit-tree-tiers.json",
  );
  const spirits = itemsOf<RawSpirit>(spiritsJson, "spirits.json");
  const items = itemsOf<RawItem>(itemsJson, "items.json");
  const seasons = itemsOf<RawSeason>(seasonsJson, "seasons.json");
  const traveling = itemsOf<RawTravelingSpirit>(
    travelingSpiritsJson,
    "traveling-spirits.json",
  );

  const spiritByTree = new Map<Guid, RawSpirit>();
  for (const spirit of spirits) {
    if (spirit.tree) spiritByTree.set(spirit.tree, spirit);
    for (const revision of spirit.treeRevisions ?? []) {
      if (!spiritByTree.has(revision)) spiritByTree.set(revision, spirit);
    }
  }
  // A visit's tree is not always listed on the spirit: borrow the link.
  const spiritByGuid = new Map(spirits.map((spirit) => [spirit.guid, spirit]));
  for (const visit of traveling) {
    const spirit = spiritByGuid.get(visit.spirit);
    if (spirit && !spiritByTree.has(visit.tree)) {
      spiritByTree.set(visit.tree, spirit);
    }
  }
  const specialVisitSpirits = itemsOf<RawSpecialVisitSpirit>(
    specialVisitSpiritsJson,
    "special-visit-spirits.json",
  );
  for (const entry of specialVisitSpirits) {
    const spirit = spiritByGuid.get(entry.spirit);
    if (spirit && !spiritByTree.has(entry.tree)) {
      spiritByTree.set(entry.tree, spirit);
    }
  }
  // Event instances also put spirits (and their shop trees) in the world.
  const eventInstanceSpirits = itemsOf<RawEventInstanceSpirit>(
    eventInstanceSpiritsJson,
    "event-instance-spirits.json",
  );
  for (const entry of eventInstanceSpirits) {
    const spirit = spiritByGuid.get(entry.spirit);
    if (spirit && !spiritByTree.has(entry.tree)) {
      spiritByTree.set(entry.tree, spirit);
    }
  }

  const seasonBySpirit = new Map<Guid, RawSeason>();
  for (const season of seasons) {
    for (const spiritGuid of season.spirits) {
      const previous = seasonBySpirit.get(spiritGuid);
      if (!previous || season.date > previous.date) {
        seasonBySpirit.set(spiritGuid, season);
      }
    }
  }

  return {
    nodes: new Map(nodes.map((node) => [node.guid, node])),
    trees: new Map(trees.map((tree) => [tree.guid, tree])),
    tiers: new Map(tiers.map((tier) => [tier.guid, tier])),
    spirits: new Map(spirits.map((spirit) => [spirit.guid, spirit])),
    items: new Map(items.map((item) => [item.guid, item])),
    spiritByTree,
    seasonBySpirit,
  };
}

const MAX_TREE_DEPTH = 64;

/**
 * Builds one node and its children. `seen` is shared across the whole tree so a
 * corrupted dataset can never produce an infinite loop.
 */
function buildTreeNode(
  guid: Guid,
  dir: NodeDirection | null,
  index: RawIndex,
  seen: Set<Guid>,
  depth: number,
): TreeNodeView | null {
  if (!guid || seen.has(guid) || depth > MAX_TREE_DEPTH) return null;
  const raw = index.nodes.get(guid);
  if (!raw) return null;
  seen.add(guid);

  const children: TreeNodeView[] = [];
  const branches: [NodeDirection, Guid | null | undefined][] = [
    ["nw", raw.nw],
    ["n", raw.n],
    ["ne", raw.ne],
  ];
  for (const [branchDir, childGuid] of branches) {
    if (!childGuid) continue;
    const child = buildTreeNode(childGuid, branchDir, index, seen, depth + 1);
    if (child) children.push(child);
  }

  return {
    guid: raw.guid,
    itemGuid: raw.item,
    hiddenItemGuids: uniqueGuids(raw.hiddenItems ?? []),
    cost: sparseCost(raw),
    dir,
    children,
  };
}

/** Follows the `next` chain of a tiered tree, building every tier's grid. */
function buildTiers(startGuid: Guid, index: RawIndex): TierView[] {
  const tiers: TierView[] = [];
  const seenTiers = new Set<Guid>();
  let currentGuid: Guid | null | undefined = startGuid;

  while (currentGuid && !seenTiers.has(currentGuid) && tiers.length < MAX_TREE_DEPTH) {
    seenTiers.add(currentGuid);
    const raw = index.tiers.get(currentGuid);
    if (!raw) break;

    const seenNodes = new Set<Guid>();
    const rows = raw.rows.map((row) =>
      row.map((nodeGuid) =>
        nodeGuid ? buildTreeNode(nodeGuid, null, index, seenNodes, 0) : null,
      ),
    );
    tiers.push({ guid: raw.guid, rows });
    currentGuid = raw.next;
  }

  return tiers;
}

function buildTree(
  raw: RawSpiritTree,
  index: RawIndex,
  label: string | null,
): SpiritTreeView {
  const owner = index.spiritByTree.get(raw.guid);
  const isTiered = Boolean(raw.tier);

  return {
    guid: raw.guid,
    spiritGuid: owner ? owner.guid : null,
    name: raw.name ?? label,
    revisionType: raw.revisionType ?? null,
    permanent: Boolean(raw.permanent),
    root: raw.node ? buildTreeNode(raw.node, null, index, new Set(), 0) : null,
    tiers: isTiered && raw.tier ? buildTiers(raw.tier, index) : null,
  };
}

function buildDataset(): SkyDataset {
  const index = indexRaw();
  const zh = readZhNames(zhNamesJson);

  const seasonsRaw = itemsOf<RawSeason>(seasonsJson, "seasons.json")
    .slice()
    .sort((a, b) => a.date.localeCompare(b.date));
  const spiritsRaw = itemsOf<RawSpirit>(spiritsJson, "spirits.json");
  const itemsRaw = itemsOf<RawItem>(itemsJson, "items.json");
  const travelingRaw = itemsOf<RawTravelingSpirit>(
    travelingSpiritsJson,
    "traveling-spirits.json",
  );
  const specialVisitsRaw = itemsOf<RawSpecialVisit>(
    specialVisitsJson,
    "special-visits.json",
  );
  const specialVisitSpiritsRaw = itemsOf<RawSpecialVisitSpirit>(
    specialVisitSpiritsJson,
    "special-visit-spirits.json",
  );
  const itemListsRaw = itemsOf<RawItemList>(itemListsJson, "item-lists.json");
  const eventsRaw = itemsOf<RawEvent>(eventsJson, "events.json");
  const eventInstancesRaw = itemsOf<RawEventInstance>(
    eventInstancesJson,
    "event-instances.json",
  );
  const eventInstanceSpiritsRaw = itemsOf<RawEventInstanceSpirit>(
    eventInstanceSpiritsJson,
    "event-instance-spirits.json",
  );
  const shopsRaw = itemsOf<RawShop>(shopsJson, "shops.json");

  // --- seasons -------------------------------------------------------
  const seasons: SeasonView[] = seasonsRaw.map((season, index0) => ({
    guid: season.guid,
    number: index0 + 1,
    name: season.name,
    nameZh: zh.seasons[season.guid] ?? null,
    shortName: season.shortName,
    iconUrl: proxied(season.iconUrl),
    year: season.year,
    start: season.date,
    end: season.endDate,
    spiritGuids: uniqueGuids(season.spirits),
  }));
  const seasonsByGuid = new Map(seasons.map((season) => [season.guid, season]));

  // --- events --------------------------------------------------------
  const eventByGuid = new Map(eventsRaw.map((event) => [event.guid, event]));
  const instanceByGuid = new Map(
    eventInstancesRaw.map((instance) => [instance.guid, instance]),
  );
  const eventSpiritByGuid = new Map(
    eventInstanceSpiritsRaw.map((entry) => [entry.guid, entry]),
  );

  const eventNameByShop = new Map<Guid, string>();
  const eventInstances: EventInstanceView[] = eventInstancesRaw.map((instance) => {
    const owner = eventsRaw.find((event) => event.instances.includes(instance.guid));
    const eventName = owner ? owner.name : (instance.name ?? "Event");
    for (const shopGuid of instance.shops ?? []) {
      if (!eventNameByShop.has(shopGuid)) eventNameByShop.set(shopGuid, eventName);
    }
    const links = (instance.spirits ?? [])
      .map((entryGuid) => eventSpiritByGuid.get(entryGuid))
      .filter((entry): entry is RawEventInstanceSpirit => Boolean(entry));

    return {
      guid: instance.guid,
      eventGuid: owner ? owner.guid : "",
      eventName,
      eventNameZh: owner ? (zh.events[owner.guid] ?? null) : null,
      start: instance.date,
      end: instance.endDate,
      shopGuids: instance.shops ?? [],
      spiritGuids: uniqueGuids(links.map((entry) => entry.spirit)),
      treeGuids: uniqueGuids(links.map((entry) => entry.tree)),
    };
  });
  eventInstances.sort((a, b) => b.start.localeCompare(a.start));

  const events: EventView[] = eventsRaw.map((event) => ({
    guid: event.guid,
    name: event.name,
    nameZh: zh.events[event.guid] ?? null,
    shortName: event.shortName ?? null,
    imageUrl: proxied(event.imageUrl),
    recurring: Boolean(event.recurring),
    instanceGuids: event.instances,
  }));
  const eventsByGuid = new Map(events.map((event) => [event.guid, event]));

  const shopsByGuid = new Map<Guid, ShopView>();
  for (const shop of shopsRaw) {
    shopsByGuid.set(shop.guid, {
      guid: shop.guid,
      type: shop.type,
      name: shop.name ?? null,
      permanent: Boolean(shop.permanent),
      spiritGuid: shop.spirit ?? null,
      itemListGuid: shop.itemList ?? null,
    });
  }

  // --- trees ---------------------------------------------------------
  const treesByGuid = new Map<Guid, SpiritTreeView>();
  for (const raw of index.trees.values()) {
    treesByGuid.set(raw.guid, buildTree(raw, index, null));
  }

  // --- visits --------------------------------------------------------
  const visitsBySpirit = new Map<Guid, SpiritVisitRef[]>();
  /** Visit GUID -> spirit GUID, so the flat timeline can be built in one pass. */
  const spiritByVisitGuid = new Map<Guid, Guid>();
  const pushVisit = (spiritGuid: Guid, visit: SpiritVisitRef): void => {
    spiritByVisitGuid.set(visit.guid, spiritGuid);
    const list = visitsBySpirit.get(spiritGuid);
    if (list) list.push(visit);
    else visitsBySpirit.set(spiritGuid, [visit]);
  };

  const visits: SpiritVisitRef[] = [];
  for (const raw of travelingRaw) {
    const visit: SpiritVisitRef = {
      guid: raw.guid,
      kind: "traveling",
      start: raw.date,
      end: raw.endDate ?? travelingSpiritEnd(raw.date),
      treeGuid: raw.tree,
    };
    visits.push(visit);
    pushVisit(raw.spirit, visit);
  }

  const specialSpiritByGuid = new Map(
    specialVisitSpiritsRaw.map((entry) => [entry.guid, entry]),
  );
  for (const raw of specialVisitsRaw) {
    for (const entryGuid of raw.spirits) {
      const entry = specialSpiritByGuid.get(entryGuid);
      if (!entry) continue;
      const visit: SpiritVisitRef = {
        guid: entry.guid,
        kind: "special",
        start: raw.date,
        end: raw.endDate,
        treeGuid: entry.tree,
      };
      visits.push(visit);
      pushVisit(entry.spirit, visit);
    }
  }

  // --- spirits -------------------------------------------------------
  const spirits: SpiritView[] = spiritsRaw.map((raw) => {
    const season = index.seasonBySpirit.get(raw.guid);
    const seasonView = season ? seasonsByGuid.get(season.guid) : undefined;
    const treeGuids = uniqueGuids([raw.tree, ...(raw.treeRevisions ?? [])]);
    const spiritVisits = (visitsBySpirit.get(raw.guid) ?? [])
      .slice()
      .sort((a, b) => a.start.localeCompare(b.start));

    const mainTree = treeGuids.length ? treesByGuid.get(treeGuids[0]) : undefined;
    const total: CostTotals = emptyTotals();
    let nodeCount = 0;
    if (mainTree) {
      for (const node of flattenNodes(mainTree)) {
        addCost(total, node.cost);
        nodeCount += 1;
      }
    }

    return {
      guid: raw.guid,
      name: raw.name,
      nameZh: zh.spirits[raw.guid] ?? null,
      type: raw.type,
      imageUrl: proxied(raw.imageUrl),
      seasonGuid: season ? season.guid : null,
      seasonShortName: seasonView ? seasonView.shortName : null,
      seasonNameZh: seasonView ? seasonView.nameZh : null,
      treeGuids,
      visits: spiritVisits,
      lastVisit: null,
      total,
      nodeCount,
    };
  });
  const spiritsByGuid = new Map(spirits.map((spirit) => [spirit.guid, spirit]));

  // --- revisits (flat, oldest first) ---------------------------------
  const revisits: RevisitEntry[] = visits
    .map((visit) => {
      const spiritGuid = spiritByVisitGuid.get(visit.guid);
      const spirit = spiritGuid ? spiritsByGuid.get(spiritGuid) : undefined;
      if (!spirit) return null;
      return {
        ...visit,
        spiritGuid: spirit.guid,
        spiritName: spirit.name,
        spiritNameZh: spirit.nameZh,
      } satisfies RevisitEntry;
    })
    .filter((entry): entry is RevisitEntry => entry !== null)
    .sort(
      (a, b) => a.start.localeCompare(b.start) || a.guid.localeCompare(b.guid),
    );

  // Back-fill each spirit's most recent visit.
  for (const revisit of revisits) {
    const spirit = spiritsByGuid.get(revisit.spiritGuid);
    if (spirit) spirit.lastVisit = revisit;
  }

  // --- items ---------------------------------------------------------
  const itemSources = new Map<Guid, ItemSourceRef[]>();
  const pushSource = (itemGuid: Guid, source: ItemSourceRef): void => {
    const list = itemSources.get(itemGuid);
    if (list) {
      if (!list.some((entry) => entry.guid === source.guid && entry.kind === source.kind)) {
        list.push(source);
      }
    } else {
      itemSources.set(itemGuid, [source]);
    }
  };

  for (const tree of treesByGuid.values()) {
    // Trees the dataset never attaches to a spirit are event shop trees; they
    // would only add noise to "where do I get this" chips.
    if (!tree.spiritGuid) continue;
    const owner = spiritsByGuid.get(tree.spiritGuid);
    const label = owner ? (owner.nameZh ?? owner.name) : (tree.name ?? "Tree");
    for (const node of flattenNodes(tree)) {
      pushSource(node.itemGuid, { kind: "tree", guid: tree.guid, label });
      for (const hidden of node.hiddenItemGuids) {
        pushSource(hidden, { kind: "tree", guid: tree.guid, label });
      }
    }
  }
  const shopByItemList = new Map<Guid, RawShop>();
  for (const shop of shopsRaw) {
    if (shop.itemList && !shopByItemList.has(shop.itemList)) {
      shopByItemList.set(shop.itemList, shop);
    }
  }
  for (const list of itemListsRaw) {
    const shop = shopByItemList.get(list.guid);
    const label = shop
      ? (shop.name ?? eventNameByShop.get(shop.guid) ?? "活动商店")
      : "商店";
    for (const entry of list.items) {
      pushSource(entry.item, { kind: "shop", guid: shop ? shop.guid : list.guid, label });
    }
  }

  const items: ItemView[] = itemsRaw.map((raw) => ({
    guid: raw.guid,
    name: raw.name,
    nameZh: zh.items[raw.guid] ?? null,
    type: raw.type,
    icon: proxied(raw.icon) ?? "",
    previewUrl: proxied(raw.previewUrl),
    group: raw.group ?? null,
    autoUnlocked: Boolean(raw.autoUnlocked),
    sources: itemSources.get(raw.guid) ?? [],
  }));
  const itemsByGuid = new Map(items.map((item) => [item.guid, item]));

  return {
    dataVersion: DATA_VERSION,
    seasons,
    seasonsByGuid,
    spirits,
    spiritsByGuid,
    treesByGuid,
    itemsByGuid,
    revisits,
    events,
    eventsByGuid,
    eventInstances,
    shopsByGuid,
    autoUnlocked: items.filter((item) => item.autoUnlocked).map((item) => item.guid),
  };
}

// ---------------------------------------------------------------- Cache

let cached: SkyDataset | null = null;

/** The whole indexed dataset. Built once per server process. */
export function getSkyData(): SkyDataset {
  if (!cached) cached = buildDataset();
  return cached;
}

/** Items every player owns from the start; excluded from progress maths. */
export function getAutoUnlockedGuids(): Guid[] {
  return getSkyData().autoUnlocked;
}

// ------------------------------------------------------- Slim lookups

export function getSpirit(guid: Guid): SpiritView | undefined {
  return getSkyData().spiritsByGuid.get(guid);
}

export function getTree(guid: Guid): SpiritTreeView | undefined {
  return getSkyData().treesByGuid.get(guid);
}

export function getItem(guid: Guid): ItemView | undefined {
  return getSkyData().itemsByGuid.get(guid);
}

export function getSeason(guid: Guid): SeasonView | undefined {
  return getSkyData().seasonsByGuid.get(guid);
}

/** Shapes of the two files that are only used for the map pages. */
export function getAreas(): RawArea[] {
  return itemsOf<RawArea>(areasJson, "areas.json");
}

export function getRealms(): RawRealm[] {
  return itemsOf<RawRealm>(realmsJson, "realms.json");
}
