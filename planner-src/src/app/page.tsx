import Link from "next/link";

import { CostChips } from "@/components/cost-chips";
import { getSkyData } from "@/lib/sky-data";
import {
  daysBetween,
  isWithin,
  nextTravelingStart,
  skyToday,
  travelingSpiritEnd,
} from "@/lib/sky-date";
import { shortDate } from "@/lib/sky-date";

export const dynamic = "force-dynamic";

export default function HomePage() {
  const data = getSkyData();
  const today = skyToday();

  const season =
    [...data.seasons].reverse().find((entry) => isWithin(today, entry.start, entry.end)) ??
    data.seasons[data.seasons.length - 1];

  const seasonDaysLeft = daysBetween(today, season.end) + 1;
  const seasonLength = daysBetween(season.start, season.end) + 1;
  const seasonProgress = Math.min(
    100,
    Math.max(0, Math.round(((seasonLength - seasonDaysLeft + 1) / seasonLength) * 100)),
  );

  const traveling = data.revisits.filter((visit) => visit.kind === "traveling");
  const active = traveling.find((visit) => isWithin(today, visit.start, visit.end));
  const last = traveling[traveling.length - 1];
  const nextStart = last ? nextTravelingStart(last.start, today) : null;
  const nextEnd = nextStart ? travelingSpiritEnd(nextStart) : null;
  const daysToNext = nextStart ? daysBetween(today, nextStart) : 0;

  const recent = [...data.revisits].slice(-9).reverse();
  const upcomingSeasons = data.seasons.slice(-3).reverse();

  return (
    <>
      <h1 className="page-title">今天的光遇</h1>
      <p className="page-sub">
        Sky 时间 {today}（洛杉矶） · 共 {data.spirits.length} 位先祖、
        {data.treesByGuid.size} 棵先祖树、{data.itemsByGuid.size} 件物品
      </p>

      <div className="grid grid-2">
        <section className="card">
          <div className="section-label" style={{ margin: "0 0 12px" }}>
            当前季节 · 第 {season.number} 季
          </div>
          <div className="season-head">
            {season.iconUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="season-icon" src={season.iconUrl} alt="" />
            ) : null}
            <div>
              <div className="season-name">{season.nameZh ?? season.name}</div>
              <div className="season-meta">
                {shortDate(season.start)} – {shortDate(season.end)} · 还剩{" "}
                <b>{seasonDaysLeft}</b> 天 · {season.spiritGuids.length} 位先祖
              </div>
            </div>
          </div>
          <div className="bar">
            <i style={{ width: `${seasonProgress}%` }} />
          </div>
          <div className="season-meta" style={{ marginTop: 8 }}>
            已过 {seasonProgress}%（{seasonLength} 天）
          </div>
        </section>

        <section className="card">
          <div className="section-label" style={{ margin: "0 0 12px" }}>
            复刻先祖
          </div>
          {active ? (
            <>
              <div className="big-count">
                {daysBetween(today, active.end) + 1}
                <small>天后结束</small>
              </div>
              <div className="season-meta">
                正在来访：{active.spiritNameZh ?? active.spiritName} ·{" "}
                {shortDate(active.start)} – {shortDate(active.end)}
              </div>
            </>
          ) : nextStart && nextEnd ? (
            <>
              <div className="big-count">
                {daysToNext}
                <small>天后下次来访</small>
              </div>
              <div className="season-meta">
                预计 {shortDate(nextStart)} – {shortDate(nextEnd)}（按 14 天周期推算）
              </div>
            </>
          ) : (
            <div className="empty">数据集里还没有复刻记录</div>
          )}
          {last ? (
            <div className="season-meta" style={{ marginTop: 12 }}>
              上一次：{last.spiritNameZh ?? last.spiritName} · {shortDate(last.start)} –{" "}
              {shortDate(last.end)}
            </div>
          ) : null}
        </section>
      </div>

      <div className="section-label">最近的来访</div>
      <section className="card" style={{ padding: "6px 20px" }}>
        {recent.map((visit) => (
          <div className="revisit-row" key={visit.guid}>
            <span className="revisit-date">
              {shortDate(visit.start)} – {shortDate(visit.end)}
            </span>
            <Link href={`/spirits/${visit.spiritGuid}`} className="revisit-name">
              {visit.spiritNameZh ?? visit.spiritName}
            </Link>
            <span className="revisit-kind">
              {visit.kind === "traveling" ? "复刻先祖" : "特殊来访"}
            </span>
          </div>
        ))}
      </section>

      <div className="section-label">最近三个季节</div>
      <div className="grid grid-2">
        {upcomingSeasons.map((entry) => (
          <section className="card" key={entry.guid}>
            <div className="season-meta">
              第 {entry.number} 季 · {shortDate(entry.start)} – {shortDate(entry.end)}
            </div>
            <div className="season-name" style={{ fontSize: 16 }}>
              {entry.nameZh ?? entry.shortName ?? entry.name}
            </div>
            <div className="season-meta">{entry.spiritGuids.length} 位先祖</div>
          </section>
        ))}
      </div>

      <div className="section-label">费用速览</div>
      <section className="card">
        <div className="season-meta" style={{ marginBottom: 10 }}>
          全部先祖树合计（不含活动商店树）
        </div>
        <CostChips cost={totalOfTrees()} />
      </section>
    </>
  );
}

/** Strips the currency totals of every spirit-attached tree. */
function totalOfTrees(): Record<string, number> {
  const data = getSkyData();
  const totals: Record<string, number> = { c: 0, ac: 0, sc: 0, ec: 0, h: 0, sh: 0 };
  for (const spirit of data.spirits) {
    for (const key of Object.keys(totals)) {
      totals[key] += spirit.total[key as keyof typeof spirit.total];
    }
  }
  return totals;
}
