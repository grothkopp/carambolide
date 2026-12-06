import type Phaser from "phaser";
import type { Model } from "./comic-renderer";
import { piecesOf, smallMeshes, type SmallProp } from "./kleinteileplan";
import meshUrl from "./assets/kleinteile.bin?url";
import sheetUrl from "./assets/kleinteile.webp";

export function loadKleinteile(loader: Phaser.Loader.LoaderPlugin) {
  loader.binary("kleinteile", meshUrl);
  loader.spritesheet("kleinteile", sheetUrl, { frameWidth: 64, frameHeight: 64 });
}

type Bit = {
  model: Model;
  image: Phaser.GameObjects.Image;
  x: number;
  y: number;
  dx: number;
  dy: number;
  spin: number;
  age: number;
  duration: number;
  lift: number;
};

export class Kleinteile {
  readonly fallback: Phaser.GameObjects.Container;
  readonly models: Model[] = [];
  private readonly whole = new Map<SmallProp, Phaser.GameObjects.Image>();
  private readonly flying: Bit[] = [];
  constructor(scene: Phaser.Scene) {
    scene.events.on("update", this.tick);
    scene.events.once("shutdown", () => scene.events.off("update", this.tick));
    this.fallback = scene.add.container(0, 0).setDepth(-0.2).setName("kleinteile");
  }

  place(props: SmallProp[]) {
    this.fallback.removeAll(true);
    this.models.length = this.flying.length = 0;
    this.whole.clear();
    for (const prop of props) this.whole.set(prop, this.add(prop));
  }

  private add(model: Model) {
    const image = this.fallback.scene.add.image(model.x, model.y, "kleinteile");
    this.fallback.add(image);
    this.models.push(model);
    this.pose(image, model);
    return image;
  }

  private pose(image: Phaser.GameObjects.Image, model: Model) {
    const direction = ((Math.round(((model.angle ?? 0) * 4) / Math.PI) % 8) + 8) % 8;
    image
      .setFrame(smallMeshes.indexOf(model.mesh) * 8 + direction)
      .setScale(model.size / 16)
      .setPosition(model.x, model.y - 0.74 * (model.z ?? 0));
  }

  cross(x: number, y: number, toX: number, toY: number, speed: number) {
    const distance = Math.hypot(toX - x, toY - y);
    if (!distance) return 0;
    const dx = (toX - x) / distance,
      dy = (toY - y) / distance;
    let hit = 0;
    for (const [prop, image] of this.whole) {
      const px = prop.x - x,
        py = prop.y - y;
      const along = px * dx + py * dy,
        across = py * dx - px * dy;
      const radius = prop.size * 0.45;
      if (along < -10 - radius || along > distance + 10 + radius || Math.abs(across) > 5 + radius) continue;
      this.whole.delete(prop);
      image.destroy();
      this.models.splice(this.models.indexOf(prop), 1);
      const fragments = piecesOf(prop);
      for (const [i, mesh] of fragments.entries()) {
        const model = { mesh, x: prop.x, y: prop.y, size: prop.size, angle: prop.angle ?? 0, z: 1 };
        const kick = 0.35 + Math.min(1, speed / 360);
        const forward = kick * (7 + i * 7);
        const side = kick * (Math.sign(across) || 1) * (i % 2 ? -7 : 6);
        this.flying.push({
          model,
          image: this.add(model),
          x: prop.x,
          y: prop.y,
          dx: dx * forward - dy * side,
          dy: dy * forward + dx * side,
          spin: (i % 2 ? -4 : 2) * kick,
          age: 0,
          duration: 370 + 80 * i,
          lift: kick * (5 + 6 * i),
        });
      }
      hit++;
    }
    return hit;
  }

  private tick = (_time: number, delta: number) => {
    for (let i = this.flying.length - 1; i >= 0; i--) {
      const bit = this.flying[i];
      bit.age += delta;
      const t = Math.min(1, bit.age / bit.duration),
        slide = 1 - (1 - t) ** 2;
      bit.model.x = bit.x + bit.dx * slide;
      bit.model.y = bit.y + bit.dy * slide;
      bit.model.angle = bit.spin * slide;
      bit.model.z = 0.7 + 4 * bit.lift * t * (1 - t);
      this.pose(bit.image, bit.model);
      if (t === 1) this.flying.splice(i, 1);
    }
  };
}
