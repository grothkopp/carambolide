import type { Fahrgrund } from "./fahrgrund";
import { firstContact, type Fixture } from "./hofplan";
import { MAX_SPEED } from "./bildraum";
import { ausgang, fall, KEGEL } from "./skatepark";

// The plank piece where a shortcut leaves the road gives way when the car hits it this hard, square on.
export const DURCHBRUCH = 0.45 * MAX_SPEED;
// A car enters a passage only within 25° of its axis; it is moved through at once, so it can never stay inside.
const GERADE = Math.cos((25 * Math.PI) / 180);

type Pose = { x: number; y: number; rotation: number };
type Punkt = { x: number; y: number };
type Kontakt = NonNullable<ReturnType<typeof firstContact>>;

// A skatepark element taken straight enough: the trick, or the way it goes wrong (`fall`). Over the trick or a hop
// the car comes down at the exit with the speed left after rolling that far; after a fall or rolling back out of the
// loop it is all but stopped.
function kunstfahrt(contact: Kontakt, impact: number, drag: number, at: Punkt & { dx: number; dy: number }) {
  const k = contact.object.kunst;
  if (!k || at.dx * k.ux + at.dy * k.uy <= KEGEL) return;
  const f = fall(k, impact);
  if (!f) return;
  if (f === "sturz" || f === "zurueck") return { normalSpeed: 0, speed: 2, event: "kunst", fall: f };
  const { weg } = ausgang(k, at, { x: at.dx, y: at.dy }, f);
  return {
    normalSpeed: 0,
    speed: Math.sqrt(Math.max(0, impact * impact - 2 * drag * weg)),
    event: "kunst",
    fall: f,
  };
}

// A bank sends the car back mirrored; a plank fence hit hard enough lets it through.
function abprall(contact: Kontakt, dx: number, dy: number, impact: number) {
  const dot = dx * contact.nx + dy * contact.ny,
    normalSpeed = Math.abs(dot) * impact;
  const tor = contact.object.tor;
  if (tor && dx * tor.ux + dy * tor.uy > GERADE)
    return { normalSpeed, speed: impact * 0.7, event: "einfahrt" };
  const noetig = contact.object.bruch === 1 ? DURCHBRUCH : 0;
  if (contact.object.bruch && normalSpeed > noetig)
    return { normalSpeed, speed: impact * 0.75, event: "durchbruch" };
  const rebound = impact * (contact.object.mesh === "kursrand" ? 0.91 : 0.78);
  return {
    normalSpeed,
    speed: rebound < 1 ? 0 : rebound,
    heading: Math.atan2(dy - 2 * dot * contact.ny, dx - 2 * dot * contact.nx),
    event: "bank",
  };
}
// A car flicked at a slant into something solid it rests against, or meets within the first units of its shot
// (aiming turns it in place, which can leave it a unit or two short), slides along it with the speed that runs along
// its face, a little lifted off it; within 20° of head-on it stops as before (Stefan, 7 December 2026: on Logjam a
// flick slanting at the log moved the car half a unit and still counted). Turns a step's `solid` into `streif`.
const STREIF = Math.sin((20 * Math.PI) / 180);
export function streifen(step: ReturnType<typeof travel>, speed: number) {
  const k = step.contact;
  if (!k) return;
  const dot = step.dx * k.nx + step.dy * k.ny,
    tx = step.dx - dot * k.nx,
    ty = step.dy - dot * k.ny,
    laengs = Math.hypot(tx, ty);
  if (laengs < STREIF) return;
  const rest = speed * laengs * 0.9;
  step.speed = rest < 1 ? 0 : rest;
  step.heading = Math.atan2(ty / laengs + 0.08 * k.ny, tx / laengs + 0.08 * k.nx);
  step.event = "streif";
}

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
    const impact = Math.sqrt(Math.max(0, speed * speed - 2 * drag * step)),
      time = remaining - (2 * step) / (speed + impact),
      at = { x: car.x + dx * step, y: car.y + dy * step, dx, dy };
    return {
      ...base,
      ...(kunstfahrt(contact, impact, drag, at) ?? abprall(contact, dx, dy, impact)),
      time,
    };
  }
  return { ...base, speed: 0, event: "solid" };
}
