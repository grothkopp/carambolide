import { expect, test, type Page } from "@playwright/test";
import { collectErrors } from "./spieltest";

// The result of the twentieth course without driving it: the scene's own course choice shows it.
async function finish(page: Page) {
  await page.goto("/examples/restwert/?bahn=hochbahn");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.selection");
  await page.evaluate(
    "{ const s = window.game.scene.getScenes(true)[0].selection; s.record.finish(5, 1400); s.result(5, 1400, false, 900); void 0 }",
  );
}

test("Nach der zwanzigsten Bahn rollt der Abspann statt der Ergebniskarte", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const errors = collectErrors(page);
  await finish(page);
  const credits = page.locator("#abspann");
  await expect(credits).toBeVisible();
  await expect(page.locator("#ergebnis")).toBeHidden();
  await expect(credits.locator(".abspann-rolle")).toContainText("Annoying Prompt Guy");
  await expect(credits.locator(".abspann-rolle")).toContainText("Claude");
  // The radio plays the credits' song.
  await expect(page.locator("#autoradio .radio-titel")).toHaveText("Drive Myself Home");
  expect(
    await credits.locator(".abspann-band img").evaluateAll((imgs) => imgs.length),
  ).toBeGreaterThanOrEqual(6);
  // Skipping goes straight to the board.
  await credits.getByRole("button", { name: "Skip" }).click();
  const board = credits.locator(".abspann-tafel");
  await expect(board).toBeVisible();
  await expect(board.locator(".tafel-welt")).toHaveCount(4);
  await expect(board).toContainText("1,400");
  const line = await board.locator(".tafel-teilen").textContent();
  expect(line).toContain("Carambolide");
  await board.getByRole("button", { name: "Copy" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(line);
  await board.getByRole("button", { name: "Back to Worlds" }).click();
  await expect(credits).toBeHidden();
  await expect(page.locator("#clubhaus")).toBeVisible();
  expect(errors).toEqual([]);
});

test("Escape überspringt den Abspann zur Schlusstafel", async ({ page }) => {
  await finish(page);
  await expect(page.locator("#abspann")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#abspann .abspann-tafel")).toBeVisible();
  await expect(page.locator("#abspann")).toBeVisible();
});

test.describe("bei reduzierter Bewegung", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 375, height: 667 } });
  test("steht der Abspann still und lesbar", async ({ page }) => {
    await finish(page);
    const roll = page.locator("#abspann .abspann-text");
    await expect(roll).toBeVisible();
    expect(await roll.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    expect(
      await page.locator("#abspann .abspann-band").evaluate((el) => getComputedStyle(el).animationName),
    ).toBe("none");
    await expect(page.locator("#abspann")).toContainText("Annoying Prompt Guy");
    // The end stands still too, "…or is it?" already there, and the music's note does not pulse.
    await expect(page.locator("#abspann .abspann-oder")).toHaveCSS("opacity", "1");
    await page.locator("#abspann .abspann-ton").click();
    await expect(page.locator("#abspann .abspann-ton")).toHaveCSS("animation-name", "none");
  });
});

// The roll ends on The End, and "…or is it?" comes in after it; at the lower right a note switches the music, the
// menu being out of reach, and pulses while the music is off (Stefan, 7 December 2026).
test("Der Abspann endet mit The End und …or is it?, die Note unten rechts schaltet die Musik", async ({
  page,
}) => {
  await finish(page);
  const credits = page.locator("#abspann");
  await expect(credits.locator(".abspann-schluss")).toHaveText("The End");
  await expect(credits.locator(".abspann-oder")).toHaveText("…or is it?");
  // Not yet: it comes once the roll has stopped.
  await expect(credits.locator(".abspann-oder")).toHaveCSS("opacity", "0");
  expect(await credits.locator(".abspann-oder").evaluate((el) => getComputedStyle(el).animationDelay)).toBe(
    "137s",
  );
  const note = credits.locator(".abspann-ton");
  const box = (await note.boundingBox())!,
    fenster = page.viewportSize()!;
  expect(box.x + box.width).toBeGreaterThan(fenster.width - 80);
  expect(box.y + box.height).toBeGreaterThan(fenster.height - 80);
  await expect(note).toHaveAttribute("aria-pressed", "true");
  await expect(note).toHaveCSS("animation-name", "none");
  await note.click();
  await expect(note).toHaveAttribute("aria-pressed", "false");
  await expect(note).toHaveCSS("animation-name", "abspann-puls");
  expect(await page.evaluate("window.game.scene.getScenes(true)[0].audio.radio.istAn")).toBe(false);
  // A pulsing note never stands still, which a pointer click waits for.
  await note.dispatchEvent("click");
  await expect(note).toHaveAttribute("aria-pressed", "true");
  expect(await page.evaluate("window.game.scene.getScenes(true)[0].audio.radio.istAn")).toBe(true);
});

// On cream the gold heading needs the title's outline, and on a phone held sideways the whole board stays on screen
// (blind review, 6 December 2026).
test.describe("im flachen Querformat", () => {
  test.use({ viewport: { width: 568, height: 320 } });
  test("steht die Schlusstafel ganz im Bild, ihre Überschrift umrandet", async ({ page }) => {
    await finish(page);
    await page.keyboard.press("Escape");
    const board = page.locator("#abspann .abspann-tafel");
    await expect(board).toBeVisible();
    const heading = board.locator("h2");
    expect(await heading.evaluate((el) => getComputedStyle(el).textShadow)).toContain("rgb(27, 16, 48)");
    const box = (await heading.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    const knopf = (await board.getByRole("button", { name: "Back to Worlds" }).boundingBox())!;
    expect(knopf.y + knopf.height).toBeLessThanOrEqual(320);
  });
});

// The pictures pass once, joined by pictures painted between them, and come to rest on the car driving off into the
// sunset; then the end, and the board (Stefan, 7 December 2026). The animations are wound on rather than waited for.
test("Das Bildband läuft einmal durch und bleibt auf dem wegfahrenden Wagen stehen", async ({ page }) => {
  await finish(page);
  const band = page.locator("#abspann .abspann-band img");
  await expect(band).toHaveCount(7);
  await expect(band.last()).toHaveAttribute("src", /abspann-ende/);
  const spulen = (ms: number) =>
    page.evaluate((t) => {
      for (const a of document.getAnimations())
        if (a instanceof CSSAnimation && a.animationName !== "abspann-puls") a.currentTime = t;
    }, ms);
  await spulen(138_000);
  const ende = (await band.last().boundingBox())!;
  expect(ende.x + ende.width).toBeCloseTo(page.viewportSize()!.width, 0);
  // On an upright phone the band stops on the last picture's middle, where the car drives off.
  await page.setViewportSize({ width: 390, height: 844 });
  const hoch = (await band.last().boundingBox())!;
  expect(hoch.x + hoch.width / 2).toBeCloseTo(195, 0);
  await expect(page.locator("#abspann .abspann-tafel")).toBeHidden();
  await spulen(144_000);
  await expect(page.locator("#abspann .abspann-tafel")).toBeVisible();
});
