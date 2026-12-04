import { fmt, setText } from "./sprache";
import courses from "./bahnen.json";

export type CourseId = keyof typeof courses;
export const courseOrder = Object.keys(courses) as CourseId[];
type Score = { best: number; target: boolean };
export function earnedStars(score: Score, par: number) {
  return Number(Number.isFinite(score.best)) + Number(score.best <= par) + Number(score.target);
}
export function unlockRequirement(id: CourseId): CourseId | undefined {
  const index = courseOrder.indexOf(id);
  return index > 0 ? courseOrder[index - 1] : undefined;
}
export function isUnlocked(scores: ClubScores, id: CourseId): boolean {
  const prev = unlockRequirement(id);
  if (!prev) return true;
  return Number.isFinite(scores.score(id).best) || Number.isFinite(scores.score(prev).best);
}
// Where a returning player goes on: the first open course without a best score.
export function nextUp(scores: ClubScores) {
  return courseOrder.find((id) => isUnlocked(scores, id) && !Number.isFinite(scores.score(id).best));
}
export function campaignStars(scores: ClubScores) {
  const earned = courseOrder.reduce((sum, id) => sum + earnedStars(scores.score(id), courses[id].par), 0);
  return { earned, max: courseOrder.length * 3 };
}
function strokesFrom(text: string | null) {
  const n = Number(text);
  return Number.isSafeInteger(n) && n > 0 ? n : Infinity;
}

export class ClubScores {
  private readonly memory = new Map<CourseId, Score>();
  private readonly last = new Map<CourseId, string>();
  private id: CourseId = "hof";
  private readonly previous = document.querySelector<HTMLElement>("#letzte")!;
  private readonly label = document.querySelector<HTMLElement>("#best")!;

  private remember(id: CourseId, strokes: number, target: boolean) {
    const current = this.memory.get(id);
    const score = {
      best: Math.min(current?.best ?? Infinity, strokes),
      target: Boolean(current?.target || target),
    };
    this.memory.set(id, score);
  }

  private save(id: CourseId, strokes: number, target: boolean) {
    this.remember(id, strokes, target);
    // Separate earned results can merge even when two tabs finish at once.
    try {
      localStorage.setItem(`restwert:langbahn:club:${id}:${strokes}:${target ? "x" : "p"}`, "1");
    } catch {
      /* Keep the award in this game if storage is unavailable. */
    }
  }

  private readClub(id: CourseId) {
    const prefix = `restwert:langbahn:club:${id}:`;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key?.startsWith(prefix)) continue;
        const match = /^([1-9]\d*):(p|x)$/.exec(key.slice(prefix.length));
        if (!match || localStorage.getItem(key) !== "1") continue;
        const n = strokesFrom(match[1]);
        if (Number.isFinite(n)) this.remember(id, n, match[2] === "x");
      }
    } catch {
      /* Storage access can be disabled. */
    }
  }

  score(id: CourseId) {
    this.readClub(id);
    let previous = this.memory.get(id) ?? { best: Infinity, target: false };
    try {
      const legacy = strokesFrom(sessionStorage.getItem(`restwert:langbahn:${id}:bestmarke`));
      const last = sessionStorage.getItem(`restwert:langbahn:${id}:letzte`) ?? "";
      const earned = /^Letzte Runde · ([1-9]\d*) Schnipper ★$/.exec(last);
      if (legacy < previous.best) this.save(id, legacy, false);
      if (earned && !previous.target && Number.isFinite(strokesFrom(earned[1])))
        this.save(id, Number(earned[1]), true);
      previous = this.memory.get(id) ?? previous;
    } catch {
      /* A new browser tab can start with just the club score. */
    }
    return previous;
  }

  select(id: CourseId) {
    this.id = id;
    let last = this.last.get(id) ?? "";
    try {
      last ||= sessionStorage.getItem(`restwert:langbahn:${id}:letzte`) ?? "";
    } catch {
      /* Use the in-memory round. */
    }
    this.showLast(last);
    this.show(this.score(id).best);
  }

  finish(strokes: number, target: boolean) {
    const before = this.score(this.id);
    if (strokes < before.best || (target && !before.target)) this.save(this.id, strokes, target);
    this.show(Math.min(strokes, before.best));
    const last = `Letzte Runde · ${strokes} Schnipper${target ? " ★" : ""}`;
    this.last.set(this.id, last);
    this.showLast(last);
    try {
      sessionStorage.setItem(`restwert:langbahn:${this.id}:letzte`, last);
    } catch {
      /* The current game still shows the round. */
    }
    return Number.isFinite(before.best) && strokes < before.best;
  }

  private showLast(last: string) {
    // All versions store the original German format; translate only the displayed result.
    const match = /^Letzte Runde · ([1-9]\d*) Schnipper( ★)?$/.exec(last);
    this.previous.hidden = !match;
    setText(
      this.previous,
      match
        ? () =>
            fmt(
              "Letzte Runde · {count} Schnipper{star}",
              Number(match[1]) === 1
                ? "Last round · {count} flick{star}"
                : "Last round · {count} flicks{star}",
              { count: match[1], star: match[2] ?? "" },
            )
        : "",
    );
  }

  private show(best: number) {
    this.label.hidden = !Number.isFinite(best);
    setText(this.label, this.label.hidden ? "" : () => fmt("Bestmarke {best}", "Best {best}", { best }));
  }
}
