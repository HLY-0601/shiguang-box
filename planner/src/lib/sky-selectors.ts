/**
 * Server-side selectors that turn the indexed dataset into the slim, page
 * specific props the Client Components need (see `types/sky-dto.ts`).
 */

import "server-only";

import { getAutoUnlockedGuids, getSkyData } from "@/lib/sky-data";
import { compareDates, daysBetween, isWithin, skyToday } from "@/lib/sky-date";
import { SPIRIT_TYPE_LABELS, REVISION_LABELS } from "@/lib/sky-labels";
import { flattenNodes } from "@/lib/tree";
import type { Guid, SpiritTreeView, SpiritView } from "@/types/sky";
import type {
  DetailItem,
  EventInstanceItem,
  EventListItem,
  EventsPageData,
  EventShopItem,
  ProgressNode,
  SearchEntry,
  SearchIndex,
  SeasonOption,
  SpiritDetailData,
  SpiritListItem,
  SpiritTreeOption,
  SpiritsPageData,
} from "@/types/sky-dto";

/** Number of most recent visits that ship full node data (for "current revisit" progress). */
const RECENT_REVISIT_COUNT = 8;

function itemGuidsOf(tree: SpiritTreeView): Guid[] {
  const guids: Guid[] = [];
  for (const node of flattenNodes(tree)) {
    guids.push(node.itemGuid, ...node.hiddenItemGuids);
  }
  return guids;
}

export function toProgressNodes(tree: SpiritTreeView): ProgressNode[] {
  return flattenNodes(tree).map((node) => {
    const entry: ProgressNode = { i: node.itemGuid, cost: node.cost };
    if (node.hiddenItemGuids.length) entry.h = node.hiddenItemGuids;
    return entry;
  });
}

/** Spirits that have at least one tree (event / special placeholders without trees are skipped). */
function spiritsWithTrees(): SpiritView[] {
  return getSkyData().spirits.filter((spirit) => spirit.treeGuids.length > 0);
}

export function getSpiritGuidsWithTrees(): Guid[] {
  return spiritsWithTrees().map((spirit) => spirit.guid);
}

export function getSpiritsPageData(): SpiritsPageData {
  const data = getSkyData();

  const spirits: SpiritListItem[] = spiritsWithTrees().map((spirit) => {
    const season = spirit.seasonGuid
      ? data.seasonsByGuid.get(spirit.seasonGuid)
      : undefined;
    const mainTree = data.treesByGuid.get(spirit.treeGuids[0]);
    return {
      guid: spirit.guid,
      name: spirit.name,
      nameZh: spirit.nameZh,
      type: spirit.type,
      imageUrl: spirit.imageUrl,
      seasonGuid: spirit.seasonGuid,
      seasonShortName: spirit.seasonShortName,
      seasonNameZh: season?.nameZh ?? null,
      seasonNumber: season?.number ?? null,
      total: spirit.total,
      itemGuids: mainTree ? itemGuidsOf(mainTree) : [],
      visitCount: spirit.visits.length,
      lastVisit: spirit.lastVisit,
    };
  });

  const seasons: SeasonOption[] = data.seasons.map((season) => ({
    guid: season.guid,
    number: season.number,
    shortName: season.shortName,
    nameZh: season.nameZh,
  }));

  const recentRevisitNodes: Record<Guid, ProgressNode[]> = {};
  for (const visit of data.revisits.slice(-RECENT_REVISIT_COUNT)) {
    const tree = data.treesByGuid.get(visit.treeGuid);
    if (tree) recentRevisitNodes[visit.guid] = toProgressNodes(tree);
  }

  return {
    spirits,
    seasons,
    revisits: data.revisits,
    recentRevisitNodes,
    autoUnlocked: getAutoUnlockedGuids(),
  };
}

/** Everything a spirit detail page needs, or `null` for an unknown GUID. */
export function getSpiritDetailData(guid: Guid): SpiritDetailData | null {
  const data = getSkyData();
  const spirit = data.spiritsByGuid.get(guid);
  if (!spirit) return null;

  const treeViews: SpiritTreeView[] = [];
  const trees: SpiritTreeOption[] = [];
  for (const treeGuid of spirit.treeGuids) {
    const tree = data.treesByGuid.get(treeGuid);
    if (!tree) continue;
    treeViews.push(tree);
    trees.push({
      guid: tree.guid,
      name: tree.name,
      revisionType: tree.revisionType,
      nodeCount: flattenNodes(tree).length,
    });
  }

  const mainTree = treeViews.length ? treeViews[0] : undefined;

  // Every item any tree can hand out, so nodes can render without a second lookup.
  const nodesItems: Record<Guid, DetailItem> = {};
  const toDetail = (itemGuid: Guid): DetailItem | null => {
    const item = data.itemsByGuid.get(itemGuid);
    if (!item) return null;
    return {
      guid: item.guid,
      name: item.name,
      nameZh: item.nameZh,
      icon: item.icon,
      type: item.type,
      group: item.group,
    };
  };
  for (const tree of treeViews) {
    for (const node of flattenNodes(tree)) {
      for (const itemGuid of [node.itemGuid, ...node.hiddenItemGuids]) {
        if (nodesItems[itemGuid]) continue;
        const detail = toDetail(itemGuid);
        if (detail) nodesItems[itemGuid] = detail;
      }
    }
  }

  const items: DetailItem[] = [];
  if (mainTree) {
    const seen = new Set<Guid>();
    for (const node of flattenNodes(mainTree)) {
      for (const itemGuid of [node.itemGuid, ...node.hiddenItemGuids]) {
        if (seen.has(itemGuid)) continue;
        seen.add(itemGuid);
        const detail = nodesItems[itemGuid];
        if (detail) items.push(detail);
      }
    }
  }

  const visits = data.revisits.filter((visit) => visit.spiritGuid === guid);

  return { spirit, trees, treeViews, items, nodesItems, visits };
}

