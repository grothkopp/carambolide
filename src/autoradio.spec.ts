import { expect, test, type Page } from "@playwright/test";
import { carScreen, collectErrors } from "./spieltest";

// Half a second of silence stands in for the songs, which come later as files in assets/radio.
function stille() {
  const n = 4000,
    b = Buffer.alloc(44 + n);
  b.write("RIFF", 0);
  b.writeUInt32LE(36 + n, 4);
  b.write("WAVEfmt ", 8);
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(8000, 24);
  b.writeUInt32LE(8000, 28);
  b.writeUInt16LE(1, 32);
  b.writeUInt16LE(8, 34);
  b.write("data", 36);
  b.writeUInt32LE(n, 40);
  b.fill(128, 44);
  return "data:audio/wav;base64," + b.toString("base64");
}
const songs = ["Schrottplatz Blues", "Kaputt", "Abschlepper"].map((titel) => ({ titel, url: stille() }));

async function open(page: Page, mitSongs = true) {
  await page.goto("/examples/restwert/?bahn=hof");
  await page.waitForFunction("window.game?.scene.getScenes(true)[0]?.audio?.radio");
  if (mitSongs)
    await page.evaluate(
      `window.game.scene.getScenes(true)[0].audio.radio.laden(${JSON.stringify(songs)}); void 0`,
    );
}
const radio = (page: Page) => page.locator("#autoradio");

test("Das Radio nennt den Song, springt vor und zurück und schaltet die Musik getrennt vom Ton", async ({
  page,
}) => {
  const errors = collectErrors(page);
  await open(page);
  await expect(radio(page)).toBeVisible();
  await expect(radio(page).locator(".radio-titel")).toHaveText("Schrottplatz Blues");
  await radio(page).getByRole("button", { name: "Next song" }).click();
  await expect(radio(page).locator(".radio-titel")).toHaveText("Kaputt");
  await radio(page).getByRole("button", { name: "Previous song" }).click();
  await radio(page).getByRole("button", { name: "Previous song" }).click();
  await expect(radio(page).locator(".radio-titel")).toHaveText("Abschlepper");
  const musik = radio(page).getByRole("button", { name: "Music" });
  await expect(musik).toHaveAttribute("aria-pressed", "true");
  await musik.click();
  await expect(musik).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#ton")).toHaveAttribute("aria-pressed", "true");
  // The game sound has its own switch in the menu: muting it leaves the music alone.
  await musik.click();
  await page.locator("#spielmenue summary").click();
  await page.locator("#ton").click();
  await expect(page.locator("#ton")).toHaveAttribute("aria-pressed", "false");
  await expect(musik).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("Musik aus und der zuletzt gespielte Song bleiben nach dem Neuladen", async ({ page }) => {
  await open(page);
  await radio(page).getByRole("button", { name: "Next song" }).click();
  await radio(page).getByRole("button", { name: "Music" }).click();
  await open(page);
  await expect(radio(page).locator(".radio-titel")).toHaveText("Kaputt");
  await expect(radio(page).getByRole("button", { name: "Music" })).toHaveAttribute("aria-pressed", "false");
});

test("Ohne Songs bleibt das Radio unsichtbar", async ({ page }) => {
  await open(page, false);
  await expect(radio(page)).toBeHidden();
});

test.describe("auf dem kleinsten Handy", () => {
  test.use({ viewport: { width: 320, height: 568 }, hasTouch: true });
  test("verdeckt das Radio weder den Wagen beim Zielen noch die Bedienung", async ({ page }) => {
    await open(page);
    await page.locator("#auftrag").waitFor();
    const box = (await radio(page).boundingBox())!;
    const trifft = (r: { x: number; y: number; width: number; height: number }) =>
      r.x < box.x + box.width && box.x < r.x + r.width && r.y < box.y + box.height && box.y < r.y + r.height;
    for (const sel of ["#spielmenue summary", "#auftrag", ".instrumente", "#kombo"]) {
      const r = await page.locator(sel).first().boundingBox();
      if (r) expect(trifft(r), sel).toBe(false);
    }
    // Pull back from the car and hold: the car and the finger's way stay clear of the radio.
    const car = await carScreen(page);
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: car.x, y: car.y }] });
    await cdp.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: car.x, y: car.y + 90 }],
    });
    await page.waitForTimeout(400);
    const aim = await page.evaluate<{ x: number; y: number }>(`(() => {
      const s = window.game.scene.getScenes(true)[0], at = s.view.screenOf(s.car);
      return { x: at.x, y: at.y };
    })()`);
    expect(trifft({ x: aim.x - 24, y: aim.y - 24, width: 48, height: 48 })).toBe(false);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchCancel", touchPoints: [] });
  });
});
