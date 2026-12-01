import Phaser from "phaser";
import { makeArt } from "./art";
import { SandTracks } from "./fahrspuren";

const WIDTH = 320;
const MAX_PULL = 48;
const DEAD_ZONE = 3;
const DRAG = 180;
const portrait = matchMedia("(orientation: portrait)");
const fieldHeight = () => (portrait.matches ? 360 : 180);

class Yard extends Phaser.Scene {
  private car!: Phaser.GameObjects.Image;
  private tracks!: SandTracks;
  private arrow!: Phaser.GameObjects.Container;
  private shaft!: Phaser.GameObjects.Rectangle;
  private tip!: Phaser.GameObjects.Triangle;
  private speed = 0;
  private pointer: number | null = null;
  private startX = 0;
  private startY = 0;
  private oldHeading = 0;

  create() {
    const sand = makeArt(this);
    this.add.image(0, 0, "hof").setOrigin(0);
    this.tracks = new SandTracks(this, sand);
    this.car = this.add.image(108, this.scale.height * 0.6, "kombi").setName("wagen");
    this.shaft = this.add.rectangle(0, 0, 1, 2, 0xfbdf77).setOrigin(0, 0.5);
    this.tip = this.add.triangle(0, 0, 0, 0, 5, 3, 0, 6, 0xffedab).setOrigin(0, 0.5);
    this.arrow = this.add.container(0, 0, [this.shaft, this.tip]).setName("zugpfeil").setVisible(false);
    const canvas = this.game.canvas;
    canvas.addEventListener("pointerdown", this.begin);
    canvas.addEventListener("pointermove", this.move);
    canvas.addEventListener("pointerup", this.end);
    canvas.addEventListener("lostpointercapture", this.cancel);
    canvas.addEventListener("pointercancel", this.cancel);
    window.addEventListener("blur", this.abort);
    portrait.addEventListener("change", this.resizeField);
    this.events.once("shutdown", () => {
      canvas.removeEventListener("pointerdown", this.begin);
      canvas.removeEventListener("pointermove", this.move);
      canvas.removeEventListener("pointerup", this.end);
      canvas.removeEventListener("lostpointercapture", this.cancel);
      canvas.removeEventListener("pointercancel", this.cancel);
      window.removeEventListener("blur", this.abort);
      portrait.removeEventListener("change", this.resizeField);
    });
  }

  private resizeField = () => {
    this.abort();
    this.tracks.finish();
    this.speed = 0;
    this.scale.setGameSize(WIDTH, fieldHeight());
    this.car.y = Phaser.Math.Clamp(this.car.y, 16, this.scale.height - 16);
  };

  private begin = (e: PointerEvent) => {
    if (e.button !== 0 || !e.isPrimary || this.pointer !== null || this.speed > 0) return;
    this.pointer = e.pointerId;
    this.startX = e.clientX;
    this.startY = e.clientY;
    this.oldHeading = this.car.rotation;
    this.game.canvas.setPointerCapture(e.pointerId);
  };

  private aim(e: PointerEvent) {
    const bounds = this.game.canvas.getBoundingClientRect();
    const dx = ((this.startX - e.clientX) * WIDTH) / bounds.width;
    const dy = ((this.startY - e.clientY) * this.scale.height) / bounds.height;
    const length = Math.min(Math.hypot(dx, dy), MAX_PULL);
    this.arrow.setVisible(length >= DEAD_ZONE);
    if (length < DEAD_ZONE) {
      this.car.rotation = this.oldHeading;
      return 0;
    }
    const angle = Math.atan2(dy, dx);
    this.car.rotation = angle;
    this.arrow.setPosition(this.car.x, this.car.y).setRotation(angle);
    this.shaft.setPosition(15, 0).setDisplaySize(3 + length * 0.52, 2);
    this.tip.setPosition(15 + this.shaft.displayWidth, 0);
    return length;
  }

  private move = (e: PointerEvent) => {
    if (this.pointer === e.pointerId) this.aim(e);
  };

  private end = (e: PointerEvent) => {
    if (this.pointer !== e.pointerId) return;
    const pull = this.aim(e);
    this.speed = pull * 4 + Math.max(0, pull - MAX_PULL / 2) * 7;
    if (this.speed > 0) this.tracks.start(this.car);
    this.pointer = null;
    this.arrow.setVisible(false);
  };

  private cancel = (e: PointerEvent) => {
    if (this.pointer === e.pointerId) this.abort();
  };

  private abort = () => {
    if (this.pointer === null) return;
    this.car.rotation = this.oldHeading;
    this.pointer = null;
    this.arrow.setVisible(false);
  };

  update(_time: number, delta: number) {
    if (this.speed <= 0) return;
    const seconds = Math.min(delta / 1000, this.speed / DRAG);
    const nextSpeed = Math.max(0, this.speed - DRAG * seconds);
    const distance = ((this.speed + nextSpeed) * seconds) / 2;
    const dx = Math.cos(this.car.rotation),
      dy = Math.sin(this.car.rotation);
    const roomX = dx > 0 ? WIDTH - 14 - this.car.x : this.car.x - 14;
    const roomY = dy > 0 ? this.scale.height - 16 - this.car.y : this.car.y - 16;
    const step = Math.max(
      0,
      Math.min(
        distance,
        Math.abs(dx) < 1e-10 ? Infinity : roomX / Math.abs(dx),
        Math.abs(dy) < 1e-10 ? Infinity : roomY / Math.abs(dy),
      ),
    );
    this.car.setPosition(this.car.x + dx * step, this.car.y + dy * step);
    this.tracks.extend(step);
    this.speed = step < distance ? 0 : nextSpeed;
    if (this.speed === 0) this.tracks.finish();
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: "yard",
  input: { mouse: false, touch: false, keyboard: false },
  width: WIDTH,
  height: fieldHeight(),
  pixelArt: true,
  backgroundColor: "#ad805e",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: Yard,
});
Object.assign(window, { game });
