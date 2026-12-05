import { fmt, setText, tr } from "./sprache";
import worlds from "./welten.json";
import courses from "./bahnen.json";
import { earnedStars, type ClubScores, type CourseId } from "./bestmarke";
import wuesteQuer from "./assets/weltwechsel-wueste-dschungel-quer.webp";
import wuesteHoch from "./assets/weltwechsel-wueste-dschungel-hoch.webp";
import dschungelQuer from "./assets/weltwechsel-dschungel-eis-quer.webp";
import dschungelHoch from "./assets/weltwechsel-dschungel-eis-hoch.webp";
import eisQuer from "./assets/weltwechsel-eis-stadt-quer.webp";
import eisHoch from "./assets/weltwechsel-eis-stadt-hoch.webp";

// One picture per border: the tow truck hauls the wreck out of the world just cleared into the next.
const borders = [
  { quer: wuesteQuer, hoch: wuesteHoch, de: "Willkommen im Dschungel", en: "Welcome to the Jungle" },
  { quer: dschungelQuer, hoch: dschungelHoch, de: "Willkommen am Packeis", en: "Welcome to the Pack Ice" },
  { quer: eisQuer, hoch: eisHoch, de: "Willkommen in der Stadt", en: "Welcome to the City" },
];
// Scrap confetti: bolts, hubcaps and the letters of KAPUTT, thrown out from the headline.
const SCRAP = "bolzen radkappe bolzen K A P U T T radkappe bolzen radkappe".split(" ");

export const worldOf = (id: CourseId) => worlds.findIndex((w) => w.bahnen.some((b) => b.id === id));

export class Weltwechsel {
  private readonly dialog = document.querySelector<HTMLDialogElement>("#weltwechsel")!;
  private readonly scrap = this.dialog.querySelector<HTMLElement>(".schrottregen")!;
  private done = () => {};

  constructor() {
    const go = () => this.dialog.close();
    this.dialog.querySelector("button")!.addEventListener("click", go);
    this.dialog.addEventListener("close", () => this.done());
    for (const [i, kind] of SCRAP.entries()) {
      const piece = this.scrap.appendChild(document.createElement("i"));
      const angle = (i / SCRAP.length) * 2 * Math.PI + 0.4;
      piece.className = kind.length > 1 ? kind : "buchstabe";
      piece.textContent = kind.length > 1 ? "" : kind;
      piece.style.setProperty("--dx", (Math.cos(angle) * (38 + (i % 3) * 9)).toFixed(1) + "vmin");
      piece.style.setProperty("--dy", (Math.sin(angle) * (24 + (i % 4) * 6)).toFixed(1) + "vmin");
      piece.style.setProperty("--dreh", ((i % 2 ? 1 : -1) * (160 + i * 35)).toString() + "deg");
    }
  }

  // Shows the picture of the border between world `from` and the next one, then runs `then` once it closes.
  show(from: number, scores: ClubScores, next: CourseId, then: () => void) {
    const border = borders[from]!,
      world = worlds[from]!;
    this.done = () => {
      this.done = () => {};
      then();
    };
    this.dialog.querySelector<HTMLSourceElement>("source")!.srcset = border.hoch;
    this.dialog.querySelector("img")!.src = border.quer;
    const earned = world.bahnen.reduce(
      (sum, b) => sum + earnedStars(scores.score(b.id as CourseId), courses[b.id as CourseId].par),
      0,
    );
    setText(this.dialog.querySelector("h2")!, () =>
      fmt("{world} geschafft!", "{world} cleared!", { world: tr(world.name) }),
    );
    setText(this.dialog.querySelector(".willkommen")!, () => fmt(border.de, border.en));
    setText(this.dialog.querySelector(".weltsterne")!, () =>
      fmt("★ {earned} / {max} Sterne in dieser Welt", "★ {earned} / {max} stars in this world", {
        earned,
        max: world.bahnen.length * 3,
      }),
    );
    setText(this.dialog.querySelector("button")!, () =>
      fmt("Weiter · {name}", "Continue · {name}", { name: tr(courses[next].name) }),
    );
    this.dialog.showModal();
    this.dialog.querySelector("button")!.focus();
  }
}
