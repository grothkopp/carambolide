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
  await expect.poll(async () => (await bilder(page)).kacheln).toBe(4);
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
