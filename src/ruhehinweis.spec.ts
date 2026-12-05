import { expect, test, type Page } from "@playwright/test";
import { carScreen, collectErrors } from "./spieltest";

// Under reduced motion the tee hint used to vanish, leaving no on-course word about the pull.
const hint = `(() => {
  const fx = window.game.scene.getScenes(true)[0].children.getByName("karambol-fx");
  return JSON.stringify(fx.commandBuffer);
})()`;

async function drawnHint(page: Page): Promise<string> {
  return page.evaluate(hint);
}

for (const reducedMotion of ["reduce", "no-preference"] as const) {
  test.describe(`Bewegung: ${reducedMotion}`, () => {
    test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion });
    test("Der Abschlag zeigt Ring und Zugrichtung", async ({ page }) => {
      const errors = collectErrors(page);
      await page.goto("/examples/restwert/?bahn=hof");
      await carScreen(page);
      const first = await drawnHint(page);
      // Two rings and the cue's dots and handle: well over a dozen draw commands.
      expect((JSON.parse(first) as unknown[]).length).toBeGreaterThan(40);
      await page.waitForTimeout(2000);
      const later = await drawnHint(page);
      if (reducedMotion === "reduce") expect(later).toBe(first);
      else expect(later).not.toBe(first);
      expect(errors).toEqual([]);
    });
  });
}

test("Die Tafel des Übungshofs sagt, wie man zieht", async ({ page }) => {
  await page.goto("/examples/restwert/");
  await expect(page.locator("#bahninfo h3")).toHaveText("Practice Yard");
  await expect(page.locator("#bahninfo .zughilfe")).toHaveText("Pull back from the car and let go.");
  await page.locator('.halt[data-course="prallhof"]').click();
  await expect(page.locator("#bahninfo .zughilfe")).toBeHidden();
});

test.describe("auf dem kleinsten Handy", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });
  test("Die Zughilfe schiebt die Tafel nicht über den ersten Halt", async ({ page }) => {
    await page.goto("/examples/restwert/");
    await expect(page.locator("#bahninfo .zughilfe")).toBeVisible();
    const label = (await page.locator('[data-course="hof"] span').boundingBox())!;
    const panel = (await page.locator("#bahninfo").boundingBox())!;
    expect(label.y + label.height).toBeLessThanOrEqual(panel.y);
  });
});
