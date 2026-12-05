import { fmt, formatNumber, onLanguage, setText, tr } from "./sprache";
import { courseScore, OVER_PAR, PICKUP, starsFor } from "./kombo";
import { loadTitle } from "./titelbild";
import { ladeAnfahrtsbild } from "./anfahrtsbild";
import { loadKleinteile } from "./kleinteile";
import type { PickupZone } from "./abschlepper";
import type { ReliefSprite } from "./relief";
import { Clubrunde } from "./clubrunde";
import { Weltwechsel, worldOf } from "./weltwechsel";
import woodYards from "./assets/holztransport.bin?url";
import { loadWoodFrames } from "./holzbild";
import ferryModels from "./assets/faehrkai.bin?url";
import ferryDeck from "./assets/ferryDeck.webp";
import iceFloe from "./assets/iceFloe.webp";
import packIce from "./assets/packeiskai.bin?url";
import outerYards from "./assets/aussenhoefe.bin?url";
import faunaUrl from "./assets/tiere.bin?url";
import faunaSheet from "./assets/tiere.webp";
import { loadRampFrames } from "./rampenbild";
import wearMeshes from "./assets/blechspuren.bin?url";
import wearArt from "./assets/blechspuren.png";
import meshUrl from "./assets/bergehof.bin?url";
import { APRON, fieldHeight } from "./bildraum";
import type Phaser from "phaser";
import biomeUrl from "./assets/biome.bin?url";
import worlds from "./welten.json";
import courses from "./bahnen.json";
import { ClubBoard } from "./clubhaus";
import { showCaromResult } from "./carambolage-anzeige";
import { campaignStars, ClubScores, courseOrder, type CourseId } from "./bestmarke";
export function loadCourts(loader: Phaser.Loader.LoaderPlugin) {
  ladeAnfahrtsbild(loader);
  loadTitle(loader);
  loadKleinteile(loader);
  loadWoodFrames(loader);
  loader.binary("holztransport", woodYards);
  loadRampFrames(loader);
  loader.binary("faehrkai", ferryModels);
  loader.image("ferryDeck", ferryDeck);
  loader.image("iceFloe", iceFloe);
  loader.binary("packeiskai", packIce);
  loader.binary("aussenhoefe", outerYards);
  loader.binary("wildtiere", faunaUrl);
  loader.spritesheet("tiere", faunaSheet, { frameWidth: 96, frameHeight: 96 });
  loader.binary("comic-blech", wearMeshes);
  loader.spritesheet("blechspuren", wearArt, { frameWidth: 48, frameHeight: 48 });
  loader.binary("comic-modelle", meshUrl);
  loader.binary("biom-modelle", biomeUrl);
  const yards = import.meta.glob<string>("./assets/*-{180,240}.webp", { eager: true, import: "default" });
  for (const [id, course] of Object.entries(courses)) {
    const file = id === "prallhof" ? "prall" : id;
    const fallback = course.ground === "groundCity" ? "hinterhof" : file;
    for (const height of [180, 240])
      loader.image(
        id + height,
        yards[`./assets/${file}-${height}.webp`] ?? yards[`./assets/${fallback}-${height}.webp`],
      );
  }
}

export function yardBackdrop(scene: Phaser.Scene) {
  const yard = scene.add
    .image(0, -APRON, "hof" + fieldHeight(scene))
    .setOrigin(0)
    .setScale(0.5)
    .setDepth(-1)
    .setName("sand");
  return (id: CourseId, height: number) => yard.setTexture(id + height);
}

