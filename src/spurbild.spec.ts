import { APRON } from "./bildraum";
import { expect, test } from "@playwright/test";
import { pointerFor, pose } from "./spieltest";

for (const [route, offset, rise] of [
  ["durch den Schrotthaufen", 0, 0],
  ["auf freier Parallelspur", 32, 1],
  ["fast waagerecht nach rechts", 0, 1],
  ["schräg zur Wand", 0, 18],
] as const) {
  test(`Bereits gefahrene Spur bleibt beim Wandstopp stehen: ${route}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 960, height: 600 });
    await page.goto("/examples/restwert/?bahn=hof");
    await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
    const box = (await page.locator("canvas").boundingBox())!;
    const scale = box.width / 320;
    const x = box.x + box.width / 2,
      y = box.y + box.height / 2;
    const point = await pointerFor(page, false, x, y);
    const stopped = "window.game.scene.getScenes(true)[0].speed === 0";
    if (offset > 0) {
      await point("start");
      await point("move", x, y + offset * scale);
      await point("end");
      await page.waitForFunction(stopped);
    }
    const start = await pose(page);
    const clip = {
      x: Math.ceil(box.x + 123 * scale),
      y: Math.ceil(box.y + (start.y + APRON - 26) * scale),
      width: Math.floor(52 * scale),
      height: Math.floor(36 * scale),
    };
    const sand = await page.screenshot({ clip });
    await page.evaluate(() => {
      const scene = window.game.scene.getScenes(true)[0];
      // Freeze after the car clears the sampled sand, before it touches the wall.
      function freeze() {
        const car = scene.children.getByName("wagen") as import("phaser").GameObjects.Image;
        if (car.x < 255) return;
        scene.events.off("postupdate", freeze);
        scene.scene.pause();
      }
      scene.events.on("postupdate", freeze);
    });
    await point("start");
    await point("move", x - 96 * scale, y + rise * scale);
    await point("end");
    await page.waitForFunction(() => window.game.scene.getScenes(false)[0].scene.isPaused());
    const rolling = await page.screenshot({ clip, path: info.outputPath("fahrt.png") });
    expect(rolling.equals(sand)).toBe(false);
    await page.evaluate(() => window.game.scene.getScenes(false)[0].scene.resume());
    await page.waitForFunction(stopped);
    expect((await pose(page)).x).toBeCloseTo(306);
    const parked = await page.screenshot({ clip, path: info.outputPath("wand.png") });
    expect(parked.equals(rolling)).toBe(true);
  });
}
