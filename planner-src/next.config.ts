import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The dataset is read on the server only; nothing here needs a client bundle.
  reactStrictMode: true,
  images: {
    // Spirit and item icons come from the SkyGame-Data mirrors.
    remotePatterns: [
      { protocol: "https", hostname: "sky-planner.com" },
      { protocol: "https", hostname: "static.wikia.nocookie.net" },
    ],
  },
};

export default nextConfig;
