import courses from "./bahnen.json" with { type: "json" };
import { expect, test } from "./deutscher-spieltest";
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

test("Der Weltwechsel übernimmt die Auswahl, auch über Escape und das Hauptmenü", async ({ page }) => {
  await page.goto("/examples/restwert/");
  const board = page.locator("#clubhaus");
  const atlas = page.locator("#weltatlas");
  const selector = atlas.getByRole("combobox");
  const worlds = board.locator("#atlas-oeffnen");
  await worlds.tap();
  await selector.selectOption({ label: "Eis" });
  await expect(atlas.locator("h3")).toHaveText("Räumhof");
  await atlas.getByRole("button", { name: "Schollenpost" }).tap();
  await atlas.getByRole("button", { name: "Zurück zur Bahntafel" }).tap();
  await expect(board).toBeVisible();
  await worlds.tap();
  await expect(atlas.locator("h3")).toHaveText("Schollenpost");
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/bahn=schollenpost/);
  await expect(page.locator("#bahn")).toHaveText("Schollenpost");
  await expect(board).toBeHidden();
  await page.locator("#spielmenue summary").tap();
  await page.locator("#spielmenue .club-oeffnen").tap();
  await expect(atlas.locator("h3")).toHaveText("Schollenpost");
  await selector.selectOption({ label: "Stadt" });
  await atlas.getByRole("button", { name: "Flachwagen" }).tap();
  await page.keyboard.press("Escape");
  await expect(atlas).toBeVisible();
  await expect(atlas.locator(".atlas-start")).toBeDisabled();
  await atlas.getByRole("button", { name: "Hinterhof" }).tap();
  await atlas.locator(".atlas-kopf .atlas-start").tap();
  await expect(page).toHaveURL(/bahn=hinterhof/);
  await expect(page.locator("#bahn")).toHaveText("Hinterhof");
});

test("Die Weltkarte füllt das Fenster und der Kopf startet den ersten Kurs der neuen Welt", async ({
  page,
}) => {
  await page.goto("/examples/restwert/");
  await page.locator("#atlas-oeffnen").tap();
  const atlas = page.locator("#weltatlas");
  for (const [width, height] of [
    [320, 568],
    [667, 375],
    [960, 540],
  ]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => atlas.boundingBox()).toEqual({ x: 0, y: 0, width, height });
    const area = (await atlas.locator(".kartenfenster").boundingBox())!;
    expect(area.width).toBeGreaterThan(width * 0.6);
    expect(area.height).toBeGreaterThan(height * 0.53);
    expect((await atlas.locator(".weltkarte img").boundingBox())!.width).toBeGreaterThanOrEqual(
      area.width - 16,
    );
  }
  await atlas.getByRole("combobox").selectOption({ label: "Dschungel" });
  await atlas.locator(".atlas-kopf").getByRole("button", { name: "Bahn spielen" }).click();
  await expect(page).toHaveURL(/bahn=palmenlager/);
  await expect(page.locator("#bahn")).toHaveText("Palmenlager");
});
