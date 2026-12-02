import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { collectErrors, pose, selectWorld, touchShot, unlockFor } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

for (const canvas of [false, true]) {
  test(
    "Seilfähre vom Atlas über Bohlen und Uferweg " + (canvas ? "in Canvas" : "in 3D"),
    async ({ page }, info) => {
      if (canvas)
        await page.addInitScript(`const original=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){ return type.includes("webgl")?null:original.call(this,type,...args); };`);
      const errors = collectErrors(page);
      await unlockFor(page, "seilfaehre");
      await page.goto("/examples/restwert/");
      await imZielhof(page);
      await page.getByRole("button", { name: "Welten", exact: true }).tap();
      const atlas = page.locator("#weltatlas");
      await selectWorld(atlas, "Dschungel");
      await atlas.getByRole("button", { name: "Seilfähre", exact: true }).tap();
      await expect(atlas.locator(".atlas-start")).toBeEnabled({ timeout: 2000 });
      await atlas.locator(".atlas-start").tap();
      const initial = await pose(page);
      const h = initial.y + 24;
      const flick = await touchShot(page);
      // Wait for the empty crossing to prove that missing the ferry costs a stroke.
      const dock = (side: number) =>
        page.waitForFunction(
          ({ y, side }) => {
            const scene = window.game.scene.getScenes(true)[0];
            const deck = scene.children.getByName("pendeldeck") as import("phaser").GameObjects.Image;
            return Math.abs(deck.y - (y + side * 24)) < 0.1;
          },
          { y: h, side },
          { timeout: 9000 },
        );
      await dock(1);
      await flick(163, h - 24);
      await expect(page.locator("#shot-note")).toContainText("Wasser");
      expect((await pose(page)).x).toBeCloseTo(initial.x, 0);
      await dock(-1);
      await flick(163, h - 24);
      expect((await pose(page)).x).toBeCloseTo(163, 0);
      await dock(1);
      expect((await pose(page)).y).toBeCloseTo(h + 24, 0);
      await page.screenshot({ path: info.outputPath("faehrfahrt.png") });
      await flick(267, h + 24);
      await expect(page.locator("#rundenzahl")).toHaveText("3");
      await page.locator("#replay").tap();
      await flick(122, h + 54);
      await flick(202, h + 54);
      await flick(267, h + 24);
      await expect(page.locator("#rundenzahl")).toHaveText("3");
      await expect(page.locator("#stern-auftrag")).toHaveAccessibleName(/verdient/);
      await page.locator("#club-ergebnis").tap();
      await expect(atlas.locator("h3")).toHaveText("Seilfähre");
      expect(errors).toEqual([]);
    },
  );
}
