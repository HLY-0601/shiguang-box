"use client";

import { useEffect, useRef, useState } from "react";

import {
  useProgressActions,
  useProgressSave,
} from "@/hooks/use-progress";
import { parseProgress, serializeProgress } from "@/lib/progress";

interface Props {
  /** Every item GUID the app can represent, for the "N / M" readout. */
  totalItems: number;
}

/**
 * Export / import / reset for the local progress save.
 *
 * Mounts as "loading" on the server and on the first client render so the
 * markup matches, then swaps in the real counts once localStorage has been
 * read.
 */
export function ProgressTools({ totalItems }: Props) {
  const save = useProgressSave();
  const { clearProgress, importProgress } = useProgressActions();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [mounted, setMounted] = useState(false);
  const [message, setMessage] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  useEffect(() => setMounted(true), []);

  const owned = save.ownedItems.length;

  function onExport() {
    const blob = new Blob([serializeProgress(save)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    const stamp = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.download = `sky-planner-progress-${stamp}.json`;
    link.click();
    URL.revokeObjectURL(url);
    setMessage({ kind: "ok", text: `已导出 ${owned} 件` });
  }

  async function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const text = await file.text();
    const result = parseProgress(text);
    if (!result.ok) {
      setMessage({ kind: "err", text: result.error });
      return;
    }
    importProgress(result.save);
    setMessage({ kind: "ok", text: `已导入 ${result.save.ownedItems.length} 件` });
  }

  function onReset() {
    if (!window.confirm("清空全部收集进度？这一操作没法撤销。")) return;
    clearProgress();
    setMessage({ kind: "ok", text: "已清空" });
  }

  return (
    <div className="progress-tools">
      <div className="progress-tools-count">
        {mounted ? (
          <>
            已标记 <b>{owned}</b> / {totalItems} 件
            {save.updatedAt ? (
              <span className="progress-tools-time">
                {" · "}最后更新 {save.updatedAt.slice(0, 10)}
              </span>
            ) : null}
          </>
        ) : (
          <span style={{ color: "var(--muted)" }}>读取本地进度…</span>
        )}
      </div>

      <div className="progress-tools-actions">
        <button type="button" className="btn" onClick={onExport} disabled={!mounted}>
          导出存档
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => fileRef.current?.click()}
          disabled={!mounted}
        >
          导入存档
        </button>
        <button
          type="button"
          className="btn btn-quiet"
          onClick={onReset}
          disabled={!mounted || owned === 0}
        >
          清空
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json,.json"
          hidden
          onChange={onPick}
        />
      </div>

      {message ? (
        <div
          className="progress-tools-msg"
          data-kind={message.kind}
          role={message.kind === "err" ? "alert" : "status"}
        >
          {message.text}
        </div>
      ) : null}
    </div>
  );
}
