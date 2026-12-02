import { zurQuerlinie } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { collectErrors, pointerFor, pose } from "./spieltest";

for (const [width, height] of [
  [320, 568],
  [568, 320],
]) {
  test.describe(`Randpfeil bei ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });
    test("Ein Finger zielt am Rand und schnippt zurück ins Feld", async ({ page }, info) => {
      const errors = collectErrors(page);
      await page.goto("/examples/restwert/?bahn=hof");
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
      const canvas = page.locator("canvas");
      const box = (await canvas.boundingBox())!;
      expect(box).toEqual({ x: 0, y: 0, width, height });
      const position = () => canvas.evaluate((el) => getComputedStyle(el).objectPosition);
      const initialView = await position();
      if (height > width) await expect(page.locator("#parkzeiger")).toBeVisible();
      const x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const point = await pointerFor(page, true, x, y);
      const pull = async (direction: number) => {
        await point("start");
        await point("move", x - direction * box.width * 0.3, y);
      };
      const setup = await zurQuerlinie(page, true);
      await pull(-1);
      await point("end");
      await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
      expect((await pose(page)).x).toBeCloseTo(14);
      await pull(-1);
      await page.screenshot({ path: info.outputPath("rand.png") });
      const tip = await page.evaluate(`(() => {
        const scene = window.game.scene.getScenes(true)[0];
        const arrow = scene.children.getByName("zugpfeil");
        return (arrow.getWorldTransformMatrix().transformPoint(65, 0).x - scene.view.x) / scene.view.width;
      })()`);
      expect(tip).toBeGreaterThan(0);
      expect(tip).toBeLessThan(1);
      await point("move", x - box.width * 0.2, y);
      await point("end");
      await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
      expect((await pose(page)).x).toBeGreaterThan(100);
      if (height > width) await expect.poll(position).not.toBe(initialView);
      await expect(page.locator("#strokes")).toHaveText(String(setup + 2));
      expect(errors).toEqual([]);
    });
  });
}

test.describe("Orientierungswechsel mit einem Finger", () => {
  test.use({ hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  test("Beim Drehen rollt der Wagen weiter und die nächste Runde passt sich an", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto("/examples/restwert/?bahn=hof");
    await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
    const initial = await pose(page);
    await page.setViewportSize({ width: 568, height: 320 });
    await expect.poll(async () => (await pose(page)).y).toBe(initial.y - 36);
    await page.setViewportSize({ width: 320, height: 568 });
    await expect.poll(async () => (await pose(page)).y).toBe(initial.y);
    const box = (await page.locator("canvas").boundingBox())!;
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    const point = await pointerFor(page, true, x, y);
    await point("start");
    await point("move", x - box.width * 0.11, y);
    await point("end");
    await page.setViewportSize({ width: 568, height: 320 });
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
    await expect(page.locator("canvas")).toBeInViewport({ ratio: 1 });
    await expect(page.locator("footer")).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBeLessThanOrEqual(320);
    expect((await pose(page)).x).toBeCloseTo(initial.x + 360 * ((35.2 - 3) / 87) ** 2, 0);
    expect((await pose(page)).y).toBeCloseTo(initial.y);
    await expect(page.locator("#strokes")).toHaveText("1");
    await page.getByRole("button", { name: "Spielmenü" }).click();
    await page.getByRole("button", { name: "Runde neu starten" }).click();
    expect((await pose(page)).y).toBeCloseTo(initial.y - 36);
  });
});
