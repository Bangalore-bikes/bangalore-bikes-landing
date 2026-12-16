import type { NextConfig } from "next";
import { SECURITY_HEADERS } from "./src/lib/security/headers";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["@libsql/client"],
  async redirects() {
    // The place directory moved from /destinations/saved to /destinations;
    // keep every shared link working.
    return [
      {
        source: "/destinations/saved",
        destination: "/destinations",
        permanent: true,
      },
      {
        source: "/destinations/saved/:slug",
        destination: "/destinations/:slug",
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: "/:path*",
        headers: SECURITY_HEADERS,
      },
    ];
  },
  images: {
    // AVIF first: the same hero comes down roughly a third smaller than WebP,
    // which is the single biggest LCP input on the homepage.
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "preview.redd.it",
      },
      {
        protocol: "https",
        hostname: "external-preview.redd.it",
      },
      {
        protocol: "https",
        hostname: "i.redd.it",
      },
    ],
  },
};

export default nextConfig;
