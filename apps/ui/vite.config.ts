import { boardgameFeedback } from "@stefan.inc/boardgame-engine/vite";
import { feedbackEngine } from "@stefan.inc/feedback-engine/vite";
import adapter from "@sveltejs/adapter-static";
import { sveltekit } from "@sveltejs/kit/vite";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import env from "./env.ts";

export default defineConfig({
  define: {
    __SIGNAL_URL__: JSON.stringify("/signal"),
  },
  plugins: [
    tailwindcss(),
    sveltekit({
      preprocess: [boardgameFeedback(), feedbackEngine()],
      adapter: adapter({
        fallback: "index.html",
      }),
      compilerOptions: {
        warningFilter: (warning) => !warning.code.startsWith("a11y_"),
      },
    }),
  ],
  build: {
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            {
              name: "game-archive",
              test: /packages\/game\/src\/content\/archive\.generated/,
              priority: 30,
            },
            {
              name: "game-engine",
              test: /packages\/game\/src\/(?!playtest\.ts$)/,
              priority: 20,
            },
            {
              name: "feedback-engine",
              test: /@stefan\.inc\/feedback-engine|modern-screenshot|dom-accessibility-api/,
              priority: 25,
            },
            {
              name: "boardgame-engine",
              test: /@stefan\.inc\/boardgame-engine/,
              priority: 20,
            },
            {
              name: "three",
              test: /node_modules\/(three|@threlte)\//,
              priority: 20,
            },
            {
              name: "world-map-data",
              test: /world-atlas|d3-geo|topojson-client/,
              priority: 20,
            },
          ],
        },
      },
    },
  },
  clearScreen: false,
  optimizeDeps: {
    exclude: ["@tanstack/svelte-query", "@stefan.inc/boardgame-engine/svelte"],
  },
  server: {
    hmr: process.env.VITE_NO_HMR === "1" ? false : undefined,
    watch: { ignored: ["**/build/**"] },
    allowedHosts: env.UI_HOST ? [env.UI_HOST] : undefined,
    port: env.UI_PORT,
    strictPort: true,
    proxy: {
      "/api": {
        target: env.API_URL,
        changeOrigin: true,
        secure: false,
      },
      "/signal": {
        target: env.API_URL,
        ws: true,
        changeOrigin: true,
        secure: false,
      },
    },
  },
});
