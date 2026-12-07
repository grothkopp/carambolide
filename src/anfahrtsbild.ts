import courses from "./bahnen.json" with { type: "json" };
import { wasserlauf } from "./wasserlauf";
import { fernwasser, flussbild } from "./flussbild";
import type Phaser from "phaser";
import { DICHTE, WAGENDICHTE } from "./bildraum";
import type { Anlauf } from "./anfahrten";
import { anlaufBoden, strassenStil, umlandMuster, zufall, type Rechteck } from "./anfahrtsbild-gelaende";
import { fernStrasse } from "./anfahrtsbild-marken";
import { requisitenbild } from "./anfahrtsbild-requisiten";
import { wandbild, type Wand } from "./anfahrtsbild-wand";
import { dschungelWelt, eisWelt } from "./naturwelt";
import { hofkulisse } from "./hofkulisse";
import { landschaft } from "./landschaftsbild";
import { fernKorridor, korridorFuer } from "./stadtkorridor";
import { stadtWelt } from "./stadtwelt";
import { wuestenWelt } from "./wuestenwelt";
import { ROLLFELD, WAGENFELD } from "./wagenlack";
import requisiten from "./assets/anfahrtsbild-requisiten.webp";
import fein0 from "./assets/anfahrtsbild-requisiten-4-0.webp";
import fein1 from "./assets/anfahrtsbild-requisiten-4-1.webp";
import fein2 from "./assets/anfahrtsbild-requisiten-4-2.webp";
import wagenFein from "./assets/anfahrtsbild-wagen-4.webp";
import { durchfahrtbild } from "./abkuerzung";
import { ersatz } from "./ersatzbild";
import { kartenId, notiz } from "./nachtkarte";
import { skateparkBild } from "./skateparkbild";
import blechFein from "./assets/anfahrtsbild-blech-4.webp";
import rolle from "./assets/anfahrtsbild-rolle.webp";

type Bild = { id: string; height: number; abbauen: () => void };
const alt = new WeakMap<Phaser.Scene, Bild>();

const seiten = DICHTE > 2 ? [fein0, fein1, fein2] : [requisiten];

export function ladeAnfahrtsbild(loader: Phaser.Loader.LoaderPlugin) {
  for (const [i, seite] of seiten.entries()) loader.image("anlaufrequisiten-" + i, seite);
  const feld = { frameWidth: WAGENFELD, frameHeight: WAGENFELD };
  loader.spritesheet("anlaufwagen", wagenFein, feld);
  loader.spritesheet("anlaufrolle", rolle, { frameWidth: ROLLFELD, frameHeight: ROLLFELD });
  const kante = 32 * WAGENDICHTE;
  loader.spritesheet("anlaufblech", blechFein, {
    frameWidth: kante,
    frameHeight: kante,
  });
}

function ausschnitt(waende: Wand[]): Rechteck {
  const punkte = waende.flatMap(({ von, bis }) => [von, bis]);
  const x = Math.floor(Math.min(...punkte.map((p) => p.x))) - 168;
  const y = Math.floor(Math.min(...punkte.map((p) => p.y))) - 210;
  const w = Math.ceil(Math.max(...punkte.map((p) => p.x))) - x + 168;
  const h = Math.ceil(Math.max(...punkte.map((p) => p.y))) - y + 168;
  return { x, y, w, h };
}

// The skatepark elements, which stand on the road. A loop's pieces that cover the car go on a layer of their own
// above it, around the loop.
function aufbauten(scene: Phaser.Scene, g: CanvasRenderingContext2D, bahn: Anlauf) {
  const loop = bahn.skatepark.find((e) => e.art === "looping"),
    oben =
      loop &&
      landschaft(scene, { x: loop.ein.x - 110, y: loop.ein.y - 140, w: 220, h: 250 }, "anlauf-oben", 3.06);
  skateparkBild(g, bahn, oben?.context);
  oben?.refresh();
  return oben;
}

// A stand-in's picture holds everything but the skatepark elements, which are still the game's to paint, on a layer
// just around them.
function nurAufbauten(scene: Phaser.Scene, bahn: Anlauf) {
  if (!bahn.skatepark.length) return [];
  const enden = bahn.skatepark.flatMap((e) => [
      e.ein,
      { x: e.ein.x + e.u.x * e.laenge, y: e.ein.y + e.u.y * e.laenge },
    ]),
    x = Math.floor(Math.min(...enden.map((p) => p.x))) - 110,
    y = Math.floor(Math.min(...enden.map((p) => p.y))) - 140,
    w = Math.ceil(Math.max(...enden.map((p) => p.x))) - x + 110,
    h = Math.ceil(Math.max(...enden.map((p) => p.y))) - y + 110,
    unten = landschaft(scene, { x, y, w, h }, "anlauf-skatepark", 2.7),
    oben = aufbauten(scene, unten.context, bahn);
  unten.refresh();
  return [unten, oben];
}

