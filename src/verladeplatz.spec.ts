import { expect, test } from "@playwright/test";
import { pointerFor, pose } from "./spieltest";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, reducedMotion: "reduce" });
test("Verladeplatz: Graben, kurzer Wiederanlauf, Sprung und die Umfahrung", async ({ page }, info) => {
  await page.goto("/examples/restwert/?bahn=verladeplatz");
  await expect(page.locator("#bahn")).toHaveText("Verladeplatz");
  const start = await pose(page);
  const point = await pointerFor(page, true, 210, 520);
  async function aim(x: number, y: number) {
    const car = await pose(page),
      dx = x - car.x,
      dy = y - car.y,
      dist = Math.hypot(dx, dy);
    const pull = ((3 + 87 * Math.sqrt(dist / 360)) * 390) / 320 / dist;
    await point("start");
    await point("move", 210 - dx * pull, 520 - dy * pull);
    await point("end");
  }
  const stopped = () => page.waitForFunction("window.game.scene.getScenes(true)[0].speed===0");
  await aim(151, start.y);
  await stopped();
  await expect(page.locator("#shot-note")).toContainText("Graben");
  expect((await pose(page)).x).toBeCloseTo(start.x);
  await aim(255, start.y);
  await page.waitForFunction("window.game.scene.getScenes(true)[0].car.altitude>10");
  await page.screenshot({ path: info.outputPath("sprung.png") });
  await expect(page.getByRole("button", { name: "Noch eine Runde" })).toBeVisible();
  await page.getByRole("button", { name: "Noch eine Runde" }).click();
  for (const [x, y] of [
    [92, start.y + 40],
    [180, start.y + 40],
    [255, start.y],
  ]) {
    await aim(x, y);
    await stopped();
  }
  await expect(page.getByRole("button", { name: "Noch eine Runde" })).toBeVisible();
  await expect(page.locator("#rundenzahl")).toHaveText("3");
});
