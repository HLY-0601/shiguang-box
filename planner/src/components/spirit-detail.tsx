"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import { CostChips } from "@/components/cost-chips";
import { useOwnedItems, useProgressActions } from "@/hooks/use-progress";
import { REVISION_LABELS, SPIRIT_TYPE_LABELS } from "@/lib/sky-labels";
import { computeProgress, flattenNodes } from "@/lib/tree";
import { layoutStandardTree, layoutTieredTree } from "@/lib/tree-layout";
import type { Guid } from "@/types/sky";
import type { SpiritDetailData } from "@/types/sky-dto";

const GRID_STYLE = { gridTemplateColumns: "repeat(3, minmax(86px, 104px))" } as const;

interface Props {
  data: SpiritDetailData;
  autoUnlocked: Guid[];
}

export function SpiritDetail({ data, autoUnlocked }: Props) {
  const { spirit, treeViews, trees, nodesItems, visits } = data;
  const [activeIndex, setActiveIndex] = useState(0);
  const owned = useOwnedItems(autoUnlocked);
  const { toggleItemsOwned } = useProgressActions();

  const tree = treeViews[activeIndex];
  const collapsed = useMemo(() => new Set<Guid>(), []);

  const layout = useMemo(() => {
    if (!tree) return null;
    if (tree.root) return layoutStandardTree(tree.root, collapsed);
    if (tree.tiers) return layoutTieredTree(tree.tiers.map((tier) => tier.rows), collapsed);
    return null;
  }, [tree, collapsed]);

  const stats = useMemo(() => {
    if (!tree) return null;
    return computeProgress(flattenNodes(tree), owned);
  }, [tree, owned]);

  return (
    <>
      <p className="page-sub" style={{ marginTop: 24 }}>
        <Link href="/spirits">← 先祖图鉴</Link>
      </p>

      <section className="card">
        <div className="season-head">
          {spirit.imageUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img className="season-icon" src={spirit.imageUrl} alt="" />
          ) : null}
          <div>
            <div className="season-name">{spirit.nameZh ?? spirit.name}</div>
            {spirit.nameZh ? (
              <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 4 }}>
                {spirit.name}
              </div>
            ) : null}
            <div className="season-meta">
              {SPIRIT_TYPE_LABELS[spirit.type]}
              {spirit.seasonShortName ? ` · ${spirit.seasonNameZh ?? spirit.seasonShortName}` : ""}
              {` · ${spirit.nodeCount} 个节点`}
              {visits.length ? ` · 来访 ${visits.length} 次` : " · 尚未复刻"}
            </div>
          </div>
        </div>

        {stats ? (
          <div className="stat-row">
            <div className="stat">
              <div className="stat-num">{stats.totalNodes}</div>
              <div className="stat-label">节点</div>
            </div>
            <div className="stat">
              <div className="stat-num">{stats.ownedNodes}</div>
              <div className="stat-label">已解锁</div>
            </div>
            <div className="stat">
              <div className="stat-num">{stats.totalNodes - stats.ownedNodes}</div>
              <div className="stat-label">还差</div>
            </div>
          </div>
        ) : null}

        <div style={{ marginTop: 16 }}>
          <div className="season-meta" style={{ marginBottom: 6 }}>
            整棵树
          </div>
          {stats ? <CostChips cost={stats.total} /> : null}
          <div className="season-meta" style={{ marginTop: 10, marginBottom: 6 }}>
            还没解锁的部分
          </div>
          {stats ? <CostChips cost={stats.remaining} empty="已全部解锁" /> : null}
        </div>
      </section>

      {trees.length > 1 ? (
        <div className="chip-row" style={{ marginTop: 18 }}>
          {trees.map((option, index) => (
            <button
              key={option.guid}
              type="button"
              className="chip"
              data-on={index === activeIndex}
              onClick={() => setActiveIndex(index)}
            >
              {option.revisionType
                ? REVISION_LABELS[option.revisionType]
                : index === 0
                  ? "基础版"
                  : `版本 ${index + 1}`}
              {` · ${option.nodeCount}`}
            </button>
          ))}
        </div>
      ) : null}

      <div className="section-label">先祖树 · 点节点标记已解锁</div>
      <section className="card">
        {layout ? (
          <div className="tree-wrap">
            <div
              className="tree-grid"
              style={{ ...GRID_STYLE, rowGap: 10 }}
            >
              {layout.nodes.map((positioned) => {
                const node = positioned.node;
                const item = nodesItems[node.itemGuid];
                const isOwned = owned.has(node.itemGuid);
                return (
                  <button
                    key={node.guid}
                    type="button"
                    className="tree-node"
                    data-owned={isOwned}
                    style={{
                      gridColumn: Math.round(positioned.col) + 1,
                      gridRow: positioned.row + 1,
                    }}
                    onClick={() => toggleItemsOwned([node.itemGuid])}
                    title={item ? item.name : node.itemGuid}
                  >
                    {item?.icon ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        className="tree-node-img"
                        src={item.icon}
                        alt=""
                        onError={(event) => {
                          event.currentTarget.style.visibility = "hidden";
                        }}
                      />
                    ) : (
                      <span className="tree-node-img" />
                    )}
                    <span className="tree-node-name">
                      {item ? (item.nameZh ?? item.name) : node.itemGuid}
                    </span>
                    {isOwned ? (
                      <span className="cost">✓ 已拥有</span>
                    ) : Object.keys(node.cost).length ? (
                      <CostChips cost={node.cost} />
                    ) : (
                      <span className="cost">免费</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="empty">这棵树没有节点数据。</div>
        )}
      </section>

      {visits.length ? (
        <>
          <div className="section-label">来访记录</div>
          <section className="card" style={{ padding: "6px 20px" }}>
            {[...visits].reverse().map((visit) => (
              <div className="revisit-row" key={visit.guid}>
                <span className="revisit-date">
                  {visit.start} – {visit.end}
                </span>
                <span>{visit.kind === "traveling" ? "复刻先祖" : "特殊来访"}</span>
              </div>
            ))}
          </section>
        </>
      ) : null}
    </>
  );
}
