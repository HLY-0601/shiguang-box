import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 静态导出：产物是纯 HTML/CSS/JS，可直接托管在 GitHub Pages 子路径下。
  output: "export",
  trailingSlash: true,
  basePath: "/shiguang-box/planner",
  images: {
    unoptimized: true,
    remotePatterns: [
      { protocol: "https", hostname: "sky-planner.com" },
      { protocol: "https", hostname: "static.wikia.nocookie.net" },
    ],
  },
  reactStrictMode: true,
};

export default nextConfig;
