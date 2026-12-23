import { defineConfig } from "vite";

export default defineConfig({
  // Relative paths, so the build runs under any address, such as GitHub Pages' /carambolide/.
  base: "./",
  build: {
    rolldownOptions: { input: ["index.html", "trailer/index.html"] },
    // Phaser alone is over 1 MB.
    chunkSizeWarningLimit: 2000,
    // Phaser's MIT and the font's OFL require their notices to ship with the game.
    license: { fileName: "licenses.md" },
  },
});