/** Flat search index for the client-side filter box. */
export function getSearchIndex(): SearchIndex {
  const data = getSkyData();
  const entries: SearchEntry[] = [];

  for (const spirit of data.spirits) {
    entries.push({
      guid: spirit.guid,
      kind: "spirit",
      text: [spirit.name, spirit.nameZh ?? "", SPIRIT_TYPE_LABELS[spirit.type]]
        .join(" ")
        .toLowerCase(),
    });
  }

  for (const item of data.itemsByGuid.values()) {
    entries.push({
      guid: item.guid,
      kind: "item",
      text: [item.name, item.nameZh ?? ""].join(" ").toLowerCase(),
    });
  }

  for (const season of data.seasons) {
    entries.push({
      guid: season.guid,
      kind: "season",
      text: [season.name, season.shortName, season.nameZh ?? ""]
        .join(" ")
        .toLowerCase(),
    });
  }

  return { entries };
}

/** Tree revision label, empty string for the base tree. */
export function getRevisionLabel(tree: SpiritTreeView): string {
  return tree.revisionType ? (REVISION_LABELS[tree.revisionType] ?? "") : "";
}

/** Days from `today` to `end`, inclusive of the last day. */
function daysLeftTo(end: string, today: string): number {
  const diff = daysBetween(today, end);
  return diff < 0 ? 0 : diff;
}

/**
 * Events page payload: every event with all of its runs, plus the ones that
 * are live today so the page can lead with them.
 */
export function getEventsPageData(now: Date = new Date()): EventsPageData {
  const data = getSkyData();
  const today = skyToday(now);
  const live: EventInstanceItem[] = [];
  const upcoming: EventInstanceItem[] = [];
  const shopNameSet = new Set<string>();

  const toItem = (inst: (typeof data.eventInstances)[number]): EventInstanceItem => {
    const shops: EventShopItem[] = [];
    for (const guid of inst.shopGuids) {
      const shop = data.shopsByGuid.get(guid);
      if (!shop) continue;
      const name = shop.name;
      if (name) shopNameSet.add(name);
      shops.push({
        guid: shop.guid,
        name: name ?? "活动商店",
        type: shop.type,
        permanent: shop.permanent,
      });
    }
    const isLive = isWithin(today, inst.start, inst.end);
    const item: EventInstanceItem = {
      guid: inst.guid,
      eventGuid: inst.eventGuid,
      eventName: inst.eventName,
      eventNameZh: inst.eventNameZh,
      start: inst.start,
      end: inst.end,
      live: isLive,
      daysLeft: daysLeftTo(inst.end, today),
      shops,
      spiritCount: inst.spiritGuids.length,
      treeCount: inst.treeGuids.length,
    };
    if (isLive) live.push(item);
    else if (compareDates(inst.start, today) > 0) upcoming.push(item);
    return item;
  };

  const events: EventListItem[] = data.events.map((event) => {
    const instances = event.instanceGuids
      .map((guid) => data.eventInstances.find((i) => i.guid === guid))
      .filter((i): i is NonNullable<typeof i> => Boolean(i))
      .map(toItem)
      .sort((a, b) => compareDates(b.start, a.start));
    const names = new Set<string>();
    for (const inst of instances) for (const shop of inst.shops) names.add(shop.name);
    return {
      guid: event.guid,
      name: event.name,
      nameZh: event.nameZh,
      imageUrl: event.imageUrl,
      recurring: event.recurring,
      instances,
      shopNames: [...names],
    };
  });

  events.sort((a, b) => {
    const aLast = a.instances[0]?.start ?? "";
    const bLast = b.instances[0]?.start ?? "";
    return compareDates(bLast, aLast);
  });
  live.sort((a, b) => b.daysLeft - a.daysLeft);
  upcoming.sort((a, b) => compareDates(a.start, b.start));

  return {
    events,
    live,
    upcoming: upcoming.slice(0, 6),
    totalInstances: data.eventInstances.length,
    totalShops: data.shopsByGuid.size,
  };
}
