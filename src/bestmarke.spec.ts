import { imZielhof } from "./hofprobe";
import { expect, test } from "./deutscher-spieltest";
import { carPointer } from "./spieltest";

test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });

test("Bestmarke zählt nur abgeschlossene Runden und übersteht den Neustart und das Neuladen", async ({
  page,
}, info) => {
  await page.goto("/examples/restwert/?bahn=hof");
  await imZielhof(page);
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.children.getByName('wagen')");
  const best = page.locator("#best");
  await expect(best).toBeHidden();
  const box = (await page.locator("canvas").boundingBox())!;
  const scale = box.width / 320;
  const point = await carPointer(page, true);
  async function flick(dx: number, dy: number) {
    await point("start");
    await point("move", -dx * scale, -dy * scale);
    await point("end");
    await page.waitForFunction("window.game.scene.getScenes(true)[0].speed === 0");
  }
  for (const [extra, expectedBest] of [
    [5, 8],
    [0, 3],
    [1, 3],
  ]) {
    for (let i = 0; i < extra; i++) await flick(0, 4);
    await flick(58, 0);
    if (expectedBest === 8) await expect(best).toBeHidden();
    await flick(0, -42);
    await flick(0, 32);
    await expect(page.getByRole("status")).toContainText(`${3 + extra} Schnipper`);
    await expect(best).toHaveText(`Bestmarke ${expectedBest}`);
    // Flicks over par cost combo points: par is 3, so the rounds of 8 and 4 flicks pay and the round of 3 does not.
    if (extra > 0) await expect(page.locator("#punkteweg")).toContainText("über Richtzahl");
    else await expect(page.locator("#punkteweg")).not.toContainText("über Richtzahl");
    await expect(best).toBeInViewport({ ratio: 1 });
    await expect(page.getByRole("dialog", { name: /Abgeholt|Neue Bestmarke/ })).toBeInViewport({ ratio: 1 });
    if (extra === 0) await page.screenshot({ path: info.outputPath("bestmarke.png") });
    await page.getByRole("button", { name: "Noch eine Runde" }).tap();
    await expect(best).toHaveText(`Bestmarke ${expectedBest}`);
  }
  await page.reload();
  await expect(best).toHaveText("Bestmarke 3");
  await expect(page.locator("#strokes")).toHaveText("0");
});
