import type { Anlauf, Punkt } from "./anfahrten";
import { zufall } from "./anfahrtsbild-gelaende";
import { korridor } from "./abrissplan";

type Weise = "kreist" | "huepft" | "flattert" | "rollt";
export type Art = {
  bild: string;
  weise: Weise;
  zahl: number;
  tempo: number;
  hoehe: number;
  weite: number;
  flucht: "" | "weg" | "auf" | "fort";
};

type Werte = [tempo: number, hoehe: number, weite: number, flucht?: Art["flucht"]];
const art = (bild: string, weise: Weise, zahl: number, werte: Werte): Art => ({
  bild,
  weise,
  zahl,
  tempo: werte[0],
  hoehe: werte[1],
  weite: werte[2],
  flucht: werte[3] ?? "",
});

// Each world gets something that circles, something that lives on the ground and something the wind moves.
export const ARTEN: Record<Anlauf["biom"], Art[]> = {
  wueste: [
    art("geier", "kreist", 2, [0.45, 46, 44]),
    art("echse", "huepft", 5, [34, 0, 16, "fort"]),
    art("ballen", "rollt", 2, [26, 2.5, 0]),
  ],
  dschungel: [
    art("ara", "kreist", 2, [0.75, 30, 64]),
    art("blaufalter", "flattert", 6, [1.7, 5, 11]),
    art("goldfalter", "flattert", 3, [2.1, 4, 8]),
  ],
  eis: [art("moewe", "kreist", 3, [0.55, 34, 52]), art("hase", "huepft", 4, [30, 4.5, 26, "weg"])],
  stadt: [
    art("fleder", "kreist", 3, [1.5, 20, 15]),
    art("taube", "huepft", 7, [16, 0, 9, "auf"]),
    art("zeitung", "rollt", 1, [20, 1.4, 0]),
  ],
};

function innen(p: Punkt, rand: Punkt[]) {
  let drin = false;
  for (let i = 0, j = rand.length - 1; i < rand.length; j = i++) {
    const a = rand[i],
      b = rand[j];
    if (a.y > p.y !== b.y > p.y && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) drin = !drin;
  }
  return drin;
}

export function tierplaetze(bahn: Anlauf, zahl: number, abstand: number, saat: string): Punkt[] {
  const rand = korridor(bahn),
    z = zufall(saat + bahn.punkte.length + bahn.breite),
    plaetze: Punkt[] = [];
  for (let versuch = 0; plaetze.length < zahl && versuch < zahl * 12; versuch++) {
    const i = Math.min(
        bahn.punkte.length - 2,
        Math.floor((plaetze.length * (bahn.punkte.length - 1)) / zahl),
      ),
      a = bahn.punkte[i],
      b = bahn.punkte[i + 1],
      t = plaetze.length ? 0.15 + 0.7 * z() : 0.08 + 0.2 * z(),
      laenge = Math.hypot(b.x - a.x, b.y - a.y),
      quer = (z() < 0.5 ? -1 : 1) * (bahn.breite / 2 + abstand * (0.6 + z()));
    const p = {
      x: a.x + (b.x - a.x) * t - ((b.y - a.y) / laenge) * quer,
      y: a.y + (b.y - a.y) * t + ((b.x - a.x) / laenge) * quer,
    };
    if (!innen(p, rand) && (p.x < -14 || p.y < -14 || p.y > 254)) plaetze.push(p);
  }
  return plaetze;
}
