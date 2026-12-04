import { expect, test, type Page } from "@playwright/test";
import { carPointer, pointerFor } from "./spieltest";

const scene = "window.game?.scene.getScenes(true)[0]";
const carOnScreen = (page: Page) =>
  page.evaluate(`(() => {
    const s = ${scene}, at = s.view.screenOf(s.car), canvas = s.game.canvas;
    return at.x > 0 && at.x < canvas.clientWidth && at.y > 0 && at.y < canvas.clientHeight;
  })()`);

async function openDuringPan(page: Page) {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction(`${scene}?.view?.height > 0`);
  expect(await page.evaluate(`${scene}.view.progress()`)).toBeLessThan(1);
  expect(await carOnScreen(page)).toBe(false);
}

test("A click on the court during the opening pan brings the camera to the car", async ({ page }) => {
  await openDuringPan(page);
  await page.mouse.click(768, 504);
  expect(await page.evaluate(`${scene}.view.progress()`)).toBe(1);
  await expect.poll(() => carOnScreen(page)).toBe(true);
  await page.mouse.click(512, 432);
  await page.waitForTimeout(600);
  expect(await carOnScreen(page)).toBe(true);
});

test("A click away from the rolling car leaves the camera with the car", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  const point = await carPointer(page, false);
  await point("start");
  await point("move", -260, 0);
  await point("end");
  await page.waitForFunction(`${scene}.speed > 0`);
  await page.mouse.click(40, 680);
  await page.waitForFunction(`${scene}.speed === 0`);
  await page.waitForTimeout(600);
  expect(await carOnScreen(page)).toBe(true);
});

test.describe("on a small phone", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });
  test("A tap that slips during the opening pan still brings the camera to the car", async ({ page }) => {
    await openDuringPan(page);
    const finger = await pointerFor(page, true, 192, 398);
    await finger("start");
    await finger("move", 214, 410);
    await finger("end");
    expect(await page.evaluate(`${scene}.view.progress()`)).toBe(1);
    await expect.poll(() => carOnScreen(page)).toBe(true);
  });
});
