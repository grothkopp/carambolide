import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { carPointer, collectErrors, pose, pullForRange } from "./spieltest";
import type { Page } from "@playwright/test";

// The combo points the result card names; the X adds 250 to those of its flick.
async function combos(page: Page) {
  const line = await page.locator("#punkteweg").textContent();
  return Number(/Kombos ([\d.]+)/.exec(line!)![1].replace(".", ""));
}

for (const [width, height, touch] of [
  [320, 568, true],
  [960, 600, false],
] as const) {
  test.describe(`Abräumauftrag bei ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch });
    test("Direkt parken, X abräumen, Punkte abholen und neu starten", async ({ page }, info) => {
      const errors = collectErrors(page);
      await page.goto("/examples/restwert/?bahn=hof");
      await imZielhof(page);
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
      const start = await pose(page);
      const box = (await page.locator("canvas").boundingBox())!;
      const scale = box.width / 320;
      const point = await carPointer(page, touch);
      const job = page.locator("#auftrag");
      const result = page.getByRole("status");
      const replay = page.getByRole("button", { name: "Noch eine Runde" });
      async function rollTo(tx: number, ty: number) {
        const car = await pose(page);
        const dx = tx - car.x,
          dy = ty - car.y,
          range = Math.hypot(dx, dy);
        const pull = pullForRange(range);
        await point("start");
        await point("move", (-scale * dx * pull) / range, (-scale * dy * pull) / range);
        await point("end");
        await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
      }
      const park = () => rollTo(252, start.y - 40);

      await expect(job).toContainText("X abräumen", { timeout: 1500 });
      await park();
      await expect(replay).toBeVisible();
      await expect(result).toContainText("1 Schnipper");
      expect(await combos(page)).toBeLessThan(250);
      await replay.click();

      await rollTo(201, start.y);
      await expect(job).toContainText("X abräumen");
      await rollTo(165, start.y);
      await rollTo(168, start.y + 38);
      await expect(job).toContainText("X geräumt");
      await expect(result).not.toContainText("★");
      await page.screenshot({ path: info.outputPath("abgeraeumt.png") });
      await rollTo(165, start.y);
      await park();
      await expect(replay).toBeInViewport({ ratio: 1 });
      expect(await combos(page)).toBeGreaterThanOrEqual(250);
      await page.screenshot({ path: info.outputPath("auftragsstern.png") });
      await replay.click();
      await expect(job).toContainText("X abräumen");
      await expect(result).toBeEmpty();
      await page.screenshot({ path: info.outputPath("neuer-auftrag.png") });
      await rollTo(168, start.y + 38);
      await expect(job).toContainText("X geräumt");
      await page.getByRole("button", { name: "Spielmenü" }).click();
      await page.getByRole("button", { name: "Runde neu starten" }).click();
      await park();
      await expect(replay).toBeVisible();
      expect(await combos(page)).toBeLessThan(250);
      expect(errors).toEqual([]);
    });
  });
}
