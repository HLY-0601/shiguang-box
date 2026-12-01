"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";

import { recomputeEvents } from "@/lib/events-view";
import { shortDate, skyToday } from "@/lib/sky-date";
import type { EventsPageData } from "@/types/sky-dto";

interface Props {
  data: EventsPageData;
  /** The date the export was built on; replaced by the real one on mount. */
  serverToday: string;
}

export function EventsClient({ data, serverToday }: Props) {
  const [today, setToday] = useState(serverToday);

  // Recompute once on the client so a stale export still says the truth.
  useEffect(() => {
    setToday(skyToday());
  }, []);

  const view = useMemo(() => recomputeEvents(data, today), [data, today]);
  const stale = today !== serverToday;

  return (
    <>
      <h1 className="page-title">活动与商店</h1>
      <p className="page-sub">
        共 {view.events.length} 个活动、{view.totalInstances} 次开放记录、
        {view.totalShops} 个商店条目
        {view.live.length ? ` · 正在进行 ${view.live.length} 个` : " · 当前没有进行中的活动"}
      </p>

      {view.live.length > 0 && (
        <>
          <div className="section-label" style={{ margin: "8px 0 12px" }}>
            正在进行
          </div>
          <div className="grid grid-2" style={{ marginBottom: 28 }}>
            {view.live.map((inst) => (
              <section className="card" key={inst.guid}>
                <div className="season-head">
                  <div>
                    <div className="season-name">
                      {inst.eventNameZh ?? inst.eventName}
                    </div>
                    <div className="season-meta">
                      {shortDate(inst.start)} – {shortDate(inst.end)} ·{" "}
                      {inst.daysLeft === 0 ? "今天是最后一天" : `还剩 ${inst.daysLeft} 天`}
                    </div>
                  </div>
                </div>
                <div className="chip-row">
                  <span className="chip" data-on="true">
                    {inst.spiritCount} 位先祖
                  </span>
                  <span className="chip" data-on="true">
                    {inst.treeCount} 棵树
                  </span>
                  {inst.shops
                    .filter((shop) => shop.name !== "活动商店")
                    .map((shop) => (
                      <span className="chip" key={shop.guid}>
                        {shop.name}
                      </span>
                    ))}
                </div>
              </section>
            ))}
          </div>
        </>
      )}

      {view.upcoming.length > 0 && (
        <>
          <div className="section-label" style={{ margin: "8px 0 12px" }}>
            即将开始
          </div>
          <div className="card" style={{ marginBottom: 28 }}>
            {view.upcoming.map((inst) => (
              <div className="revisit-row" key={inst.guid}>
                <span className="revisit-date">{shortDate(inst.start)}</span>
                <span className="revisit-name">{inst.eventNameZh ?? inst.eventName}</span>
                <span className="revisit-kind">到 {shortDate(inst.end)}</span>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="section-label" style={{ margin: "8px 0 12px" }}>
        全部活动
      </div>
      <div style={{ display: "grid", gap: 12 }}>
        {view.events.map((event) => (
          <details className="card" key={event.guid}>
            <summary
              style={{
                cursor: "pointer",
                listStyle: "none",
                display: "flex",
                alignItems: "baseline",
                gap: 10,
                flexWrap: "wrap",
              }}
            >
              <strong style={{ fontSize: 15, fontWeight: 600 }}>
                {event.nameZh ?? event.name}
              </strong>
              {event.nameZh ? (
                <span style={{ color: "var(--muted)", fontSize: 12 }}>{event.name}</span>
              ) : null}
              <span style={{ color: "var(--muted)", fontSize: 12, marginLeft: "auto" }}>
                {event.instances.length} 次开放
                {event.recurring ? " · 常驻轮换" : ""}
              </span>
            </summary>

            {event.shopNames.length > 0 && (
              <div className="chip-row" style={{ marginTop: 12 }}>
                {event.shopNames.map((name) => (
                  <span className="chip" key={name}>
                    {name}
                  </span>
                ))}
              </div>
            )}

            <div style={{ marginTop: 12 }}>
              {event.instances.slice(0, 12).map((inst) => (
                <div className="revisit-row" key={inst.guid}>
                  <span className="revisit-date">{shortDate(inst.start)}</span>
                  <span className="revisit-name">
                    {shortDate(inst.end)} 结束
                    {inst.live ? " · 进行中" : ""}
                  </span>
                  <span className="revisit-kind">
                    {inst.spiritCount} 先祖 / {inst.shops.length} 商店
                  </span>
                </div>
              ))}
              {event.instances.length > 12 && (
                <div className="revisit-row">
                  <span className="revisit-date" />
                  <span className="revisit-name" style={{ color: "var(--muted)" }}>
                    还有 {event.instances.length - 12} 次更早的记录
                  </span>
                </div>
              )}
            </div>
          </details>
        ))}
      </div>

      <p className="page-sub" style={{ marginTop: 24 }}>
        商店条目对应活动期间开放的道具柜台；想按先祖看树，去{" "}
        <Link href="/spirits">先祖图鉴</Link>。
        {stale ? "" : ""}
      </p>
    </>
  );
}
