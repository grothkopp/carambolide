import courses from "./bahnen.json";
import { BADGE_AT, caromBadges, caromBest, caromRoundBest } from "./carambolage";
import { fmt, setText } from "./sprache";

type CourseId = keyof typeof courses;
const mark = (chain: number) => (chain >= BADGE_AT ? "◆" : "◇");

// The result names the longest chain of this round, from a double bank up.
export function showCaromResult() {
  const row = document.querySelector<HTMLElement>("#carambolage-ergebnis")!,
    chain = caromRoundBest();
  row.hidden = chain < 2;
  row.classList.toggle("offen", chain < BADGE_AT);
  row.querySelector("b")!.textContent = mark(chain);
  setText(row.querySelector("span")!, () => fmt("Carambolage ×{chain}", "Carom ×{chain}", { chain }));
}

export function showCaromRecord(panel: HTMLElement, id: CourseId) {
  const best = caromBest(id);
  panel.querySelector(".carambolage-rekord")!.textContent =
    best < 2
      ? fmt("◇ Carambolage: {n} Banden in einem Schnipper", "◇ Carom: {n} banks in one flick", {
          n: BADGE_AT,
        })
      : fmt("{mark} Beste Carambolage ×{best}", "{mark} Best carom ×{best}", { mark: mark(best), best });
}

export function showCaromTotal(el: HTMLElement) {
  const earned = caromBadges(),
    max = Object.keys(courses).length;
  el.textContent = `◆ ${earned} / ${max}`;
  el.setAttribute(
    "aria-label",
    fmt("{earned} von {max} Carambolagen", "{earned} of {max} caroms", { earned, max }),
  );
}
