import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: "autoUpdate",
      // Ana chunk 2 MiB workbox sınırını aşıyor (Ionic + app); 3 MiB yeterli.
      workbox: { maximumFileSizeToCacheInBytes: 3 * 1024 * 1024 },
      manifest: {
        name: "Bulmacanya",
        short_name: "Bulmacanya",
        lang: "tr",
        display: "standalone",
        theme_color: "#4f46e5",
        background_color: "#ffffff",
        icons: [
          { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
          { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        ],
      },
    }),
  ],
});
