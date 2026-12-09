import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    // A bad on-disk Turbopack dev cache froze the laptop twice (Next 16 keeps it by default); dev only.
    turbopackFileSystemCacheForDev: false,
    serverActions: {
      bodySizeLimit: "25mb",
    },
  },
  outputFileTracingIncludes: {
    "/**": ["./public/attachments/**/*"],
  },
  async headers() {
    return [
      {
        source: "/embed/:path*",
        headers: [
          { key: "X-Frame-Options", value: "ALLOWALL" },
          { key: "Content-Security-Policy", value: "frame-ancestors *" },
        ],
      },
    ];
  },
};

export default nextConfig;
