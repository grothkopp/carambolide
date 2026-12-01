import type { Course, Fixture } from "./hofplan";
import type { Model } from "./comic-renderer";
import type Phaser from "phaser";
import { fieldHeight } from "./bildraum";

export const bowFrame = { x: 97, y: -86, width: 158, height: 126, count: 9 };
export class Eisbrecher {
  bow?: Fixture;
  readonly line: Model = { mesh: "mooringLine", x: 0, y: 0, size: 1 };
  moving = false;
  progress = 0;
  private pinX = 0;
  private pinY = 0;
  private heading = 0;
  place(course: Course, fixtures: Fixture[], baseline: number) {
    this.bow = fixtures.find((it) => it.mesh === "breakerBow");
    this.progress = 0;
    this.moving = false;
    if (!this.bow) return "";
    this.heading = course.wreck[2];
    this.pinX = this.bow.x - 33 * Math.cos(this.heading);
    this.pinY = this.bow.y + 33 * 0.78 * Math.sin(this.heading);
    this.line.x = course.target[0];
    this.line.y = baseline + course.target[1];
    this.pose(0);
    return "Trosse am X lösen · Bug schwenkt aus";
  }
  pose(t: number) {
    if (!this.bow) return;
    this.progress = t;
    const turn = t * t * (3 - 2 * t);
    this.bow.angle = this.heading + 1.77 * turn;
    this.bow.x = this.pinX + 33 * Math.cos(this.bow.angle);
    this.bow.y = this.pinY - 33 * 0.78 * Math.sin(this.bow.angle);
    const dx = this.bow.x - this.line.x;
    const dy = (this.line.y - this.bow.y) / 0.78;
    this.line.angle = Math.atan2(dy, dx);
    this.line.stretch = Math.max(0.01, Math.hypot(dx, dy) * (1 - Math.min(t * 3, 1)));
  }
  release() {
    this.moving = !!this.bow && this.progress < 1;
    return this.moving;
  }
  tick(delta: number) {
    if (!this.moving) return false;
    this.pose(Math.min(1, this.progress + delta / 950));
    this.moving = this.progress < 1;
    return !this.moving;
  }
}

export function bowImage(scene: Phaser.Scene, ship: Eisbrecher) {
  const img = scene.add.image(bowFrame.x, 0, "eisbrecher-bug").setOrigin(0).setScale(0.5).setDepth(-0.5);
  const draw = () => {
    img.setVisible(!!ship.bow);
    if (!ship.bow || !img.alpha) return;
    img.setY(fieldHeight(scene) * 0.6 + bowFrame.y).setFrame(Math.round(ship.progress * 8));
  };
  scene.events.on("prerender", draw);
  scene.events.once("shutdown", () => scene.events.off("prerender", draw));
  return img;
}
