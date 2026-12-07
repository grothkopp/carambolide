import { fmt, formatNumber, setText, tr } from "./sprache";
import worlds from "./welten.json";
import { campaignStars, earnedStars, type ClubScores, type CourseId } from "./bestmarke";
import { caromBadges } from "./carambolage";
import { LACKE, lackId, lackOffen } from "./lackiererei";
import { autoradio } from "./autoradio";
import { lautstaerke, setzen, VORGABE } from "./lautstaerke";

// After the twentieth course: the tow truck hauls the wreck through every world while the credits roll, then a
// board sums up the campaign with a line to share. Skipping, Escape or the end of the roll go to the board.
export class Abspann {
  private readonly dialog = document.querySelector<HTMLDialogElement>("#abspann")!;
  private readonly tafel = this.dialog.querySelector<HTMLElement>(".abspann-tafel")!;
  private readonly rolle = this.dialog.querySelector<HTMLElement>(".abspann-rolle")!;
  private readonly ton = this.dialog.querySelector<HTMLButtonElement>(".abspann-ton")!;
  private zurueck = () => {};

  constructor() {
    const zurTafel = () => this.zurTafel();
    this.dialog.querySelector(".abspann-ueberspringen")!.addEventListener("click", zurTafel);
    // The board opens once "…or is it?" has stood a while, the last of the roll's animations.
    this.dialog.querySelector(".abspann-oder")!.addEventListener("animationend", zurTafel);
    this.ton.addEventListener("click", () => {
      const radio = autoradio();
      if (!radio.istAn && lautstaerke().musik < 0.1) setzen({ musik: VORGABE.musik });
      radio.schalten(!radio.istAn);
      this.tonZeigen();
    });
    this.dialog.addEventListener("cancel", (e) => {
      e.preventDefault();
      zurTafel();
    });
    this.tafel.querySelector(".tafel-kopieren")!.addEventListener("click", () => {
      void navigator.clipboard?.writeText(this.tafel.querySelector(".tafel-teilen")!.textContent ?? "");
    });
    this.tafel.querySelector(".tafel-zurueck")!.addEventListener("click", () => {
      this.dialog.close();
      this.zurueck();
    });
  }

  show(scores: ClubScores, zurueck: () => void) {
    this.zurueck = zurueck;
    this.tafel.hidden = true;
    this.rolle.hidden = false;
    this.dialog.querySelector<HTMLElement>(".abspann-ueberspringen")!.hidden = false;
    this.fuelleTafel(scores);
    autoradio().abspann();
    this.tonZeigen();
    this.dialog.showModal();
    this.dialog.querySelector<HTMLElement>(".abspann-ueberspringen")!.focus();
  }

  private tonZeigen() {
    const an = autoradio().istAn;
    this.ton.setAttribute("aria-pressed", String(an));
    setText(this.ton, an ? "Musik an" : "Musik aus");
  }

  private zurTafel() {
    if (!this.tafel.hidden) return;
    this.rolle.hidden = true;
    this.tafel.hidden = false;
    this.dialog.querySelector<HTMLElement>(".abspann-ueberspringen")!.hidden = true;
    this.tafel.querySelector<HTMLElement>(".tafel-zurueck")!.focus();
  }

  private fuelleTafel(scores: ClubScores) {
    const ids = worlds.flatMap((w) => w.bahnen.map((b) => b.id as CourseId));
    const best = ids.map((id) => scores.score(id));
    const flicks = best.reduce((sum, s) => sum + (Number.isFinite(s.best) ? s.best : 0), 0),
      points = best.reduce((sum, s) => sum + s.points, 0);
    const { earned, max } = campaignStars(scores);
    const lacke = LACKE.filter((l) => lackOffen(l, earned, caromBadges())).length,
      lack = LACKE.find((l) => l.id === lackId()) ?? LACKE[0];
    this.tafel.querySelector(".tafel-welten")!.replaceChildren(
      ...worlds.map((w) => {
        const zeile = document.createElement("li"),
          sterne = w.bahnen.reduce(
            (sum, b) => sum + earnedStars(scores.score(b.id as CourseId), b.id as CourseId),
            0,
          );
        zeile.className = "tafel-welt";
        setText(zeile, () => `${tr(w.name)} · ★ ${sterne} / ${w.bahnen.length * 3}`);
        return zeile;
      }),
    );
    setText(this.tafel.querySelector(".tafel-summen")!, () =>
      fmt(
        "{flicks} Schnipper · {points} Punkte · {lacke} von {alle} Lacken · gefahren in {lack}",
        "{flicks} flicks · {points} points · {lacke} of {alle} paints · driven in {lack}",
        { flicks, points: formatNumber(points), lacke, alle: LACKE.length, lack: fmt(lack.de, lack.en) },
      ),
    );
    setText(this.tafel.querySelector(".tafel-teilen")!, () =>
      fmt(
        "Carambolide: alle 20 Bahnen geschafft, ★ {earned} / {max}, {points} Punkte in {flicks} Schnippern.",
        "Carambolide: all 20 courses cleared, ★ {earned} / {max}, {points} points in {flicks} flicks.",
        { earned, max, points: formatNumber(points), flicks },
      ),
    );
  }
}
