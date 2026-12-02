import type { Fahrgrund } from "./fahrgrund";
import { firstContact, type Fixture } from "./hofplan";

type Pose = { x: number; y: number; rotation: number };
export function travel(car: Pose, speed: number, remaining: number, ground: Fahrgrund, objects: Fixture[]) {
  const drag = ground.dragAt(car.x, car.y);
  const stopAfter = speed / drag;
  const seconds = Math.min(remaining, stopAfter);
  const endSpeed = seconds === stopAfter ? 0 : speed - drag * seconds;
  const distance = ((speed + endSpeed) * seconds) / 2;
  const dx = Math.cos(car.rotation),
    dy = Math.sin(car.rotation);
  const hit = firstContact(objects, car.x, car.y, dx, dy);
  const limit = hit?.distance ?? Infinity;
  const step = Math.min(distance, limit);
  const contact = hit?.distance === step ? hit : undefined;
  const base = { normalSpeed: 0, dx, dy, step, contact, speed: endSpeed, time: 0, heading: car.rotation };
  if (distance < limit) return { ...base, event: "roll" };
  if (contact?.bank) {
    const dot = dx * contact.nx + dy * contact.ny;
    const impact = Math.sqrt(Math.max(0, speed * speed - 2 * drag * step));
    const rebound = impact * (contact.object.mesh === "kursrand" ? 0.91 : 0.78);
    return {
      ...base,
      normalSpeed: Math.abs(dot) * impact,
      speed: rebound < 1 ? 0 : rebound,
      time: remaining - (2 * step) / (speed + impact),
      heading: Math.atan2(dy - 2 * dot * contact.ny, dx - 2 * dot * contact.nx),
      event: "bank",
    };
  }
  return { ...base, speed: 0, event: "solid" };
}
