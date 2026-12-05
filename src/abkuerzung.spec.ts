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
// The plank pieces still in the banks and still drawn: 1 where the shortcut leaves the road, 2 where it rejoins.
const fence = (page: Page) =>
  page.evaluate<{ standing: number[]; pieces: number[] }>(
    `(s => ({ standing: s.wear.zaun.stehen, pieces: [...new Set(s.objects.filter((o) => o.bruch).map((o) => o.bruch))].sort() }))(${yard})`,
  );

test("Ein sanfter Schnipper prallt am Bretterzaun der Abkürzung ab", async ({ page }) => {
  await open(page);
  await (
    await touchShot(page)
  )(-95, 290);
  expect(await fence(page)).toEqual({ standing: [1, 2], pieces: [1, 2] });
  await expect(page.locator("#kombo .tricks")).not.toContainText("Shortcut");
  expect((await pose(page)).y).toBeGreaterThan(289);
});

test("Ein harter Schnipper bricht durch und spart einen Schnipper bis zum Hof", async ({ page }) => {
  const errors = collectErrors(page);
  await open(page);
  const flick = await touchShot(page);
  await flick(0, 20);
  expect(await fence(page)).toEqual({ standing: [], pieces: [] });
  await expect(page.locator("#kombo .tricks")).toContainText("Shortcut");
  const [x, dy] = courses.verladeplatz.start;
  const baseline = await page.evaluate<number>(`${yard}.ground.height * 0.6`);
  await flick(x, baseline + dy);
  const end = await pose(page);
  expect(Math.hypot(end.x - x, end.y - baseline - dy)).toBeLessThan(5);
  // The authored line around the loop needs three flicks to the same place.
  await expect(page.locator("#strokes")).toHaveText("2");
  await page.evaluate(`${yard}.restart(); void 0`);
  expect(await fence(page)).toEqual({ standing: [1, 2], pieces: [1, 2] });
  expect(errors).toEqual([]);
});

test("Wer nur das untere Brett bricht, findet das obere noch stehen und fährt es mit jedem Tempo um", async ({
  page,
}) => {
  await open(page);
  const flick = await touchShot(page);
  await flick(-60, 180);
  expect(await fence(page)).toEqual({ standing: [2], pieces: [2] });
  const stand = await pose(page);
  expect(stand.y).toBeLessThan(289);
  // A soft putt up the land reaches the upper piece and still breaks it.
  await flick(stand.x + 10, 150);
  expect(await fence(page)).toEqual({ standing: [], pieces: [] });
  expect((await pose(page)).y).toBeLessThan(179);
});

// Delivery Slot: an archway at the left end of the bank below the first switchback leads under a building.
test.describe("Durchfahrt im Lieferfenster", () => {
  async function drive(page: Page, x: number, y: number) {
    await page.goto("/examples/restwert/?bahn=lieferfenster");
    await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
    await page.waitForTimeout(1200);
    await (
      await touchShot(page)
    )(x, y);
    return page.evaluate<{ x: number; y: number; sink: number }>(
      `(s => ({ x: s.car.x, y: s.car.y, sink: s.car.sink }))(${yard})`,
    );
  }
  for (const [name, x, y] of [
    ["kräftig", -530, 239],
    ["gerade eben bis zum Tor", -530, 236],
  ] as const)
    test(`Wer ${name} in den Torbogen fährt, kommt hinter der nächsten Kehre wieder heraus`, async ({
      page,
    }) => {
      const errors = collectErrors(page);
      const end = await drive(page, x, y);
      expect(end.sink).toBe(0);
      expect(end.x).toBeGreaterThan(-340);
      expect(end.y).toBeLessThan(230);
      await expect(page.locator("#kombo .tricks")).toContainText("Shortcut");
      expect(errors).toEqual([]);
    });
});
