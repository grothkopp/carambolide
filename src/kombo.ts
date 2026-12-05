// A flick is one combo, skate-game style: each trick scores, each kind of trick raises the multiplier,
// and the combo counts once the car stands still. A mishap before that loses it.
export type Trick =
  | "bande"
  | "schrott"
  | "ramm"
  | "sprung"
  | "mechanik"
  | "x"
  | "kaputt"
  | "abkuerzung"
  | "steilkurve"
  | "rolle"
  | "looping";
type Language = "de" | "en";

// A course's points: parking earns PICKUP, each flick under par UNDER_PAR, and each flick over par costs OVER_PAR
// of the combo points only. Stars are thresholds on them: PICKUP for the first, the course's own two for the others.
export const PICKUP = 500,
  UNDER_PAR = 500,
  OVER_PAR = 150;
export const courseScore = (combos: number, strokes: number, par: number) =>
  PICKUP +
  UNDER_PAR * Math.max(0, par - strokes) +
  Math.max(0, combos - OVER_PAR * Math.max(0, strokes - par));
export const starsFor = (points: number, [silver, gold]: readonly number[]) =>
  Number(points >= PICKUP) + Number(points >= silver) + Number(points >= gold);

const BASE: Record<Trick, number> = {
  bande: 50,
  schrott: 100,
  ramm: 75,
  sprung: 150,
  mechanik: 200,
  x: 250,
  kaputt: 500,
  abkuerzung: 300,
  steilkurve: 200,
  rolle: 250,
  looping: 300,
};
const NAME: Record<Trick, [de: string, en: string]> = {
  bande: ["Bande", "Bank"],
  schrott: ["Schrott", "Crunch"],
  ramm: ["Rumms", "Wham"],
  sprung: ["Sprung", "Air"],
  mechanik: ["Kettenreaktion", "Chain Reaction"],
  x: ["X-Treffer", "Bonus X"],
  kaputt: ["KAPUTT!", "KAPUTT!"],
  abkuerzung: ["Abkürzung", "Shortcut"],
  steilkurve: ["Steilkurve", "Banked Turn"],
  rolle: ["Seitwärtsrolle", "Barrel Roll"],
  looping: ["Looping", "Loop"],
};

function label(trick: Trick, n: number, language: Language) {
  const name = NAME[trick][language === "de" ? 0 : 1];
  if (trick === "bande" && n === 2) return language === "de" ? "Doppelbande" : "Double Bank";
  if (trick === "bande" && n > 5) return "Carambolide ×" + n;
  if (trick === "bande" && n > 2) return (language === "de" ? "Carambolage ×" : "Carom ×") + n;
  return n > 1 ? `${n}× ${name}` : name;
}

export class Kombo {
  private readonly counts = new Map<Trick, number>();
  base = 0;
  total = 0;

  get multiplier() {
    return this.counts.size;
  }

  get points() {
    return this.base * this.multiplier;
  }

  // Each repeat of a trick in the same flick is worth half the one before, in steps of 5.
  trick(kind: Trick) {
    const n = this.counts.get(kind) ?? 0;
    this.counts.set(kind, n + 1);
    this.base += Math.max(5, Math.round(BASE[kind] / 2 ** n / 5) * 5);
  }

  land() {
    const points = this.points;
    this.total += points;
    this.clear();
    return points;
  }

  bail() {
    this.clear();
  }

  course() {
    this.clear();
    this.total = 0;
  }

  private clear() {
    this.counts.clear();
    this.base = 0;
  }

  line(language: Language) {
    return [...this.counts].map(([kind, n]) => label(kind, n, language)).join(" + ");
  }
}
