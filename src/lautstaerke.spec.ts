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

// Switch and slider are one element per channel (Stefan, 7 December 2026): the note mutes and unmutes, the slider
// reads 0 while muted, and dragged to 0 it mutes; there is no switch of its own beside them.
test("Note und Regler sind ein Element: ganz links ist aus, ein Klick auf die Note schaltet", async ({
  page,
}) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.locator("#spielmenue summary").click();
  const menue = page.locator(".menu-actions");
  await expect(menue.locator(".lautstaerke")).toHaveCount(2);
  await expect(menue.locator("> #ton, > #musik")).toHaveCount(0);
  const effekte = page.getByLabel("Lautstärke der Effekte"),
    ton = page.locator(".lautstaerke #ton");
  await effekte.fill("0");
  await expect(ton).toHaveAttribute("aria-pressed", "false");
  expect(await page.evaluate(`${yard}.audio.muted`)).toBe(true);
  await ton.click();
  await expect(ton).toHaveAttribute("aria-pressed", "true");
  await expect(effekte).not.toHaveValue("0");
  expect(await page.evaluate(`${yard}.audio.muted`)).toBe(false);
  const musik = page.getByLabel("Lautstärke der Musik"),
    note = page.locator(".lautstaerke #musik");
  await note.click();
  await expect(note).toHaveAttribute("aria-pressed", "false");
  await expect(musik).toHaveValue("0");
  await musik.fill("50");
  await expect(note).toHaveAttribute("aria-pressed", "true");
  await expect.poll(() => pegel(page)).toMatchObject({ musik: expect.closeTo(0.5, 3) });
});
