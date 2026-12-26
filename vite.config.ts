import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Published by GitHub Pages at https://brillaintpala.github.io/Gedi-runner/
const pagesBase = "/Gedi-runner/";

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  base: command === "build" ? pagesBase : "/",
  plugins: [react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    // Pages is configured to publish this folder, not the Vite source.
    outDir: "docs",
    emptyOutDir: true,
  },
}));
