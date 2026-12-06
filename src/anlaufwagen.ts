import type { Blechspuren } from "./blechspuren";
import { fieldHeight, WAGENDICHTE, groundAngle } from "./bildraum";
import { ersatz } from "./ersatzbild";
import { WAGENFELD, wagenTextur } from "./wagenlack";
import { schadenTextur } from "./schadensbild";
import { schaden } from "./wagenschaden";
import type Phaser from "phaser";

export function aufAnfahrt(x: number, y: number, height: number) {
  return x < -22 || y > height - 3 || y < -12;
}

// The approach car's sheet in its paint and damage, the frame for a heading and its scale.
export function wagenbild(scene: Phaser.Scene) {
  return {
    key: schadenTextur(scene, wagenTextur(scene), schaden.stufe),
    frame: (winkel: number) => (64 + Math.round((groundAngle(winkel) * 64) / (2 * Math.PI))) % 64,
    scale: 48 / WAGENFELD,
  };
}

export function anlaufwagen(scene: Phaser.Scene, wear: Blechspuren) {
  const car = wear.car;
  const sprite = scene.add
    .image(0, 0, "anlaufwagen", 0)
    .setScale(48 / WAGENFELD)
    .setDepth(3)
    .setName("anlaufwagen");
  const bar = scene.add
    .image(0, 0, "anlaufblech", 0)
    .setScale(1 / WAGENDICHTE)
    .setDepth(3.1)
    .setName("anlaufstange");
  const shadow = scene.add.ellipse(0, 0, 31, 13, 0x413332, 0.31).setDepth(2.85).setName("anlaufschatten");
  // Which of the game's own pictures show; true while the car is on the approach and this sheet draws it.
  // A stand-in (`ersatzbild.ts`) shows the car and its bumper itself, on the approach as well.
  function eigeneBilder() {
    const eigen = !ersatz.zeichnen,
      h = fieldHeight(scene),
      out = eigen && aufAnfahrt(car.x, car.y, h);
    const webgl = scene.game.canvas.dataset.renderer === "comic-webgl";
    car.setAlpha(out || webgl ? 0 : 1);
    wear.bar.setAlpha(out || webgl ? 0 : 1);
    wear.loose.setAlpha(eigen && (!webgl || aufAnfahrt(wear.loose.x, wear.loose.y, h)) ? 1 : 0);
    return out;
  }
  function draw() {
    const out = eigeneBilder();
    sprite.setVisible(out);
    const klein = 1 - 0.75 * car.sink;
    bar.setVisible(out && wear.stage < 2 && car.sink < 1).setScale(klein / WAGENDICHTE);
    shadow.setVisible(out && !car.sink);
    if (!out) return;
    const a = groundAngle(car.rotation),
      key = schadenTextur(scene, wagenTextur(scene), schaden.stufe);
    if (sprite.texture.key !== key) sprite.setTexture(key);
    const frame = (64 + Math.round((a * 64) / (2 * Math.PI))) % 64;
    sprite
      .setPosition(car.x, car.y - car.altitude)
      .setFrame(frame)
      .setScale((klein * 48) / WAGENFELD)
      .setVisible(car.sink < 1);
    bar
      .setPosition(car.x + 16 * klein * Math.cos(a), car.y - 0.78 * 16 * klein * Math.sin(a) - car.altitude)
      .setFrame(64 * Math.min(1, wear.stage) + frame);
    shadow.setPosition(car.x + 3, car.y + 2).setRotation(car.rotation);
  }
  scene.events.on("prerender", draw);
  scene.events.once("shutdown", () => scene.events.off("prerender", draw));
}
