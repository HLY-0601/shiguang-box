"use client";

import { useMemo, useSyncExternalStore } from "react";

import { DATA_VERSION } from "@/lib/data-version";
import {
  PROGRESS_STORAGE_KEY,
  emptyProgress,
  parseProgress,
  serializeProgress,
  toggleItems,
  withItemsOwned,
} from "@/lib/progress";
import type { Guid, ProgressSave } from "@/types/sky";

/**
 * Progress store backed by localStorage.
 *
 * `useSyncExternalStore` gives SSR-safe reads (the server and the first client
 * render both see an empty save, then the real one is applied) and keeps every
 * component and every open tab in sync.
 */

const EMPTY_SAVE: ProgressSave = emptyProgress(DATA_VERSION);
const EMPTY_SET: ReadonlySet<Guid> = new Set<Guid>();

let current: ProgressSave | null = null;
const listeners = new Set<() => void>();

function readFromStorage(): ProgressSave {
  try {
    const raw = localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (!raw) return EMPTY_SAVE;
    const result = parseProgress(raw);
    return result.ok ? result.save : EMPTY_SAVE;
  } catch {
    return EMPTY_SAVE;
  }
}

function emit(): void {
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);

  // Another tab changed the save: drop the cache and re-read.
  const onStorage = (event: StorageEvent): void => {
    if (event.key === PROGRESS_STORAGE_KEY || event.key === null) {
      current = null;
      emit();
    }
  };
  window.addEventListener("storage", onStorage);

  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getSnapshot(): ProgressSave {
  if (current === null) current = readFromStorage();
  return current;
}

function getServerSnapshot(): ProgressSave {
  return EMPTY_SAVE;
}

/** Stores `next` in memory and localStorage and notifies subscribers. */
export function replaceProgress(next: ProgressSave): void {
  current = next;
  try {
    localStorage.setItem(PROGRESS_STORAGE_KEY, serializeProgress(next));
  } catch {
    // Storage full or blocked: progress stays in memory for this visit.
  }
  emit();
}

/** Marks items as owned / not owned. */
export function setItemsOwned(guids: readonly Guid[], owned: boolean): void {
  replaceProgress(withItemsOwned(getSnapshot(), guids, owned, DATA_VERSION));
}

/** Flips items: all owned -> none owned, otherwise -> all owned. */
export function toggleItemsOwned(guids: readonly Guid[]): void {
  replaceProgress(toggleItems(getSnapshot(), guids, DATA_VERSION));
}

/** Removes all saved progress. */
export function clearProgress(): void {
  replaceProgress(emptyProgress(DATA_VERSION));
}

/** Replaces the whole save, e.g. after importing a backup file. */
export function importProgress(save: ProgressSave): void {
  replaceProgress({ ...save, dataVersion: DATA_VERSION });
}

/** Current save (reactive). */
export function useProgressSave(): ProgressSave {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/**
 * Set of owned item GUIDs, including items every player starts with.
 * Memoised per save, so it is safe to use as an effect/memo dependency.
 */
export function useOwnedItems(autoUnlocked: readonly Guid[]): ReadonlySet<Guid> {
  const save = useProgressSave();
  return useMemo(
    () => new Set<Guid>([...autoUnlocked, ...save.ownedItems]),
    [autoUnlocked, save.ownedItems],
  );
}

/** Server-safe variant: an empty set until the client save is read. */
export function useOwnedItemsOrEmpty(): ReadonlySet<Guid> {
  const save = useProgressSave();
  return useMemo(
    () => (save.ownedItems.length ? new Set<Guid>(save.ownedItems) : EMPTY_SET),
    [save.ownedItems],
  );
}

/** Single item ownership, for checkboxes that do not need the whole set. */
export function useIsOwned(guid: Guid): boolean {
  const save = useProgressSave();
  return save.ownedItems.includes(guid);
}

/** Stable action bundle: one object per module, so effects never re-run. */
const ACTIONS = {
  setItemsOwned,
  toggleItemsOwned,
  clearProgress,
  importProgress,
} as const;

export function useProgressActions(): typeof ACTIONS {
  return ACTIONS;
}
