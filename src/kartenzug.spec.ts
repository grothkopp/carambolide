import { expect, test, type Page } from "@playwright/test";
import { carOnScreen, carPointer } from "./spieltest";

test.use({ viewport: { width: 960, height: 600 } });

const aim = (page: Page) =>
  page.evaluate(`(() => {
    const s = window.game.scene.getScenes(true)[0];
    return { power: s.view.power, angle: s.car.rotation };
  })()`) as Promise<{ power: number; angle: number }>;

async function pan(page: Page, from: [number, number], to: [number, number]) {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...to, { steps: 6 });
  await page.mouse.up();
}

test("After the map was panned, a pull held still keeps its aim", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  const control = await carPointer(page, false);
  await control("start");
  await control("move", -80, 0);
  await page.waitForTimeout(600);
  const steady = await aim(page);
  expect(steady.power).toBeGreaterThan(0.2);
  await control("move", 0, 0);
  await control("end");
  await pan(page, [200, 520], [440, 412]);
  const pull = await carPointer(page, false);
  await pull("start");
  await pull("move", -80, 0);
  for (const wait of [120, 1400]) {
    await page.waitForTimeout(wait);
    const held = await aim(page);
    expect(held.angle).toBeCloseTo(steady.angle, 2);
    expect(held.power).toBeCloseTo(steady.power, 2);
  }
  await pull("end");
  await expect(page.locator("#strokes")).toHaveText("1");
});

test("A car panned off screen leaves a chip that brings the camera back", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction(
    "((s) => s?.view?.height > 0 && s.view.progress() === 1)(window.game?.scene.getScenes(true)[0])",
  );
  const chip = page.getByRole("button", { name: "Back to the car" });
  await expect(chip).toBeHidden();
  for (let i = 0; i < 3; i++) await pan(page, [700, 500], [100, 500]);
  expect(await carOnScreen(page)).toBe(false);
  await expect(chip).toBeVisible();
  await chip.click();
  await expect.poll(() => carOnScreen(page)).toBe(true);
  await expect(chip).toBeHidden();
});
