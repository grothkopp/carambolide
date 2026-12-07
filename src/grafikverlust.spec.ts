import { expect, test as base, type Browser } from "@playwright/test";
import { imZielhof } from "./hofprobe";

// The third such crash leaves a browser without WebGL, so each test crashes one of its own.
const test = base.extend<{ own: Browser }>({
  own: async ({ playwright, launchOptions }, use) => {
    const own = await playwright.chromium.launch(launchOptions);
    await use(own);
    await own.close();
  },
  context: async ({ own, contextOptions, baseURL, viewport }, use) => {
    const context = await own.newContext({ ...contextOptions, baseURL, viewport });
    await use(context);
    await context.close();
  },
});

const scene = "window.game.scene.getScenes(true)[0]";

// Opaque pixels of the yard's 3D picture and of the baked approach, each scaled down to 160 × 90.
const picture = `(() => {
  const count = (key) => {
    const g = Object.assign(document.createElement("canvas"), { width: 160, height: 90 })
      .getContext("2d", { willReadFrequently: true });
    g.drawImage(${scene}.textures.get(key).source[0].image, 0, 0, 160, 90);
    return g.getImageData(0, 0, 160, 90).data.filter((v, i) => i % 4 === 3 && v > 0).length;
  };
  return [count("comic-szene"), count(${scene}.children.getByName("anlauf-boden").texture.key)];
})()`;

async function crash(browser: Browser) {
  const session = await browser.newBrowserCDPSession();
  // The command never answers: the process that would is gone.
  void session.send("Browser.crashGpuProcess").catch(() => undefined);
}

test("A graphics process that restarts while the yard loads leaves no empty track", async ({ page, own }) => {
  await page.goto("/examples/restwert/?bahn=prallhof&grafik=comic", { waitUntil: "commit" });
  await page.waitForSelector("#yard canvas", { state: "attached" });
  const reloaded = page.waitForRequest((r) => r.isNavigationRequest());
  await crash(own);
  await reloaded;
  await imZielhof(page);
  await expect.poll(async () => Math.min(...(await page.evaluate<number[]>(picture)))).toBeGreaterThan(500);
});

for (const [width, height] of [
  [1280, 720],
  [375, 667],
])
  test(`The track and the car come back after the graphics process restarts, ${width} × ${height}`, async ({
    page,
    own,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/examples/restwert/?bahn=prallhof&grafik=comic");
    await imZielhof(page);
    await expect.poll(async () => Math.min(...(await page.evaluate<number[]>(picture)))).toBeGreaterThan(500);
    const reloaded = page.waitForEvent("load");
    await crash(own);
    await reloaded;
    await imZielhof(page);
    await expect.poll(async () => Math.min(...(await page.evaluate<number[]>(picture)))).toBeGreaterThan(500);
    expect(new URL(page.url()).searchParams.get("bahn")).toBe("prallhof");
  });
