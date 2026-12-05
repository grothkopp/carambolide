import { expect, test, type Page } from "@playwright/test";
import courses from "./bahnen.json" with { type: "json" };
import { collectErrors, pose, touchShot } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

async function open(page: Page) {
  await page.goto("/examples/restwert/?bahn=verladeplatz");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1200);
}
const fence = (page: Page) =>
  page.evaluate<{ standing: boolean; pieces: number }>(
    `(s => ({ standing: s.wear.zaun.steht, pieces: s.objects.filter((o) => o.bruch).length }))(${yard})`,
  );

test("Ein sanfter Schnipper prallt am Bretterzaun der Abkürzung ab", async ({ page }) => {
  await open(page);
  await (
    await touchShot(page)
  )(-95, 290);
  expect(await fence(page)).toEqual({ standing: true, pieces: 2 });
  await expect(page.locator("#kombo .tricks")).not.toContainText("Shortcut");
  expect((await pose(page)).y).toBeGreaterThan(289);
});

test("Ein harter Schnipper bricht durch und spart einen Schnipper bis zum Hof", async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  const flick = await touchShot(page);
  await flick(-20, 60);
  expect(await fence(page)).toEqual({ standing: false, pieces: 0 });
  await expect(page.locator("#kombo .tricks")).toContainText("Shortcut");
  const [x, dy] = courses.verladeplatz.start;
  const baseline = await page.evaluate<number>(`${yard}.ground.height * 0.6`);
  await flick(x, baseline + dy);
  const end = await pose(page);
  expect(Math.hypot(end.x - x, end.y - baseline - dy)).toBeLessThan(5);
  // The authored line around the loop needs three flicks to the same place.
  await expect(page.locator("#strokes")).toHaveText("2");
  await page.evaluate(`${yard}.restart(); void 0`);
  expect(await fence(page)).toEqual({ standing: true, pieces: 2 });
  expect(errors).toEqual([]);
});
