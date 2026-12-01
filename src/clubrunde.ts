import courses from "./bahnen.json";
import { earnedStars, type CourseId } from "./bestmarke";

const loop: CourseId[] = ["hof", "prallhof", "verladeplatz"];

export class Clubrunde {
  private readonly results = new Map<CourseId, { strokes: number; stars: number }>();
  private index = -1;
  private readonly card = document.querySelector<HTMLElement>("#clubkarte-ergebnis")!;
  private readonly progress = document.querySelector<HTMLElement>("#clubrunde-stand")!;

  start(active: boolean) {
    this.results.clear();
    this.index = active ? 0 : -1;
    this.showProgress();
  }

  advance() {
    if (this.index < 0) return;
    if (this.index === loop.length - 1) this.start(true);
    else {
      this.index++;
      this.showProgress();
    }
    return loop[this.index];
  }

  private showProgress() {
    this.progress.hidden = this.index < 0;
    this.progress.textContent = this.index < 0 ? "" : `Clubrunde · ${this.index + 1}/${loop.length}`;
  }

  record(id: CourseId, strokes: number, target: boolean) {
    this.card.hidden = true;
    if (id !== loop[this.index]) return false;
    this.results.set(id, { strokes, stars: earnedStars({ best: strokes, target }, courses[id].par) });
    if (this.results.size < loop.length) return false;
    let total = 0,
      stars = 0;
    const rows = this.card.querySelector("tbody")!;
    rows.replaceChildren();
    for (const [course, score] of this.results) {
      const row = rows.insertRow();
      const title = document.createElement("th");
      title.scope = "row";
      title.textContent = courses[course].name;
      row.append(title);
      row.insertCell().textContent = String(score.strokes);
      row.insertCell().textContent = score.stars + " / 3";
      total += score.strokes;
      stars += score.stars;
    }
    this.card.querySelector("strong")!.textContent =
      `${total} Schnipper · ${stars} / ${loop.length * 3} Sterne`;
    this.card.hidden = false;
    return true;
  }
}
