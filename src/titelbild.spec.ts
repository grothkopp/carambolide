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

const lettering = (selector: string) => `(() => {
  const el = document.querySelector("${selector}"), style = getComputedStyle(el);
  const face = [...document.fonts].find((f) => f.family.replace(/["']/g, "") === "Bangers Titel");
  return {
    family: style.fontFamily.split(",")[0],
    weight: style.fontWeight,
    loaded: face?.status,
    turned: new DOMMatrix(style.transform).b < 0,
    shadows: style.textShadow.split("rgb").length - 1,
  };
})()`;

for (const [width, height] of [
  [320, 568],
  [568, 320],
  [1280, 720],
])
  test(`The title wears the comic lettering on the loading screen and the board, ${width} × ${height}`, async ({
    page,
  }) => {
    const fonts: string[] = [];
    page.on("request", (r) => {
      if (r.resourceType() === "font") fonts.push(r.url());
    });
    await page.setViewportSize({ width, height });
    await page.goto("/examples/restwert/", { waitUntil: "domcontentloaded" });
    // The title's own face of the Bangers file, which waits for the font instead of showing a fallback.
    const worn = { family: '"Bangers Titel"', weight: "400", loaded: "loaded", turned: true, shadows: 9 };
    await expect.poll(() => page.evaluate(lettering("#ladebild b"))).toEqual(worn);
    await expect(page.getByRole("dialog", { name: "Carambolide" })).toBeVisible();
    expect(await page.evaluate(lettering("#clubtitel"))).toEqual(worn);
    // One file, from the game itself.
    expect(new Set(fonts).size).toBe(1);
    expect(new URL(fonts[0]).origin).toBe(new URL(page.url()).origin);

    const title = (await page.locator("#clubtitel").boundingBox())!,
      language = (await page.locator(".clubkopf select").boundingBox())!,
      head = (await page.locator(".clubkopf").boundingBox())!;
    expect(title.x).toBeGreaterThanOrEqual(0);
    expect(title.y).toBeGreaterThanOrEqual(0);
    expect(title.x + title.width).toBeLessThan(language.x);
    expect(title.y + title.height).toBeLessThanOrEqual(head.y + head.height);
  });