function routeId() {
  const id = new URLSearchParams(location.search).get("bahn") as CourseId;
  return courseOrder.includes(id) ? id : undefined;
}
export class Bahnwahl {
  courseId: CourseId = routeId() ?? "hof";
  get course() {
    return courses[this.courseId];
  }
  private readonly resultDialog = document.querySelector<HTMLDialogElement>("#ergebnis")!;
  private readonly next = document.querySelector<HTMLButtonElement>("#wechsel")!;
  private readonly round = new Clubrunde();
  private readonly border = new Weltwechsel();
  readonly record = new ClubScores();
  private readonly club = new ClubBoard(this.record);
  private get nextCourse(): CourseId | undefined {
    return courseOrder[courseOrder.indexOf(this.courseId) + 1];
  }
  get isFinal() {
    return !this.nextCourse;
  }
  bind(restart: () => void) {
    const menu = document.querySelector<HTMLDetailsElement>("#spielmenue")!;
    const select = (id: CourseId) => {
      this.courseId = id;
      this.route(id);
      this.show();
      restart();
    };
    const toMenu = () => {
      this.round.start(false);
      menu.open = false;
      restart();
      this.route(null);
      return this.courseId;
    };
    const next = () => {
      const target = this.round.advance() ?? this.nextCourse;
      const from = worldOf(this.courseId);
      if (target && worldOf(target) !== from) {
        this.closeResult();
        this.border.show(from, this.record, target, () => select(target));
      } else if (target) select(target);
      else {
        const last = toMenu();
        this.club.open(true, last);
      }
    };
    const stay = (e: Event) => e.preventDefault();
    const listeners = new AbortController();
    const options = { signal: listeners.signal };
    onLanguage(() => this.describeStars(), options.signal);
    this.resultDialog.addEventListener("cancel", stay, options);
    this.next.addEventListener("click", next, options);
    const unbind = this.club.bind((id, round) => {
      this.round.start(!!round);
      select(id);
    }, toMenu);
    this.club.resume();
    if (!routeId()) this.club.open();
    return () => {
      listeners.abort();
      unbind();
    };
  }
  private route(id: CourseId | null) {
    const url = new URL(location.href);
    if (id) url.searchParams.set("bahn", id);
    else url.searchParams.delete("bahn");
    history.replaceState(null, "", url);
  }
  pickup(zone: PickupZone, car: ReliefSprite, strokes: number, combos: number, note: HTMLElement) {
    setText(note, "Der Abschlepper kommt.");
    const points = courseScore(combos, strokes, this.course.par);
    const improved = this.record.finish(strokes, points);
    zone.collect(car, () => {
      setText(note, "");
      this.result(strokes, points, improved, combos);
    });
  }
  result(strokes: number, points: number, improved: boolean, combos = points - PICKUP) {
    const worldIndex = worlds.findIndex((w) => w.bahnen.some((b) => b.id === this.courseId));
    const biome = ["wueste", "dschungel", "eis", "stadt"][worldIndex] ?? "wueste";
    document.querySelector(".ergebnisbild")!.setAttribute("data-biome", biome);
    setText(document.querySelector("#ergebnisbahn")!, this.course.name);
    setText(document.querySelector("#ergebnistitel")!, improved ? "Neue Bestmarke!" : "Abgeholt!");
    setText(document.querySelector("#schlag-einheit")!, () =>
      fmt("Schnipper.", strokes === 1 ? "flick." : "flicks.", {}),
    );
    document.querySelector("#rundenzahl")!.textContent = String(strokes);
    setText(document.querySelector("#rundenpunkte")!, () => formatNumber(points));
    this.explainPoints(strokes, combos);
    const stars = starsFor(points, this.course.sterne);
    for (const [i, id] of ["stern-silber", "stern-gold"].entries()) {
      const badge = document.getElementById(id)!;
      badge.classList.toggle("offen", stars <= i + 1);
      badge.querySelector("b")!.textContent = stars > i + 1 ? "★" : "☆";
    }
    this.describeStars();
    showCaromResult();
    const completed = this.round.record(this.courseId, strokes, points);
    const finale = !completed && !this.nextCourse;
    this.resultDialog.dataset.finale = String(finale);
    const finaleBanner = document.getElementById("finale-banner")!;
    finaleBanner.hidden = !finale;
    if (finale) {
      const { earned, max } = campaignStars(this.record);
      setText(document.querySelector("#ergebnistitel")!, "Alle Bahnen geschafft!");
      setText(finaleBanner.querySelector(".finale-spruch")!, () =>
        fmt("Du hast alle {n} Bahnen gemeistert!", "You cleared all {n} courses!", { n: courseOrder.length }),
      );
      setText(finaleBanner.querySelector(".finale-sterne")!, () =>
        fmt("Gesamtwertung · ★ {earned} / {max}", "Campaign total · ★ {earned} / {max}", { earned, max }),
      );
      setText(this.next, "Zurück zu den Welten");
    } else if (completed) {
      setText(document.querySelector("#ergebnistitel")!, "Clubrunde geschafft!");
      setText(this.next, "Neue Clubrunde");
    }
    setText(document.getElementById("replay")!, completed ? "Letzte Bahn wiederholen" : "Noch eine Runde");
    document.getElementById("bericht")!.hidden = completed;
    document.getElementById("shot-note")!.hidden = true;
    this.resultDialog.showModal();
  }
  private describeStars() {
    for (const [i, id] of ["stern-silber", "stern-gold"].entries()) {
      const badge = document.getElementById(id)!,
        n = formatNumber(this.course.sterne[i]),
        state = tr(badge.classList.contains("offen") ? "offen" : "verdient");
      badge.querySelector("span")!.textContent = fmt("{n} Punkte", "{n} points", { n });
      badge.setAttribute("aria-label", fmt("{n} Punkte · {state}", "{n} points · {state}", { n, state }));
    }
  }
  // Combos, the pickup and what the flicks over par cost.
  private explainPoints(strokes: number, combos: number) {
    const over = Math.max(0, strokes - this.course.par),
      cost = Math.min(combos, over * OVER_PAR);
    setText(document.querySelector("#punkteweg")!, () =>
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
  }
  closeResult() {
    this.resultDialog.close();
    document.getElementById("shot-note")!.hidden = false;
  }
  show() {
    setText(document.querySelector("#bahn")!, this.course.name);
    const description = worlds.flatMap((w) => w.bahnen).find((b) => b.id === this.courseId);
    setText(document.querySelector("#anleitung")!, description?.linie ?? this.course.job);
    const following = this.nextCourse;
    setText(
      this.next,
      following
        ? () => fmt("Nächste Bahn · {name}", "Next course · {name}", { name: tr(courses[following].name) })
        : "Zurück zu den Welten",
    );
    this.record.select(this.courseId);
  }
}
