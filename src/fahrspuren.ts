import type Phaser from "phaser";

const HALF_TRACK_WIDTH = 6;
const REAR_AXLE = 8;

export class SandTracks {
  private readonly strip: Phaser.GameObjects.TileSprite;
  private readonly tread: CanvasPattern;
  private readonly sand: Phaser.Textures.CanvasTexture;

  constructor(scene: Phaser.Scene, sand: Phaser.Textures.CanvasTexture) {
    this.sand = sand;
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

  start(car: Phaser.GameObjects.Image) {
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
      const ctx = this.sand.context;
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
    this.start(car);
  }

  finish() {
    if (!this.strip.visible) return;
    // Keep only the current roll as a sprite. Finished tracks share the fixed-size ground texture.
    const ctx = this.sand.context;
    ctx.save();
    ctx.translate(this.strip.x, this.strip.y);
    ctx.rotate(this.strip.rotation);
    ctx.translate(0, -HALF_TRACK_WIDTH);
    ctx.fillStyle = this.tread;
    ctx.fillRect(0, 0, this.strip.width, HALF_TRACK_WIDTH * 2);
    ctx.restore();
    this.sand.refresh();
    this.strip.setVisible(false);
  }
}
