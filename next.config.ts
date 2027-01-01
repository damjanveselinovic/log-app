import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Development only: lets a phone on the same Wi-Fi open the dev server by the
  // laptop's LAN address (e.g. http://192.168.1.x:3001). Has no effect in production.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*"],
  // Basic hardening for every response: no framing, no MIME sniffing, no referrer
  // leaking to other sites (e.g. Wikipedia links), no camera/mic APIs; location only for
  // this site itself ("Use current location" for photos).
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "same-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
