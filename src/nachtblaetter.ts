// The sheets the rendered study's sprites come from (`werkstatt/nachtrender/figuren.py`), set by set, and every
// model's frames on them.
import plan from "./assets/studie/teile.json";
import dunkel from "./assets/studie/teile-dunkel.webp";
import hell from "./assets/studie/teile-hell.webp";
import stadtplan from "./assets/studie/stadt.json";
import stadtDunkel from "./assets/studie/stadt-dunkel.webp";
import stadtHell from "./assets/studie/stadt-hell.webp";
import teileTag from "./assets/studie/teile-tag.webp";
import eisplan from "./assets/studie/eis.json";
import eisTag from "./assets/studie/eis-tag.webp";
import windplan from "./assets/studie/wind.json";
import windTag from "./assets/studie/wind-tag.webp";
import blechplan from "./assets/studie/blech.json";
import blechTag from "./assets/studie/blech-tag.webp";
import teileNachmittag from "./assets/studie/teile-nachmittag.webp";
import windNachmittag from "./assets/studie/wind-nachmittag.webp";
import blechNachmittag from "./assets/studie/blech-nachmittag.webp";
import blechNacht from "./assets/studie/blech-nacht.webp";
import wuestenplan from "./assets/studie/wueste.json";
import wuesteNachmittag from "./assets/studie/wueste-nachmittag.webp";
import teileDschungel from "./assets/studie/teile-dschungel.webp";
import blechDschungel from "./assets/studie/blech-dschungel.webp";
import dschungelplan from "./assets/studie/dschungel.json";
import dschungelBild from "./assets/studie/dschungel-dschungel.webp";

// `bogen`: its frames span this arc of headings (start, width) instead of the full turn; `kipp`: they span this
// much pitch about the model's hinge instead of headings. `ab`: where its ground point lies from the model's origin.
export type Teil = {
  x: number;
  y: number;
  feld: number;
  zahl: number;
  spalten: number;
  mass: number;
  fuss: number;
  bogen?: number[];
  kipp?: number[];
  ab?: number[];
};
// px per world unit of every sheet (`figuren.py`).
export const DICHTE = plan.dichte;
// A part's frames lie on one of the sets: the props (`teile`), the city's vehicles (`stadt`), the ice yards'
// mechanisms (`eis`), the desert yards' (`wueste`), the jungle yards' (`dschungel`: ferry, log and bridge), the
// windsocks' cloth (`wind`) or what the car loses and the tow gate (`blech`, which `blechteile.ts` and `bergetor.ts`
// place themselves). By night a set has a dark and a lit sheet, by day one under that day's sun (`tag`,
// `nachmittag`, `dschungel`), each where it has them at all: the city's vehicles
// never leave the night, the ice world's never its day. Gate and fallen parts are single sprites, which nothing mixes
// by the lamps: their set has one sheet for the night too (`nacht`), halfway between a dark and a lit one.
type Tagblatt = { key: string; url: string };
export type Blatt = {
  teile: Record<string, Teil>;
  keys: readonly string[];
  dunkel?: string;
  hell?: string;
  nacht?: Tagblatt;
  tag?: Tagblatt;
  nachmittag?: Tagblatt;
  dschungel?: Tagblatt;
};

export const SAETZE: Blatt[] = [
  {
    teile: plan.teile,
    keys: ["nachtteile-dunkel", "nachtteile-hell"],
    dunkel,
    hell,
    tag: { key: "nachtteile-tag", url: teileTag },
    nachmittag: { key: "nachtteile-nachmittag", url: teileNachmittag },
    dschungel: { key: "nachtteile-dschungel", url: teileDschungel },
  },
  {
    teile: stadtplan.teile,
    keys: ["nachtstadt-dunkel", "nachtstadt-hell"],
    dunkel: stadtDunkel,
    hell: stadtHell,
  },
  { teile: eisplan.teile, keys: [], tag: { key: "nachteis-tag", url: eisTag } },
  {
    teile: windplan.teile,
    keys: [],
    tag: { key: "nachtwind-tag", url: windTag },
    nachmittag: { key: "nachtwind-nachmittag", url: windNachmittag },
  },
  {
    teile: blechplan.teile,
    keys: [],
    // `nachtblech-nacht` is the parts' own texture in the paint Night shift (`blechtag.ts`).
    nacht: { key: "nachtblech-halb", url: blechNacht },
    tag: { key: "nachtblech-tag", url: blechTag },
    nachmittag: { key: "nachtblech-nachmittag", url: blechNachmittag },
    dschungel: { key: "nachtblech-dschungel", url: blechDschungel },
  },
  {
    teile: wuestenplan.teile,
    keys: [],
    nachmittag: { key: "nachtwueste-nachmittag", url: wuesteNachmittag },
  },
  {
    teile: dschungelplan.teile,
    keys: [],
    dschungel: { key: "nachtdschungel-dschungel", url: dschungelBild },
  },
];
export const TEILE: Record<string, Teil & { blatt: Blatt }> = {},
  // Every model's frame names by heading, `<model>:<heading>`.
  NAMEN: Record<string, string[]> = {};
for (const blatt of SAETZE)
  for (const [name, t] of Object.entries(blatt.teile)) {
    TEILE[name] = { ...t, blatt };
    NAMEN[name] = Array.from({ length: t.zahl }, (_, k) => `${name}:${k}`);
  }
