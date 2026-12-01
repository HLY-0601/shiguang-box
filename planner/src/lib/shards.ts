/**
 * Shard eruption forecast.
 *
 * The community rule is pure arithmetic on the day of the month, so it needs no
 * API and stays correct offline:
 *
 * - Odd days are red shards, even days are black.
 * - `(day - 1) % 5` picks the realm; the same index picks the location out of
 *   that realm's five slots for the day's time group.
 * - The time group (0–4) sets the first gate time, how often it repeats and on
 *   which weekdays there is no shard at all.
 * - Three eruptions a day, four hours each, landing 8m40s after the gate opens.
 *
 * Adapted from PlutoyDev/sky-shards (MIT). Not an official rule — TGC has never
 * published one — so treat it as a good guess, not a guarantee.
 */

import { SKY_TIME_ZONE } from "@/lib/sky-date";

export type ShardKind = "red" | "black";

export interface ShardSlot {
  /** Gate opens (shard about to fall), `HH:MM` in Sky time. */
  gateTime: string;
  /** Falls on the ground, `HH:MM` in Sky time. */
  landTime: string;
  /** ISO instant for the gate opening, for client-side localisation. */
  gateIso: string;
  /** ISO instant for the end of the eruption. */
  endIso: string;
  kind: ShardKind;
  realm: string;
  realmZh: string;
  location: string;
  locationZh: string;
  /** Ascended candles the eruption is worth, for red shards only. */
  reward?: number;
}

export interface ShardDay {
  date: string;
  /** `0` = Sunday. */
  weekday: number;
  hasShard: boolean;
  kind: ShardKind | null;
  realmZh: string | null;
  locationZh: string | null;
  slots: ShardSlot[];
}

interface ShardGroup {
  /** Luxon-style weekday numbers that never get an eruption: 1 = Monday … 7 = Sunday. */
  skipWeekdays: number[];
  /** Minutes after midnight for the first gate. */
  firstGate: number;
  /** Hours between eruptions. */
  intervalHours: number;
  /** Five locations, one per realm, in realm order. */
  maps: readonly [MapRef, MapRef, MapRef, MapRef, MapRef];
  /** Default ascended candles for a red shard here. */
  reward: number;
}

interface MapRef {
  realm: string;
  realmZh: string;
  en: string;
  zh: string;
}

const PRAIRIE = { realm: "prairie", realmZh: "晨岛" };
const FOREST = { realm: "forest", realmZh: "雨林" };
const VALLEY = { realm: "valley", realmZh: "霞谷" };
const WASTELAND = { realm: "wasteland", realmZh: "暮土" };
const VAULT = { realm: "vault", realmZh: "禁阁" };

function spot(realm: typeof PRAIRIE, en: string, zh: string): MapRef {
  return { ...realm, en, zh };
}

const GROUPS: readonly ShardGroup[] = [
  {
    // 1:50, black, every 8 h, never on Sat/Sun
    skipWeekdays: [6, 7],
    firstGate: 1 * 60 + 50,
    intervalHours: 8,
    reward: 0,
    maps: [
      spot(PRAIRIE, "Butterfly Field", "蝴蝶平原"),
      spot(FOREST, "Forest Brook", "林间小溪"),
      spot(VALLEY, "Ice Rink", "滑冰场"),
      spot(WASTELAND, "Broken Temple", "破庙"),
      spot(VAULT, "Starlight Desert", "星光沙漠"),
    ],
  },
  {
    // 2:10, black, every 8 h, never on Sun/Mon
    skipWeekdays: [7, 1],
    firstGate: 2 * 60 + 10,
    intervalHours: 8,
    reward: 0,
    maps: [
      spot(PRAIRIE, "Village Islands", "村庄群岛"),
      spot(FOREST, "Boneyard", "白骨之地"),
      spot(VALLEY, "Ice Rink", "滑冰场"),
      spot(WASTELAND, "Battlefield", "战场"),
      spot(VAULT, "Starlight Desert", "星光沙漠"),
    ],
  },
  {
    // 7:40, red, every 6 h, never on Mon/Tue
    skipWeekdays: [1, 2],
    firstGate: 7 * 60 + 40,
    intervalHours: 6,
    reward: 2,
    maps: [
      spot(PRAIRIE, "Cave", "洞穴"),
      spot(FOREST, "Forest Garden", "雨林花园"),
      spot(VALLEY, "Village of Dreams", "梦想村"),
      spot(WASTELAND, "Graveyard", "墓地"),
      spot(VAULT, "Jellyfish Cove", "水母湾"),
    ],
  },
  {
    // 2:20, red, every 6 h, never on Tue/Wed
    skipWeekdays: [2, 3],
    firstGate: 2 * 60 + 20,
    intervalHours: 6,
    reward: 2.5,
    maps: [
      spot(PRAIRIE, "Bird Nest", "鸟巢"),
      spot(FOREST, "Treehouse", "树屋"),
      spot(VALLEY, "Village of Dreams", "梦想村"),
      spot(WASTELAND, "Crabfield", "蟹场"),
      spot(VAULT, "Jellyfish Cove", "水母湾"),
    ],
  },
  {
    // 3:30, red, every 6 h, never on Wed/Thu
    skipWeekdays: [3, 4],
    firstGate: 3 * 60 + 30,
    intervalHours: 6,
    reward: 3.5,
    maps: [
      spot(PRAIRIE, "Sanctuary Island", "圣岛"),
      spot(FOREST, "Elevated Clearing", "高台空地"),
      spot(VALLEY, "Hermit Valley", "隐士谷"),
      spot(WASTELAND, "Forgotten Ark", "被遗忘的方舟"),
      spot(VAULT, "Jellyfish Cove", "水母湾"),
    ],
  },
];

