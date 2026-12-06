import { biomNord } from "./biomkulisse";
import type { Course, Fixture } from "./hofplan";

// The buildings, rocks and trees along a yard's north edge stand inside the yard, beside and behind its steel
// banks, and a car drove straight through them (Stefan, 6 December 2026, on Wanted). Each stops the car on the
// footprint its model has on the ground, length by width in model metres: measured from the meshes, the lowest
// half metre of each, so a palm stops at its trunk and a water tower at its legs.
export const FUSS: Record<string, [number, number]> = {
  bluff: [5.2, 2.55],
  brickWorks: [8.05, 4.6],
  canopyWinch: [3.7, 1.9],
  citySkip: [3.95, 1.8],
  conveyor: [5.95, 1.4],
  crane: [2.1, 1.66],
  harbourLamp: [1.86, 1.86],
  iceBank: [5.95, 3],
  iceCabin: [6.1, 3.2],
  jungleLogs: [5.27, 1.97],
  kapokPalm: [0.82, 0.84],
  quayBollards: [4.75, 0.6],
  shed: [5.6, 3.8],
  timberShed: [6.45, 3.5],
  waterTower: [2.25, 2.25],
  windPump: [1.98, 1.75],
  windSock: [0.3, 0.3],
};

// Collision only: the comic renderer draws the same models from `scenery`.
export function nordbauten(course: Course, height: number): Fixture[] {
  if (!("kulisse" in course)) return [];
  return biomNord(course.kulisse, height).map((m) => {
    const [length, width] = FUSS[m.mesh];
    return { ...m, length, width };
  });
}
