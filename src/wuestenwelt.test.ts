import { expect, test } from "vitest";
import { anlauf } from "./anfahrten";
import { segAbstand } from "./abzweig";
import { wuestenWelt } from "./wuestenwelt";

// Nothing of the desert around the yard stands on a shortcut's way across the land (Stefan, 7 December 2026: on
// Loading Yard a cactus stood in its middle). The pen draws nothing; what is placed comes back as `sperren`.
test.each([180, 240])("Verladeplatz: die Abkürzung bleibt frei von Kakteen und Felsen (%i)", (height) => {
  const bahn = anlauf("verladeplatz", height),
    k = bahn.abkuerzung!;
  const pen = new Proxy({}, { get: () => () => ({ addColorStop() {} }), set: () => true });
  const { sperren } = wuestenWelt(
    pen as unknown as CanvasRenderingContext2D,
    { x: -700, y: -500, w: 1500, h: 1100 },
    {
      bahn,
      height,
      id: "verladeplatz",
      torY: height * 0.6,
    },
  );
  expect(sperren.length).toBeGreaterThan(20);
  for (const p of sperren) expect(segAbstand(p, k.von, k.bis)).toBeGreaterThan(k.breite / 2 + p.r);
});
