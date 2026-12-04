import Phaser from "phaser";

export function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas.getContext("2d", { willReadFrequently: true })!;
}

const DIRECTIONS = 64;

type HeightAt = (x: number, y: number) => number;

function cutLayers(top: CanvasRenderingContext2D, heightAt: HeightAt) {
  const { width, height } = top.canvas;
  const pixels = top.getImageData(0, 0, width, height).data;
  const layers: CanvasRenderingContext2D[] = [];
  const shadow = surface(width, height);
  shadow.fillStyle = "rgba(60,40,31,0.38)";
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = 4 * (y * width + x);
      if (!pixels[i + 3]) continue;
      shadow.fillRect(x, y, 1, 1);
      const h = heightAt(x, y);
      while (layers.length <= h) layers.push(surface(width, height));
      for (let z = 0; z <= h; z++) {
        const ink = z === h ? 1 : 0.44 + (0.28 * z) / h;
        const ctx = layers[z];
        ctx.fillStyle = `rgb(${Math.round(pixels[i] * ink)},${Math.round(pixels[i + 1] * ink)},${Math.round(pixels[i + 2] * ink)})`;
        ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  return { layers, shadow };
}

// The ground plane is the physics plane. Every pixel of height projects one pixel north.
export function bakeRelief(
  scene: Phaser.Scene,
  key: string,
  top: CanvasRenderingContext2D,
  heightAt: HeightAt,
  { pivotX = top.canvas.width / 2, pivotY = top.canvas.height / 2, fixedWest = false } = {},
) {
  const { width, height } = top.canvas;
  const { layers, shadow } = cutLayers(top, heightAt);
  const radius =
    Math.ceil(Math.hypot(Math.max(pivotX, width - pivotX), Math.max(pivotY, height - pivotY))) +
    layers.length +
    4;
  const size = 2 * radius;
  const count = fixedWest ? 1 : DIRECTIONS;
  const columns = Math.min(8, count);
  const texture = scene.textures.createCanvas(key, size * columns, size * Math.ceil(count / columns))!;
  const ctx = texture.context;
  ctx.imageSmoothingEnabled = false;
  for (let frame = 0; frame < count; frame++) {
    const angle = fixedWest ? Math.PI : (frame * 2 * Math.PI) / count;
    const c = Math.cos(angle),
      s = Math.sin(angle);
    const left = (frame % columns) * size,
      topY = Math.floor(frame / columns) * size;
    const cx = left + radius,
      cy = topY + radius;
    ctx.setTransform(c, s, -s, c, cx + 3, cy + 3);
    ctx.drawImage(shadow.canvas, -pivotX, -pivotY);
    layers.forEach((layer, z) => {
      ctx.setTransform(c, s, -s, c, cx, cy - z);
      ctx.drawImage(layer.canvas, -pivotX, -pivotY);
    });
    texture.add(frame, 0, left, topY, size, size);
  }
  texture.get(0).customData = { groundWidth: width, groundHeight: height };
  ctx.resetTransform();
  texture.refresh();
}

// The parent retains the precise driving angle. Its child shows a baked view with vertical walls upright.
export class ReliefSprite extends Phaser.GameObjects.Container {
  private readonly art: Phaser.GameObjects.Image;
  private readonly groundShadow?: Phaser.GameObjects.Ellipse;
  altitude = 0;
  setAltitude(value: number) {
    this.altitude = value;
    this.groundShadow?.setVisible(value > 0);
    this.art.setPosition(-value * Math.sin(this.rotation), -value * Math.cos(this.rotation));
  }
  // 0 on the ground, 1 gone under: the water or the pit has swallowed the car.
  sink = 0;
  setSink(value: number) {
    this.sink = value;
    this.art.setScale(1 - 0.75 * value).setVisible(value < 1);
  }
  private drawnHeading = NaN;

  constructor(scene: Phaser.Scene, x: number, y: number, key: string) {
    super(scene, x, y);
    this.art = scene.add.image(0, 0, key, 0);
    this.setArt(key);
    if (key === "kombi") {
      this.groundShadow = scene.add.ellipse(2, 2, 24, 10, 0x4c3844, 0.42).setVisible(false);
      this.add(this.groundShadow);
    }
    this.add(this.art);
    scene.add.existing(this);
    scene.events.on("prerender", this.faceCamera, this);
    this.once("destroy", () => scene.events.off("prerender", this.faceCamera, this));
  }

  get artKey() {
    return this.art.texture.key;
  }

  setArt(key: string) {
    this.art.setTexture(key, 0);
    const ground = this.art.frame.customData as { groundWidth: number; groundHeight: number };
    this.setSize(ground.groundWidth, ground.groundHeight);
    this.drawnHeading = NaN;
    return this;
  }

  private faceCamera = () => {
    if (this.rotation === this.drawnHeading) return;
    this.drawnHeading = this.rotation;
    if (this.altitude) this.setAltitude(this.altitude);
    const frame = Math.round((this.rotation * DIRECTIONS) / (2 * Math.PI));
    this.art.setFrame(Phaser.Math.Wrap(frame, 0, DIRECTIONS)).setRotation(-this.rotation);
  };
}
