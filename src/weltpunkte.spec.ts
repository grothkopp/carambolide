import { expect, test } from "@playwright/test";
import { collectErrors } from "./spieltest";

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

test("Auf 320 px ist jeder Weltpunkt 44 × 44 groß und wechselt per Tipp in seine Ecke die Welt", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await page.goto("/examples/restwert/");
  await page.getByRole("button", { name: "Worlds", exact: true }).tap();
  const atlas = page.locator("#weltatlas");
  await expect(atlas).toBeVisible();
  const dots = atlas.locator(".welt-punkt");
  await expect(dots).toHaveCount(4);
  const boxes = await dots.evaluateAll((all) =>
    all.map((d) => d.getBoundingClientRect().toJSON() as DOMRect),
  );
  for (const [i, box] of boxes.entries()) {
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
    if (i > 0) expect(box.left).toBeGreaterThanOrEqual(boxes[i - 1].right - 0.5);
  }
  for (const [i, name] of [
    [3, "City"],
    [0, "Desert"],
    [2, "Ice"],
    [1, "Jungle"],
  ] as const) {
    await page.touchscreen.tap(boxes[i].left + 4, boxes[i].top + 4);
    await expect(atlas.locator(".welt-titel")).toHaveText(name);
  }
  expect(errors).toEqual([]);
});
