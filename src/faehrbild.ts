import type Phaser from "phaser";
import type { Pendelsteg } from "./pendelsteg";

export function ferryImage(scene: Phaser.Scene, ferry: Pendelsteg) {
  const sprite = scene.add.image(0, 0, "ferryDeck").setDepth(-0.15).setName("pendeldeck");
  function sync() {
    const m = ferry.model;
    sprite.setVisible(m.size > 0);
    if (m.size > 0)
      sprite
        .setTexture(m.mesh)
        .setPosition(m.x, m.y)
        .setDisplaySize((70 * m.size * (m.stretch ?? 1)) / 8, (36 * m.size) / 8);
  }
  sync();
  scene.events.on("preupdate", sync);
  scene.events.once("shutdown", () => scene.events.off("preupdate", sync));
  return sprite;
}
