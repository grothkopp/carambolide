import type Phaser from "phaser";
import { APRON, BOTTOM, WIDTH, fieldHeight } from "./bildraum";

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
function crop(center: number, world: number, visible: number) {
  const room = Math.max(0, world - visible);
  return room < 4 ? room / 2 : clamp(center - visible / 2, 0, room);
}

export class Hofkamera {
  x = 0;
  y = -APRON;
  width = WIDTH;
  height = 0;
  constructor(scene: Phaser.Scene, car: Phaser.GameObjects.Container, park: Phaser.GameObjects.Graphics) {
    const canvas = scene.game.canvas,
      marker = document.querySelector<HTMLElement>("#parkzeiger")!;
    let width = 0,
      height = 0,
      oldX = NaN,
      oldY = NaN,
      oldWorld = 0,
      oldParkX = 0,
      oldParkY = 0;
    function measure() {
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      oldX = NaN;
    }
    const observer = new ResizeObserver(measure);
    observer.observe(canvas);
    measure();
    const update = () => {
      const world = fieldHeight(scene) + APRON + BOTTOM;
      if (!width || !height) return;
      if (
        car.x === oldX &&
        car.y === oldY &&
        world === oldWorld &&
        park.x === oldParkX &&
        park.y === oldParkY
      )
        return;
      oldX = car.x;
      oldY = car.y;
      oldWorld = world;
      oldParkX = park.x;
      oldParkY = park.y;
      const scale = Math.max(width / WIDTH, height / world);
      this.width = width / scale;
      this.height = height / scale;
      this.x = crop(car.x, WIDTH, this.width);
      this.y = crop(car.y + APRON, world, this.height) - APRON;
      const px = (park.x - this.x) * scale,
        py = (park.y - this.y) * scale;
      const position = `${(-this.x * scale).toFixed(2)}px ${(-(this.y + APRON) * scale).toFixed(2)}px`;
      canvas.style.objectPosition = position;
      marker.hidden = px >= 12 && px <= width - 12 && py >= 12 && py <= height - 12;
      if (marker.hidden) return;
      const mx = clamp(px, 25, width - 25),
        my = clamp(py, 74, height - 72);
      marker.style.left = mx + "px";
      marker.style.top = my + "px";
      marker.style.setProperty("--richtung", Math.atan2(py - my, px - mx) + "rad");
    };
    update();
    scene.events.on("postupdate", update);
    scene.events.once("shutdown", () => {
      observer.disconnect();
      scene.events.off("postupdate", update);
    });
  }
}
