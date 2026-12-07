import { expect, test } from "./deutscher-spieltest";
import { collectErrors, unlockAll } from "./spieltest";

test("Die Lackiererei gibt Lacke nach Sternen frei und färbt den Wagen auf der Anfahrt", async ({ page }) => {
  const errors = collectErrors(page);
  await unlockAll(page);
  await page.goto("/examples/restwert/?grafik=comic");
  const board = page.locator("#clubhaus"),
    lack = (id: string) => board.locator(`.lack[data-lack="${id}"]`);
  await expect(board.locator(".lack")).toHaveCount(7);
  await expect(board.locator(".lackname")).toHaveText("Lack: Hofgrün");

  await lack("bauhof").click();
  await expect(board.locator(".lackname")).toHaveText("Bauhof-Orange · ab 27 ★");
  await expect(lack("hof")).toHaveAttribute("aria-checked", "true");

  await lack("post").click();
  await expect(lack("post")).toHaveAttribute("aria-checked", "true");
  await expect(board.locator(".lackname")).toHaveText("Lack: Postgelb");
  expect(await page.evaluate(() => localStorage.getItem("restwert:lack"))).toBe("post");

  await page.reload();
  await expect(lack("post")).toHaveAttribute("aria-checked", "true");
  await board.locator("#abschlag").click();
  await page.waitForFunction(
    `window.game?.scene.getScenes(true)[0]?.children.list.some((o) => o.visible && o.texture?.key === "anlaufwagen-post")`,
  );
  expect(await page.evaluate(`"imageData" in window.game.textures.get("anlaufwagen-post")`)).toBe(false);
  expect(errors).toEqual([]);
});
