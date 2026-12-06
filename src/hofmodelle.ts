import type { Buskeil } from "./buskeil";
import type { Model } from "./comic-renderer";
import type { Eisbrecher } from "./eisbrecher";
import type { Course } from "./hofplan";
import type { Holztransport } from "./holztransport";
import type { Pendelsteg } from "./pendelsteg";
import type { Sandgrube } from "./sandgrube";

// What a yard holds that moves by itself: the bus on its ramp, the tipper, the ferry, the timber, the icebreaker.
export type Yard = {
  course: () => Course;
  latch: Buskeil;
  pit: Sandgrube;
  ferry: Pendelsteg;
  wood: Holztransport;
  ship: Eisbrecher;
};

// The yard's mechanisms as models, added to `out`: the comic layer draws them, and so does a stand-in for it.
export function mechanismen(yard: Yard, out: Model[]) {
  const { bus, deck } = yard.latch;
  if (yard.ferry.model.size) out.push(yard.ferry.model);
  if (yard.ship.bow) out.push(yard.ship.bow, yard.ship.line);
  if (bus && deck) out.push(bus, deck);
  for (const model of yard.pit.models) if (model.size > 0) out.push(model);
  out.push(...yard.wood.models);
  return out;
}
