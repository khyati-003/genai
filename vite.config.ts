import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// The client runs on 5173 in development and proxies API calls to the Bun
// server on 8787. In production the Bun server serves the built `dist/` folder
// itself, so no proxy is involved.
export default defineConfig({
  plugins: [react()],
  server: {
    host: "127.0.0.1",
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8787",
        changeOrigin: false,
      },
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
  },
});
