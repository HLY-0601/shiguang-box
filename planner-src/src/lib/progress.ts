/**
 * Pure helpers for the persisted progress file (localStorage + JSON export/import).
 * No browser APIs here, so everything is easy to reason about and test.
 */

import type { Guid, ProgressSave } from "@/types/sky";

export const PROGRESS_STORAGE_KEY = "sky-planner:progress";

/** Upper bound for an import: far above the ~3.4k items that exist. */
const MAX_OWNED_ITEMS = 20_000;

/** GUIDs are nanoids of length 10 (`A-Za-z0-9_-`). */
const GUID_PATTERN = /^[A-Za-z0-9_-]{10}$/;

export function emptyProgress(dataVersion: string): ProgressSave {
  return { version: 1, dataVersion, updatedAt: "", ownedItems: [] };
}

export type ParseResult =
  | { ok: true; save: ProgressSave }
  | { ok: false; error: string };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** Validates untrusted JSON (from localStorage or a user-supplied file) into a `ProgressSave`. */
export function parseProgress(text: string): ParseResult {
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    return { ok: false, error: "文件不是有效的 JSON。" };
  }

  if (!isRecord(json)) {
    return { ok: false, error: "文件格式不正确：应为 JSON 对象。" };
  }
  if (json.version !== 1) {
    return { ok: false, error: "不支持的存档版本。请使用本站导出的备份文件。" };
  }
  if (!Array.isArray(json.ownedItems)) {
    return { ok: false, error: "存档缺少 ownedItems 列表。" };
  }
  if (json.ownedItems.length > MAX_OWNED_ITEMS) {
    return { ok: false, error: "存档中的物品数量异常，已拒绝导入。" };
  }

  const owned = new Set<Guid>();
  for (const entry of json.ownedItems) {
    if (typeof entry !== "string" || !GUID_PATTERN.test(entry)) {
      return { ok: false, error: "存档中包含无效的物品 ID。" };
    }
    owned.add(entry);
  }

  return {
    ok: true,
    save: {
      version: 1,
      dataVersion: typeof json.dataVersion === "string" ? json.dataVersion : "",
      updatedAt: typeof json.updatedAt === "string" ? json.updatedAt : "",
      ownedItems: [...owned],
    },
  };
}

export function serializeProgress(save: ProgressSave): string {
  return JSON.stringify(save, null, 2);
}

/** Returns a new save with `guids` added to (or removed from) the owned list. */
export function withItemsOwned(
  save: ProgressSave,
  guids: readonly Guid[],
  owned: boolean,
  dataVersion: string,
): ProgressSave {
  const next = new Set(save.ownedItems);
  for (const guid of guids) {
    if (owned) next.add(guid);
    else next.delete(guid);
  }
  return {
    version: 1,
    dataVersion,
    updatedAt: new Date().toISOString(),
    ownedItems: [...next],
  };
}

/** Toggle helper for checkboxes: flips every guid to the inverse of the first one. */
export function toggleItems(
  save: ProgressSave,
  guids: readonly Guid[],
  dataVersion: string,
): ProgressSave {
  const owned = new Set(save.ownedItems);
  const makeOwned = !guids.every((guid) => owned.has(guid));
  return withItemsOwned(save, guids, makeOwned, dataVersion);
}

/** Number of owned items that no longer exist in the dataset (stale guids). */
export function countStaleItems(
  save: ProgressSave,
  known: ReadonlySet<Guid>,
): number {
  let stale = 0;
  for (const guid of save.ownedItems) if (!known.has(guid)) stale += 1;
  return stale;
}
