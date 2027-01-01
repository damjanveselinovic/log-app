import type { MetadataRoute } from "next";

/*
 * Web app manifest (/manifest.webmanifest): lets the app be installed and open
 * full screen. Public on purpose (the OS fetches it without cookies); it holds
 * nothing private.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Log",
    short_name: "Log",
    description: "Personal daily log",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
