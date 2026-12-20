import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      // Renders never change once published: let browsers and CDNs cache them for a year.
      { source: "/projects/:project/:kind/:file", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
      // Only the embed route may be framed by other sites.
      { source: "/((?!embed).*)", headers: [{ key: "X-Frame-Options", value: "SAMEORIGIN" }] },
    ];
  },
};

export default nextConfig;
