import { DICHTE } from "./bildraum";
import type { Rechteck } from "./anfahrtsbild-gelaende";
import type Phaser from "phaser";

const KACHEL = 2048;
type Kachel = {
  canvas: HTMLCanvasElement;
  image: Phaser.GameObjects.Image;
  key: string;
  x: number;
  y: number;
};

// Neighbouring tiles share one rounded screen edge. Drawn the usual way, both edges are antialiased
// and the layer below shows through as a hairline whenever the camera zoom is fractional.
function buendig(
  this: Phaser.GameObjects.Image,
  renderer: Phaser.Renderer.Canvas.CanvasRenderer,
  _self: unknown,
  camera: Phaser.Cameras.Scene2D.Camera,
) {
  const m = camera.matrixCombined,
    x = Math.round(m.a * this.x + m.e),
    y = Math.round(m.d * this.y + m.f),
    w = Math.round(m.a * (this.x + this.displayWidth) + m.e) - x,
    h = Math.round(m.d * (this.y + this.displayHeight) + m.f) - y,
    g = renderer.currentContext;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = camera.alpha * this.alpha;
  g.drawImage(this.frame.source.image as CanvasImageSource, x, y, w, h);
  g.restore();
}

function bild(scene: Phaser.Scene, r: Rechteck, name: string, key: string) {
  return scene.add.image(r.x, r.y, key).setOrigin(0).setName(name);
}

// Painted once and cut into tiles of at most 2048 px. The tiles are plain textures: a canvas texture
// would keep a second copy of every pixel as image data.
function gekachelt(scene: Phaser.Scene, r: Rechteck, name: string, depth: number) {
  const w = Math.ceil(r.w * DICHTE),
    h = Math.ceil(r.h * DICHTE),
    gross = Object.assign(document.createElement("canvas"), { width: w, height: h }),
    context = gross.getContext("2d")!,
    kacheln: Kachel[] = [];
  for (let y = 0; y < h; y += KACHEL)
    for (let x = 0; x < w; x += KACHEL) {
      const key = name + "-" + kacheln.length,
        size = { width: Math.min(KACHEL, w - x), height: Math.min(KACHEL, h - y) },
        canvas = Object.assign(document.createElement("canvas"), size);
      scene.textures.addImage(key, canvas as unknown as HTMLImageElement);
      const image = bild(scene, { ...r, x: r.x + x / DICHTE, y: r.y + y / DICHTE }, name, key);
      Object.assign(image.setDepth(depth).setScale(1 / DICHTE), { renderCanvas: buendig });
      kacheln.push({ canvas, image, key, x, y });
    }
  context.setTransform(DICHTE, 0, 0, DICHTE, -r.x * DICHTE, -r.y * DICHTE);
  return {
    context,
    refresh() {
      for (const k of kacheln) k.canvas.getContext("2d")!.drawImage(gross, -k.x, -k.y);
      gross.width = gross.height = 0;
    },
    destroy() {
      for (const k of kacheln) {
        k.image.destroy();
        scene.textures.remove(k.key);
      }
    },
  };
}

// Phones keep one canvas texture of at most 2048 px; a wide window gets 4 px per unit in tiles.
export function landschaft(scene: Phaser.Scene, r: Rechteck, name: string, depth: number) {
  if (DICHTE > 2) return gekachelt(scene, r, name, depth);
  const scale = Math.min(2, KACHEL / r.w, KACHEL / r.h);
  const texture = scene.textures.createCanvas(name, Math.ceil(r.w * scale), Math.ceil(r.h * scale))!;
  const image = bild(scene, r, name, name)
    .setDepth(depth)
    .setScale(1 / scale);
  texture.context.setTransform(scale, 0, 0, scale, -r.x * scale, -r.y * scale);
  return {
    context: texture.context,
    refresh: () => texture.refresh(),
    destroy() {
      image.destroy();
      scene.textures.remove(name);
    },
  };
}
