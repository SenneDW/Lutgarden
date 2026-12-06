import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    // three.js alone is ~600 kB; one chunk of ~1.2 MB (~330 kB gzipped) is fine for a game.
    chunkSizeWarningLimit: 1500,
  },
  test: {
    environment: "node",
  },
});
