import type Phaser from "phaser";

const HALF_TRACK_WIDTH = 6;
const REAR_AXLE = 8;
const OPACITY_BY_AGE = [1, 0.65, 0.38, 0.18];

type TrackLayer = { texture: Phaser.Textures.CanvasTexture; image: Phaser.GameObjects.Image };

export class SandTracks {
  private readonly strip: Phaser.GameObjects.TileSprite;
  private readonly tread: CanvasPattern;
  private readonly history: TrackLayer[] = [];
  private readonly groundMarks: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene, sand: Phaser.Textures.CanvasTexture) {
    this.groundMarks = scene.add.container(0, 0);
    for (let i = 0; i < OPACITY_BY_AGE.length; i++) {
      const key = "fahrspur-" + i;
      const texture = scene.textures.createCanvas(key, sand.width, sand.height)!;
      const image = scene.add.image(0, 0, key).setOrigin(0);
      this.groundMarks.add(image);
      this.history.push({ texture, image });
    }
    const texture = scene.textures.createCanvas("reifenprofil", 4, 12)!;
    const ctx = texture.context;
    for (const y of [0, 10]) {
      ctx.fillStyle = "#98704e";
      ctx.fillRect(0, y, 4, 2);
      ctx.fillStyle = "#a9815b";
      ctx.fillRect(2, y + 1, 2, 1);
    }
    texture.refresh();
    this.tread = sand.context.createPattern(texture.getCanvas(), "repeat")!;
    this.strip = scene.add.tileSprite(0, 0, 1, 12, "reifenprofil").setOrigin(0, 0.5).setVisible(false);
  }

  clear() {
    this.strip.setVisible(false);
    for (const { texture } of this.history) {
      texture.context.clearRect(0, 0, texture.width, texture.height);
      texture.refresh();
    }
  }

  beginShot(car: Phaser.GameObjects.Image) {
    const newest = this.history.pop()!;
    newest.texture.context.clearRect(0, 0, newest.texture.width, newest.texture.height);
    newest.texture.refresh();
    this.history.unshift(newest);
    this.groundMarks.bringToTop(newest.image);
    this.history.forEach(({ image }, age) => image.setAlpha(OPACITY_BY_AGE[age]));
    this.startSegment(car);
  }

  private startSegment(car: Phaser.GameObjects.Image) {
    this.strip.setPosition(
      car.x - REAR_AXLE * Math.cos(car.rotation),
      car.y - REAR_AXLE * Math.sin(car.rotation),
    );
    this.strip.setRotation(car.rotation).setVisible(false);
    this.strip.width = 0;
  }

  extend(distance: number) {
    this.strip.width += distance;
    this.strip.setVisible(this.strip.width > 0);
  }

  rebound(car: Phaser.GameObjects.Image, heading: number) {
    if (this.strip.visible) {
      // The rear wheels sweep around the car's centre as its heading changes at the rail.
      const ctx = this.history[0].texture.context;
      const sweep = Math.atan2(Math.sin(heading - car.rotation), Math.cos(heading - car.rotation));
      ctx.save();
      ctx.strokeStyle = "#98704e";
      ctx.lineWidth = 2;
      for (const wheel of [-5, 5]) {
        const from = car.rotation + Math.atan2(wheel, -REAR_AXLE);
        ctx.beginPath();
        ctx.arc(car.x, car.y, Math.hypot(REAR_AXLE, wheel), from, from + sweep, sweep < 0);
        ctx.stroke();
      }
      ctx.restore();
    }
    this.finish();
    car.setRotation(heading);
    this.startSegment(car);
  }

  finish() {
    if (!this.strip.visible) return;
    const ctx = this.history[0].texture.context;
    ctx.save();
    ctx.translate(this.strip.x, this.strip.y);
    ctx.rotate(this.strip.rotation);
    ctx.translate(0, -HALF_TRACK_WIDTH);
    ctx.fillStyle = this.tread;
    ctx.fillRect(0, 0, this.strip.width, HALF_TRACK_WIDTH * 2);
    ctx.restore();
    this.history[0].texture.refresh();
    this.strip.setVisible(false);
  }
}
