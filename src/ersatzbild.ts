import type { Model } from "./comic-renderer";

// A study that draws the moving models itself (`nachtfiguren.ts`) takes them here each frame; the comic layer
// then rests, and the car counts as a model on the approach too. `bild` says whether the study brings a course's
// whole picture at this field height: the game then paints none of its own (`anfahrtsbild.ts`).
export const ersatz: {
  zeichnen?: (modelle: Model[]) => void;
  bild?: (id: string, height: number) => boolean;
  // What moves through a city yard (`stadthof.ts`), added to the models the stand-in draws.
  fahrzeuge?: (out: Model[]) => void;
} = {};
