import * as path from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

import { preloadLocalesPlugin } from "./config/preloadLocalesPlugin.ts";
import { releasesPlugin } from "./config/releasesPlugin.ts";
import { setupQrPlugin } from "./config/setupQrPlugin.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react({
      babel: {
        plugins: ["babel-plugin-react-compiler"],
      },
    }),
    tailwindcss(),
    releasesPlugin(__dirname),
    preloadLocalesPlugin(),
    setupQrPlugin(),
  ],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    // esptool-js (with its stub flashers) is one lazy chunk loaded only when
    // a flash starts.
    chunkSizeWarningLimit: 700,
  },
});
