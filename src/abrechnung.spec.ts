import { expect, test, type Page } from "@playwright/test";
import { collectErrors } from "./spieltest";

// Prallhof has par 5: eight flicks with 1,030 combo points end on 500 + 1,030 − 3 × 150 = 1,080.
async function result(page: Page) {
  await page.goto("/examples/restwert/?bahn=prallhof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.selection");
  await page.evaluate(`{
    window.shown = [];
    new MutationObserver(() => {
      document.querySelectorAll("#abrechnung .posten.da").forEach((row, i) => (window.shown[i] ??= performance.now()));
    }).observe(document.querySelector("#abrechnung"), { subtree: true, attributes: true, childList: true });
    window.game.scene.getScenes(true)[0].selection.result(8, 1080, false, 1030);
    void 0;
  }`);
}
const rows = (page: Page) =>
  page.locator("#abrechnung .posten").evaluateAll((all) => all.map((row) => row.textContent!.trim()));

test("Am Ende zählen Kombos, Abholung und Abzug nacheinander zur Summe hoch", async ({ page }) => {
  const errors = collectErrors(page);
  await result(page);
  await expect(page.locator("#ergebnis")).toBeVisible();
  // Mid-way the total has not arrived yet.
  await page.waitForTimeout(250);
  expect(await page.locator("#abrechnung .summe.da").count()).toBe(0);
  await expect(page.locator("#abrechnung .summe")).toHaveClass(/da/, { timeout: 4000 });
  await expect.poll(() => rows(page)).toEqual(["Combos1,030", "Pickup+500", "3 over par−450", "Points1,080"]);
  const shown = await page.evaluate<number[]>("window.shown");
  expect(shown).toHaveLength(4);
  for (let i = 1; i < 4; i++) expect(shown[i]).toBeGreaterThan(shown[i - 1] + 200);
  const font = await page
    .locator("#abrechnung .summe span")
    .evaluate((el) => getComputedStyle(el).fontFamily);
  expect(font).toContain("Bangers");
  // The sentence stays for screen readers.
  await expect(page.locator("#punkteweg")).toHaveText("Combos 1,030 · pickup +500 · 3 over par −450");
  expect(errors).toEqual([]);
});

test.describe("bei reduzierter Bewegung", () => {
  test.use({ reducedMotion: "reduce" });
  test("steht die Abrechnung sofort vollständig da", async ({ page }) => {
    await result(page);
    expect(await rows(page)).toEqual(["Combos1,030", "Pickup+500", "3 over par−450", "Points1,080"]);
    expect(await page.locator("#abrechnung .posten.da").count()).toBe(4);
  });
});
