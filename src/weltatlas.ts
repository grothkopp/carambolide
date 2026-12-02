import worlds from "./welten.json";
import courses from "./bahnen.json";
import desert from "./assets/clubkarte-hoch.webp";
import jungle from "./assets/karte-dschungel.webp";
import ice from "./assets/karte-eis.webp";
import city from "./assets/karte-stadt.webp";
import { earnedStars, type ClubScores, type CourseId } from "./bestmarke";
import { fmt, onLanguage, tr } from "./sprache";

const maps = [desert, jungle, ice, city];
type World = (typeof worlds)[number];
const playable = (id: string): id is CourseId => Object.hasOwn(courses, id);

function mapStops(map: HTMLElement, choose: (i: number) => void, signal: AbortSignal) {
  return worlds[0].bahnen.map((_, i) => {
    const stop = document.createElement("button");
    stop.type = "button";
    stop.textContent = String(i + 1);
    stop.addEventListener("click", () => choose(i), { signal });
    map.append(stop);
    return stop;
  });
}
function placeStops(stops: HTMLButtonElement[], world: World, selected: number, scores: ClubScores) {
  world.bahnen.forEach((b, i) => {
    const stop = stops[i];
    stop.style.left = b.x + "%";
    stop.style.top = b.y + "%";
    stop.setAttribute("aria-label", tr(b.name));
    stop.setAttribute("aria-pressed", String(i === selected));
    stop.classList.toggle("geplant", !playable(b.id));
    if (playable(b.id)) {
      stop.removeAttribute("aria-description");
      const stars = earnedStars(scores.score(b.id), courses[b.id].par);
      stop.dataset.stars = stars > 0 ? "★".repeat(stars) : "";
    } else {
      stop.setAttribute("aria-description", tr("Bahn in Planung"));
      stop.dataset.stars = "";
    }
  });
}
function standing(scores: ClubScores, id: CourseId) {
  const score = scores.score(id),
    par = courses[id].par;
  const best = Number.isFinite(score.best) ? fmt(" · Bestmarke {n}", " · Best {n}", { n: score.best }) : "";
  return (
    fmt("★ {stars} / 3 · Richtzahl {par}", "★ {stars} / 3 · Par {par}", {
      stars: earnedStars(score, par),
      par,
    }) + best
  );
}

function paintMap(dialog: HTMLDialogElement, world: World, selected: number, scores: ClubScores) {
  const course = world.bahnen[selected];
  const art = dialog.querySelector("img")!;
  dialog
    .querySelector("polyline")!
    .setAttribute("points", world.bahnen.map((b) => b.x + "," + b.y).join(" "));
  const src = maps[worlds.indexOf(world)];
  if (art.getAttribute("src") !== src) art.src = src;
  art.alt = tr(world.ort);
  dialog.querySelector("h3")!.textContent = tr(course.name);
  dialog.querySelector(".weltlinie")!.textContent = tr(course.linie);
  dialog.querySelector(".weltleben")!.textContent = tr(world.leben);
  const worldStars = world.bahnen.reduce(
    (sum, b) => sum + (playable(b.id) ? earnedStars(scores.score(b.id), courses[b.id].par) : 0),
    0,
  );
  dialog.querySelector(".weltort")!.textContent =
    `${tr(world.ort)} · ★ ${worldStars} / ${world.bahnen.length * 3}`;
  const start = dialog.querySelector<HTMLButtonElement>(".atlas-start")!;
  start.disabled = !playable(course.id);
  start.textContent = tr(start.disabled ? "Bahn in Planung" : "Bahn spielen");
  dialog.querySelector(".atlas-wertung")!.textContent = playable(course.id)
    ? standing(scores, course.id)
    : "";
}

function bindExit(
  dialog: HTMLDialogElement,
  selection: () => string,
  play: (id: CourseId) => void,
  signal: AbortSignal,
) {
  const options = { signal };
  function launch() {
    const id = selection();
    if (!playable(id)) return;
    dialog.close();
    play(id);
  }
  dialog.addEventListener(
    "cancel",
    (e) => {
      e.preventDefault();
      launch();
    },
    options,
  );
  dialog.querySelector(".atlas-start")!.addEventListener("click", launch, options);
  dialog.querySelector(".atlas-hauptmenue")!.addEventListener("click", () => dialog.close(), options);
}

export function bindAtlas(play: (id: CourseId) => void, scores: ClubScores, signal: AbortSignal) {
  const dialog = document.querySelector<HTMLDialogElement>("#weltatlas")!;
  const selector = dialog.querySelector("select")!;
  const options = { signal };
  let index = 0,
    selected = 0;
  const stops = mapStops(
    dialog.querySelector(".weltkarte")!,
    (i) => {
      selected = i;
      draw();
    },
    signal,
  );
  function draw() {
    paintMap(dialog, worlds[index], selected, scores);
    placeStops(stops, worlds[index], selected, scores);
  }
  function focusStop() {
    stops[selected].scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
  }
  worlds.forEach((w, i) => selector.add(new Option(tr(w.name), String(i))));
  onLanguage(() => {
    worlds.forEach((w, i) => {
      selector.options[i].text = tr(w.name);
    });
    if (dialog.open) draw();
  }, signal);
  selector.addEventListener(
    "change",
    () => {
      index = selector.selectedIndex;
      selected = Math.max(
        0,
        worlds[index].bahnen.findIndex((b) => playable(b.id)),
      );
      draw();
      focusStop();
    },
    options,
  );
  bindExit(dialog, () => worlds[index].bahnen[selected].id, play, signal);
  function remember(id: CourseId) {
    index = worlds.findIndex((world) => world.bahnen.some((b) => b.id === id));
    selected = worlds[index].bahnen.findIndex((b) => b.id === id);
    selector.selectedIndex = index;
  }
  function open() {
    draw();
    dialog.showModal();
    focusStop();
  }
  document.getElementById("atlas-oeffnen")!.addEventListener("click", open, options);
  return { open, remember };
}
