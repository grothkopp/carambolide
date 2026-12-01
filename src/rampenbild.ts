import bowArt from "./assets/eisbrecher-bug.webp";
import { bowFrame } from "./eisbrecher";
import { tipperFrame, type Sandgrube } from "./sandgrube";
import tipperArt from "./assets/schuettung.webp";
import type Phaser from "phaser";
import { fieldHeight } from "./bildraum";
import type { Buskeil } from "./buskeil";
import wide from "./assets/busrampe-180.webp";
import tall from "./assets/busrampe-240.webp";

export function loadRampFrames(loader: Phaser.Loader.LoaderPlugin) {
  loader.spritesheet("eisbrecher-bug", bowArt, {
    frameWidth: bowFrame.width * 2,
    frameHeight: bowFrame.height * 2,
  });
  loader.spritesheet("schuettung", tipperArt, {
    frameWidth: tipperFrame.width * 2,
    frameHeight: tipperFrame.height * 2,
  });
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

export function tipperImage(scene: Phaser.Scene, pit: Sandgrube) {
  const frame = tipperFrame;
  const image = scene.add
    .image(frame.x, 0, "schuettung")
    .setOrigin(0)
    .setScale(0.5)
    .setDepth(-0.5)
    .setName("schuettung");
  function draw() {
    image.setVisible(pit.models.length > 0);
    if (!image.visible || !image.alpha) return;
    image.setY(fieldHeight(scene) * 0.6 + frame.y).setFrame(Math.round(pit.progress * (frame.count - 1)));
  }
  scene.events.on("prerender", draw);
  scene.events.once("shutdown", () => scene.events.off("prerender", draw));
  return image;
}