/** Places whose shard is worth more than the group default. */
const REWARD_OVERRIDES: Record<string, number> = {
  "Forest Garden": 2.5,
  "Village of Dreams": 2.5,
  "Treehouse": 3.5,
  "Jellyfish Cove": 3.5,
};

const LAND_DELAY_SECONDS = 8 * 60 + 40;
const LAND_DELAY_MS = LAND_DELAY_SECONDS * 1000;
const DURATION_MS = 4 * 60 * 60 * 1000;
const ERUPTIONS_PER_DAY = 3;

const offsetFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: SKY_TIME_ZONE,
  timeZoneName: "longOffset",
});

/** Minutes east of UTC for Los Angeles at that instant (`-480` or `-420`). */
function skyOffsetMinutes(utcMillis: number): number {
  const parts = offsetFormatter.formatToParts(new Date(utcMillis));
  const name = parts.find((part) => part.type === "timeZoneName")?.value ?? "GMT-08:00";
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(name);
  if (!match) return -480;
  const sign = match[1] === "-" ? -1 : 1;
  return sign * (Number(match[2]) * 60 + Number(match[3]));
}

/**
 * UTC instant for a wall-clock time in Sky time. Solved twice because the
 * offset itself depends on the instant we are trying to find.
 */
function skyInstant(date: string, hour: number, minute: number): Date {
  const [year, month, day] = date.split("-").map(Number);
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  let utc = wall - skyOffsetMinutes(wall) * 60_000;
  utc = wall - skyOffsetMinutes(utc) * 60_000;
  return new Date(utc);
}

/** `1` = Monday … `7` = Sunday, matching the community rule's numbering. */
function isoWeekday(date: string): number {
  const [year, month, day] = date.split("-").map(Number);
  return ((new Date(Date.UTC(year, month - 1, day)).getUTCDay() + 6) % 7) + 1;
}

function hhmm(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = Math.floor(minutes % 60);
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

/** `HH:MM:SS`, used where the extra precision matters (landing time). */
function hhmmss(totalSeconds: number): string {
  const seconds = totalSeconds % 60;
  const minutes = Math.floor(totalSeconds / 60);
  return `${hhmm(minutes)}:${String(seconds).padStart(2, "0")}`;
}

/** Everything the community rule can say about one Sky-time date. */
export function getShardDay(date: string): ShardDay {
  const dayOfMonth = Number(date.slice(8, 10));
  const weekday = isoWeekday(date);
  const isRed = dayOfMonth % 2 === 1;
  const realmIndex = (dayOfMonth - 1) % 5;
  const groupIndex = isRed
    ? Math.floor((dayOfMonth - 1) / 2) % 3 + 2
    : Math.floor(dayOfMonth / 2) % 2;
  const group = GROUPS[groupIndex];
  const mapRef = group.maps[realmIndex];

  if (group.skipWeekdays.includes(weekday)) {
    return {
      date,
      weekday,
      hasShard: false,
      kind: null,
      realmZh: null,
      locationZh: null,
      slots: [],
    };
  }

  const kind: ShardKind = isRed ? "red" : "black";
  const reward = isRed ? (REWARD_OVERRIDES[mapRef.en] ?? group.reward) : undefined;

  const slots: ShardSlot[] = [];
  for (let index = 0; index < ERUPTIONS_PER_DAY; index += 1) {
    const gateMinutes = group.firstGate + index * group.intervalHours * 60;
    // An 8-hour step past midnight rolls the eruption onto the next date.
    const dayOffset = Math.floor(gateMinutes / (24 * 60));
    const clockMinutes = gateMinutes % (24 * 60);
    const gateHour = Math.floor(clockMinutes / 60);
    const gateMinute = clockMinutes % 60;

    const [year, month, day] = date.split("-").map(Number);
    const startDate = new Date(Date.UTC(year, month - 1, day + dayOffset))
      .toISOString()
      .slice(0, 10);

    const gate = skyInstant(startDate, gateHour, gateMinute);
    const slot: ShardSlot = {
      gateTime: hhmm(clockMinutes),
      landTime: hhmmss((clockMinutes * 60 + LAND_DELAY_SECONDS) % 86_400),
      gateIso: gate.toISOString(),
      endIso: new Date(gate.getTime() + DURATION_MS).toISOString(),
      kind,
      realm: mapRef.realm,
      realmZh: mapRef.realmZh,
      location: mapRef.en,
      locationZh: mapRef.zh,
    };
    if (reward !== undefined) slot.reward = reward;
    slots.push(slot);
  }

  return {
    date,
    weekday,
    hasShard: true,
    kind,
    realmZh: mapRef.realmZh,
    locationZh: mapRef.zh,
    slots,
  };
}

/** A run of consecutive Sky-time dates starting at `from`. */
export function getShardForecast(from: string, days: number): ShardDay[] {
  const [year, month, day] = from.split("-").map(Number);
  const start = Date.UTC(year, month - 1, day);
  return Array.from({ length: days }, (_, index) =>
    getShardDay(new Date(start + index * 86_400_000).toISOString().slice(0, 10)),
  );
}

/** First eruption whose window has not closed yet, searching `days` ahead. */
export function nextShard(from: string, now: Date = new Date()): ShardSlot | null {
  for (const day of getShardForecast(from, 10)) {
    for (const slot of day.slots) {
      if (new Date(slot.endIso).getTime() > now.getTime()) return slot;
    }
  }
  return null;
}

export const WEEKDAY_LABELS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];
