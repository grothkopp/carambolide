import { fmt, formatNumber, setText } from "./sprache";
import { OVER_PAR, PICKUP, UNDER_PAR } from "./kombo";

// Each row counts up for DAUER, the next one starts PAUSE later, the total last.
const DAUER = 450,
  PAUSE = 180;
const tafel = document.querySelector<HTMLElement>("#abrechnung")!;
const satz = document.querySelector<HTMLElement>("#punkteweg")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let lauf = 0;
type Posten = { label: () => string; satz?: () => string; wert: number; zeichen: string; summe?: true };

// Combos, pickup, the bonus for flicks under par and the cost of flicks over par, as far as they apply.
function postenFuer(strokes: number, combos: number, par: number): Posten[] {
  const over = Math.max(0, strokes - par),
    under = Math.max(0, par - strokes),
    cost = Math.min(combos, over * OVER_PAR);
  return [
    { label: () => fmt("Kombos", "Combos"), wert: combos, zeichen: "" },
    {
      label: () => fmt("Abholung", "Pickup"),
      satz: () => fmt("Abholung", "pickup"),
      wert: PICKUP,
      zeichen: "+",
    },
    ...(under
      ? [
          {
            label: () => fmt("{n} unter Richtzahl", "{n} under par", { n: under }),
            wert: under * UNDER_PAR,
            zeichen: "+",
          },
        ]
      : []),
    ...(cost
      ? [{ label: () => fmt("{n} über Richtzahl", "{n} over par", { n: over }), wert: cost, zeichen: "−" }]
      : []),
  ];
}

// Each row counts up in turn, eased; reduced motion shows them all at once.
function zaehlen(posten: Posten[], zeilen: HTMLElement[]) {
  const id = ++lauf,
    start = performance.now();
  const schritt = (jetzt: number) => {
    if (id !== lauf) return;
    let offen = false;
    for (const [i, p] of posten.entries()) {
      const t = reduced.matches ? 1 : (jetzt - start - i * (DAUER + PAUSE)) / DAUER,
        k = Math.min(1, Math.max(0, t));
      zeilen[i].classList.toggle("da", t >= 0);
      zeilen[i].lastElementChild!.textContent =
        p.zeichen + formatNumber(Math.round(p.wert * (1 - (1 - k) ** 3)));
      offen ||= k < 1;
    }
    if (offen) requestAnimationFrame(schritt);
  };
  schritt(start);
}

// The result's points as a tally in comic lettering; the sentence beside it is what a screen reader hears.
export function abrechnen(strokes: number, combos: number, points: number, par: number) {
  const teile = postenFuer(strokes, combos, par);
  setText(satz, () =>
    teile.map((p) => `${(p.satz ?? p.label)()} ${p.zeichen}${formatNumber(p.wert)}`).join(" · "),
  );
  const posten: Posten[] = [
    ...teile,
    { label: () => fmt("Punkte", "Points"), wert: points, zeichen: "", summe: true },
  ];
  const zeilen = posten.map((p) => {
    const zeile = document.createElement("div"),
      name = document.createElement("span");
    zeile.className = p.summe ? "posten summe" : "posten";
    setText(name, p.label);
    zeile.append(name, document.createElement("b"));
    return zeile;
  });
  tafel.replaceChildren(...zeilen);
  zaehlen(posten, zeilen);
}
