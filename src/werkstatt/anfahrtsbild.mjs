// Run from the repository root with Bun and a local Vite origin as the optional argument.
import { chromium } from "playwright";
import { Browser, detectBrowserPlatform, getInstalledBrowsers } from "@puppeteer/browsers";
import { homedir } from "node:os";
import { join } from "node:path";
import { writeFile } from "node:fs/promises";

const cacheDir = process.env.PUPPETEER_CACHE_DIR ?? join(homedir(), ".cache", "puppeteer");
const chrome = (await getInstalledBrowsers({ cacheDir }))
  .filter((b) => b.browser === Browser.CHROME && b.platform === detectBrowserPlatform())
  .sort((a, b) => a.buildId.localeCompare(b.buildId, "en", { numeric: true }))
  .at(-1);
const browser = await chromium.launch({
  executablePath: chrome?.executablePath,
  args: ["--use-mock-keychain", "--password-store=basic", "--enable-unsafe-swiftshader"],
});
const namen = [
  "bergehof",
  "biome",
  "aussenhoefe",
  "faehrkai",
  "holztransport",
  "packeiskai",
  "blechspuren",
  "kleinteile",
];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 640 }, deviceScaleFactor: 1 });
  await page.goto((process.argv[2] ?? "http://127.0.0.1:5173") + "/examples/restwert/bahnen.json");
  const pictures = await page.evaluate(async (namen) => {
    const dir = "/examples/restwert/";
    const { ComicRenderer } = await import(dir + "comic-renderer.ts");
    const { surface } = await import(dir + "werkstatt/bildflaeche.ts");
    const { DETAIL, APRON, BOTTOM } = await import(dir + "bildraum.ts");
    const { modelle } = await import(dir + "anfahrtsbild-requisiten.ts");
    const libraries = await Promise.all(
      namen.map(async (name) => (await fetch(dir + "assets/" + name + ".bin")).arrayBuffer()),
    );
    const renderer = new ComicRenderer();
    renderer.load(...libraries);
    const tracks = { compose() {}, texture: { canvas: document.createElement("canvas") }, revision: 0 };
    /** @param {HTMLCanvasElement} canvas */
    const encode = (canvas) => canvas.toDataURL("image/webp", 0.98).split(",")[1];
    /** @param {CanvasRenderingContext2D} ctx */
    function clipped(ctx) {
      const { width: w, height: h } = ctx.canvas;
      const data = ctx.getImageData(0, 0, w, h).data;
      /** @param {number} x @param {number} y */
      const visible = (x, y) => data[(y * w + x) * 4 + 3] >= 28;
      for (let x = 0; x < w; x++)
        if (visible(x, 1) || visible(x, 0) || visible(x, h - 2) || visible(x, h - 1)) return true;
      for (let y = 0; y < h; y++)
        if (visible(1, y) || visible(0, y) || visible(w - 1, y) || visible(w - 2, y)) return true;
      return false;
    }
    /** @param {CanvasRenderingContext2D} tile @param {number} size @param {string} mesh @param {number} angle @param {number} pivot */
    function render(tile, size, mesh, angle, pivot) {
      const side = tile.canvas.width / DETAIL;
      tile.clearRect(0, 0, tile.canvas.width, tile.canvas.height);
      renderer.render(
        tile,
        side - APRON - BOTTOM,
        [{ mesh, size, angle, x: side / 2, y: pivot - APRON }],
        null,
        tracks,
      );
    }
    const tile = surface(96, 96),
      atlas = surface(96 * 8, 96 * Math.ceil((modelle.length * 2) / 8));
    for (let i = 0; i < modelle.length * 2; i++) {
      const mesh = modelle[i >> 1],
        angle = [-0.26, 0.81][i % 2];
      let size = 8.5;
      for (let retry = 0; retry < 5; retry++) {
        render(tile, size, mesh, angle, 96 * 0.66);
        if (!clipped(tile)) break;
        size *= 0.8;
      }
      atlas.drawImage(tile.canvas, (i % 8) * 192, Math.floor(i / 8) * 192);
    }
    const frame = surface(48, 48),
      car = surface(48 * 8, 48 * 8);
    for (let i = 0; i < 64; i++) {
      render(frame, 7.3, "car", (i * Math.PI) / 32, 24);
      car.drawImage(frame.canvas, (i % 8) * 96, Math.floor(i / 8) * 96);
    }
    renderer.destroy();
    return { requisiten: encode(atlas.canvas), wagen: encode(car.canvas) };
  }, namen);
  for (const [name, data] of Object.entries(pictures)) {
    await writeFile(
      new URL("../assets/anfahrtsbild-" + name + ".webp", import.meta.url),
      Buffer.from(data, "base64"),
    );
  }
} finally {
  await browser.close();
}
