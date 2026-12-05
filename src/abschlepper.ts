import { Bergetor } from "./bergetor";
import type { Fixture } from "./hofplan";
import type Phaser from "phaser";
import { RAND, WIDTH } from "./bildraum";
import { bakeRelief, surface } from "./relief";

const DECK_HEIGHT = 5;

const HALF_WIDTH = 22;
const HALF_HEIGHT = 14;

// The ground the truck covers: its 71 × 38 bed and cab around the pivot (25, 18), turned west by `flipX`.
export const unterAbschlepper = (truck: { x: number; y: number; visible: boolean }, x: number, y: number) =>
  truck.visible && x > truck.x - 46 && x < truck.x + 25 && Math.abs(y - truck.y - 1) < 19;

function addTowTruck(scene: Phaser.Scene) {
  const ctx = surface(71, 38);
  function rect(x: number, y: number, w: number, h: number, color: string) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  for (const x of [10, 52]) {
    rect(x, 0, 10, 37, "#413b32");
    rect(x + 2, 1, 6, 35, "#595247");
  }
  rect(1, 2, 48, 33, "#484a42");
  rect(3, 5, 44, 27, "#747769");
  for (let x = 5; x < 46; x += 5) rect(x, 6, 1, 25, "#64695c");
  for (const y of [3, 32]) {
    rect(1, y, 48, 2, "#f5ca62");
    for (let x = 6; x < 47; x += 8) rect(x, y, 3, 2, "#66543b");
  }
  // Painted parking corners leave the gridded bed visible around the parked car.
  for (const x of [11, 37]) {
    for (const y of [10, 26]) {
      rect(x === 11 ? x : x - 4, y, 6, 1, "#f8df99");
      rect(x, y === 10 ? y : y - 3, 2, 4, "#f8df99");
    }
  }
  rect(49, 5, 19, 27, "#3e4541");
  rect(50, 6, 16, 25, "#c88e45");
  rect(51, 8, 8, 21, "#e1b061");
  rect(59, 8, 5, 21, "#38504f");
  rect(60, 9, 2, 18, "#799c90");
  rect(47, 7, 3, 23, "#57584c");
  rect(48, 9, 2, 5, "#f4ce63");
  rect(48, 23, 2, 5, "#f4ce63");
  rect(66, 8, 2, 4, "#ffebad");
  rect(66, 25, 2, 4, "#ffebad");
  bakeRelief(
    scene,
    "abschlepper",
    ctx,
    (x, y) => {
      if (y < 2 || y > 34) return 2;
      if (x < 47) return DECK_HEIGHT;
      if (x < 50) return 8;
      if (x < 65 && y >= 6 && y <= 30) return x < 60 ? 12 : 9;
      return 5;
    },
    { pivotX: 25, pivotY: 18, fixedWest: true },
  );
  return scene.add.image(-40, 0, "abschlepper", 0).setDepth(2).setName("abschlepper").setVisible(false);
}

function phase(time: number, from: number, to: number) {
  const u = Math.max(0, Math.min(1, (time - from) / (to - from)));
  return u * u * (3 - 2 * u);
}

export class PickupZone {
  private readonly gate: Bergetor;
  lift = 0;
  private pickup?: Phaser.Tweens.Tween;
  // Once loaded, let the rig leave the camera behind at the loading position.
  private dockX = Infinity;

  cameraX(carX: number) {
    return Math.min(carX, this.dockX);
  }

  readonly paint: Phaser.GameObjects.Graphics;
  readonly truck: Phaser.GameObjects.Image;
  readonly cable: Phaser.GameObjects.Rectangle;

  constructor(scene: Phaser.Scene) {
    this.gate = new Bergetor(scene);
    this.paint = scene.add.graphics().setDepth(-0.5).setVisible(false);
    // High-contrast inked yellow stencil so the P reads sharply on snow, sand and asphalt.
    for (const [color, pad] of [
      [0x292331, 1],
      [0xffde55, 0],
    ] as const) {
      this.paint.fillStyle(color);
      for (const x of [-HALF_WIDTH, HALF_WIDTH - 1]) {
        for (const y of [-HALF_HEIGHT, HALF_HEIGHT - 1]) {
          this.paint.fillRect((x < 0 ? x : x - 8) - pad, y - pad, 10 + 2 * pad, 2 + 2 * pad);
          this.paint.fillRect(x - pad, (y < 0 ? y : y - 5) - pad, 2 + 2 * pad, 7 + 2 * pad);
        }
      }
      this.paint.fillRect(-3 - pad, -5 - pad, 2 + 2 * pad, 11 + 2 * pad);
      this.paint.fillRect(-1 - pad, -5 - pad, 5 + 2 * pad, 2 + 2 * pad);
      this.paint.fillRect(2 - pad, -3 - pad, 2 + 2 * pad, 3 + 2 * pad);
      this.paint.fillRect(-1 - pad, -pad, 5 + 2 * pad, 2 + 2 * pad);
    }
    this.truck = addTowTruck(scene).setFlipX(true);
    this.cable = scene.add.rectangle(0, 0, 1, 1, 0x484a42).setOrigin(0, 0.5).setDepth(2).setVisible(false);
  }

  place([x, y]: number[], baseline: number, objects: Fixture[]) {
    this.paint.setPosition(x, baseline + y);
    this.gate.place(this.paint.y, objects);
  }

  contains(car: Phaser.GameObjects.Container) {
    return Math.abs(car.x - this.paint.x) <= HALF_WIDTH && Math.abs(car.y - this.paint.y) <= HALF_HEIGHT;
  }

  cancelPickup() {
    this.dockX = Infinity;
    this.lift = 0;
    this.gate.slide(0);
    this.pickup?.stop();
    this.pickup = undefined;
    this.truck.setVisible(false);
    this.cable.setVisible(false);
  }

  collect(car: Phaser.GameObjects.Container, done: () => void) {
    const start = car.x,
      dock = start + 38,
      outside = WIDTH + RAND + this.truck.displayWidth / 2;
    this.dockX = dock;
    const offsetY = car.y - this.paint.y,
      angle = car.rotation;
    this.truck.setPosition(outside, this.paint.y).setVisible(true);
    car.setDepth(3);
    this.pickup = car.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 2450,
      onUpdate: (tween) => {
        const t = tween.progress;
        const arrive = phase(t, 0.14, 0.41),
          load = phase(t, 0.43, 0.68),
          leave = phase(t, 0.73, 0.92);
        this.gate.slide(phase(t, 0, 0.14) - phase(t, 0.92, 1));
        const drive = (outside - dock) * leave;
        const y = this.paint.y;
        this.lift = DECK_HEIGHT * load;
        this.truck.setPosition(outside + (dock - outside) * arrive + drive, y);
        car
          .setPosition(start + (dock - start) * load + drive, y + offsetY * (1 - load) - this.lift)
          .setRotation(angle * (1 - load));
        const rear = this.truck.x - 20;
        this.cable
          .setPosition(rear, y - DECK_HEIGHT)
          .setRotation(Math.atan2(car.y - y + DECK_HEIGHT, Math.min(-1, car.x - rear)))
          .setDisplaySize(Math.max(1, Math.hypot(car.x - rear, car.y - y + DECK_HEIGHT)), 1)
          .setVisible(t >= 0.41 && car.x < rear);
      },
      onComplete: () => {
        this.gate.slide(0);
        this.pickup = undefined;
        this.truck.setVisible(false);
        this.cable.setVisible(false);
        done();
      },
    });
  }
}
