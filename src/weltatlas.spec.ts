import courses from "./bahnen.json" with { type: "json" };
import { expect, test } from "./deutscher-spieltest";
import { selectWorld, unlockAll } from "./spieltest";

test.use({ viewport: { width: 360, height: 640 }, hasTouch: true });
test("Vier Weltkarten führen per Pfeile durch zwanzig Bahnen und starten den Verladeplatz", async ({
  page,
}, info) => {
  await unlockAll(page);
  await page.goto("/examples/restwert/");
  // The menu is the map of the worlds; its only list is the language.
  const atlas = page.getByRole("dialog", { name: "Carambolide" });
  await expect(atlas.locator(".kartenbuehne").getByRole("combobox")).toHaveCount(0);
  const stops = atlas.getByRole("group").getByRole("button");
  const names = new Set<string>(),
    maps = new Set<string>();
  const worldNames = ["Wüste", "Dschungel", "Eis", "Stadt"];
  for (let i = 0; i < worldNames.length; i++) {
    const world = worldNames[i];
    await expect(atlas.locator(".welt-titel")).toHaveText(world);
    await expect(stops).toHaveCount(5);
    await expect
      .poll(() =>
        atlas
          .locator(".weltkarte img")
          .evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0),
      )
      .toBe(true);
    maps.add(await atlas.locator(".weltkarte img").evaluate((el: HTMLImageElement) => el.currentSrc));
    for (const stop of await stops.all()) {
      await stop.tap();
      const stopName = await atlas.locator("h3").innerText();
      names.add(stopName);
      const playable = Object.values(courses).some((c) => c.name === stopName);
      if (playable) await expect(atlas.getByRole("button", { name: "Bahn spielen" })).toBeEnabled();
      else await expect(atlas.getByRole("button", { name: "Bahn in Planung" })).toBeDisabled();
    }
    await page.screenshot({ path: info.outputPath(world + ".png") });
    if (i < worldNames.length - 1) await atlas.locator(".welt-rechts").tap();
  }
  expect(names.size).toBe(20);
  expect(maps.size).toBe(4);
  await selectWorld(atlas, "Wüste");
  await atlas.getByRole("button", { name: "Verladeplatz", exact: true }).tap();
  await atlas.getByRole("button", { name: "Bahn spielen" }).tap();
  await expect(page.locator("#bahn")).toHaveText("Verladeplatz");
  await expect(page).toHaveURL(/bahn=verladeplatz/);
});

test("Der Weltwechsel übernimmt die Auswahl, auch nach einer Bahn", async ({ page }) => {
  await unlockAll(page);
  await page.goto("/examples/restwert/");
  const atlas = page.locator("#clubhaus");
  await selectWorld(atlas, "Eis");
  await expect(atlas.locator("h3")).toHaveText("Räumhof");
  await atlas.getByRole("button", { name: "Schollenpost" }).tap();
  await expect(atlas.locator("h3")).toHaveText("Schollenpost");
  // Escape leaves the menu as it is: it is the game's start, with nothing behind it.
  await page.keyboard.press("Escape");
  await expect(atlas).toBeVisible();
  await atlas.locator("#abschlag").tap();
  await expect(page).toHaveURL(/bahn=schollenpost/);
  await expect(page.locator("#bahn")).toHaveText("Schollenpost");
  await expect(atlas).toBeHidden();
  await page.locator("#spielmenue summary").tap();
  await page.locator("#spielmenue .club-oeffnen").tap();
  await expect(atlas.locator("h3")).toHaveText("Schollenpost");
  await expect(atlas.locator(".welt-titel")).toHaveText("Eis");
  await selectWorld(atlas, "Stadt");
  await atlas.getByRole("button", { name: "Flachwagen" }).tap();
  await expect(atlas.locator("#abschlag")).toBeEnabled();
  await atlas.getByRole("button", { name: "Hinterhof" }).tap();
  await atlas.locator("#abschlag").tap();
  await expect(page).toHaveURL(/bahn=hinterhof/);
  await expect(page.locator("#bahn")).toHaveText("Hinterhof");
});

test("Die Weltkarte füllt das Fenster und der Startknopf startet den ersten Kurs der neuen Welt", async ({
  page,
}) => {
  await unlockAll(page);
  await page.goto("/examples/restwert/");
  const atlas = page.locator("#clubhaus");
  for (const [width, height] of [
    [320, 568],
    [667, 375],
    [960, 540],
  ]) {
    await page.setViewportSize({ width, height });
    await expect.poll(() => atlas.boundingBox()).toEqual({ x: 0, y: 0, width, height });
    const area = (await atlas.locator(".kartenfenster").boundingBox())!;
    expect(area.width).toBeGreaterThan(width * 0.6);
    // Upright, the course panel with its stars and start buttons lies under the map, which scrolls.
    expect(area.height).toBeGreaterThan(height * (height > width ? 0.33 : 0.53));
    expect((await atlas.locator(".weltkarte img").boundingBox())!.width).toBeGreaterThanOrEqual(
      area.width - 16,
    );
  }
  await selectWorld(atlas, "Dschungel");
  await atlas.locator("#abschlag").click();
  await expect(page).toHaveURL(/bahn=palmenlager/);
  await expect(page.locator("#bahn")).toHaveText("Palmenlager");
});

test("Die Pfeiltasten wechseln die Welt auch vor lauter gesperrten Bahnen", async ({ page }) => {
  await page.goto("/examples/restwert/");
  const atlas = page.getByRole("dialog", { name: "Carambolide" });
  await expect(atlas.locator(".welt-titel")).toHaveText("Wüste");
  for (const world of ["Dschungel", "Eis", "Stadt"]) {
    await page.keyboard.press("ArrowRight");
    await expect(atlas.locator(".welt-titel")).toHaveText(world);
    await expect(atlas.locator("#abschlag")).toBeDisabled();
    await expect(atlas.locator(".rekord")).toContainText(/Gesperrt · erst /);
  }
  await page.keyboard.press("ArrowLeft");
  await expect(atlas.locator(".welt-titel")).toHaveText("Eis");
});
