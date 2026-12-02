import { expect, test } from "./deutscher-spieltest";
import { selectWorld } from "./spieltest";

test.use({ hasTouch: true });
test("Alle sichtbaren Halte lassen sich auch am Rand ihres Kreises einzeln antippen", async ({ page }) => {
  await page.goto("/examples/restwert/");
  await page.getByRole("button", { name: "Welten", exact: true }).tap();
  const atlas = page.locator("#weltatlas");
  const stops = atlas.getByRole("group").getByRole("button");
  for (const [width, height] of [
    [320, 568],
    [568, 320],
    [375, 667],
    [667, 375],
  ]) {
    await page.setViewportSize({ width, height });
    for (const world of ["Wüste", "Dschungel", "Eis", "Stadt"]) {
      await selectWorld(atlas, world);
      const overlaps = await stops.evaluateAll((buttons) => {
        const pairs: string[] = [];
        for (const [i, first] of buttons.entries()) {
          const a = first.getBoundingClientRect();
          for (const second of buttons.slice(i + 1)) {
            const b = second.getBoundingClientRect();
            if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom)
              pairs.push(first.textContent + "/" + second.textContent);
          }
        }
        return pairs;
      });
      expect(overlaps, `${world} bei ${width} × ${height}`).toEqual([]);
      for (const stop of await stops.all()) {
        await stop.scrollIntoViewIfNeeded();
        const rect = (await stop.boundingBox())!;
        await page.touchscreen.tap(rect.x + rect.width / 2 + 5, rect.y + 9);
        await expect(atlas.locator("h3")).toHaveText((await stop.getAttribute("aria-label"))!);
      }
    }
  }
});
