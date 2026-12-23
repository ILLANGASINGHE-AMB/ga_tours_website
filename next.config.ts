import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [{
      source: "/images/ga-cloud-bank.webp",
      headers: [{ key: "Cache-Control", value: "public, max-age=86400" }],
    }];
  },
  images: {
    unoptimized: true,
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;

