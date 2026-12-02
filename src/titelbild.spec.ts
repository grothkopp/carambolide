import { expect, test } from "@playwright/test";

test("A cached launch shows the Carambolide title and advances the loading bar before the board opens", async ({
  page,
}) => {
  await page.goto("/examples/restwert/");
  await expect(page.getByRole("dialog", { name: "Carambolide" })).toBeVisible();
  await page.addInitScript(() => {
    const samples: number[] = [];
    let firstPaint: number | undefined;
    function observe(now: number) {
      const title = document.querySelector<HTMLElement>("#ladebild");
      const bar = title?.querySelector("progress");
      if (title && bar && !title.hidden) {
        firstPaint ??= now;
        samples.push(bar.value);
      }
      if (title?.hidden && firstPaint !== undefined) {
        title.dataset.duration = String(now - firstPaint);
        title.dataset.advanced = String(new Set(samples.filter((v) => v > 0 && v < 1)).size);
        title.dataset.steady = String(samples.every((v, i) => i === 0 || v >= samples[i - 1]));
        return;
      }
      requestAnimationFrame(observe);
    }
    requestAnimationFrame(observe);
  });
  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(page).toHaveTitle("Carambolide");
  const title = page.locator("#ladebild");
  await expect(title.locator("b")).toHaveText("Carambolide");
  await expect(title).toHaveAttribute("data-steady", "true");
  expect(Number(await title.getAttribute("data-duration"))).toBeGreaterThanOrEqual(2250);
  expect(Number(await title.getAttribute("data-advanced"))).toBeGreaterThan(3);
  await expect(page.getByRole("dialog", { name: "Carambolide" })).toBeVisible();
});
