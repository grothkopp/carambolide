import { test, expect } from "vitest";
import courses from "./bahnen.json" with { type: "json" };
import { anlauf, type Punkt } from "./anfahrten";
import { kursrand, wandKoerper } from "./kursrand";
import { travel } from "./fahrweg";
import type { Fixture } from "./hofplan";
import { Fahrgrund } from "./fahrgrund";

function innerhalb(x: number, y: number, rand: Punkt[]) {
  let innen = false;
  for (let i = 0, j = rand.length - 1; i < rand.length; j = i++) {
    const a = rand[i],
      b = rand[j];
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) innen = !innen;
  }
  return innen;
}

function pruefeFahrt(
  stand: Punkt,
  deg: number,
  grund: { kurs: string; hoehe: number; rand: Punkt[]; wand: Fixture[]; boden: Fahrgrund },
) {
  const car = { ...stand, rotation: (deg * Math.PI) / 180 };
  let speed = 360,
    rest = 4;
  for (let i = 0; i < 60 && speed > 0 && rest > 0; i++) {
    const step = travel(car, speed, rest, grund.boden, grund.wand);
    car.x += step.dx * step.step;
    car.y += step.dy * step.step;
    car.rotation = step.heading;
    speed = step.speed;
    rest = step.time;
    const imHof = car.x >= 0 && car.x <= 320 && car.y >= 0 && car.y <= grund.hoehe;
    expect(imHof || innerhalb(car.x, car.y, grund.rand), grund.kurs + " bei " + deg + "°").toBe(true);
  }
  expect(speed, grund.kurs + " bei " + deg + "°").toBe(0);
}

test.each([180, 240])(
  "Auch scharfe Schläge und Mehrfachabpraller bleiben innerhalb der sichtbaren Außenwände (%i)",
  (height) => {
    for (const [id, course] of Object.entries(courses)) {
      const lane = anlauf(id, height);
      const rand = [...lane.links, ...[...lane.rechts].reverse()];
      const walls = kursrand(lane, height).map(wandKoerper);
      const ground = new Fahrgrund(course, height);
      // Launch from every turn and from inside the yard. Isolate the perimeter from the optional hazards.
      for (const stand of [...lane.punkte, { x: 265, y: height * 0.6 }]) {
        for (let deg = 0; deg < 360; deg += 13) {
          pruefeFahrt(stand, deg, { kurs: id, hoehe: height, rand, wand: walls, boden: ground });
        }
      }
    }
  },
);
