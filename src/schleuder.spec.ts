import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { carScreen } from "./spieltest";

// A mouse flick often lets go as the hand swings forward, like a slingshot: it went through the cancel zone around
// where it pressed and the car stayed (Stefan, 7 December 2026). A hand that rests in that zone still cancels.
test.use({ viewport: { width: 1280, height: 720 } });
const yard = "window.game.scene.getScenes(true)[0]";
const stand = () => `({ strokes: ${yard}.strokes, speed: ${yard}.speed })`;

test("Ein Schnipper mit Schwung nach vorn fährt los, Verweilen am Startpunkt bricht ab", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await imZielhof(page);
  const car = await carScreen(page),
    start = await page.evaluate<number>(`${yard}.car.x`);
  await page.mouse.move(car.x + 3, car.y + 2);
  await page.mouse.down();
  await page.mouse.move(car.x - 120, car.y, { steps: 6 });
  // The swing forward: back to 20 px from where it pressed, and let go at once.
  await page.mouse.move(car.x - 17, car.y + 2, { steps: 2 });
  await page.mouse.up();
  await expect
    .poll(() => page.evaluate<{ strokes: number; speed: number }>(stand()))
    .toMatchObject({ strokes: 1 });
  await page.waitForFunction(`${yard}.speed === 0`, undefined, { timeout: 15_000 });
  // It rolled off east, away from the pull, until the yard's props stopped it.
  expect(await page.evaluate<number>(`${yard}.car.x`)).toBeGreaterThan(start + 5);
  await imZielhof(page);
  const back = await carScreen(page);
  await page.mouse.move(back.x + 3, back.y + 2);
  await page.mouse.down();
  await page.mouse.move(back.x - 120, back.y, { steps: 6 });
  await page.mouse.move(back.x - 17, back.y + 2, { steps: 2 });
  await expect(page.locator("#shot-note")).toHaveText("Loslassen bricht ab");
  await page.waitForTimeout(300);
  await page.mouse.up();
  await page.waitForTimeout(200);
  expect(await page.evaluate<{ strokes: number; speed: number }>(stand())).toEqual({ strokes: 1, speed: 0 });
});

// A fast swing crosses the whole zone between two events and lets go beyond it: the pull at the release points the
// other way, and the car went into the bank instead of away from it (Stefan, 7 December 2026).
test("Ein schneller Schwung über den Startpunkt hinaus schnippt in die gezogene Richtung", async ({
  page,
}) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await imZielhof(page);
  const car = await carScreen(page),
    start = await page.evaluate<number>(`${yard}.car.x`);
  await page.mouse.move(car.x + 3, car.y + 2);
  await page.mouse.down();
  await page.mouse.move(car.x - 120, car.y, { steps: 6 });
  // One event from 120 px behind to 70 px ahead, and let go there at once.
  await page.mouse.move(car.x + 70, car.y + 2);
  await page.mouse.up();
  await expect.poll(() => page.evaluate<number>(`${yard}.strokes`)).toBe(1);
  await page.waitForFunction(`${yard}.speed === 0`, undefined, { timeout: 15_000 });
  expect(await page.evaluate<number>(`${yard}.car.x`)).toBeGreaterThan(start + 5);
});
