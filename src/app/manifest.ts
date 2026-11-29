import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Wordwise — Daily Vocabulary and Study Tools",
    short_name: "Wordwise",
    description: "Build vocabulary and stay on track with Wordwise study tools.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#f7f5f0",
    theme_color: "#f7f5f0",
    icons: [
      { src: "/wordwise-app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/wordwise-app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