export function anfahrtsbild(scene: Phaser.Scene, id: string, height: number, bahn: Anlauf, waende: Wand[]) {
  const bisher = alt.get(scene);
  if (bisher?.id === id && bisher.height === height) return;
  bisher?.abbauen();
  // A stand-in's picture covers all of this: painting it too cost the load and showed for a moment before it.
  if (!ersatz.bild?.(id, height)) return malen(scene, id, height, bahn, waende);
  // Where the picture holds the skatepark too (Stefan, 7 December 2026: render it), the game paints none of it.
  const eigen = notiz(kartenId(id, height))?.skatepark ? [] : nurAufbauten(scene, bahn);
  function abbauen() {
    scene.events.off("shutdown", abbauen);
    for (const obj of eigen) obj?.destroy();
    alt.delete(scene);
  }
  alt.set(scene, { id, height, abbauen });
  scene.events.once("shutdown", abbauen);
}

function malen(scene: Phaser.Scene, id: string, height: number, bahn: Anlauf, waende: Wand[]) {
  const r = ausschnitt(waende),
    z = zufall(id);
  const muster = scene.textures.createCanvas("anlauf-kies", 256 * DICHTE, 256 * DICHTE)!;
  muster.context.scale(DICHTE, DICHTE);
  umlandMuster(muster.context, bahn.biom);
  muster.refresh();
  const cx = r.x + r.w / 2,
    cy = r.y + r.h / 2;
  const weit = scene.add
    .tileSprite(cx, cy, 4096, 4096, muster.key)
    .setTileScale(1 / DICHTE)
    .setTilePosition((cx - 2048) * DICHTE, (cy - 2048) * DICHTE)
    .setDepth(-3)
    .setName("anlauf-umland");
  const lauf = wasserlauf(id, height, bahn),
    course = courses[id as keyof typeof courses],
    korridor = korridorFuer(course, height);
  const fluss = fernwasser(scene, bahn.biom, lauf);
  const park = { x: course.park[0], y: height * 0.6 + course.park[1] };
  const zufahrt = fernStrasse(scene, bahn, park, height, strassenStil(bahn, course));
  const trasse = fernKorridor(scene, korridor);
  const boden = landschaft(scene, r, "anlauf-boden", -1.5);
  const info = { bahn, height, id, lauf, torY: park.y, korridor };
  const wueste = bahn.biom === "wueste" ? wuestenWelt(boden.context, r, info) : undefined;
  anlaufBoden(boden.context, r, muster.canvas, { ...info, course, grund: wueste?.grund });
  flussbild(boden.context, lauf, bahn.biom, r, z);
  const atlas = seiten.map(
    (_, i) => scene.textures.get("anlaufrequisiten-" + i).getSourceImage() as HTMLImageElement,
  );
  requisitenbild(boden.context, atlas, r, { ...info, sperren: wueste?.sperren }, z);
  wueste?.zeichnen();
  if (bahn.biom === "stadt") stadtWelt(boden.context, r, info, z);
  else if (bahn.biom === "dschungel") dschungelWelt(boden.context, r, info, z);
  else if (bahn.biom === "eis") eisWelt(boden.context, r, info, z);
  boden.refresh();
  const mauer = landschaft(scene, r, "anlauf-waende", 2.7);
  // A shortcut's plank pieces are drawn live by `Bruchzaun`, so a hit can take them away.
  const fest = waende.filter((w) => !w.bruch && !w.unsichtbar);
  wandbild(mauer.context, fest, { ...info, biom: bahn.biom });
  durchfahrtbild(mauer.context, bahn.abkuerzung, bahn.biom);
  const oben = aufbauten(scene, mauer.context, bahn);
  mauer.refresh();
  // Between the ground and the live models, so a shed in the yard still stands in front of it.
  const kulisse = landschaft(scene, { x: -80, y: -112, w: 480, h: height + 162 }, "hof-kulisse", 2.4);
  hofkulisse(kulisse.context, { ...info, biom: bahn.biom });
  kulisse.refresh();
  function abbauen() {
    scene.events.off("shutdown", abbauen);
    for (const obj of [boden, mauer, kulisse, oben]) obj?.destroy();
    fluss?.destroy();
    trasse?.destroy();
    zufahrt.destroy();
    weit.destroy();
    scene.textures.remove(muster.key);
    alt.delete(scene);
  }
  alt.set(scene, { id, height, abbauen });
  scene.events.once("shutdown", abbauen);
}
