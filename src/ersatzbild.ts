import type { Model } from "./comic-renderer";

// A study that draws the moving models itself (`nachtfiguren.ts`) takes them here each frame; the comic layer
// then rests, and the car counts as a model on the approach too.
export const ersatz: { zeichnen?: (modelle: Model[]) => void } = {};
