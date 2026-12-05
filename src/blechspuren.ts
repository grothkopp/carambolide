import { Kleinteile } from "./kleinteile";
import { yardKleinteile } from "./kleinteileplan";
import { Kaputtreihe } from "./kaputtreihe";
import { Dickicht } from "./dickicht";
import { sperre } from "./abrissplan";
import { streugut } from "./kursrand";
import type { Anlauf } from "./anfahrten";
import { Blechteile } from "./blechteile";
import { Kleintiere } from "./kleintiere";
import { schaden, schadenHit, schadenReset } from "./wagenschaden";
import { MAX_SPEED } from "./zugpfeil";
import { WAGENDICHTE } from "./bildraum";
import type { Course } from "./hofplan";
import type Phaser from "phaser";
import type { Model } from "./comic-renderer";
import { Bruchzaun } from "./bruchzaun";
import type { ReliefSprite } from "./relief";

const SCALE = 7.3;
const barMesh = ["blech-heil", "blech-krumm"];
export function groundAngle(a: number) {
  return Math.atan2(-Math.sin(a) / 0.78, Math.cos(a));
}

function frame(angle: number) {
  return (64 + Math.round((angle * 64) / (2 * Math.PI))) % 64;
}
export class Blechspuren {
  stage = 0;
  readonly bush: Phaser.GameObjects.Image;
  readonly loose: Phaser.GameObjects.Image;
  readonly bar: Phaser.GameObjects.Image;
  private snapped = false;
  private dropZ = 0;
  private dropAngle = 0;
  private drop?: Phaser.Tweens.Tween;
  readonly car: ReliefSprite;
  readonly small: Kleinteile;
  readonly reihe: Kaputtreihe;
  readonly dickicht: Dickicht;
  readonly teile: Blechteile;
  readonly tiere: Kleintiere;
  private readonly impactSound: (weich?: boolean) => void;
  readonly zaun: Bruchzaun;
  constructor(car: ReliefSprite, impactSound: (weich?: boolean) => void) {
    this.small = new Kleinteile(car.scene);
    this.reihe = new Kaputtreihe(car.scene);
    this.dickicht = new Dickicht(car.scene);
    this.teile = new Blechteile(car.scene);
    this.tiere = new Kleintiere(car.scene, car);
    this.zaun = new Bruchzaun(car.scene);
    this.impactSound = impactSound;
    this.car = car;
    const scene = car.scene;
    this.bush = scene.add.image(0, 0, "blechspuren", 128);
    this.loose = scene.add.image(0, 0, "anlaufblech", 64).setScale(1 / WAGENDICHTE);
    this.bar = scene.add.image(0, 0, "blechspuren", 0).setDepth(0.1);
    scene.events.on("prerender", this.face, this);
    scene.events.once("shutdown", () => scene.events.off("prerender", this.face, this));
  }
  reset(height: number, course: Course, bahn: Anlauf) {
    const baseline = 0.6 * height;
    this.small.place([...yardKleinteile(height, course), ...streugut(bahn), ...sperre(bahn)]);
    this.reihe.place(bahn);
    this.dickicht.place(bahn);
    this.teile.reset();
    this.tiere.place(bahn);
    schadenReset();
    this.stage = 0;
    this.drop?.stop();
    this.snapped = false;
    this.bush
      .setFrame(128)
      .setPosition(118, baseline + 52)
      .setVisible(!("kulisse" in course) || "pit" in course);
    this.loose.setVisible(false);
    this.bar.setVisible(true);
  }
  cross(x: number, y: number, speed: number) {
    if (this.car.altitude < 2) this.wreck(x, y, speed);
    if (this.snapped || !this.bush.visible || this.car.altitude > 2) return;
    const dx = this.car.x - x,
      dy = this.car.y - y,
      distance = Math.hypot(dx, dy);
    if (!distance) return;
    const bx = this.bush.x - x,
      by = this.bush.y - y;
    const along = (bx * dx + by * dy) / distance;
    if (along < -10 || along > distance + 10 || Math.abs(bx * dy - by * dx) > 7 * distance) return;
    this.snapped = true;
    this.bush.setFrame(129);
  }
  private wreck(x: number, y: number, speed: number) {
    const { x: toX, y: toY } = this.car;
    for (let n = this.small.cross(x, y, toX, toY, speed); n > 0; n--) {
      this.impactSound();
      this.dent(0.1);
    }
    for (let n = this.reihe.cross(x, y, toX, toY, speed); n > 0; n--) this.impactSound(this.reihe.weich);
    if (this.dickicht.cross(x, y, toX, toY)) this.impactSound(true);
  }
  get beulen() {
    return schaden.stufe;
  }
  dent(strength: number) {
    this.teile.drop(schadenHit(strength), this.car);
  }
  impact(normalSpeed: number) {
    this.dent(normalSpeed / MAX_SPEED);
    if (normalSpeed < 120 || this.stage >= 2) return;
    if (++this.stage === 1) return;
    const car = this.car,
      angle = groundAngle(car.rotation);
    this.bar.setVisible(false);
    this.loose
      .setPosition(car.x + 11 * Math.cos(angle), car.y - 0.78 * 11 * Math.sin(angle))
      .setVisible(true);
    this.dropAngle = angle;
    this.dropZ = 2;
    this.drop = car.scene.tweens.addCounter({
      from: 0,
      to: 1,
      duration: 360,
      onUpdate: (tween) => {
        const t = tween.getValue() ?? 1;
        this.dropAngle = angle + 0.88 * t;
        this.dropZ = (1 - t) * (2 + 13 * t) - 1.4 * t;
      },
    });
  }
  private face = () => {
    const car = this.car;
    this.teile.smoke(car);
    this.teile.zudecken(car);
    this.bar.setVisible(this.stage < 2 && !car.sink);
    if (this.bar.visible && this.bar.alpha) {
      this.bar.setPosition(
        car.x + 10 * Math.cos(car.rotation),
        car.y + 10 * Math.sin(car.rotation) - car.altitude,
      );
      this.bar.setFrame(this.stage * 64 + frame(groundAngle(car.rotation)));
      if (this.bar.depth !== car.depth + 0.1) this.bar.setDepth(car.depth + 0.1);
    }
    if (this.loose.visible && this.loose.alpha) {
      this.loose.setFrame(64 + frame(this.dropAngle));
      this.loose.setOrigin(0.5, 0.5 + (0.74 * this.dropZ) / 32);
    }
  };
  models(body: Model, models: Model[], showBar = true) {
    if (this.bush.visible)
      models.push({
        mesh: this.snapped ? "reisig" : "dornbusch",
        x: this.bush.x,
        y: this.bush.y,
        size: SCALE,
      });
    if (this.loose.visible)
      models.push({
        mesh: "blech-krumm",
        x: this.loose.x,
        y: this.loose.y,
        angle: this.dropAngle,
        z: this.dropZ,
        size: SCALE,
      });
    else if (showBar) {
      const angle = body.angle ?? 0,
        front = (16 * body.size) / SCALE;
      models.push({
        ...body,
        mesh: barMesh[this.stage],
        x: body.x + front * Math.cos(angle),
        y: body.y - 0.78 * front * Math.sin(angle),
      });
    }
  }
}
