import type { Bahnwahl } from "./bahnwahl";
import type { Blechspuren } from "./blechspuren";
import { fieldHeight } from "./bildraum";
import { anlauf } from "./anfahrten";
import { anfahrtsbild } from "./anfahrtsbild";
import { strassenlinie, strassenStil } from "./anfahrtsbild-gelaende";
import { kursrand, wandKoerper } from "./kursrand";
import { fixtures } from "./hofplan";
import { nordbauten } from "./kulissenfuss";

export function abschlag(selection: Bahnwahl, wear: Blechspuren) {
  const car = wear.car,
    scene = car.scene,
    height = fieldHeight(scene);
  const bahn = anlauf(selection.courseId, height);
  const walls = kursrand(bahn, height, height * 0.6 + selection.course.park[1]);
  anfahrtsbild(scene, selection.courseId, height, bahn, walls);
  // Where asphalt lies, for the tyre tracks on a painted desert map (`sandspur.ts`): none on a dirt road.
  const stil = strassenStil(bahn, selection.course);
  scene.events.emit(
    "strasse",
    stil.dashes ? strassenlinie(bahn, selection.course, height, 1800) : [],
    stil.breite / 2,
  );
  wear.reset(height, selection.course, bahn);
  wear.zaun.place(walls, bahn.biom);
  const [tee, next] = bahn.punkte;
  car.setPosition(tee.x, tee.y).setRotation(Math.atan2(next.y - tee.y, next.x - tee.x));
  return {
    bahn,
    objects: [
      ...fixtures(height, selection.course),
      ...nordbauten(selection.course, height),
      ...walls.map(wandKoerper),
    ],
  };
}
