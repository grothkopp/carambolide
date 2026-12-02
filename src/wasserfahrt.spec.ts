import { expect, test } from "./deutscher-spieltest";
import { imZielhof } from "./hofprobe";
import { pose, touchShot } from "./spieltest";

test.use({ hasTouch: true });

for (const canvas of [false, true]) {
  test(
    "Der Holzfluss birgt den Wagen an seiner letzten sicheren Position – " + (canvas ? "Canvas" : "3D"),
    async ({ page }) => {
      if (canvas)
        await page.addInitScript(
          `const original=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type.includes("webgl")?null:original.call(this,type,...args)}`,
        );
      await page.setViewportSize({ width: 375, height: 667 });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.goto("/examples/restwert/?bahn=stauholz");
      await imZielhof(page);
      const start = await pose(page),
        flick = await touchShot(page);
      await flick(start.x + 17, start.y);
      const safe = await pose(page);
      const wasser = page.waitForFunction(
        "window.game?.scene.getScenes(true)[0]?.children.getByName('wasserkringel')",
      );
      // Aim at dry land on the far side. Even a shot that would coast completely across must sink.
      await Promise.all([wasser, flick(safe.x, safe.y - 99)]);
      await expect(page.locator("#shot-note")).toHaveText("Im Wasser · neuer Anlauf");
      await expect(page.locator("#strokes")).toHaveText("2");
      expect(await pose(page)).toEqual(safe);
      await flick(safe.x + 15, safe.y + 6);
      await expect(page.locator("#strokes")).toHaveText("3");
      expect((await pose(page)).x).toBeGreaterThan(safe.x + 10);
    },
  );
}
