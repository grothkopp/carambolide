import { expect, test, type Page } from "@playwright/test";
import { carScreen, collectErrors, pointerFor, pose, touchShot } from "./spieltest";

const yard = "window.game.scene.getScenes(true)[0]";

async function open(page: Page) {
  await page.goto("/examples/restwert/?bahn=flachwagen");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.view?.height");
  await page.waitForTimeout(1200);
}

test.describe("Labyrinth im Flachwagen", () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });

  // Every alley but the true way is a dead end: a full flick down its last stretch ends at its closing bank.
  for (let i = 0; i < 6; i++)
    test(`Sackgasse ${i + 1} endet an einer Bande`, async ({ page }) => {
      const errors = collectErrors(page);
      await open(page);
      const gasse = await page.evaluate<{
        a: { x: number; y: number };
        b: { x: number; y: number };
      }>(`(() => {
        const s = ${yard}, z = s.bahn.abzweige.filter((z) => z.sackgasse)[${i}];
        const [a, b] = z.punkte.slice(-2);
        s.car.setPosition(a.x, a.y);
        s.view.shotStopped();
        return { a, b };
      })()`);
      const lang = Math.hypot(gasse.b.x - gasse.a.x, gasse.b.y - gasse.a.y),
        u = { x: (gasse.b.x - gasse.a.x) / lang, y: (gasse.b.y - gasse.a.y) / lang };
      await (
        await touchShot(page)
      )(gasse.a.x + u.x * 500, gasse.a.y + u.y * 500);
      await expect(page.locator("#kombo .tricks")).toContainText(/Bank|Carom|Carambolide/);
      const ende = await pose(page);
      expect((ende.x - gasse.a.x) * u.x + (ende.y - gasse.a.y) * u.y).toBeLessThan(lang);
      expect(errors).toEqual([]);
    });
});

test.describe("auf dem kleinsten Handy", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true, reducedMotion: "reduce" });
  test("zeigt der P-Chip im Labyrinth zum Hof", async ({ page }) => {
    await open(page);
    const chip = page.locator("#parkzeiger");
    await expect(chip).toBeVisible();
    // It points east, where the yard lies beyond the maze.
    const richtung = await chip.evaluate((el) =>
      parseFloat(getComputedStyle(el).getPropertyValue("--richtung")),
    );
    expect(Math.abs(richtung)).toBeLessThan(Math.PI / 2);
  });
});

// Inside the maze a full pull opens the view until its short side shows 480 units (Stefan, 6 December 2026), and
// the car stays where it was on the screen.
test.describe("beim vollen Zug im Labyrinth", () => {
  test.use({ viewport: { width: 375, height: 667 }, hasTouch: true, reducedMotion: "reduce" });
  test("sieht man viel mehr von der Karte, und der Wagen bleibt stehen", async ({ page }) => {
    await open(page);
    await page.evaluate(`(() => {
      const s = ${yard}, p = s.bahn.punkte[3];
      s.car.setPosition(p.x, p.y);
      s.view.shotStopped();
    })()`);
    await page.waitForTimeout(800);
    const vorher = await carScreen(page),
      finger = await pointerFor(page, true, vorher.x, vorher.y);
    await finger("start");
    await finger("move", vorher.x - 200, vorher.y);
    await expect.poll(() => page.evaluate<number>(`${yard}.view.width`)).toBeGreaterThan(470);
    const nachher = await carScreen(page);
    expect(Math.hypot(nachher.x - vorher.x, nachher.y - vorher.y)).toBeLessThan(1.5);
    await finger("cancel");
  });
});
