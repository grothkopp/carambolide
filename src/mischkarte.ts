import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";
import { fieldHeight } from "./bildraum";
import type { Course } from "./hofplan";
import { textur, type GL } from "./livegl";
import type { Quelle } from "./livelicht";
import { stadtdaten } from "./liveszene";

// The mixed study (`?grafik=misch`): the scene is rendered ahead by Blender, as in the rendered study, but not lit.
// `werkstatt/nachtrender/szene.py` with SCHICHTEN=1 writes its layers instead: colour, surface direction, what
// shines by itself, and one picture holding roughness, height and how open a place lies to the sky, at 3 px per
// unit, plus the ground plan's heights from straight above. The game lights them live (`livelicht.ts`). Backlot
// only, one set per screen format as for the rendered study.
const dateien = import.meta.glob<string>("./assets/studie/*-misch-*.webp", {
    eager: true,
    import: "default",
  }),
  ARTEN = ["farbe", "richtung", "leuchten", "stoff", "grundriss"],
  name = (pfad: string) => "misch-" + pfad.replace(/^.*\/|-misch|\.webp$/g, "");

// Loads every layer; `fertig` runs when they are there.
export function mischladen(scene: Phaser.Scene, fertig: () => void) {
  for (const [pfad, url] of Object.entries(dateien)) scene.load.image(name(pfad), url);
  scene.load.once("complete", fertig);
  scene.load.start();
}

type Kurs = { id: string; bahn: Anlauf; course: Course };

export function mischkarte(gl: GL, scene: Phaser.Scene, { id, bahn, course }: Kurs): Quelle | undefined {
  const height = fieldHeight(scene),
    satz = `misch-${id}-${height > 200 ? "hoch" : "quer"}-`,
    daten = stadtdaten(id, bahn, course, height);
  if (!daten || !ARTEN.every((art) => scene.textures.exists(satz + art))) return;
  // Straight from the decoded pictures: a canvas in between would cost a copy of every layer.
  const [farbe, richtung, leuchten, stoff, grundriss] = ARTEN.map((art) =>
      textur(gl, scene.textures.get(satz + art).getSourceImage() as HTMLImageElement),
    ),
    r = daten.rect,
    feld = [r.x, r.y, r.w, r.h];
  return {
    lampen: daten.lampen.map((l) => [l.x, l.y, 4.25]),
    karte: feld,
    grundriss,
    schichten: () => ({ tex: [farbe, richtung, leuchten, stoff], feld }),
  };
}
