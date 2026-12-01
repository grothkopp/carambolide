import type Phaser from "phaser";

const REAR_AXLE = 8;
const OPACITY_BY_AGE = [1, 0.65, 0.38, 0.18];

type Strip = Phaser.GameObjects.TileSprite;
type TrackLayer = {
  group: Phaser.GameObjects.Container;
  approach: Strip;
  turn: Phaser.GameObjects.Graphics;
  departure: Strip;
};

export class SandTracks {
  private strip!: Strip;
  private readonly history: TrackLayer[] = [];
  private readonly groundMarks: Phaser.GameObjects.Container;

  constructor(scene: Phaser.Scene) {
    const texture = scene.textures.createCanvas("reifenprofil", 4, 12)!;
    const ctx = texture.context;
    for (const y of [0, 10]) {
      ctx.fillStyle = "#98704e";
      ctx.fillRect(0, y, 4, 2);
      ctx.fillStyle = "#a9815b";
      ctx.fillRect(2, y + 1, 2, 1);
    }
    texture.refresh();
    this.groundMarks = scene.add.container(0, 0);
    const strip = () => scene.add.tileSprite(0, 0, 1, 12, "reifenprofil").setOrigin(0, 0.5).setVisible(false);
    // Only the north rail reflects a shot, so there are at most two straight segments per flick.
    for (let i = 0; i < OPACITY_BY_AGE.length; i++) {
      const approach = strip(),
        turn = scene.add.graphics(),
        departure = strip();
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
    strip
      .setPosition(car.x - REAR_AXLE * Math.cos(car.rotation), car.y - REAR_AXLE * Math.sin(car.rotation))
      .setRotation(car.rotation)
      .setVisible(false);
    strip.width = 0;
  }

  extend(distance: number) {
    this.strip.width += distance;
    this.strip.setVisible(this.strip.width > 0);
  }

  rebound(car: Phaser.GameObjects.Container, heading: number) {
    const { turn, departure } = this.history[0];
    if (this.strip.visible) {
      // The rear wheels sweep around the car's centre as its heading changes at the rail.
      const sweep = Math.atan2(Math.sin(heading - car.rotation), Math.cos(heading - car.rotation));
      turn.lineStyle(2, 0x98704e);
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
