import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { collectErrors, pointerFor, pose, pullForRange } from "./spieltest";

for (const [width, height, touch] of [
  [320, 568, true],
  [960, 600, false],
] as const) {
  test.describe(`Abräumauftrag bei ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: touch });
    test("Direkt parken, X abräumen, Stern abholen und neu starten", async ({ page }, info) => {
      const errors = collectErrors(page);
      await page.goto("/examples/restwert/?bahn=hof");
      await imZielhof(page);
      await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
      const start = await pose(page);
      const box = (await page.locator("canvas").boundingBox())!;
      const scale = box.width / 320,
        x = box.x + box.width / 2,
        y = box.y + box.height / 2;
      const point = await pointerFor(page, touch, x, y);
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
        await point("move", x - (scale * dx * pull) / range, y - (scale * dy * pull) / range);
        await point("end");
        await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
      }
      const park = () => rollTo(252, start.y - 40);
      await expect(job).toContainText("X abräumen", { timeout: 1500 });
      await park();
      await expect(replay).toBeVisible();
      await expect(result).toContainText("1 Schnipper");
      await expect(page.locator("#stern-auftrag")).toContainText("☆ Auftragsstern");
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
      await expect(result).toContainText("★ Auftragsstern");
      await expect(replay).toBeInViewport({ ratio: 1 });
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
      await expect(page.locator("#stern-auftrag")).toContainText("☆ Auftragsstern");
      expect(errors).toEqual([]);
    });
  });
}
