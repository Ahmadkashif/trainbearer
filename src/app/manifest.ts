import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Trainbearer", short_name: "Trainbearer", start_url: "/app", display: "standalone", background_color: "#F3F5FC", theme_color: "#1D3BB3",
    icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }],
  };
}
