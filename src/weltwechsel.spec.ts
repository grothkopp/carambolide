import { expect, test, type Page } from "@playwright/test";
import { collectErrors } from "./spieltest";

// The result of a course without driving it: the scene's own course choice shows its result card.
async function finish(page: Page, id: string) {
  await page.goto("/examples/restwert/?bahn=" + id);
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.selection");
  await page.evaluate("window.game.scene.getScenes(true)[0].selection.result(4, 500, false); void 0");
  await expect(page.locator("#ergebnis")).toBeVisible();
}

for (const [id, title, welcome, next] of [
  ["kippwerk", "Desert cleared!", "Welcome to the Jungle", "Palm Camp"],
  ["kronenwinde", "Jungle cleared!", "Welcome to the Pack Ice", "Plow Yard"],
  ["eisbrecher", "Ice cleared!", "Welcome to the City", "Backlot"],
] as const)
  test(`Nach der letzten Bahn einer Welt begrüßt ein Bild die nächste (${id})`, async ({ page }) => {
    const errors = collectErrors(page);
    await finish(page, id);
    await page.locator("#wechsel").click();
    const border = page.locator("#weltwechsel");
    await expect(border).toBeVisible();
    await expect(border.locator("h2")).toHaveText(title);
    await expect(border.locator(".willkommen")).toHaveText(welcome);
    await expect(border.locator(".weltsterne")).toContainText("/ 15");
    // The lines keep a dark backing that reads on the picture's car and truck, where they land in landscape.
    for (const zeile of [".willkommen", ".weltsterne"]) {
      const alpha = await border
        .locator(zeile)
        .evaluate((el) => Number(getComputedStyle(el).backgroundColor.match(/[\d.]+/g)![3] ?? 1));
      expect(alpha).toBeGreaterThanOrEqual(0.85);
    }
    await expect(border.locator("img")).toHaveJSProperty("complete", true);
    expect(await border.locator("img").evaluate((img: HTMLImageElement) => img.naturalWidth)).toBeGreaterThan(
      0,
    );
    await border.getByRole("button", { name: "Continue · " + next }).click();
    await expect(border).toBeHidden();
    await expect(page.locator("#bahn")).toHaveText(next);
    expect(errors).toEqual([]);
  });

test("Escape überspringt das Bild und fährt trotzdem weiter", async ({ page }) => {
  await finish(page, "kippwerk");
  await page.locator("#wechsel").click();
  await expect(page.locator("#weltwechsel")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.locator("#weltwechsel")).toBeHidden();
  await expect(page.locator("#bahn")).toHaveText("Palm Camp");
});

test("Innerhalb einer Welt geht es ohne Bild zur nächsten Bahn", async ({ page }) => {
  await finish(page, "staubtrichter");
  await page.locator("#wechsel").click();
  await expect(page.locator("#bahn")).toHaveText("Tipper Works");
  await expect(page.locator("#weltwechsel")).toBeHidden();
});

test.describe("bei reduzierter Bewegung", () => {
  test.use({ reducedMotion: "reduce", viewport: { width: 375, height: 667 }, hasTouch: true });
  test("steht der Schrott still und das Bild im Hochformat", async ({ page }) => {
    await finish(page, "kippwerk");
    await page.locator("#wechsel").tap();
    const border = page.locator("#weltwechsel");
    await expect(border).toBeVisible();
    const piece = border.locator(".schrottregen i").first();
    expect(await piece.evaluate((el) => getComputedStyle(el).animationName)).toBe("none");
    await expect
      .poll(() => border.locator("img").evaluate((img: HTMLImageElement) => img.currentSrc))
      .toContain("hoch");
  });
});
