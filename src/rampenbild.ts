import type Phaser from "phaser";
import { fieldHeight } from "./bildraum";
import type { Buskeil } from "./buskeil";
import wide from "./assets/busrampe-180.webp";
import tall from "./assets/busrampe-240.webp";

export function loadRampFrames(loader: Phaser.Loader.LoaderPlugin) {
  const size = { frameWidth: 260, frameHeight: 224 };
  loader.spritesheet("busrampe180", wide, size);
  loader.spritesheet("busrampe240", tall, size);
}

export function rampImage(scene: Phaser.Scene, latch: Buskeil) {
  const image = scene.add
    .image(68, 0, "busrampe180", 0)
    .setName("rampenbild")
    .setOrigin(0)
    .setScale(0.5)
    .setDepth(-0.5);
  let lastFrame = -1;
  function draw() {
    image.setVisible(!!latch.deck && latch.progress < 1);
    if (!image.visible || !image.alpha) return;
    const h = fieldHeight(scene),
      frame = Math.round(latch.progress * 8);
    image.y = h * 0.6 - 88;
    const key = "busrampe" + h;
    if (image.texture.key !== key || lastFrame !== frame) image.setTexture(key, frame);
    lastFrame = frame;
  }
  scene.events.on("prerender", draw);
  scene.events.once("shutdown", () => scene.events.off("prerender", draw));
  return image;
}
