import { expect, test } from "@playwright/test";
import { collectErrors, pose, touchShot } from "./spieltest";

// The rendered study is opt-in: `?grafik=render` lays Backlot's rendered street under the car and shows the
// rendered car; any other course and the game without the parameter stay as they are.
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const yard = "window.game.scene.getScenes(true)[0]";
const bilder = (page: import("@playwright/test").Page) =>
  page.evaluate<{
    kacheln: number;
    waende: boolean;
    wagen: { sichtbar: boolean; frame: number; x: number; y: number } | null;
    alt: number;
  }>(`(() => {
    const s = ${yard}, liste = s.children.list;
    const w = s.children.getByName("wagen-nacht"), alt = s.children.getByName("anlaufwagen");
    return {
      kacheln: liste.filter((o) => o.texture?.key.startsWith("nachtrender-")).length,
      waende: liste.filter((o) => o.name === "anlauf-waende").some((o) => o.visible),
      wagen: w && { sichtbar: w.visible, frame: Number(w.frame.name), x: w.x, y: w.y },
      alt: Number(alt.frame.name),
    };
  })()`);

test("Mit grafik=render liegt Backlot gerendert unter dem gerenderten Wagen", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/?bahn=hinterhof&grafik=render");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await expect.poll(async () => (await bilder(page)).kacheln).toBe(6);
  const vorher = await bilder(page);
  expect(vorher.waende).toBe(false);
  const tee = await pose(page);
  expect(vorher.wagen).toMatchObject({ sichtbar: true, frame: vorher.alt });
  expect(Math.hypot(vorher.wagen!.x - tee.x, vorher.wagen!.y - tee.y)).toBeLessThan(1);
  // The rendered car goes with the car: a flick along the first straight moves it and keeps its heading's frame.
  await (
    await touchShot(page)
  )(tee.x + 60, tee.y);
  const nachher = await bilder(page);
  expect(nachher.wagen!.x).toBeGreaterThan(tee.x + 20);
  expect(nachher.wagen!.frame).toBe(nachher.alt);
  expect(errors).toEqual([]);
});

test("Ohne den Parameter und auf anderen Bahnen bleibt das Bild des Spiels", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hinterhof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  expect(await bilder(page)).toMatchObject({ kacheln: 0, waende: true, wagen: null });
  await page.goto("/examples/restwert/?bahn=lieferfenster&grafik=render");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1500);
  expect(await bilder(page)).toMatchObject({ kacheln: 0, waende: true });
});

// An upright phone has a field 240 units high, and the whole approach lies 60 units further down: it has its own
// picture, or the street would sit beside the road the car drives on (Stefan, 6 December 2026).
for (const [name, viewport, hoehe] of [
  ["hoch", { width: 375, height: 667 }, 240],
  ["quer", { width: 667, height: 375 }, 180],
] as const)
  test.describe(`im Format ${name}`, () => {
    test.use({ viewport });
    test("liegt das Bild für dieses Format unter der Bahn und reicht über sie hinaus", async ({ page }) => {
      await page.goto("/examples/restwert/?bahn=hinterhof&grafik=render");
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
      await expect.poll(async () => (await bilder(page)).kacheln).toBe(6);
      const lage = await page.evaluate<{
        feld: number;
        keys: string[];
        rand: number[];
        bahn: number[];
      }>(`(() => {
        const s = ${yard}, k = s.children.list.filter((o) => o.texture?.key.startsWith("nachtrender-"));
        const xs = s.bahn.punkte.map((p) => p.x), ys = s.bahn.punkte.map((p) => p.y);
        return {
          feld: s.ground.height,
          keys: k.map((o) => o.texture.key),
          rand: [Math.min(...k.map((o) => o.x)), Math.min(...k.map((o) => o.y)),
            Math.max(...k.map((o) => o.x + o.displayWidth)), Math.max(...k.map((o) => o.y + o.displayHeight))],
          bahn: [Math.min(...xs), Math.min(...ys, 0), Math.max(...xs, 320), Math.max(...ys)],
        };
      })()`);
      expect(lage.feld).toBe(hoehe);
      expect(lage.keys.every((key) => key.includes(name))).toBe(true);
      // At least 150 units of picture on every side of the course and its yard.
      expect(lage.rand[0]).toBeLessThanOrEqual(lage.bahn[0] - 150);
      expect(lage.rand[1]).toBeLessThanOrEqual(lage.bahn[1] - 150);
      expect(lage.rand[2]).toBeGreaterThanOrEqual(lage.bahn[2] + 150);
      expect(lage.rand[3]).toBeGreaterThanOrEqual(lage.bahn[3] + 150);
    });
  });
