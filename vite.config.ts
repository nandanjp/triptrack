import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { themeInitScript } from "@kujoforall/paper-ui/lib/theme";
import { defineConfig } from "vite";

export default defineConfig({
  root: "web",
  plugins: [
    react(),
    tailwindcss(),
    {
      // The kit's theme script, run before first paint so a dark-mode reload does not
      // flash white. Written by the kit, with this app's key, so it cannot drift.
      name: "theme-init",
      transformIndexHtml: (html) => html.replace("<!-- theme-init: the kit's themeInitScript, put here by vite.config.ts before first paint. -->", `<script>${themeInitScript("triptrack-theme")}</script>`),
    },
  ],
  resolve: {
    alias: {
      // Matches the tsconfig path, so this app's own files import as @/components/….
      "@": fileURLToPath(new URL("./web/src", import.meta.url)),
    },
  },
  build: {
    // Served by Hono from the same container; see src/index.ts.
    outDir: "../dist/public",
    emptyOutDir: true,
  },
  server: {
    // `npm run dev:web` talks to `npm run dev`.
    // The browser's own host is passed through (the short form rewrites it to the
    // target), since the API builds absolute URLs from it: Google's redirect back
    // after signing in, and invite and share links.
    proxy: {
      "/health": { target: "http://localhost:8080", changeOrigin: false },
      "/api": { target: "http://localhost:8080", changeOrigin: false },
    },
  },
});
