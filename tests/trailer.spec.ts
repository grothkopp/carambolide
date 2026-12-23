import { expect, test } from "@playwright/test";

test("The trailer's page plays the film and leads to the game", async ({ page }) => {
  await page.goto("/trailer/");
  const film = page.locator("video");
  await film.evaluate((video: HTMLVideoElement) => video.play());
  await expect.poll(() => film.evaluate((video: HTMLVideoElement) => video.currentTime)).toBeGreaterThan(0.5);
  expect(await film.evaluate((video: HTMLVideoElement) => video.videoWidth)).toBe(1920);
  await page.getByRole("link", { name: "Play in the browser" }).click();
  await page.waitForFunction(() => !!window.game);
});
