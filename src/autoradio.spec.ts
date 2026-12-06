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
  await expect(radio(page).locator(".radio-nummer")).toHaveText("01");
  await radio(page).getByRole("button", { name: "Next song" }).click();
  await expect(radio(page).locator(".radio-titel")).toHaveText("Kaputt");
  await expect(radio(page).locator(".radio-nummer")).toHaveText("02");
  await radio(page).getByRole("button", { name: "Previous song" }).click();
  await radio(page).getByRole("button", { name: "Previous song" }).click();
  await expect(radio(page).locator(".radio-titel")).toHaveText("Abschlepper");
  await expect(radio(page).locator(".radio-nummer")).toHaveText("03");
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

// The music switch is play and pause, the radio's last button (Stefan, 6 December 2026).
test("Rechts am Radio steht Play und Pause: Pause, solange die Musik läuft", async ({ page }) => {
  await open(page);
  const musik = radio(page).getByRole("button", { name: "Music" });
  await expect(radio(page).locator("button").last()).toHaveClass("radio-musik");
  await expect(musik.locator(".radio-pause")).toBeVisible();
  await expect(musik.locator(".radio-spiel")).toBeHidden();
  await musik.click();
  await expect(musik.locator(".radio-spiel")).toBeVisible();
  await expect(musik.locator(".radio-pause")).toBeHidden();
});

// A new song's title runs in from the right, not from where the last one stood (Stefan, 6 December 2026).
test("Ein neuer Titel läuft von vorn durch die Anzeige", async ({ page }) => {
  // The shipped songs: the stand-ins are half a second long and change the title on their own.
  await open(page, false);
  const lauf = () =>
    radio(page)
      .locator(".radio-titel")
      .evaluate((t) => Number(t.getAnimations()[0]?.currentTime ?? -1));
  await expect.poll(lauf).toBeGreaterThan(1500);
  await radio(page).getByRole("button", { name: "Next song" }).click();
  expect(await lauf()).toBeLessThan(500);
});

test("Musik aus und der zuletzt gespielte Song bleiben nach dem Neuladen", async ({ page }) => {
  await open(page);
  await radio(page).getByRole("button", { name: "Next song" }).click();
  await radio(page).getByRole("button", { name: "Music" }).click();
  await open(page);
  await expect(radio(page).locator(".radio-titel")).toHaveText("Kaputt");
  await expect(radio(page).getByRole("button", { name: "Music" })).toHaveAttribute("aria-pressed", "false");
});

// It plays unless switched off, from the first touch on, and picks up mid-song after a reload (Stefan,
// 6 December 2026). These read the songs the build ships.
const ton = (page: Page) =>
  page.evaluate<{ paused: boolean; zeit: number }>(`(() => {
    const a = window.game.scene.getScenes(true)[0].audio.radio.audio;
    return { paused: a.paused, zeit: a.currentTime };
  })()`);

test("Das Radio spielt von der ersten Berührung an und macht nach dem Neuladen mitten im Song weiter", async ({
  page,
}) => {
  // Set before the page loads: a page that closes saves its own place.
  await page.addInitScript(() =>
    localStorage.setItem("restwert:radio", JSON.stringify({ an: true, titel: "Kaputt", zeit: 42 })),
  );
  await open(page, false);
  await expect(radio(page).locator(".radio-titel")).toHaveText("Kaputt");
  await page.mouse.click(40, 300);
  await expect.poll(async () => (await ton(page)).paused).toBe(false);
  // The seek to the saved second can land a moment after the music starts.
  await expect.poll(async () => (await ton(page)).zeit).toBeGreaterThan(41.9);
});

test("Ohne gespeicherten Stand beginnt das Radio mit dem ersten Song der Trackliste", async ({ page }) => {
  await open(page, false);
  await expect(radio(page).locator(".radio-titel")).toHaveText("Pull Back, Let Go");
  await radio(page).getByRole("button", { name: "Next song" }).click();
  await expect(radio(page).locator(".radio-titel")).toHaveText("Par Is Just A Suggestion");
});

test("Der Musikschalter im Menü und der am Radio sind derselbe", async ({ page }) => {
  await open(page);
  await page.locator("#spielmenue summary").click();
  await page.locator("#musik").click();
  await expect(page.locator("#musik")).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#musik")).toHaveText("Music off");
  await expect(radio(page).getByRole("button", { name: "Music" })).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator("#ton")).toHaveAttribute("aria-pressed", "true");
});

test("Ohne Songs bleibt das Radio unsichtbar", async ({ page }) => {
  await open(page, false);
  await page.evaluate(`window.game.scene.getScenes(true)[0].audio.radio.laden([]); void 0`);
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
