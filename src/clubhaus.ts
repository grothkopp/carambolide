import { fmt, formatNumber, onLanguage, tr } from "./sprache";
import { bindAtlas } from "./weltatlas";
import courses from "./bahnen.json";
import {
  campaignStars,
  earnedStars,
  isUnlocked,
  nextUp,
  unlockRequirement,
  type ClubScores,
  type CourseId,
} from "./bestmarke";
import { showCaromRecord, showCaromTotal } from "./carambolage-anzeige";
import { showPaints } from "./lackiererei-anzeige";

// The game's one menu (Stefan, 7 December 2026: a main menu with the desert alone beside a world map with every world
// made no sense): the map of the worlds, and beside it the chosen course with its best, job, stars, paint shop, the
// play button and the club round.
export class ClubBoard {
  private readonly board = document.querySelector<HTMLDialogElement>("#clubhaus")!;
  private readonly panel = document.querySelector<HTMLElement>("#bahninfo")!;
  private readonly scores: ClubScores;
  private selected: CourseId = "hof";
  private atlas?: ReturnType<typeof bindAtlas>;
  constructor(scores: ClubScores) {
    this.scores = scores;
  }
  choose(id: CourseId) {
    this.selected = id;
    this.atlas?.remember(id);
    this.refresh();
  }
  // The next course to play, or the first.
  resume() {
    this.choose(nextUp(this.scores) ?? "hof");
  }
  private refresh() {
    const { earned: total, max } = campaignStars(this.scores);
    this.atlas?.draw();
    this.paintPanel();
    showCaromTotal(this.board.querySelector(".trickzahl")!);
    showPaints(this.board, total);
    this.board.querySelector(".gesamt")!.textContent = `★ ${total} / ${max}`;
    this.board
      .querySelector(".gesamt")!
      .setAttribute("aria-label", fmt("{total} von {max} Sternen", "{total} of {max} stars", { total, max }));
  }
  private paintPanel() {
    const id = this.selected,
      course = courses[id],
      score = this.scores.score(id),
      stars = earnedStars(score, id),
      unlocked = isUnlocked(this.scores, id),
      req = unlockRequirement(id);
    this.panel.querySelector("h3")!.textContent = tr(course.name);
    this.panel.querySelectorAll(".schwelle").forEach((el, i) => {
      el.textContent = fmt("{n} Punkte", "{n} points", { n: formatNumber(course.sterne[i]) });
    });
    this.panel.querySelector(".auftragstext")!.textContent = tr(course.job);
    this.panel.querySelector<HTMLElement>(".zughilfe")!.hidden = id !== "hof";
    this.panel.querySelector(".rekord")!.textContent =
      !unlocked && req
        ? fmt("Gesperrt · erst {name}", "Locked · {name} first", { name: tr(courses[req].name) })
        : Number.isFinite(score.best)
          ? fmt("Bestwert {points} · Richtzahl {par}", "Best {points} · par {par}", {
              points: formatNumber(score.points),
              par: course.par,
            })
          : fmt("Richtzahl {par} · kein Bestwert", "Par {par} · no best yet", { par: course.par });
    showCaromRecord(this.panel, id);
    this.panel.querySelectorAll<HTMLElement>(".stern").forEach((el, i) => {
      const earned = stars > i;
      el.dataset.earned = String(earned);
      el.querySelector("b")!.textContent = earned ? "★" : "☆";
      el.querySelector("i")!.textContent = earned
        ? fmt(" verdient", " earned", {})
        : fmt(" offen", " available", {});
    });
    const playButton = this.panel.querySelector<HTMLButtonElement>("#abschlag")!;
    playButton.disabled = !unlocked;
    playButton.textContent = !unlocked && req ? fmt("Gesperrt", "Locked") : tr("Bahn spielen");
  }
  open(focusId?: CourseId) {
    if (focusId) this.choose(focusId);
    this.refresh();
    this.board.showModal();
    this.board.querySelector<HTMLElement>("h2")!.focus();
    this.atlas?.show();
  }
  bind(select: (id: CourseId, round?: boolean) => void, open: () => CourseId) {
    const events = new AbortController(),
      options = { signal: events.signal };
    this.atlas = bindAtlas((id) => this.choose(id), this.scores, events.signal);
    this.atlas.remember(this.selected);
    const play = (id: CourseId, round = false) => {
      if (!round && !isUnlocked(this.scores, id)) return;
      this.choose(id);
      this.board.close();
      select(id, round);
      document.querySelector<HTMLElement>("#spielmenue summary")!.focus({ preventScroll: true });
    };
    this.board.querySelector("#clubrunde-start")!.addEventListener("click", () => play("hof", true), options);
    this.panel.querySelector("#abschlag")!.addEventListener("click", () => play(this.selected), options);
    for (const el of document.querySelectorAll(".club-oeffnen"))
      el.addEventListener("click", () => this.open(open()), options);
    onLanguage(() => this.refresh(), events.signal);
    this.board.addEventListener("cancel", (e) => e.preventDefault(), options);
    window.addEventListener(
      "storage",
      () => {
        if (this.board.open) this.refresh();
      },
      options,
    );
    return () => events.abort();
  }
}
