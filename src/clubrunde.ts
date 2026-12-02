import { fmt, setText } from "./sprache";
import courses from "./bahnen.json";
import { earnedStars, type CourseId } from "./bestmarke";

const loop: CourseId[] = ["hof", "prallhof", "verladeplatz"];
const storageKey = "carambolide:clubrunde";

export class Clubrunde {
  private readonly results = new Map<CourseId, { strokes: number; stars: number }>();
  private index = -1;
  private readonly card = document.querySelector<HTMLElement>("#clubkarte-ergebnis")!;
  private readonly progress = document.querySelector<HTMLElement>("#clubrunde-stand")!;

  constructor() {
    const body = this.card.querySelector("tbody")!;
    body.replaceChildren();
    for (const id of loop) {
      const row = body.insertRow();
      const title = document.createElement("th");
      title.scope = "row";
      setText(title, courses[id].name);
      row.append(title);
      row.insertCell();
      row.insertCell();
    }
    this.restore();
  }

  private save() {
    try {
      if (this.index < 0) sessionStorage.removeItem(storageKey);
      else
        sessionStorage.setItem(
          storageKey,
          JSON.stringify({ index: this.index, results: Array.from(this.results.entries()) }),
        );
    } catch {
      // Keep the running club round in memory when storage is unavailable.
    }
  }

  private restore() {
    const current = new URLSearchParams(location.search).get("bahn");
    if (!current) return;
    try {
      const raw = sessionStorage.getItem(storageKey);
      if (!raw) return;
      const saved = JSON.parse(raw) as {
        index?: number;
        results?: [CourseId, { strokes: number; stars: number }][];
      };
      if (typeof saved.index !== "number" || loop[saved.index] !== current) return;
      this.index = saved.index;
      if (Array.isArray(saved.results)) {
        for (const [id, entry] of saved.results) this.results.set(id, entry);
      }
      this.showProgress();
    } catch {
      // Start fresh on malformed state.
    }
  }

  start(active: boolean) {
    this.results.clear();
    this.index = active ? 0 : -1;
    this.showProgress();
    this.save();
  }

  advance() {
    if (this.index < 0) return;
    if (this.index === loop.length - 1) this.start(true);
    else {
      this.index++;
      this.showProgress();
      this.save();
    }
    return loop[this.index];
  }

  private showProgress() {
    this.progress.hidden = this.index < 0;
    setText(
      this.progress,
      this.index < 0
        ? ""
        : () =>
            fmt("Clubrunde · {hole}/{total}", "Club round · {hole}/{total}", {
              hole: this.index + 1,
              total: loop.length,
            }),
    );
  }

  record(id: CourseId, strokes: number, target: boolean) {
    this.card.hidden = true;
    if (id !== loop[this.index]) return false;
    this.results.set(id, { strokes, stars: earnedStars({ best: strokes, target }, courses[id].par) });
    this.save();
    if (this.results.size < loop.length) return false;
    let total = 0,
      stars = 0;
    const rows = this.card.querySelector("tbody")!.rows;
    for (const [i, course] of loop.entries()) {
      const score = this.results.get(course)!;
      rows[i].cells[1].textContent = String(score.strokes);
      rows[i].cells[2].textContent = score.stars + " / 3";
      total += score.strokes;
      stars += score.stars;
    }
    setText(this.card.querySelector("strong")!, () =>
      fmt("{total} Schnipper · {stars} / {max} Sterne", "{total} flicks · {stars} / {max} stars", {
        total,
        stars,
        max: loop.length * 3,
      }),
    );
    this.card.hidden = false;
    return true;
  }
}
