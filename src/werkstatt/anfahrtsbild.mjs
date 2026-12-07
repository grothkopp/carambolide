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
  args: ["--use-mock-keychain", "--password-store=basic", "--mute-audio", "--enable-unsafe-swiftshader"],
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
/** @typedef {{ DETAIL: number, modelle: readonly string[], surface: (w: number, h: number) => CanvasRenderingContext2D, encode: (c: HTMLCanvasElement) => string, clipped: (g: CanvasRenderingContext2D) => boolean, render: (tile: CanvasRenderingContext2D, size: number, mesh: string, angle: number, at: { pivot: number, roll?: number }) => void, destroy: () => void }} Werk */

/** @param {string[]} namen */
async function einrichten(namen) {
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
  /** @type {Werk} */
  const werk = {
    DETAIL,
    modelle,
    surface,
    encode: (canvas) => canvas.toDataURL("image/webp", 0.98).split(",")[1],
    clipped(ctx) {
      const { width: w, height: h } = ctx.canvas;
      const data = ctx.getImageData(0, 0, w, h).data;
      /** @param {number} x @param {number} y */
      const visible = (x, y) => data[(y * w + x) * 4 + 3] >= 28;
      for (let d = 0; d < DETAIL; d++) {
        for (let x = 0; x < w; x++) if (visible(x, d) || visible(x, h - 1 - d)) return true;
        for (let y = 0; y < h; y++) if (visible(d, y) || visible(w - 1 - d, y)) return true;
      }
      return false;
    },
    render(tile, size, mesh, angle, { pivot, roll = 0 }) {
      const side = tile.canvas.width / DETAIL;
      tile.clearRect(0, 0, tile.canvas.width, tile.canvas.height);
      const model = { mesh, size, angle, roll, x: side / 2, y: pivot - APRON };
      renderer.render(tile, side - APRON - BOTTOM, [model], null, tracks);
    },
    destroy: () => renderer.destroy(),
  };
  Object.assign(window, { werk });
}

function zeichnen() {
  const { DETAIL, modelle, surface, encode, clipped, render, destroy } = /** @type {{ werk: Werk }} */ (
    /** @type {unknown} */ (window)
  ).werk;
  // Pages stay under 2048 px: eight tiles a row at 192 px, five at 384 px.
  const tile = surface(96, 96),
    feld = tile.canvas.width,
    spalten = Math.min(8, Math.floor(2048 / feld)),
    seiten = [];
  for (let i = 0; i < modelle.length * 2; i++) {
    const k = i % (spalten * spalten),
      rest = modelle.length * 2 - i;
    if (!k) seiten.push(surface(96 * spalten, 96 * Math.min(spalten, Math.ceil(rest / spalten))));
    let size = 8.5;
    for (let retry = 0; retry < 5; retry++) {
      render(tile, size, modelle[i >> 1], [-0.26, 0.81][i % 2], { pivot: 96 * 0.66 });
      if (!clipped(tile)) break;
      size *= 0.8;
    }
    seiten[seiten.length - 1].drawImage(tile.canvas, (k % spalten) * feld, Math.floor(k / spalten) * feld);
  }
  /** @param {string[]} meshes @param {number} side @param {number} columns */
  const headings = (meshes, side, columns) => {
    const frame = surface(side, side),
      sheet = surface(side * columns, (side * 64 * meshes.length) / columns);
    for (let i = 0; i < 64 * meshes.length; i++) {
      render(frame, 7.3, meshes[i >> 6], (i * Math.PI) / 32, { pivot: side / 2 });
      if (clipped(frame)) throw Error(meshes[i >> 6] + " leaves its frame at heading " + (i % 64));
      const at = frame.canvas.width;
      sheet.drawImage(frame.canvas, (i % columns) * at, Math.floor(i / columns) * at);
    }
    return encode(sheet.canvas);
  };
  const car = headings(["car"], 48, 8),
    blech = headings(["blech-heil", "blech-krumm"], 32, 16);
  destroy();
  const fein = DETAIL > 2 ? "-" + DETAIL : "";
  /** @type {Record<string, string>} */
  // The phone path loads the fine bumper sheet too; the coarse car sheet stays for the paint shop's chips.
  const out = { ["wagen" + fein]: car, ...(fein && { ["blech" + fein]: blech }) };
  for (const [i, seite] of seiten.entries())
    out["requisiten" + (fein && fein + "-" + i)] = encode(seite.canvas);
  return out;
}

// The barrel roll's sheet: the car at 16 headings (rows) and 16 angles about its long axis (columns), each a
// sixteenth of a turn, in 48-unit frames; the stand-in over a ramp shows it while it rolls.
function rollen() {
  const { surface, encode, render, destroy } = /** @type {{ werk: Werk }} */ (/** @type {unknown} */ (window))
    .werk;
  const frame = surface(48, 48),
    feld = frame.canvas.width,
    sheet = surface(48 * 16, 48 * 16);
  for (let i = 0; i < 256; i++) {
    render(frame, 7.3, "car", ((i >> 4) * Math.PI) / 8, { pivot: 24, roll: ((i % 16) * Math.PI) / 8 });
    sheet.drawImage(frame.canvas, (i % 16) * feld, (i >> 4) * feld);
  }
  destroy();
  return { rolle: encode(sheet.canvas) };
}

// The phone sheets come from a 640 px page (2 px per unit), the wide-screen ones from 1280 px (4 px).
/** @param {number} breite @param {() => Record<string, string>} werk */
async function bilder(breite, werk = zeichnen) {
  const page = await browser.newPage({ viewport: { width: breite, height: 640 }, deviceScaleFactor: 1 });
  await page.goto((process.argv[2] ?? "http://127.0.0.1:5173") + "/examples/restwert/bahnen.json");
  await page.evaluate(einrichten, namen);
  const pictures = await page.evaluate(werk);
  await page.close();
  for (const [name, data] of Object.entries(pictures)) {
    await writeFile(
      new URL("../assets/anfahrtsbild-" + name + ".webp", import.meta.url),
      Buffer.from(data, "base64"),
    );
  }
}
// `--rolle` renders only the barrel roll's sheet, at 2 px per unit.
try {
  if (process.argv.includes("--rolle")) await bilder(640, rollen);
  else {
    await bilder(640);
    await bilder(1280);
  }
} finally {
  await browser.close();
}
