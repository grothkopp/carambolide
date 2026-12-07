import { expect, test } from "@playwright/test";
import { collectErrors } from "./spieltest";

// The jungle's river flows (Stefan, 7 December 2026: it should move, slowly): leaves and glints of the sun drift
// down it on a layer above the painted map, as the ice does on the ice world's, and lie still under reduced motion.
test.use({ viewport: { width: 667, height: 375 } });
type Page = import("@playwright/test").Page;
const yard = "window.game.scene.getScenes(true)[0]";
const treibgut = (page: Page) =>
  page.evaluate<number[]>(
    `${yard}.children.list.filter((o) => o.name === "treibgut" && o.visible).flatMap((o) => [o.x, o.y])`,
  );
const offen = async (page: Page) => {
  await page.goto("/examples/restwert/?bahn=seilfaehre");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await expect.poll(async () => (await treibgut(page)).length).toBeGreaterThan(0);
};

test("Auf dem Dschungelfluss treiben Blätter und Glanz mit der Strömung", async ({ page }) => {
  const errors = collectErrors(page);
  await offen(page);
  const vorher = await treibgut(page);
  await expect.poll(() => treibgut(page)).not.toEqual(vorher);
  expect(errors).toEqual([]);
});

test.describe("mit reduzierter Bewegung", () => {
  test.use({ reducedMotion: "reduce" });
  test("steht der Dschungelfluss still", async ({ page }) => {
    await offen(page);
    const vorher = await treibgut(page);
    await page.waitForTimeout(700);
    expect(await treibgut(page)).toEqual(vorher);
  });
});
