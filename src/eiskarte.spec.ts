import { expect, test } from "@playwright/test";
import { readFileSync } from "node:fs";
import { collectErrors } from "./spieltest";

// The ice world's maps are painted from the rendered layout (Stefan, 6 December 2026), and what he asked to move on
// them moves: the windsocks' cloth sways on the poles the picture holds, and ice drifts down the river. What the
// game paints in code there (hare and gull) is swapped for rendered pictures while the map shows.
test.use({ viewport: { width: 667, height: 375 } });
type Page = import("@playwright/test").Page;
const yard = "window.game.scene.getScenes(true)[0]";
const bereit = "window.game?.scene.getScenes(true)[0]?.view?.height";
const stand = (page: Page) =>
  page.evaluate<{ tuecher: string[]; eis: number[] }>(`(() => {
    const liste = ${yard}.children.list;
    return {
      tuecher: liste.filter((o) => o.name === "windtuch" && o.visible).map((o) => String(o.frame.name)),
      eis: liste.filter((o) => o.name === "treibeis" && o.visible).flatMap((o) => [o.x, o.y]),
    };
  })()`);
const offen = async (page: Page, zusatz = "") => {
  await page.goto("/examples/restwert/?bahn=raeumhof" + zusatz);
  await page.waitForFunction(bereit);
};

test("Auf Räumhof wehen die Windsäcke, und Eis treibt den Fluss hinab", async ({ page }) => {
  const errors = collectErrors(page),
    { wind } = JSON.parse(
      readFileSync(new URL("./assets/studie/raeumhof-nacht-quer.json", import.meta.url), "utf8"),
    ) as { wind: number[][] };
  await offen(page);
  await expect.poll(async () => (await stand(page)).tuecher.length).toBe(wind.length);
  const vorher = await stand(page);
  expect(vorher.eis.length).toBeGreaterThan(0);
  await expect.poll(async () => (await stand(page)).tuecher).not.toEqual(vorher.tuecher);
  await expect.poll(async () => (await stand(page)).eis).not.toEqual(vorher.eis);
  expect(errors).toEqual([]);
});

test.describe("mit reduzierter Bewegung", () => {
  test.use({ reducedMotion: "reduce" });
  test("stehen Tuch und Treibeis still", async ({ page }) => {
    await offen(page);
    await expect.poll(async () => (await stand(page)).tuecher.length).toBeGreaterThan(0);
    const vorher = await stand(page);
    await page.waitForTimeout(700);
    expect(await stand(page)).toEqual(vorher);
  });
});

// How far the game's own sheet of roadside animals is from the rendered strip, in the frames the strip holds:
// 0 when they are the strip's pictures, -1 when the strip is not loaded.
const tiere = (page: Page) =>
  page.evaluate<number>(`(() => {
    const t = ${yard}.textures;
    if (!t.exists("tagkleintiere")) return -1;
    const blatt = t.get("kleintiere"), bild = blatt.getSourceImage(), statt = t.get("tagkleintiere").getSourceImage();
    let abstand = 0, zahl = 0;
    for (const [i, name] of ["hase0", "hase1", "moewe0", "moewe1"].entries()) {
      const f = blatt.get(name), v = document.createElement("canvas");
      v.width = f.cutWidth;
      v.height = f.cutHeight;
      const g = v.getContext("2d");
      g.drawImage(statt, i * statt.height, 0, statt.height, statt.height, 0, 0, v.width, v.height);
      const a = g.getImageData(0, 0, v.width, v.height).data,
        b = bild.getContext("2d").getImageData(f.cutX, f.cutY, v.width, v.height).data;
      for (let k = 0; k < a.length; k++) abstand += Math.abs(a[k] - b[k]);
      zahl += a.length;
    }
    return abstand / zahl;
  })()`);

test("Hase und Möwe sind gerenderte Bilder, solange die gemalte Karte liegt", async ({ page }) => {
  await offen(page);
  await expect.poll(() => tiere(page)).toBeLessThan(1);
  // With the game's own picture the rendered animals do not even load.
  await offen(page, "&grafik=comic");
  expect(await tiere(page)).toBe(-1);
});
