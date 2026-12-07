import { expect, test } from "./deutscher-spieltest";

// The sound effects start quieter than the music, and the game menu sets each on its own, kept over a reload
// (Stefan, 7 December 2026). The music's level is a Web Audio gain, which iOS honours where it ignored the audio
// element's own volume.
test.use({ viewport: { width: 1280, height: 720 } });
const yard = "window.game.scene.getScenes(true)[0]";
const pegel = (page: import("@playwright/test").Page) =>
  page.evaluate<{ effekte: number; musik: number }>(
    `({ effekte: ${yard}.sound.volume, musik: ${yard}.audio.radio.pegel })`,
  );

test("Effekte und Musik haben je einen Regler, die Effekte starten leiser als die Musik", async ({
  page,
}) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  const start = await pegel(page);
  expect(start.effekte).toBeLessThan(start.musik);
  await page.locator("#spielmenue summary").click();
  await page.getByLabel("Lautstärke der Effekte").fill("20");
  await page.getByLabel("Lautstärke der Musik").fill("80");
  await expect
    .poll(() => pegel(page))
    .toEqual({ effekte: expect.closeTo(0.2, 3), musik: expect.closeTo(0.8, 3) });
  await page.reload();
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await expect
    .poll(() => pegel(page))
    .toEqual({ effekte: expect.closeTo(0.2, 3), musik: expect.closeTo(0.8, 3) });
  await expect(page.getByLabel("Lautstärke der Musik")).toHaveValue("80");
});
