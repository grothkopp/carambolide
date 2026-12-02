import { imZielhof } from "./hofprobe";
import { expect, test } from "@playwright/test";
import { pointerFor, pose } from "./spieltest";

test("Zugmarken dosieren kurze, mittlere und lange freie Rollwege", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 960, height: 600 });
  await page.goto("/examples/restwert/?bahn=hof");
  await imZielhof(page);
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320;
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2;
  const point = await pointerFor(page, false, x, y);
  for (const [fraction, expected, direction] of [
    [0.25, 22.5, 1],
    [0.5, 90, 1],
    [0.75, 202.5, -1],
  ]) {
    const start = await pose(page);
    await point("start");
    await point("move", x - direction * (3 + 87 * fraction) * scale, y);
    await page.screenshot({ path: info.outputPath(`zug-${fraction}.png`) });
    await point("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
    const distance = ((await pose(page)).x - start.x) * direction;
    expect(Math.abs(distance - expected)).toBeLessThan(3);
  }
  await point("start");
  await point("move", x - 92 * scale, y);
  await page.waitForFunction("window.game.scene.getScenes(true)[0].view.spread === 1");
  const full = await page.locator("canvas").screenshot({ path: info.outputPath("voller-zug.png") });
  await point("move", x - 110 * scale, y);
  const beyondFull = await page.locator("canvas").screenshot();
  expect(beyondFull.equals(full)).toBe(true);
  await point("end");
});
