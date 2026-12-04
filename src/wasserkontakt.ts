import type { ReliefSprite } from "./relief";
import type { Pendelsteg } from "./pendelsteg";
import type { Holztransport } from "./holztransport";
import type { Fahrgrund } from "./fahrgrund";

export function wasserkontakt(car: ReliefSprite, ground: Fahrgrund, ferry: Pendelsteg, wood: Holztransport) {
  const bruecke = wood.supports(car);
  const getragen = bruecke || car.altitude > 0 || ferry.aboard(car.x, car.y);
  const meldung = ground.wasserBei(car, getragen);
  if (!meldung) return "";
  const hinweis = wood.waterHint || meldung;
  const scene = car.scene;
  // Leave the impact visible at the river after the car returns to its last lie.
  const ring = scene.add
    .ellipse(car.x, car.y, 12, 7)
    .setStrokeStyle(1.3, 0xd3f4ed)
    .setDepth(3.2)
    .setName("wasserkringel");
  const clear = () => {
    scene.events.off("bahnstart", clear);
    scene.tweens.killTweensOf(ring);
    ring.destroy();
  };
  scene.events.once("bahnstart", clear);
  scene.tweens.add({
    targets: ring,
    scale: 2.7,
    alpha: 0,
    duration: 540,
    ease: "Sine.Out",
    onComplete: clear,
  });
  return hinweis;
}
