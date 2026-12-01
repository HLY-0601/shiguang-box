"use client";

import { useEffect, useMemo, useState } from "react";

import { ShardForecast } from "@/components/shard-forecast";
import { getShardForecast } from "@/lib/shards";
import { skyToday } from "@/lib/sky-date";

const FORECAST_DAYS = 7;

export function ShardsView() {
  // Static export bakes the build date in; recompute against the real today.
  const [today, setToday] = useState<string | null>(null);

  useEffect(() => {
    setToday(skyToday());
  }, []);

  const days = useMemo(
    () => (today ? getShardForecast(today, FORECAST_DAYS) : []),
    [today],
  );

  return (
    <>
      <h1 className="page-title">碎石预报</h1>
      <p className="page-sub">
        未来 {FORECAST_DAYS} 天的红石与黑石，按社区流传的日期规律推算。
        所有时间都是游戏时间（洛杉矶），括号里是设备本地时间。
      </p>

      {today ? (
        <ShardForecast days={days} today={today} />
      ) : (
        <div className="card" style={{ padding: 20, color: "var(--muted)" }}>
          正在按今天的日期计算…
        </div>
      )}

      <p className="page-sub" style={{ marginTop: 22 }}>
        这套规律不是官方公布的，是按日期奇偶和星期推出的经验值——偶尔会翻车。
        规则来自 PlutoyDev/sky-shards（MIT）。
      </p>
    </>
  );
}
