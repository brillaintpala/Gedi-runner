import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// GitHub Pages publishes the branch root, so the committed index.html is the
// production build. Local dev serves the source template instead.
function devTemplate(): Plugin {
  return {
    name: "dev-template-index",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        const [pathName, query] = (req.url ?? "").split("?");
        if (pathName === "/" || pathName === "/index.html") {
          req.url = "/index.template.html" + (query ? `?${query}` : "");
        }
        next();
      });
    },
  };
}

// https://vite.dev/config/
export default defineConfig(({ command }) => ({
  // Project site: https://brillaintpala.github.io/Gedi-runner/
  base: command === "build" ? "/Gedi-runner/" : "/",
  plugins: [devTemplate(), react(), tailwindcss(), viteSingleFile()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  build: {
    outDir: "dist",
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(__dirname, "index.template.html"),
    },
  },
}));
