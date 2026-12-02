import { imZielhof } from "./hofprobe";
import { APRON, WIDTH } from "./bildraum";
import { expect, test, type Page } from "@playwright/test";
import { pointerFor, pose } from "./spieltest";

// Compare the same rendered patch of ground as the camera travels past it.
function roadPatch(page: Page, y: number) {
  return page.evaluate(
    ({ y, width }) => {
      const source = (window.game.textures.get("comic-szene") as import("phaser").Textures.CanvasTexture)
        .canvas;
      const scale = window.game.canvas.width / width;
      const inset = (source.width - window.game.canvas.width) / 2;
      const cut = document.createElement("canvas");
      cut.width = 52 * scale;
      cut.height = 36 * scale;
      cut.getContext("2d")!.drawImage(source, -inset - 123 * scale, -Math.round(y * scale));
      return cut.toDataURL();
    },
    { y: y + APRON - 26, width: WIDTH },
  );
}

for (const [route, offset, rise] of [
  ["durch den Schrotthaufen", 0, 0],
  ["auf freier Parallelspur", 32, 1],
  ["fast waagerecht nach rechts", 0, 1],
  ["schräg zur Wand", 0, 18],
] as const) {
  test(`Bereits gefahrene Spur bleibt beim Wandstopp stehen: ${route}`, async ({ page }, info) => {
    await page.setViewportSize({ width: 960, height: 600 });
    await page.goto("/examples/restwert/?bahn=hof");
    await imZielhof(page);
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
    const patch = () => roadPatch(page, start.y);
    const sand = await patch();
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
    const rolling = await patch();
    await page.screenshot({ path: info.outputPath("fahrt.png") });
    expect(rolling).not.toBe(sand);
    await page.evaluate(() => window.game.scene.getScenes(false)[0].scene.resume());
    await page.waitForFunction(stopped);
    const { x: parkedX, angle } = await pose(page);
    const carExtent = 12 * Math.abs(Math.cos(angle)) + 6 * Math.abs(Math.sin(angle));
    expect(parkedX + carExtent).toBeCloseTo(318);
    await page.screenshot({ path: info.outputPath("wand.png") });
    expect(await patch()).toBe(rolling);
  });
}
