import type { SandTracks } from "./fahrspuren";
import type Phaser from "phaser";
import { fieldHeight } from "./bildraum";
import type { Course } from "./hofplan";
import type { Model } from "./comic-renderer";
import type { ReliefSprite } from "./relief";

const animals = {
  groundJungle: { mesh: "kingfisher", row: 1, size: 13, dx: 55, dy: -45, rise: 18, time: 750 },
  groundIce: { mesh: "hare", row: 2, size: 12, dx: 40, dy: 28, rise: 5, time: 980 },
  groundCity: { mesh: "pigeon", row: 3, size: 14, dx: 43, dy: -28, rise: 23, time: 1100 },
};
const lizard = { mesh: "lizard", row: 0, size: 12, dx: 35, dy: 21, rise: 0, time: 700 };

export class Tierleben {
  readonly model: Model = { mesh: "lizard", x: 0, y: 0, z: 0, angle: 0, size: 12 };
  readonly fallback: Phaser.GameObjects.Container;
  private readonly art: Phaser.GameObjects.Image;
  private readonly shade: Phaser.GameObjects.Ellipse;
  private animal = lizard;
  private startX = 0;
  private startY = 0;
  private elapsed = 0;
  private phase: "waiting" | "running" | "resting" = "waiting";
  private lastX = 0;
  private lastY = 0;
  private readonly car: ReliefSprite;
  private readonly tracks: SandTracks;
  constructor(car: ReliefSprite, tracks: SandTracks) {
    this.tracks = tracks;
    this.car = car;
    const scene = car.scene;
    this.art = scene.add
      .image(0, 0, "tiere")
      .setOrigin(0.5, 2 / 3)
      .setScale(1 / 3);
    this.shade = scene.add.ellipse(1, 1, 7, 3, 0x273342, 0.3);
    this.fallback = scene.add.container(0, 0, [this.shade, this.art]).setName("wildtier");
    scene.events.on("preupdate", this.step, this);
    scene.events.on("bahnstart", this.place, this);
    scene.events.once("shutdown", () => {
      scene.events.off("preupdate", this.step, this);
      scene.events.off("bahnstart", this.place, this);
    });
  }
  place = (course: Course) => {
    const habitat = "habitat" in course ? course.habitat : course.ground;
    this.animal = Object.hasOwn(animals, habitat) ? animals[habitat as keyof typeof animals] : lizard;
    this.startX = course.start[0] + 42;
    this.startY = fieldHeight(this.car.scene) * 0.6 + course.start[1] + (this.animal === lizard ? 19 : -7);
    this.lastX = this.car.x;
    this.lastY = this.car.y;
    this.phase = "waiting";
    this.elapsed = 0;
    this.model.mesh = this.animal.mesh;
    this.model.size = this.animal.size;
    this.pose(0);
  };
  private step = (_time: number, dt: number) => {
    if (this.phase === "resting") return;
    if (this.phase === "waiting") {
      if (this.car.x === this.lastX && this.car.y === this.lastY) return;
      this.lastX = this.car.x;
      this.lastY = this.car.y;
      if (Math.hypot(this.car.x - this.startX, this.car.y - this.startY) > 32) return;
      this.phase = "running";
    }
    const last = this.elapsed;
    this.elapsed = Math.min(this.animal.time, this.elapsed + dt);
    if (this.animal === animals.groundIce) {
      for (
        let i = Math.floor((3 * last) / this.animal.time) + 1;
        i <= Math.floor((3 * this.elapsed) / this.animal.time);
        i++
      ) {
        this.tracks.hareLanded(
          this.startX + (this.animal.dx * i) / 3,
          this.startY + (this.animal.dy * i) / 3,
        );
      }
    }
    this.pose(this.elapsed / this.animal.time);
    if (this.elapsed >= this.animal.time) this.phase = "resting";
  };
  private pose(t: number) {
    const a = this.animal;
    const sway = a === lizard ? 1.8 * Math.sin(t * Math.PI * 4) : 0;
    const height = a.rise * Math.abs(Math.sin(t * Math.PI * (a === animals.groundIce ? 3 : 1)));
    const angle = Math.atan2(-a.dy / 0.78, a.dx) + sway * 0.12;
    this.model.x = this.startX + a.dx * t;
    this.model.y = this.startY + a.dy * t + sway;
    this.model.z = height;
    this.model.angle = angle;
    this.fallback.setPosition(this.model.x, this.model.y);
    this.art.setY(-0.74 * height).setFrame(a.row * 8 + ((Math.round((angle * 4) / Math.PI) + 8) % 8));
    this.shade.setScale(1 - height / 65);
  }
}
