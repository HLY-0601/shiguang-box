"use client";

import { useEffect, useMemo, useState } from "react";

import { WEEKDAY_LABELS } from "@/lib/shards";
import type { ShardDay, ShardSlot } from "@/lib/shards";
import { shortDate } from "@/lib/sky-date";

interface Props {
  days: ShardDay[];
  today: string;
}

const timeFormatter = new Intl.DateTimeFormat("zh-CN", {
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

/** Local wall-clock `HH:MM` for an ISO instant, `null` until mounted. */
function useLocalClock() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return (iso: string): string | null =>
    mounted ? timeFormatter.format(new Date(iso)) : null;
}

function StatusChip({ slot, now }: { slot: ShardSlot; now: number }) {
  const gate = new Date(slot.gateIso).getTime();
  const end = new Date(slot.endIso).getTime();
  if (now >= end) return <span className="shard-status" data-state="past">已结束</span>;
  if (now >= gate) return <span className="shard-status" data-state="live">进行中</span>;
  return <span className="shard-status" data-state="next">未开始</span>;
}

export function ShardForecast({ days, today }: Props) {
  const clock = useLocalClock();
  const [now, setNow] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const upcoming = useMemo(() => {
    for (const day of days) {
      for (const slot of day.slots) {
        if (new Date(slot.endIso).getTime() > now) return { day, slot };
      }
    }
    return null;
  }, [days, now]);

  return (
    <>
      {upcoming ? (
        <section className="card" style={{ marginBottom: 20 }}>
          <div className="section-label" style={{ margin: "0 0 12px" }}>
            下一次碎石
          </div>
          <div className="shard-headline">
            <span className="shard-kind" data-kind={upcoming.slot.kind}>
              {upcoming.slot.kind === "red" ? "红石" : "黑石"}
            </span>
            <span className="shard-place">
              {upcoming.slot.realmZh} · {upcoming.slot.locationZh}
            </span>
            <span className="shard-when">
              游戏时间 {shortDate(upcoming.day.date)} {upcoming.slot.gateTime}
              {clock(upcoming.slot.gateIso) ? ` · 本地 ${clock(upcoming.slot.gateIso)}` : ""}
            </span>
          </div>
          {upcoming.slot.reward ? (
            <div className="season-meta" style={{ marginTop: 6 }}>
              预计 {upcoming.slot.reward} 根升华蜡烛
            </div>
          ) : null}
        </section>
      ) : null}

      <div style={{ display: "grid", gap: 12 }}>
        {days.map((day) => {
          const isToday = day.date === today;
          return (
            <section className="card" key={day.date} data-today={isToday}>
              <div className="shard-day-head">
                <span className="shard-day-date">
                  {shortDate(day.date)}
                  <span className="shard-day-week">
                    {WEEKDAY_LABELS[day.weekday % 7]}
                  </span>
                  {isToday ? <span className="shard-today">今天</span> : null}
                </span>
                {day.hasShard ? (
                  <span className="shard-kind" data-kind={day.kind ?? "black"}>
                    {day.kind === "red" ? "红石" : "黑石"}
                  </span>
                ) : (
                  <span className="shard-status" data-state="off">
                    无碎石
                  </span>
                )}
                {day.hasShard ? (
                  <span className="shard-place">
                    {day.realmZh} · {day.locationZh}
                  </span>
                ) : null}
              </div>

              {day.slots.length ? (
                <div className="shard-slots">
                  {day.slots.map((slot) => (
                    <div className="shard-slot" key={slot.gateIso}>
                      <span className="shard-slot-time">
                        {slot.gateTime}
                        {clock(slot.gateIso) ? (
                          <small> · 本地 {clock(slot.gateIso)}</small>
                        ) : null}
                      </span>
                      <span className="shard-slot-land">落地 {slot.landTime}</span>
                      <StatusChip slot={slot} now={now} />
                    </div>
                  ))}
                </div>
              ) : null}
            </section>
          );
        })}
      </div>
    </>
  );
}
