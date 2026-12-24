import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  compress: true,
  // Lets a second dev/build run (e.g. automated checks) use its own build folder so it never
  // overwrites the .next folder your running dev server depends on.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async redirects() {
    return [{ source: "/book", destination: "/contact", permanent: true }];
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
        ],
      },
      {
        source: "/images/(.*)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" },
        ],
      },
      {
        source: "/videos/(.*)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" },
        ],
      },
    ];
  },
  images: {
    unoptimized: true,
  },
  // Admin saves write data/db.json and uploads/*. Don't let the dev server treat those as source
  // changes (it would rebuild and refresh the page after every save).
  webpack(config) {
    const extra = ["**/data/**", "**/uploads/**", "**/node_modules/**", "**/.next/**"];
    const current = config.watchOptions?.ignored;
    config.watchOptions = {
      ...config.watchOptions,
      ignored: [...(Array.isArray(current) ? current : current ? [current] : []), ...extra].filter(
        (x: unknown) => typeof x === "string" && x.length > 0
      ),
    };
    return config;
  },
  experimental: {
    serverActions: {
      bodySizeLimit: "10mb",
    },
  },
};

export default nextConfig;

