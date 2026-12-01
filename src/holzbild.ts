import type Phaser from "phaser";
import { fieldHeight } from "./bildraum";
import { woodFrame, type Holztransport } from "./holztransport";
import logs from "./assets/stammfahrt.webp";
import bridge from "./assets/brueckenfahrt.webp";

export function loadWoodFrames(loader: Phaser.Loader.LoaderPlugin) {
  const frames = { frameWidth: woodFrame.width * 2, frameHeight: woodFrame.height * 2 };
  loader.spritesheet("stauholz-bewegt", logs, frames);
  loader.spritesheet("kronenwinde-bewegt", bridge, frames);
}
export function woodImage(scene: Phaser.Scene, wood: Holztransport) {
  const img = scene.add
    .image(woodFrame.x, 0, "stauholz-bewegt")
    .setScale(0.5)
    .setOrigin(0)
    .setDepth(-0.5)
    .setName("holzbewegung");
  function draw() {
    img.setVisible(wood.models.length > 0);
    if (!img.visible || !img.alpha) return;
    img
      .setPosition(woodFrame.x, fieldHeight(scene) * 0.6 + woodFrame.y)
      .setTexture(wood.id + "-bewegt", Math.round(wood.progress * 8));
  }
  scene.events.on("prerender", draw);
  scene.events.once("shutdown", () => scene.events.off("prerender", draw));
  return img;
}
