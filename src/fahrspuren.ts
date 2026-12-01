import type Phaser from "phaser";

const REAR_AXLE = 8;
const OPACITY_BY_AGE = [1, 0.65, 0.38, 0.18];

type Strip = Phaser.GameObjects.Image;
type TrackLayer = {
  group: Phaser.GameObjects.Container;
  approach: Strip;
  turn: Phaser.GameObjects.Graphics;
  departure: Strip;
};

export class SandTracks {
  private strip!: Strip;
  private length = 0;
  private readonly tread: HTMLCanvasElement;
  private readonly history: TrackLayer[] = [];
  private readonly groundMarks: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene) {
    const texture = scene.textures.createCanvas("reifenprofil", 512, 12)!;
    const ctx = texture.context;
    for (const y of [0, 10]) {
      ctx.fillStyle = "#392e41";
      ctx.fillRect(0, y, 512, 2);
      ctx.fillStyle = "#4a3947";
      for (let x = 2; x < 512; x += 4) ctx.fillRect(x, y + 1, 2, 1);
    }
    texture.refresh();
    this.tread = texture.canvas;
    this.groundMarks = scene.add.container(0, 0);
    const strip = (key: string) => {
      scene.textures.createCanvas(key, this.tread.width, this.tread.height);
      return scene.add.image(0, 0, key).setOrigin(0, 0.5).setVisible(false);
    };
    // Only the north rail reflects a shot, so there are at most two straight segments per flick.
    for (let i = 0; i < OPACITY_BY_AGE.length; i++) {
      const approach = strip("spur-hin-" + i),
        turn = scene.add.graphics(),
        departure = strip("spur-weg-" + i);
      const group = scene.add.container(0, 0, [approach, turn, departure]);
      this.groundMarks.add(group);
      this.history.push({ group, approach, turn, departure });
    }
  }

  clear() {
    for (const { group } of this.history) group.setVisible(false);
  }

  beginShot(car: Phaser.GameObjects.Container) {
    const newest = this.history.pop()!;
    this.history.unshift(newest);
    this.groundMarks.bringToTop(newest.group);
    this.history.forEach(({ group }, age) => group.setAlpha(OPACITY_BY_AGE[age]));
    newest.group.setVisible(true);
    newest.turn.clear();
    newest.departure.setVisible(false);
    this.startSegment(newest.approach, car);
  }

  private startSegment(strip: Strip, car: Phaser.GameObjects.Container) {
    this.strip = strip;
    (strip.texture as Phaser.Textures.CanvasTexture).clear();
    strip
      .setPosition(car.x - REAR_AXLE * Math.cos(car.rotation), car.y - REAR_AXLE * Math.sin(car.rotation))
      .setRotation(car.rotation)
      .setVisible(false);
    this.length = 0;
  }

  extend(distance: number) {
    const from = Math.ceil(this.length);
    this.length += distance;
    const added = Math.ceil(this.length) - from;
    if (added <= 0) return;
    // Keep the sampled image rectangle fixed even during subpixel, diagonal movement.
    const texture = this.strip.texture as Phaser.Textures.CanvasTexture;
    texture.context.drawImage(this.tread, from, 0, added, 12, from, 0, added, 12);
    this.strip.setVisible(true);
  }

  rebound(car: Phaser.GameObjects.Container, heading: number) {
    const { turn, departure } = this.history[0];
    if (this.strip.visible) {
      // The rear wheels sweep around the car's centre as its heading changes at the rail.
      const sweep = Math.atan2(Math.sin(heading - car.rotation), Math.cos(heading - car.rotation));
      turn.lineStyle(2, 0x392e41);
      for (const wheel of [-5, 5]) {
        const from = car.rotation + Math.atan2(wheel, -REAR_AXLE);
        turn
          .beginPath()
          .arc(car.x, car.y, Math.hypot(REAR_AXLE, wheel), from, from + sweep, sweep < 0)
          .strokePath();
      }
    }
    car.setRotation(heading);
    this.startSegment(departure, car);
  }
}
