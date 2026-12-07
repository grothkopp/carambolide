import type { Page } from "@playwright/test";
import courses from "./bahnen.json" with { type: "json" };
import { expect, test } from "./deutscher-spieltest";

const order = Object.keys(courses);
async function open(page: Page, done: number) {
  await page.addInitScript(
    (ids: string[]) => {
      for (const id of ids) localStorage.setItem(`restwert:langbahn:club:${id}:6:p`, "1");
    },
    order.slice(0, done),
  );
  await page.goto("/examples/restwert/");
  await expect(page.locator("#clubhaus")).toBeVisible();
}

test("Nach sieben Bahnen führt die Tafel mit einem Klick zur achten", async ({ page }) => {
  await open(page, 7);
  await expect(page.locator("#bahninfo h3")).toHaveText("Wurzelbogen");
  // The menu's map stands in the jungle, on the eighth course's stop.
  await expect(page.locator(".welt-titel")).toHaveText("Dschungel");
  await expect(page.locator('.halt[aria-pressed="true"]')).toHaveAttribute("aria-label", "Wurzelbogen");
  await expect(page.locator("#abschlag")).toHaveText("Bahn spielen");
  await page.locator("#abschlag").click();
  await expect(page.locator("#bahn")).toHaveText("Wurzelbogen");
  expect(new URL(page.url()).searchParams.get("bahn")).toBe("wurzelbogen");
  await page.getByRole("button", { name: "Spielmenü" }).click();
  await page.locator("#spielmenue .club-oeffnen").click();
  await expect(page.locator("#clubhaus h3")).toHaveText("Wurzelbogen");
});

test("Die Weltkarte öffnet bei der nächsten offenen Bahn, auch nach einem Weltwechsel", async ({ page }) => {
  await open(page, 7);
  const name = page.locator("#clubhaus h3");
  await expect(name).toHaveText("Wurzelbogen");
  await page.keyboard.press("ArrowLeft");
  await expect(name).toHaveText("Übungshof");
  await page.keyboard.press("ArrowRight");
  await expect(name).toHaveText("Wurzelbogen");
});

for (const [done, name] of [
  [0, "Übungshof"],
  [1, "Prallhof"],
  [20, "Übungshof"],
] as const)
  test(`Mit ${done} fertigen Bahnen ist auf der Tafel ${name} gewählt`, async ({ page }) => {
    await open(page, done);
    await expect(page.locator("#bahninfo h3")).toHaveText(name);
    await expect(page.locator('.halt[aria-pressed="true"]')).toHaveAttribute("aria-label", name);
    await expect(page.locator("#abschlag")).toHaveText("Bahn spielen");
  });

test.describe("auf dem kleinsten Handy", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });
  test("Die längste Bahntafel verdeckt keinen Halt", async ({ page }) => {
    await open(page, 19);
    await expect(page.locator("#bahninfo h3")).toHaveText("Unter der Hochbahn");
    const label = (await page.locator('.halt[aria-pressed="true"]').boundingBox())!;
    const panel = (await page.locator("#bahninfo").boundingBox())!;
    expect(label.y + label.height).toBeLessThanOrEqual(panel.y);
  });
});

// On a phone held sideways the start buttons stick to the panel's bottom; they covered the practice yard's third star
// line. On low windows (960 × 540, 800 × 480) the panel ran past the window and cut the buttons off (blind review,
// 6 December 2026).
for (const [width, height] of [
  [568, 320],
  [800, 480],
  [960, 540],
])
  test.describe(`im flachen Querformat ${width} × ${height}`, () => {
    test.use({ viewport: { width, height }, hasTouch: true });
    for (const done of [0, 2])
      test(`Sterne und Startknöpfe stehen frei im Bild (${done} Bahnen fertig)`, async ({ page }) => {
        await open(page, done);
        const stars = await page.locator("#bahninfo .stern").all();
        expect(stars).toHaveLength(3);
        const last = (await stars[2].boundingBox())!;
        const buttons = (await page.locator(".clubstarts").boundingBox())!;
        expect(last.y + last.height).toBeLessThanOrEqual(buttons.y);
        // Up to 430 px high the buttons stick to the panel's bottom; above that the panel must not run over.
        expect(buttons.y + buttons.height).toBeLessThanOrEqual(height > 430 ? height - 4 : height);
        if (height > 430)
          expect(await page.locator("#bahninfo").evaluate((p) => p.scrollHeight - p.clientHeight)).toBe(0);
      });
  });
