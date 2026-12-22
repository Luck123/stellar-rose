import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { viteSingleFile } from "vite-plugin-singlefile";

export default defineConfig({
  root: "src", base: "./",
  build: { outDir: "../dist", emptyOutDir: true, chunkSizeWarningLimit: 2200 },
  server: { host: "127.0.0.1", allowedHosts: ["terminal.local"] },
  plugins: [react(), viteSingleFile()],
});
