import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

// A phone's speaker plays next to nothing below 300 Hz. The V8's idle lay almost wholly under 150 Hz and went
// unheard on Stefan's phone while the game showed it running (6 December 2026): the loop has to carry a good part
// of its level above 400 Hz.
function pegelAb(datei: string, grenze: number) {
  const roh = readFileSync(new URL(datei, import.meta.url)),
    rate = roh.readUInt32LE(24),
    ab = roh.indexOf("data") + 8,
    n = Math.floor((roh.length - ab) / 2);
  // A second-order high-pass (RBJ), run twice through the loop so it has settled when it is measured.
  const w = (2 * Math.PI * grenze) / rate,
    alpha = Math.sin(w) / Math.SQRT2,
    cos = Math.cos(w),
    b = [(1 + cos) / 2, -(1 + cos), (1 + cos) / 2].map((v) => v / (1 + alpha)),
    a = [-2 * cos, 1 - alpha].map((v) => v / (1 + alpha));
  let x1 = 0,
    x2 = 0,
    y1 = 0,
    y2 = 0,
    ganz = 0,
    hoch = 0;
  for (let i = 0; i < 2 * n; i++) {
    const x = roh.readInt16LE(ab + 2 * (i % n)) / 32768,
      y = b[0] * x + b[1] * x1 + b[2] * x2 - a[0] * y1 - a[1] * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    if (i < n) continue;
    ganz += x * x;
    hoch += y * y;
  }
  return 10 * Math.log10(hoch / ganz);
}

test("Der Leerlauf des Motors ist auch auf einem Handylautsprecher zu hören", () => {
  // The share of the loop's level above 400 Hz, in dB against all of it. The bare recording had -18 dB.
  expect(pegelAb("./assets/audio/motor.wav", 400)).toBeGreaterThan(-8);
});
