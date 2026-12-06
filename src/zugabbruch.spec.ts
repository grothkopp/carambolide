import { expect, test, type Page } from "@playwright/test";
import { carScreen, collectErrors, pointerFor, pose } from "./spieltest";

// A pull that comes back to where it pressed cancels the flick (Stefan, 6 December 2026); a short pull that never
// went out still putts.
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const yard = "window.game.scene.getScenes(true)[0]";

async function open(page: Page) {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1200);
  const car = await carScreen(page);
  return { car, finger: await pointerFor(page, true, car.x, car.y) };
}

test("Zurück zum Ausgangspunkt gezogen bricht der Schnipper ab", async ({ page }) => {
  const errors = collectErrors(page);
  const { car, finger } = await open(page);
  const vorher = await pose(page);
  await finger("start");
  await finger("move", car.x - 30, car.y + 70);
  await finger("move", car.x - 60, car.y + 120);
  await expect(page.locator("#shot-note")).toHaveText("");
  await finger("move", car.x - 3, car.y + 4);
  await expect(page.locator("#shot-note")).toHaveText("Let go to cancel");
  expect(await page.evaluate<boolean>(`${yard}.children.getByName("zugpfeil").visible`)).toBe(false);
  await finger("end");
  await page.waitForTimeout(300);
  await expect(page.locator("#strokes")).toHaveText("0");
  await expect(page.locator("#shot-note")).toHaveText("");
  const nachher = await pose(page);
  expect(nachher.x).toBeCloseTo(vorher.x);
  expect(nachher.y).toBeCloseTo(vorher.y);
  expect(nachher.angle).toBeCloseTo(vorher.angle);
  expect(errors).toEqual([]);
});

test("Wieder hinausgezogen gilt der Schnipper doch", async ({ page }) => {
  const { car, finger } = await open(page);
  await finger("start");
  await finger("move", car.x - 60, car.y + 120);
  await finger("move", car.x, car.y + 3);
  await finger("move", car.x - 40, car.y + 60);
  await expect(page.locator("#shot-note")).toHaveText("");
  await finger("end");
  await expect(page.locator("#strokes")).toHaveText("1");
});

test("Ein kurzer Zug, der nie hinaus war, schnippt trotzdem", async ({ page }) => {
  const { car, finger } = await open(page);
  await finger("start");
  await finger("move", car.x - 6, car.y + 14);
  await finger("end");
  await expect(page.locator("#strokes")).toHaveText("1");
});
