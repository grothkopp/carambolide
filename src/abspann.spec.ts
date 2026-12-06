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
  await expect(page.locator("#autoradio .radio-titel")).toHaveText("The Tow Truck Knows My Name");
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
  await expect(page.locator("#weltatlas")).toBeVisible();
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
  });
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
