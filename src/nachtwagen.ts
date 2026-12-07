import type Phaser from "phaser";
import { LACKE, lackId } from "./lackiererei";

const dateien = import.meta.glob<string>("./assets/studie/wagen-*-*.webp", {
  eager: true,
  import: "default",
});

// The rendered study's car (`werkstatt/nachtrender/figuren.py`): 64 headings in 256 px frames for each damage
// level, each in the dark and under a lamp, rendered in white paint. `lack` shows the bodywork alone; the paint
// shop's colour is multiplied into both pictures through it. Only the one heading that shows is painted, into two
// small pictures: painting a whole sheet held the frame of a hard hit for about 100 ms (6 December 2026). A sheet
// is 2048 px square, 16 MB once decoded, so only the level that shows stays loaded, decoded off the frame; a new
// level is fetched when the car reaches it, and until it is there the car keeps the level it has.
export const WAGENFELD = 256,
  WAGENBILDER = ["nachtwagen-dunkel", "nachtwagen-hell"];
// The night has a dark and a lamp-lit sheet, a day one, under its own sun: the ice world's winter day (`tag`), the
// desert's afternoon or the jungle's noon (`figuren.py ... tag`, `... nachmittag`, `... dschungel`); all share the
// paint mask.
export type Licht = "nacht" | "tag" | "nachmittag" | "dschungel";
const ARTEN: Record<Licht, readonly string[]> = {
    nacht: ["dunkel", "hell", "lack"],
    tag: ["tag", "lack"],
    nachmittag: ["nachmittag", "lack"],
    dschungel: ["dschungel", "lack"],
  },
  STUFEN = 7,
  SPALTEN = 8;
type Blatt = ImageBitmap[];

// Fetches a level's sheets and decodes them off the frame: dark, lit and paint mask, by day the one sheet twice.
const lade = async (stufe: number, licht: Licht) => {
  const b = await Promise.all(
    ARTEN[licht].map(async (art) =>
      createImageBitmap(await (await fetch(dateien[`./assets/studie/wagen-${stufe}-${art}.webp`])).blob()),
    ),
  );
  return licht === "nacht" ? b : [b[0], b[0], b[1]];
};
// The undamaged car's sheets, asked for while the game still loads, so the car stands there with the first picture.
let vorab: { licht: Licht; blatt: Promise<Blatt> } | undefined;
export const wagenVorab = (licht: Licht) => void (vorab ??= { licht, blatt: lade(0, licht) });

// A picture kept in main memory: one on the graphics card would take a whole sheet there for each first draw.
const flaeche = () => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = WAGENFELD;
  return canvas.getContext("2d", { willReadFrequently: true })!;
};

export class Nachtwagen {
  // What the two pictures show: `stufe|lack|heading`, for tests as well.
  stand = "";
  private readonly blaetter = new Map<number, Blatt>();
  private readonly unterwegs = new Set<string>();
  private readonly bilder = [flaeche(), flaeche()];
  private readonly ton = flaeche();
  private stufe = -1;
  private richtung = -1;
  private lack = "";
  private licht: Licht;

  constructor(scene: Phaser.Scene, licht: Licht) {
    this.licht = licht;
    for (const [i, key] of WAGENBILDER.entries())
      if (!scene.textures.exists(key))
        scene.textures.addImage(key, this.bilder[i].canvas as unknown as HTMLImageElement);
      else this.bilder[i] = (scene.textures.get(key).getSourceImage() as HTMLCanvasElement).getContext("2d")!;
    scene.events.once("shutdown", () => this.raeumen(-1));
    this.hole(0);
  }

  private hole(stufe: number) {
    const licht = this.licht,
      weg = `${licht}:${stufe}`;
    if (this.blaetter.has(stufe) || this.unterwegs.has(weg)) return;
    this.unterwegs.add(weg);
    const blatt = (stufe === 0 && vorab?.licht === licht && vorab.blatt) || lade(stufe, licht);
    // Its pictures are let go of with the scene: a later scene fetches its own.
    vorab = undefined;
    void blatt
      .then((b) => {
        // Sheets of a light the course no longer has are let go of at once.
        if (licht === this.licht) this.blaetter.set(stufe, b);
        else for (const bild of b) bild.close();
      })
      // A sheet that does not arrive leaves the car at the level it has.
      .catch(() => undefined)
      .finally(() => this.unterwegs.delete(weg));
  }

  // A course in the other light: its sheets replace the ones there are.
  setzeLicht(licht: Licht) {
    if (licht === this.licht) return;
    this.licht = licht;
    this.raeumen(-1);
    this.stufe = -1;
    this.hole(0);
  }

  // Lets go of every sheet but this level's.
  private raeumen(stufe: number) {
    for (const [n, blatt] of this.blaetter)
      if (n !== stufe) {
        for (const bild of blatt) bild.close();
        this.blaetter.delete(n);
      }
  }

  // The loaded level to show for this damage: itself, else the nearest below, else, after a restart while the
  // undamaged sheets are on their way again, whatever is there.
  private geladen(stufe: number) {
    let n = stufe;
    while (n >= 0 && !this.blaetter.has(n)) n--;
    if (n < 0) for (const k of this.blaetter.keys()) n = k;
    return n;
  }

  // Paints the car at this damage level and heading into the two pictures; false while no sheet has arrived.
  male(schaden: number, richtung: number) {
    const stufe = Math.min(schaden, STUFEN - 1),
      lack = lackId();
    if (!this.blaetter.has(stufe)) this.hole(stufe);
    const n = this.geladen(stufe);
    if (n < 0) return false;
    if (n === this.stufe && richtung === this.richtung && lack === this.lack) return true;
    if (n === stufe && n !== this.stufe) this.raeumen(n);
    const blatt = this.blaetter.get(n)!,
      x = (richtung % SPALTEN) * WAGENFELD,
      y = Math.floor(richtung / SPALTEN) * WAGENFELD,
      t = this.ton;
    t.globalCompositeOperation = "copy";
    t.drawImage(blatt[2], x, y, WAGENFELD, WAGENFELD, 0, 0, WAGENFELD, WAGENFELD);
    t.globalCompositeOperation = "source-in";
    t.fillStyle = LACKE.find((l) => l.id === lack)!.farbe;
    t.fillRect(0, 0, WAGENFELD, WAGENFELD);
    for (let i = 0; i < 2; i++) {
      const g = this.bilder[i];
      g.globalCompositeOperation = "copy";
      g.drawImage(blatt[i], x, y, WAGENFELD, WAGENFELD, 0, 0, WAGENFELD, WAGENFELD);
      g.globalCompositeOperation = "multiply";
      g.drawImage(t.canvas, 0, 0);
      // Multiplying must not thicken the car's edge.
      g.globalCompositeOperation = "destination-in";
      g.drawImage(blatt[i], x, y, WAGENFELD, WAGENFELD, 0, 0, WAGENFELD, WAGENFELD);
    }
    this.stufe = n;
    this.richtung = richtung;
    this.lack = lack;
    this.stand = `${n}|${lack}|${richtung}`;
    return true;
  }
}
