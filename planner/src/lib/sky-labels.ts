/**
 * Chinese display labels for dataset enums. Safe on server and client.
 */

import type {
  RawItemGroup,
  RawSpiritType,
  RawTreeRevisionType,
} from "@/types/sky-raw";

export const SPIRIT_TYPE_LABELS: Record<RawSpiritType, string> = {
  Regular: "常驻先祖",
  Elder: "长者",
  Guide: "季节向导",
  Season: "季节先祖",
  Event: "活动先祖",
  Special: "特殊先祖",
};

export const REVISION_LABELS: Record<RawTreeRevisionType, string> = {
  DuringSeason: "季内调整版",
  AfterSeason: "季后调整版",
  Limited: "限定版",
  Patch: "补丁版",
};

export const ITEM_GROUP_LABELS: Record<RawItemGroup, string> = {
  Elder: "长者",
  SeasonPass: "季票",
  Ultimate: "终极",
  Limited: "限定",
};

/** Spirit types shown as filter chips in the spirit catalogue, in order. */
export const SPIRIT_FILTER_TYPES: readonly RawSpiritType[] = [
  "Regular",
  "Season",
  "Guide",
  "Elder",
  "Special",
];

/** Text used for fuzzy search: lowercase and trimmed. */
export function normalizeSearch(text: string): string {
  return text.toLowerCase().trim();
}

/** Every whitespace-separated token must appear somewhere in the haystack. */
export function matchesSearch(haystack: string, query: string): boolean {
  const tokens = normalizeSearch(query).split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const normalized = normalizeSearch(haystack);
  return tokens.every((token) => normalized.includes(token));
}
