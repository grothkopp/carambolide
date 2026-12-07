import type Phaser from "phaser";

// The rendered study's night over the sprites the game paints in code (roadside animals, the row of breakable
// things, parts fallen off the car, its smoke): darkened and cooled in place while a rendered street shows, and
// put back when none does. The Canvas renderer has no tint, so the colour has to be in the texture. A painted sheet
// with a rendered stand-in (`nachtreihe-stadt`, the city's e-scooters from `werkstatt/nachtrender/figuren.py`, which
// looked flat beside the rendered props, Stefan, 6 December 2026) takes that instead, in its layout, and so do the
// city's pigeons, bats and newspaper (`nachtkleintiere`), which looked flat on the painted map. By day nothing
// is darkened; only the day's stand-ins come in, each named for its light (`tagreihe-eis`, the ice world's snowmen,
// `nachmittagreihe-wueste` and `dschungelreihe-dschungel`, the desert's cacti and the jungle's palms,
// `tagkleintiere`, the ice world's hare and gull, and `nachmittagkleintiere`, the desert's lizard, vulture and
// tumbleweed), and smoke brings its own day picture; fallen parts are rendered pictures in every light (`blechteile.ts`),
// so their painted sheet is darkened only where one fell before the picture showed.
// A stand-in that holds only some of a sheet's frames: a strip of squares, these frames in this order.
const FELDER: Record<string, string[]> = {
  tagkleintiere: ["hase0", "hase1", "moewe0", "moewe1"],
  nachmittagkleintiere: ["echse0", "echse1", "geier0", "geier1", "ballen0"],
  nachtkleintiere: ["taube0", "taube1", "taubenflug0", "taubenflug1", "fleder0", "fleder1", "zeitung0"],
};
const TON = "rgba(7, 11, 26, 0.6)",
  GEMALT = /^(kleintiere|kaputtreihe-|blechteile-|qualm)/,
  echt = new Map<string, { von: HTMLCanvasElement; kopie: HTMLCanvasElement }>(),
  offen: string[] = [];
// The light of the picture that shows: its stand-ins are named for it.
let licht = "nacht";

function flaeche(scene: Phaser.Scene, key: string) {
  const bild = scene.textures.exists(key) && scene.textures.get(key).getSourceImage();
  return bild instanceof HTMLCanvasElement ? bild : undefined;
}

function abdunkeln(scene: Phaser.Scene, key: string) {
  const canvas = flaeche(scene, key);
  // A texture made anew under the same key is another canvas, and still light.
  if (!canvas || echt.get(key)?.von === canvas) return;
  const statt = licht + key.replace("kaputt", "");
  if (licht !== "nacht" && !scene.textures.exists(statt)) return;
  const kopie = document.createElement("canvas");
  kopie.width = canvas.width;
  kopie.height = canvas.height;
  kopie.getContext("2d")!.drawImage(canvas, 0, 0);
  echt.set(key, { von: canvas, kopie });
  const g = canvas.getContext("2d")!;
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (scene.textures.exists(statt)) {
    const bild = scene.textures.get(statt).getSourceImage() as HTMLImageElement,
      blatt = scene.textures.get(key),
      seite = bild.height;
    g.globalCompositeOperation = "copy";
    if (!FELDER[statt]) g.drawImage(bild, 0, 0, canvas.width, canvas.height);
    for (const [i, name] of (FELDER[statt] ?? []).entries()) {
      if (!blatt.has(name)) continue;
      const f = blatt.get(name);
      g.save();
      g.beginPath();
      g.rect(f.cutX, f.cutY, f.cutWidth, f.cutHeight);
      g.clip();
      g.drawImage(bild, i * seite, 0, seite, seite, f.cutX, f.cutY, f.cutWidth, f.cutHeight);
      g.restore();
    }
  } else {
    g.globalCompositeOperation = "source-atop";
    g.fillStyle = TON;
    g.fillRect(0, 0, canvas.width, canvas.height);
  }
  g.restore();
}

// A texture is painted after it is made: one made while the night is on waits here for the next frame.
export function nachtton(scene: Phaser.Scene) {
  const merke = (key: string) => GEMALT.test(key) && offen.push(key);
  scene.textures.on("addtexture", merke);
  scene.events.once("shutdown", () => scene.textures.off("addtexture", merke));
  return {
    // `bild`: the light of the picture; by day nothing darkens.
    an(bild = "nacht") {
      if (bild !== licht) this.aus();
      licht = bild;
      for (const key of scene.textures.getTextureKeys()) if (GEMALT.test(key)) abdunkeln(scene, key);
    },
    aus() {
      for (const [key, { von, kopie }] of echt) {
        const g = flaeche(scene, key) === von && von.getContext("2d");
        if (!g) continue;
        g.save();
        g.setTransform(1, 0, 0, 1, 0, 0);
        g.globalCompositeOperation = "copy";
        g.drawImage(kopie, 0, 0);
        g.restore();
      }
      echt.clear();
      offen.length = 0;
    },
    neue() {
      while (offen.length) abdunkeln(scene, offen.pop()!);
    },
  };
}
