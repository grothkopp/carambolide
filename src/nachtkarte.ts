import type Phaser from "phaser";

// The rendered pictures of the courses (`werkstatt/nachtrender`), one per course and screen format (`quer`, and
// `hoch` for an upright phone, whose field is 240 units high instead of 180). Each is cut into tiles of at most
// 2048 px, a few px larger than their step so no seam shows; its notes say where it lies, how it is cut, which
// pieces of it can cover a sprite (`vorn`) and where its lights stand.
const dateien = import.meta.glob<string>("./assets/studie/*-nacht-*-*.webp", {
    eager: true,
    import: "default",
  }),
  notizen = import.meta.glob<Notiz>("./assets/studie/*-nacht-*.json", { eager: true, import: "default" });

export type Notiz = {
  // The light it is rendered in: the city's night, the ice world's clear winter day, the desert's afternoon or the
  // jungle's noon.
  licht?: "nacht" | "tag" | "nachmittag" | "dschungel";
  // The skatepark's elements stand in the picture, the loop's near half among its cut-out pieces.
  skatepark?: boolean;
  // `dichte`: its px per unit where that is not DICHTE (a painted map, `werkstatt/nachtrender/malen.py`, has 3).
  karte: {
    x: number;
    y: number;
    dichte?: number;
    schritt: [number, number];
    spalten: number;
    zeilen: number;
  };
  vorn: { sx: number; sy: number; w: number; h: number; x: number; y: number; fuss: number }[];
  lichter: number[][];
  // By day: the windsocks' poles (x, y, model size), whose cloth the game moves (`windsack.ts`), and what a
  // building over a river covers on screen (x0, y0, x1, y1), where drifting ice hides (`treibeis.ts`).
  wind?: number[][];
  dach?: number[][];
  // In the desert: where a gust may blow streamers of sand east, the west end of each strip of open sand
  // (`werkstatt/nachtrender/leben.py sand`, `sandwind.ts`).
  sand?: number[][];
  // By night, what lives on a painted map (`werkstatt/nachtrender/leben.py`, `stadtleben.ts`): each lit window's
  // top-left corner, whose dark picture lies in a grid of `spalten` patches of `feld` px (`-leben.webp`), and one
  // lamp that flickers: where the map's picture without it lies (`-lampe.webp`) and which of `lichter` it is.
  leben?: {
    feld: [number, number];
    spalten: number;
    fenster: number[][];
    lampe?: { x: number; y: number; licht: number };
  };
};

// px per unit of the pictures that name no density of their own.
export const DICHTE = 4;

// The rendered picture is the game's picture wherever a course has one (Stefan, 6 December 2026); `?grafik=comic`
// keeps the painted one everywhere. So does a browser without WebGL: the sprites that stand on a rendered picture
// are drawn from the comic layer's models, and without that layer a course's props would be there but unseen.
let webgl: boolean | undefined;
export const gerendert = () =>
  new URLSearchParams(location.search).get("grafik") !== "comic" &&
  (webgl ??= !!document.createElement("canvas").getContext("webgl"));

export const kartenId = (kurs: string, height: number) => kurs + (height > 200 ? "-hoch" : "-quer");
const pfad = (id: string) => "./assets/studie/" + id.replace("-", "-nacht-");
export const notiz = (id: string): Notiz | undefined => notizen[pfad(id) + ".json"];
export const licht = (id: string) => notiz(id)?.licht ?? "nacht";

// The texture keys and files of a picture: its tiles, then its cut-out pieces, then what lives on it.
function bilder(id: string) {
  const { karte, leben } = notiz(id)!,
    { spalten, zeilen } = karte;
  return [
    ...Array.from({ length: spalten * zeilen }, (_, i) => String(i)),
    "vorn",
    ...(leben ? ["leben"] : []),
    ...(leben?.lampe ? ["lampe"] : []),
  ].map((teil) => ({
    key: `nachtrender-${id}-${teil}`,
    url: dateien[`${pfad(id)}-${teil}.webp`],
  }));
}

export const geladen = (textures: Phaser.Textures.TextureManager, id: string) =>
  !!notiz(id) && bilder(id).every((b) => textures.exists(b.key));

// Queues a picture's files that are not there yet; false where nothing was queued.
export function ladeKarte(load: Phaser.Loader.LoaderPlugin, id: string) {
  if (!notiz(id)) return false;
  const fehlt = bilder(id).filter((b) => !load.textureManager.exists(b.key));
  for (const b of fehlt) load.image(b.key, b.url);
  return fehlt.length > 0;
}

// Every picture of one format.
export const kartenIn = (format: "quer" | "hoch") =>
  Object.keys(notizen)
    .map((p) => p.replace(/^.*\/|\.json$/g, "").replace("-nacht-", "-"))
    .filter((id) => id.endsWith("-" + format));
