import type { Metadata } from "next";
import Link from "next/link";

import { DATA_SOURCE } from "@/lib/data-version";

import "./globals.css";

export const metadata: Metadata = {
  title: "Sky Planner · 光遇数据",
  description:
    "光·遇先祖树、季节与复刻排期，数据来自 SkyGame-Data（MIT）。非官方粉丝工具。",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="zh-CN">
      <body>
        <header className="site-header">
          <div className="wrap">
            <Link href="/" className="site-brand">
              Sky <span>Planner</span>
            </Link>
            <nav className="site-nav">
              <Link href="/">首页</Link>
              <Link href="/spirits">先祖图鉴</Link>
              <Link href="/events">活动与商店</Link>
              <Link href="/shards">碎石预报</Link>
            </nav>
          </div>
        </header>

        <main className="wrap">{children}</main>

        <footer className="site-footer">
          <div className="wrap">
            非官方粉丝工具 · 数据来源{" "}
            <a href={DATA_SOURCE.url} target="_blank" rel="noreferrer">
              {DATA_SOURCE.package}@{DATA_SOURCE.version}
            </a>{" "}
            （{DATA_SOURCE.license}）· 与 thatgamecompany 无关
          </div>
        </footer>
      </body>
    </html>
  );
}
