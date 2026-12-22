import { test, expect } from "vitest";
import courses from "./bahnen.json" with { type: "json" };
import { anlauf, type Punkt } from "./anfahrten";
import { kursrand, wandKoerper } from "./kursrand";
import { travel } from "./fahrweg";
import type { Fixture } from "./hofplan";
import { MAX_SPEED } from "./bildraum";
import { launchSpeed } from "./zugpfeil";
import { Fahrgrund } from "./fahrgrund";
import { ausgang } from "./skatepark";

function innerhalb(x: number, y: number, rand: Punkt[]) {
  let innen = false;
  for (let i = 0, j = rand.length - 1; i < rand.length; j = i++) {
    const a = rand[i],
      b = rand[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) innen = !innen;
  }
  return innen;
}

// As the game does: a broken plank piece leaves the course; an archway and a skatepark trick send the car to their
// exit (below).
function wieImSpiel(step: ReturnType<typeof travel>, wand: Fixture[]) {
  return step.event === "durchbruch" ? wand.filter((w) => w.bruch !== step.contact?.object.bruch) : wand;
}

function durchfahren(step: ReturnType<typeof travel>, car: Punkt & { rotation: number }) {
  const tor = step.event === "einfahrt" ? step.contact?.object.tor : undefined;
  if (tor) Object.assign(car, { x: car.x + tor.ux * tor.weit, y: car.y + tor.uy * tor.weit });
  const kunst = step.event === "kunst" ? step.contact?.object.kunst : undefined;
  if (kunst) {
    const f = "fall" in step ? step.fall : undefined,
      aus = ausgang(kunst, car, { x: Math.cos(car.rotation), y: Math.sin(car.rotation) }, f);
    Object.assign(car, { x: aus.x, y: aus.y, rotation: aus.richtung });
  }
}

function pruefeFahrt(
  stand: Punkt,
  deg: number,
  grund: {
    kurs: string;
    hoehe: number;
    rand: Punkt[];
    wand: Fixture[];
    boden: Fahrgrund;
    insel?: Punkt[];
    zweige: Punkt[][];
  },
) {
  const car = { ...stand, rotation: (deg * Math.PI) / 180 };
  let wand = grund.wand;
  let speed = MAX_SPEED,
    rest = 4;
  for (let i = 0; i < 60 && speed > 0 && rest > 0; i++) {
    const step = travel(car, speed, rest, grund.boden, wand);
    wand = wieImSpiel(step, wand);
    car.x += step.dx * step.step;
    car.y += step.dy * step.step;
    car.rotation = step.heading;
    durchfahren(step, car);
    speed = step.speed;
    rest = step.time;
    const imHof = car.x >= 0 && car.x <= 320 && car.y >= 0 && car.y <= grund.hoehe;
    const imKurz = grund.insel !== undefined && innerhalb(car.x, car.y, grund.insel);
    // A branch is road of its own, between its own banks.
    const imZweig = grund.zweige.some((z) => innerhalb(car.x, car.y, z));
    expect(
      imHof || imKurz || imZweig || innerhalb(car.x, car.y, grund.rand),
      grund.kurs + " bei " + deg + "°",
    ).toBe(true);
  }
  expect(speed, grund.kurs + " bei " + deg + "°").toBe(0);
}

test.each([180, 240])(
  "Auch scharfe Schläge und Mehrfachabpraller bleiben innerhalb der sichtbaren Außenwände (%i)",
  (height) => {
    for (const [id, course] of Object.entries(courses)) {
      const lane = anlauf(id, height);
      const rand = [...lane.links, ...[...lane.rechts].reverse()];
      // The land inside a shortcut's loop: the road's inner banks and the bank that closes it.
      const kurz = lane.abkuerzung,
        insel = kurz && [...lane[kurz.seite], ...kurz.riegel],
        zweige = lane.abzweige.map((z) => [...z.links, ...[...z.rechts].reverse()]);
      const walls = kursrand(lane, height, height * 0.6 + course.park[1]).map(wandKoerper);
      const ground = new Fahrgrund(course, height);
      // Launch from every turn and from inside the yard. Isolate the perimeter from the optional hazards.
      for (const stand of [...lane.punkte, { x: 265, y: height * 0.6 }]) {
        for (let deg = 0; deg < 360; deg += 13) {
          pruefeFahrt(stand, deg, {
            kurs: id,
            hoehe: height,
            rand,
            wand: walls,
            boden: ground,
            insel,
            zweige,
          });
        }
      }
    }
  },
);

test("Short putts retain their range and a fully charged drive clears 540 units on firm ground", () => {
  const car = { x: 0, y: 0, rotation: 0 };
  const ground = new Fahrgrund(courses.hof, 180);
  const range = (power: number) => travel(car, launchSpeed(power), 10, ground, []).step;
  expect(range(0.25)).toBeCloseTo(22.5);
  expect(range(0.75)).toBeCloseTo(202.5);
  expect(range(1)).toBeCloseTo(547.6);
});

// Quest 33's two build forms differ from the tee: switchbacks to the yard, and a sprint into it.
test("Staubtrichter fährt Zickzack, Kippwerk ist ein Sprint", () => {
  const kehren = (id: string) => {
    const p = anlauf(id, 240).punkte;
    return p.slice(1, -1).filter((q, i) => {
      const [a, c] = [p[i], p[i + 2]];
      return (q.x - a.x) * (c.x - q.x) + (q.y - a.y) * (c.y - q.y) < 0;
    }).length;
  };
  expect(kehren("staubtrichter")).toBeGreaterThanOrEqual(4);
  expect(anlauf("kippwerk", 240).punkte).toHaveLength(2);
  expect(courses.kippwerk.par).toBeLessThan(courses.staubtrichter.par);
  expect(courses.kippwerk.sterne).not.toEqual(courses.staubtrichter.sterne);
});
