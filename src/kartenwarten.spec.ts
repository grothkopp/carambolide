import { expect, test } from "./deutscher-spieltest";
import { selectWorld, unlockAll } from "./spieltest";

// A course chosen before its painted map has loaded showed the game's own drawn map for a moment (Stefan, 11 December
// 2026, on Palm Camp). It waits under the loading picture until its map is there.
test.use({ viewport: { width: 1280, height: 720 } });

test("Eine Bahn, deren Karte noch lädt, zeigt bis dahin das Ladebild statt der gezeichneten Karte", async ({
  page,
}) => {
  await unlockAll(page);
  await page.route(/palmenlager-nacht-quer-\d[-.][^/]*webp/, async (route) => {
    await new Promise((fertig) => setTimeout(fertig, 2500));
    await route.continue();
  });
  await page.goto("/examples/restwert/");
  const atlas = page.locator("#clubhaus");
  await expect(atlas).toBeVisible({ timeout: 15_000 });
  await page.evaluate(`{
    window.gezeichnet = false;
    const pruefe = () => {
      const s = window.game?.scene.getScenes(true)[0];
      if (s?.selection?.courseId === "palmenlager" && !document.querySelector("#clubhaus").open &&
          document.querySelector("#ladebild").hidden && !s.textures.exists("nachtrender-palmenlager-quer-0"))
        window.gezeichnet = true;
      requestAnimationFrame(pruefe);
    };
    pruefe();
    void 0;
  }`);
  await selectWorld(atlas, "Dschungel");
  await atlas.getByRole("button", { name: "Palmenlager", exact: true }).click();
  await atlas.locator("#abschlag").click();
  await expect(page.locator("#bahn")).toHaveText("Palmenlager");
  await expect(page.locator("#ladebild")).toBeVisible();
  await expect(page.locator("#ladebild")).toBeHidden({ timeout: 30_000 });
  expect(await page.evaluate<boolean>("window.gezeichnet")).toBe(false);
  expect(
    await page.evaluate<boolean>(
      `window.game.scene.getScenes(true)[0].textures.exists("nachtrender-palmenlager-quer-0")`,
    ),
  ).toBe(true);
});
