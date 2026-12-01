import { EventsClient } from "@/components/events-client";
import { skyToday } from "@/lib/sky-date";
import { getEventsPageData } from "@/lib/sky-selectors";

export const metadata = {
  title: "活动与商店 · Sky Planner",
};

export default function EventsPage() {
  // Build-time snapshot; the client recomputes "live" with the real date.
  const data = getEventsPageData();

  return <EventsClient data={data} serverToday={skyToday()} />;
}
