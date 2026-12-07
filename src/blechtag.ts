import type Phaser from "phaser";
import { LACKE, lackId } from "./lackiererei";
import { tagteil } from "./nachtfiguren";

type Sonne = NonNullable<Parameters<typeof tagteil>[1]>;

// What the car loses on a rendered picture and its smoke on one by day (Stefan, 7 December 2026: bring them into
// the painted maps' style too), for `blechteile.ts`.
// The parts are rendered (`figuren.py blech`), in the order of `teile` in `blechteile.ts`: 16 headings
// each, so a part turns by its frame and the sun stays where it is. Door and tailgate are in white paint, and the
// paint shop's colour is multiplied into them through their mask frames, as into the car (`nachtwagen.ts`).
const GERENDERT = ["blechkappe", "blechtuer", "blechrohr", "blechtuer", "blechklappe"];
export const RICHTUNGEN = 16,
  // The sheet is drawn at its own density: a part is built at the size it has in the game.
  BLECHSKALA = tagteil(GERENDERT[0]).skala * tagteil(GERENDERT[0]).mass;

const reihe = (breit: number, hoch: number) => {
  const canvas = document.createElement("canvas");
  canvas.width = breit;
  canvas.height = hoch;
  return canvas.getContext("2d")!;
};

// The parts in a picture's light in the paint the car has now: a texture of its own, frame
// `part * RICHTUNGEN + heading`.
export function tagtextur(scene: Phaser.Scene, sonne: Sonne) {
  const key = `${sonne}blech-${lackId()}`;
  if (scene.textures.exists(key)) return key;
  const blatt = scene.textures.get(tagteil(GERENDERT[0], sonne).key),
    bild = blatt.getSourceImage() as HTMLImageElement,
    feld = blatt.get(GERENDERT[0] + ":0").cutWidth,
    breit = feld * RICHTUNGEN,
    ziel = reihe(breit, feld * GERENDERT.length),
    lack = reihe(breit, feld),
    ton = reihe(breit, feld);
  const textur = scene.textures.addImage(key, ziel.canvas as unknown as HTMLImageElement)!;
  for (const [i, name] of GERENDERT.entries()) {
    const von = blatt.get(name + ":0");
    lack.globalCompositeOperation = "copy";
    lack.drawImage(bild, von.cutX, von.cutY, breit, feld, 0, 0, breit, feld);
    if (blatt.has(name + "-lack:0")) {
      const maske = blatt.get(name + "-lack:0");
      ton.globalCompositeOperation = "copy";
      ton.drawImage(bild, maske.cutX, maske.cutY, breit, feld, 0, 0, breit, feld);
      ton.globalCompositeOperation = "source-in";
      ton.fillStyle = LACKE.find((l) => l.id === lackId())!.farbe;
      ton.fillRect(0, 0, breit, feld);
      lack.globalCompositeOperation = "multiply";
      lack.drawImage(ton.canvas, 0, 0);
      // Multiplying must not thicken the part's edge.
      lack.globalCompositeOperation = "destination-in";
      lack.drawImage(bild, von.cutX, von.cutY, breit, feld, 0, 0, breit, feld);
    }
    ziel.drawImage(lack.canvas, 0, i * feld);
    for (let k = 0; k < RICHTUNGEN; k++) textur.add(i * RICHTUNGEN + k, 0, k * feld, i * feld, feld, feld);
  }
  return key;
}

// A soft puff for the day's smoke: pale in the sun, a cool shadow on its lee side.
export function dampf(scene: Phaser.Scene) {
  const flaeche = scene.textures.createCanvas("tagqualm", 32, 32)!,
    g = flaeche.context;
  for (const [x, y, r, farbe] of [
    [17, 17, 15, "74, 92, 128"],
    [15, 15, 13, "236, 226, 216"],
  ] as const) {
    const verlauf = g.createRadialGradient(x, y, 0, x, y, r);
    verlauf.addColorStop(0, `rgba(${farbe}, 0.85)`);
    verlauf.addColorStop(0.55, `rgba(${farbe}, 0.5)`);
    verlauf.addColorStop(1, `rgba(${farbe}, 0)`);
    g.fillStyle = verlauf;
    g.fillRect(0, 0, 32, 32);
  }
  flaeche.refresh();
  return scene.add
    .particles(0, 0, "tagqualm", {
      emitting: false,
      frequency: 150,
      lifespan: { min: 900, max: 1500 },
      // It rises and drifts east with the wind that blows the windsocks.
      speedY: { min: -26, max: -12 },
      speedX: { min: 5, max: 17 },
      scale: { start: 0.12, end: 0.5 },
      alpha: { start: 0.75, end: 0 },
      rotate: { min: 0, max: 360 },
    })
    .setDepth(3.3);
}
