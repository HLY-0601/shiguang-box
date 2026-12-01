"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { CostChips } from "@/components/cost-chips";
import { useOwnedItems } from "@/hooks/use-progress";
import { SPIRIT_FILTER_TYPES, SPIRIT_TYPE_LABELS } from "@/lib/sky-labels";
import type { Guid } from "@/types/sky";
import type { SeasonOption, SpiritListItem } from "@/types/sky-dto";
import type { RawSpiritType } from "@/types/sky-raw";

interface Props {
  spirits: SpiritListItem[];
  seasons: SeasonOption[];
  autoUnlocked: Guid[];
}

export function SpiritBrowser({ spirits, seasons, autoUnlocked }: Props) {
  const [query, setQuery] = useState("");
  const [type, setType] = useState<RawSpiritType | "all">("all");
  const [season, setSeason] = useState<string>("all");
  const owned = useOwnedItems(autoUnlocked);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return spirits.filter((spirit) => {
      if (type !== "all" && spirit.type !== type) return false;
      if (season !== "all" && spirit.seasonGuid !== season) return false;
      if (!needle) return true;
      const haystack = [spirit.name, spirit.nameZh ?? "", spirit.seasonShortName ?? ""]
        .join(" ")
        .toLowerCase();
      return needle.split(/\s+/).every((token) => haystack.includes(token));
    });
  }, [spirits, query, type, season]);

  return (
    <>
      <h1 className="page-title">先祖图鉴</h1>
      <p className="page-sub">
        {spirits.length} 位有树的先祖，按类型和季节筛选，点进去看树和花费。
      </p>

      <div className="toolbar">
        <input
          className="input"
          placeholder="搜先祖名…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        <select
          className="select"
          value={season}
          onChange={(event) => setSeason(event.target.value)}
        >
          <option value="all">全部季节</option>
          {seasons.map((entry) => (
            <option key={entry.guid} value={entry.guid}>
              第 {entry.number} 季 · {entry.nameZh ?? entry.shortName}
            </option>
          ))}
        </select>
      </div>

      <div className="chip-row" style={{ marginBottom: 18 }}>
        <button
          type="button"
          className="chip"
          data-on={type === "all"}
          onClick={() => setType("all")}
        >
          全部
        </button>
        {SPIRIT_FILTER_TYPES.map((entry) => (
          <button
            key={entry}
            type="button"
            className="chip"
            data-on={type === entry}
            onClick={() => setType(entry)}
          >
            {SPIRIT_TYPE_LABELS[entry]}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty">没有匹配的先祖，换个词试试。</div>
      ) : (
        <div className="spirit-grid">
          {filtered.map((spirit) => {
            const ownedCount = spirit.itemGuids.filter((guid) => owned.has(guid)).length;
            const percent = spirit.itemGuids.length
              ? Math.round((ownedCount / spirit.itemGuids.length) * 100)
              : 0;
            return (
              <Link className="spirit-card" key={spirit.guid} href={`/spirits/${spirit.guid}`}>
                {spirit.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img className="spirit-avatar" src={spirit.imageUrl} alt="" />
                ) : (
                  <span className="spirit-avatar" />
                )}
                <div className="spirit-card-body">
                  <div className="spirit-card-name">{spirit.nameZh ?? spirit.name}</div>
                  <div className="spirit-card-meta">
                    {spirit.seasonShortName ?? "常驻"} · {spirit.itemGuids.length} 件 ·{" "}
                    {ownedCount > 0 ? `${percent}%` : <CostChips cost={spirit.total} />}
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </>
  );
}
