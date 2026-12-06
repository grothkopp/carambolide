import { Kombo, type Trick } from "./kombo";
import { fmt, formatNumber as number } from "./sprache";

const root = document.querySelector<HTMLElement>("#kombo")!;
const language = () => (document.documentElement.lang === "de" ? "de" : "en");
const reduced = matchMedia("(prefers-reduced-motion: reduce)");

// The combo as a large overlay at the top centre, and the course's points beneath the instruments.
export class KomboAnzeige extends Kombo {
  private readonly tricks = root.querySelector(".tricks")!;
  private readonly value = root.querySelector(".wert")!;
  private readonly sum = document.querySelector("#bahnpunkte")!;

  override trick(kind: Trick) {
    super.trick(kind);
    this.show("laeuft", `${number(this.base)} × ${this.multiplier}`);
  }

  override land() {
    if (!this.base) return 0;
    this.show("gelandet", "");
    // The yard's sound rings it up, one note per trick.
    root.dispatchEvent(new CustomEvent("kasse", { detail: this.multiplier }));
    const points = super.land();
    this.value.textContent = "+" + number(points);
    this.sum.textContent = number(this.total);
    return points;
  }

  override bail() {
    if (this.base) this.show("gestuerzt", fmt("Abflug!", "Bail!"));
    super.bail();
  }

  override course() {
    super.course();
    root.dataset.stand = "";
    this.sum.textContent = "0";
  }

  private show(state: string, value: string) {
    root.dataset.stand = state;
    this.tricks.textContent = this.line(language());
    this.value.textContent = value;
    if (!reduced.matches)
      this.value.animate([{ scale: 1.35 }, { scale: 1 }], { duration: 280, easing: "ease-out" });
  }
}
