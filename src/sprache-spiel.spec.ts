import { expect, test } from "@playwright/test";
import { imZielhof } from "./hofprobe";
import { pose, touchShot } from "./spieltest";

test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

test("Change language mid-round and keep the car, flick count and earlier scores", async ({ page }) => {
  await page.addInitScript(() => {
    sessionStorage.setItem("restwert:langbahn:hof:bestmarke", "3");
    sessionStorage.setItem("restwert:langbahn:hof:letzte", "Letzte Runde · 3 Schnipper ★");
  });
  await page.goto("/examples/restwert/?bahn=hof");
  await expect(page.locator("#ladebild")).toBeHidden();
  await expect(page.locator("#best")).toHaveText("Best 3");
  const tee = await pose(page);
  await (
    await touchShot(page)
  )(tee.x + 30, tee.y);
  const position = await pose(page);
  await page.locator("#spielmenue summary").tap();
  await expect(page.locator("#letzte")).toHaveText("Last round · 3 flicks");
  await page.locator("#ton").tap();
  await expect(page.locator("#ton")).toHaveText("Sound off");
  await page.getByRole("combobox", { name: "Language", exact: true }).selectOption("de");
  await expect(page.locator("#ton")).toHaveText("Ton aus");
  await expect(page.locator("#best")).toHaveText("Bestmarke 3");
  await expect(page.locator("#letzte")).toHaveText("Letzte Runde · 3 Schnipper");
  await expect(page.locator("#auftrag")).toHaveText("X abräumen · 250 Punkte");
  await expect(page.locator("#strokes")).toHaveText("1");
  expect(await pose(page)).toEqual(position);
  await page.reload();
  await expect(page.locator("#ladebild")).toBeHidden();
  await page.locator("#spielmenue summary").tap();
  await expect(page.getByRole("combobox", { name: "Sprache", exact: true })).toHaveValue("de");
  await expect(page.locator("#ton")).toHaveText("Ton aus");
});

test("An English one-flick pickup names the earned stars", async ({ page }) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await expect(page.locator("#ladebild")).toBeHidden();
  await imZielhof(page);
  const tee = await pose(page);
  await (
    await touchShot(page)
  )(252, tee.y - 40);
  await expect(page.getByRole("dialog", { name: "Picked up!" })).toBeVisible();
  await expect(page.locator(".ergebnisstand")).toContainText("1 flick.");
  // One flick from the yard is two under par 3: 500 + 2 × 500 earns both thresholds.
  await expect(page.locator("#stern-silber")).toHaveAccessibleName("700 points · earned");
  await expect(page.locator("#stern-gold")).toHaveAccessibleName("900 points · earned");
  await expect(page.locator("#wechsel")).toHaveText(/^Next course · /);
  await page.getByRole("button", { name: "Play again", exact: true }).tap();
  await page.locator("#spielmenue summary").tap();
  await expect(page.locator("#letzte")).toHaveText("Last round · 1 flick · 1,500 points");
});
