import type { Fahrgrund } from "./fahrgrund";
import { firstContact, type Fixture } from "./hofplan";
import { WIDTH } from "./bildraum";

const REBOUND = 0.78;
type Pose = { x: number; y: number; rotation: number };
function edge(room: number, component: number) {
  return Math.abs(component) < 1e-10 ? Infinity : Math.max(0, room) / Math.abs(component);
}

function borders(car: Pose, dx: number, dy: number, height: number) {
  const side = edge(dx > 0 ? WIDTH - 14 - car.x : car.x - 14, dx);
  const vertical = edge(dy > 0 ? height - 9 - car.y : car.y - 10 - 12 * Math.abs(dy) - 6 * Math.abs(dx), dy);
  return { side, vertical };
}

export function travel(car: Pose, speed: number, remaining: number, ground: Fahrgrund, objects: Fixture[]) {
  const drag = ground.dragAt(car.x, car.y);
  const seconds = Math.min(remaining, speed / drag);
  const endSpeed = Math.max(0, speed - drag * seconds);
  const distance = ((speed + endSpeed) * seconds) / 2;
  const dx = Math.cos(car.rotation),
    dy = Math.sin(car.rotation);
  const { side, vertical } = borders(car, dx, dy, ground.height);
  const hit = firstContact(objects, car.x, car.y, dx, dy);
  const limit = Math.min(side, vertical, hit?.distance ?? Infinity);
  const step = Math.min(distance, limit);
  const contact = hit?.distance === step ? hit : undefined;
  const base = { normalSpeed: 0, dx, dy, step, contact, speed: endSpeed, time: 0, heading: car.rotation };
  if (distance < limit) return { ...base, event: "roll" };
  if (contact?.bank) {
    const dot = dx * contact.nx + dy * contact.ny;
    const impact = Math.sqrt(Math.max(0, speed * speed - 2 * drag * step));
    return {
      ...base,
      normalSpeed: Math.abs(dot) * impact,
      speed: impact * REBOUND < 1 ? 0 : impact * REBOUND,
      time: remaining - (2 * step) / (speed + impact),
      heading: Math.atan2(dy - 2 * dot * contact.ny, dx - 2 * dot * contact.nx),
      event: "bank",
    };
  }
  const boundary = vertical === limit && dy > 0 ? "out" : "stop";
  return { ...base, speed: 0, event: contact ? "solid" : boundary };
}

export function fallNotice(ditch: boolean, event: string) {
  if (ditch) return "Im Graben · neuer Anlauf";
  return event === "out" ? "Aus · zurück am letzten Standplatz" : "";
}
