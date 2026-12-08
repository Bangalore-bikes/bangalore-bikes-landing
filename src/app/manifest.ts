import type { MetadataRoute } from "next";

import { siteName } from "@/lib/siteMetadata";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: siteName,
    short_name: "BLR Bikes",
    description:
      "Community hub for Bengaluru motorcycle riders: weekend routes, ride handbook, destination records, and rider reports.",
    start_url: "/",
    display: "standalone",
    background_color: "#141414",
    theme_color: "#fcbc04",
    lang: "en-IN",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "any",
        type: "image/x-icon",
      },
      {
        src: "/logo-max-res.jpeg",
        sizes: "512x512",
        type: "image/jpeg",
      },
    ],
  };
}
