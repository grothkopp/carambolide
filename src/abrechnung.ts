import { fmt, formatNumber, setText } from "./sprache";
import { OVER_PAR, PICKUP } from "./kombo";

// Each row counts up for DAUER, the next one starts PAUSE later, the total last.
const DAUER = 450,
  PAUSE = 180;
const tafel = document.querySelector<HTMLElement>("#abrechnung")!;
const satz = document.querySelector<HTMLElement>("#punkteweg")!;
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
let lauf = 0;
type Posten = { label: () => string; wert: number; zeichen: string; summe?: true };

// The result's points as a tally in comic lettering; the sentence beside it is what a screen reader hears.
export function abrechnen(strokes: number, combos: number, points: number, par: number) {
  const over = Math.max(0, strokes - par),
    cost = Math.min(combos, over * OVER_PAR);
  setText(satz, () =>
    fmt("Kombos {combos} · Abholung +{pickup}{cost}", "Combos {combos} · pickup +{pickup}{cost}", {
      combos: formatNumber(combos),
      pickup: formatNumber(PICKUP),
      cost: cost
        ? fmt(" · {over} über Richtzahl −{cost}", " · {over} over par −{cost}", {
            over,
            cost: formatNumber(cost),
          })
        : "",
    }),
  );
  const posten: Posten[] = [
    { label: () => fmt("Kombos", "Combos"), wert: combos, zeichen: "" },
    { label: () => fmt("Abholung", "Pickup"), wert: PICKUP, zeichen: "+" },
    ...(cost
      ? [{ label: () => fmt("{over} über Richtzahl", "{over} over par", { over }), wert: cost, zeichen: "−" }]
      : []),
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
