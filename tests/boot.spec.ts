import { expect, test } from "@playwright/test";

test("The game boots without console errors and draws more than one colour", async ({ page }) => {
  const errors: string[] = [];
  // GitHub's runner has no GPU: Chrome there logs four "GPU stall due to ReadPixels" driver warnings per page.
  const driver = /^\[\.WebGL-0x[\da-f]+\]GL Driver Message \(OpenGL, Performance, /;
  page.on("console", (msg) => {
    if (["error", "warning"].includes(msg.type()) && !driver.test(msg.text())) errors.push(msg.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/");
  const canvas = page.locator("canvas").first();
  await expect(canvas).toBeVisible();
  await page.waitForFunction(() => !!window.game);
  const png = (await canvas.screenshot()).toString("base64");
  const colours = await page.evaluate(async (data) => {
    const image = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(image.width, image.height).getContext("2d")!;
    context.drawImage(image, 0, 0);
    return new Set(new Uint32Array(context.getImageData(0, 0, image.width, image.height).data.buffer)).size;
  }, png);
  expect(colours).toBeGreaterThan(1);
  expect(errors).toEqual([]);
});
