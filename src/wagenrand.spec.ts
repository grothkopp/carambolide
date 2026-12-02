import { zurQuerlinie } from "./hofprobe";
import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 375, height: 667 }, reducedMotion: "reduce" });

for (const side of ["links", "rechts"]) {
  test("Die Karosserie bleibt am Bahnrand vollständig sichtbar: " + side, async ({ page }, info) => {
    await page.goto("/examples/restwert/?bahn=hof");
    await expect(page.locator("canvas")).toHaveAttribute("data-renderer", "comic-webgl");
    const setup = await zurQuerlinie(page, false);
    await page.mouse.move(185, 380);
    await page.mouse.down();
    await page.mouse.move(side === "rechts" ? 65 : 305, 380);
    await page.mouse.up();
    await page.waitForFunction(
      `window.game.scene.getScenes(true)[0].speed===0 && window.game.scene.getScenes(true)[0].strokes===${setup + 1}`,
    );
    await page.waitForFunction("window.game.scene.getScenes(true)[0].view.power===0");
    const parkedX = await page.evaluate<number>("window.game.scene.getScenes(true)[0].car.x");
    expect(parkedX).toBeCloseTo(side === "rechts" ? 306 : 14, 0);
    await page.screenshot({ path: info.outputPath(side + ".png") });
    // Compare the final canvas with and without the parked car from exactly the same camera pose.
    const changed = await page.evaluate(`(async () => {
      const scene = window.game.scene.getScenes(true)[0];
      const {car, view} = scene;
      scene.events.off("postupdate", view.update, view);
      const camera = scene.cameras.main;
      const scale = camera.zoom;
      const worldX = car.x > 160 ? 321 : -9;
      const x = Math.ceil((worldX - camera.scrollX) * scale);
      const y = Math.round((car.y - 19 - camera.scrollY) * scale);
      const context = scene.game.canvas.getContext("2d");
      const sample = () => context.getImageData(x, y, Math.floor(8 * scale), Math.floor(32 * scale)).data;
      const parked = sample();
      car.x = 160;
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const empty = sample();
      let changed = 0;
      for (let i = 0; i < empty.length; i += 4) {
        const difference = Math.abs(parked[i] - empty[i]) + Math.abs(parked[i+1] - empty[i+1])
          + Math.abs(parked[i+2] - empty[i+2]);
        if (difference > 40) changed++;
      }
      return changed;
    })()`);
    expect(changed).toBeGreaterThan(10);
  });
}
