import { expect, test } from "@playwright/test";
import { imZielhof } from "./hofprobe";
import { pose, touchShot } from "./spieltest";

// On Tipper Works a flick through the X that runs on over the hollow in the same go fell in, though the X tips the
// gravel (Stefan, 11 December 2026). From the release on the hollow holds the car: gravel it reaches pours under it.
test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
const yard = "window.game.scene.getScenes(true)[0]";

test("Durch das X und im selben Zug über die Senke fällt der Wagen nicht hinein", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=kippwerk");
  await imZielhof(page);
  const b = await page.evaluate<number>(`${yard}.pit.baseline`);
  // On the line from the X to the hollow's middle, 40 units before the X.
  await page.evaluate(`(() => {
    const s = ${yard}, l = Math.hypot(61, 24);
    s.car.setPosition(116 - (61 / l) * 40, ${b} - 24 - (24 / l) * 40).setRotation(Math.atan2(24, 61));
    s.view.shotStopped();
  })()`);
  await (
    await touchShot(page)
  )(177 + 40, b + 16);
  await expect(page.locator("#shot-note")).not.toContainText("In der Senke");
  await expect(page.locator("#shot-note")).not.toContainText("In the hollow");
  expect((await pose(page)).x).toBeGreaterThan(177);
  expect(await page.evaluate<number>(`${yard}.strokes`)).toBe(1);
  await expect.poll(() => page.evaluate<number>(`${yard}.pit.progress`)).toBe(1);
});
