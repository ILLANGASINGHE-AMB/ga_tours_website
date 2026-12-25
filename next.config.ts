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
    const isProd = process.env.NODE_ENV === "production";
    const csp = [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline' https://translate.google.com https://translate.googleapis.com https://www.gstatic.com" + (isProd ? "" : " 'unsafe-eval'"),
      "style-src 'self' 'unsafe-inline' https://www.gstatic.com https://translate.googleapis.com https://fonts.googleapis.com",
      "img-src 'self' data: blob: https:",
      "media-src 'self' blob: https:",
      "font-src 'self' data: https://fonts.gstatic.com",
      "connect-src 'self' https://*.supabase.co https://translate.googleapis.com https://translate-pa.googleapis.com",
      "frame-src 'self' https://translate.google.com",
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
      ...(isProd ? ["upgrade-insecure-requests"] : []),
    ].join("; ");

    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: csp },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "X-DNS-Prefetch-Control", value: "off" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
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
      {
        source: "/(favicon\\.ico|apple-touch-icon\\.png|icon-48\\.png|icon-96\\.png|icon-144\\.png|icon-192\\.png|icon-512\\.png|manifest\\.webmanifest)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" },
        ],
      },
    ];
  },
  images: {
    unoptimized: true,
    qualities: [75, 90],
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

