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
  args: ["--use-mock-keychain", "--password-store=basic"],
});
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 900 }, deviceScaleFactor: 1 });
  await page.goto((process.argv[2] ?? "http://127.0.0.1:5173") + "/examples/restwert/bahnen.json");
  const pictures = await page.evaluate(async (ids) => {
    const base = "/examples/restwert/";
    const { ComicRenderer } = await import(base + "comic-renderer.ts");
    const { fixtures, scenery } = await import(base + "hofplan.ts");
    const { Sandgrube } = await import(base + "sandgrube.ts");
    const { mechanismSheet, deckPicture, surface } = await import(base + "werkstatt/bildflaeche.ts");
    const { smallPlates } = await import(base + "werkstatt/kleinteilbilder.ts");
    const { biomUmland } = await import(base + "biomkulisse.ts");
    const { DETAIL, WIDTH, RAND, APRON, BOTTOM, UMLAND } = await import(base + "bildraum.ts");
    const layouts = await (await fetch(base + "bahnen.json")).json();
    const libs = await Promise.all(
      ["bergehof", "biome", "aussenhoefe", "faehrkai", "holztransport", "packeiskai", "kleinteile"].map(
        async (name) => (await fetch(base + "assets/" + name + ".bin")).arrayBuffer(),
      ),
    );
    const renderer = new ComicRenderer();
    renderer.load(...libs);
    const tracks = { compose() {}, texture: { canvas: document.createElement("canvas") }, revision: 0 };
    /** @type {Record<string, string>} */
    const pictures = {};
    /** @param {HTMLCanvasElement} canvas */
    const webp = (canvas) => canvas.toDataURL("image/webp", 0.94).split(",")[1];
    Object.assign(pictures, smallPlates(renderer, tracks, layouts, ids, webp));
    for (const [id, course] of Object.entries(layouts)) {
      if (!course.kulisse || (ids.length && !ids.includes(id))) continue;
      for (const h of [180, 240]) {
        const height = h + APRON + BOTTOM;
        const fixed = scenery(h, fixtures(h, course), course);
        const ground = { mesh: course.ground + h, x: 0, y: 0, size: 6 };
        const yard = surface(WIDTH, height);
        /** @type {import("../sandgrube").Sandgrube} */
        const pit = new Sandgrube();
        pit.place(course, h);
        const painted = () => [...fixed, ...pit.models.filter((m) => m.size > 0)];
        renderer.render(yard, h, painted(), ground, tracks);
        pictures[id + "-" + h] = webp(yard.canvas);
        const sheet = mechanismSheet(course, pit, {
          height: h,
          yard: yard.canvas,
          draw: (/** @type {import("../comic-renderer").Model[]} */ parts) =>
            renderer.render(yard, h, [...fixed, ...parts], ground, tracks),
        });
        if (sheet) pictures[sheet.name] = webp(sheet.canvas);
        const outer = surface(WIDTH + 2 * RAND, height + 2 * UMLAND);
        const models = [...painted(), ...biomUmland(id, h)].map((m) => ({
          ...m,
          x: m.x + RAND,
          y: m.y + UMLAND,
        }));
        renderer.render(outer, h + 2 * UMLAND, models, { ...ground, x: RAND, y: UMLAND }, tracks);
        outer.clearRect(RAND * DETAIL + 2, UMLAND * DETAIL + 2, WIDTH * DETAIL - 4, height * DETAIL - 4);
        pictures["umland-" + id + h] = webp(outer.canvas);
      }
    }
    if (!ids.length || ids.includes("seilfaehre"))
      for (const mesh of ["ferryDeck", "iceFloe"]) pictures[mesh] = webp(deckPicture(renderer, mesh, tracks));
    renderer.destroy();
    return pictures;
  }, process.argv.slice(3));
  for (const [name, data] of Object.entries(pictures)) {
    await writeFile(new URL("../assets/" + name + ".webp", import.meta.url), Buffer.from(data, "base64"));
  }
} finally {
  await browser.close();
}
