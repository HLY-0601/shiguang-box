/**
 * Events page computations that must run in the browser.
 *
 * `getEventsPageData()` bakes "today" in at build time, which is fine for a
 * server but wrong for a static export: a page built on Monday would still
 * claim the same events are live a week later. Everything here is pure and
 * takes the date as an argument, so the client can recompute on mount.
 */

import type { EventsPageData, EventInstanceItem } from "@/types/sky-dto";
import { compareDates, isWithin } from "@/lib/sky-date";

function daysLeftTo(end: string, today: string): number {
  const [ey, em, ed] = end.split("-").map(Number);
  const [ty, tm, td] = today.split("-").map(Number);
  return Math.round(
    (Date.UTC(ey, em - 1, ed) - Date.UTC(ty, tm - 1, td)) / 86_400_000,
  );
}

/** Re-bucket `live` / `upcoming` and refresh every `daysLeft` for `today`. */
export function recomputeEvents(data: EventsPageData, today: string): EventsPageData {
  const live: EventInstanceItem[] = [];
  const upcoming: EventInstanceItem[] = [];

  const events = data.events.map((event) => ({
    ...event,
    instances: event.instances.map((inst) => {
      const isLive = isWithin(today, inst.start, inst.end);
      const item: EventInstanceItem = {
        ...inst,
        live: isLive,
        daysLeft: daysLeftTo(inst.end, today),
      };
      if (isLive) live.push(item);
      else if (compareDates(inst.start, today) > 0) upcoming.push(item);
      return item;
    }),
  }));

  live.sort((a, b) => b.daysLeft - a.daysLeft);
  upcoming.sort((a, b) => compareDates(a.start, b.start));

  return {
    ...data,
    events,
    live,
    upcoming: upcoming.slice(0, 6),
  };
}
