import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Calcetto Manager",
    short_name: "Calcetto",
    start_url: "/",
    display: "standalone",
    background_color: "#070c0a",
    theme_color: "#070c0a",
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
