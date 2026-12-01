import courses from "./bahnen.json" with { type: "json" };
import { expect, test } from "@playwright/test";
test.use({ viewport: { width: 360, height: 640 }, hasTouch: true });
test("Vier Weltkarten führen durch zwanzig Bahnen und starten den Verladeplatz", async ({ page }, info) => {
  await page.goto("/examples/restwert/");
  await page.getByRole("button", { name: "Welten", exact: true }).tap();
  const atlas = page.getByRole("dialog", { name: "Weltkarten" });
  const selector = atlas.getByRole("combobox");
  const stops = atlas.getByRole("group").getByRole("button");
  const names = new Set<string>(),
    maps = new Set<string>();
  for (const world of ["Wüste", "Dschungel", "Eis", "Stadt"]) {
    await selector.selectOption({ label: world });
    await expect(stops).toHaveCount(5);
    await expect
      .poll(() => atlas.locator("img").evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0))
      .toBe(true);
    maps.add(await atlas.locator("img").evaluate((el: HTMLImageElement) => el.currentSrc));
    for (const stop of await stops.all()) {
      await stop.tap();
      const stopName = await atlas.locator("h3").innerText();
      names.add(stopName);
      const playable = Object.values(courses).some((c) => c.name === stopName);
      if (playable) await expect(atlas.getByRole("button", { name: "Bahn spielen" })).toBeEnabled();
      else await expect(atlas.getByRole("button", { name: "Bahn in Planung" })).toBeDisabled();
    }
    await page.screenshot({ path: info.outputPath(world + ".png") });
  }
  expect(names.size).toBe(20);
  expect(maps.size).toBe(4);
  await selector.selectOption({ label: "Wüste" });
  await atlas.getByRole("button", { name: "Verladeplatz", exact: true }).tap();
  await atlas.getByRole("button", { name: "Bahn spielen" }).tap();
  await expect(page.locator("#bahn")).toHaveText("Verladeplatz");
  await expect(page).toHaveURL(/bahn=verladeplatz/);
});
