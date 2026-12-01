import worlds from "./welten.json";
import courses from "./bahnen.json";
import desert from "./assets/clubkarte-hoch.webp";
import jungle from "./assets/karte-dschungel.webp";
import ice from "./assets/karte-eis.webp";
import city from "./assets/karte-stadt.webp";
import { earnedStars, type ClubScores, type CourseId } from "./bestmarke";

const maps = [desert, jungle, ice, city];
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
function placeStops(stops: HTMLButtonElement[], world: (typeof worlds)[number], selected: number) {
  world.bahnen.forEach((b, i) => {
    const stop = stops[i];
    stop.style.left = b.x + "%";
    stop.style.top = b.y + "%";
    stop.setAttribute("aria-label", b.name);
    stop.setAttribute("aria-pressed", String(i === selected));
  });
}
function standing(scores: ClubScores, id: CourseId) {
  const score = scores.score(id),
    par = courses[id].par;
  const best = Number.isFinite(score.best) ? ` · Bestmarke ${score.best}` : "";
  return `★ ${earnedStars(score, par)} / 3 · Richtzahl ${par}${best}`;
}

function paintMap(dialog: HTMLDialogElement, world: (typeof worlds)[number], line: string, name: string) {
  const index = worlds.indexOf(world);
  const art = dialog.querySelector("img")!;
  dialog
    .querySelector("polyline")!
    .setAttribute("points", world.bahnen.map((b) => b.x + "," + b.y).join(" "));
  art.src = maps[index];
  art.alt = world.ort;
  dialog.style.setProperty("--kartenbild", `url("${maps[index]}")`);
  dialog.querySelector("h3")!.textContent = name;
  dialog.querySelector(".weltlinie")!.textContent = line;
  dialog.querySelector(".weltleben")!.textContent = world.leben;
  dialog.querySelector(".weltort")!.textContent = world.ort;
}

export function bindAtlas(play: (id: CourseId) => void, scores: ClubScores, signal: AbortSignal) {
  const dialog = document.querySelector<HTMLDialogElement>("#weltatlas")!;
  const selector = dialog.querySelector("select")!;
  const map = dialog.querySelector<HTMLElement>(".weltkarte")!;
  const start = dialog.querySelector<HTMLButtonElement>(".atlas-start")!;
  const options = { signal };
  let index = 0,
    selected = 0;
  const stops = mapStops(
    map,
    (i) => {
      selected = i;
      draw();
    },
    signal,
  );
  function draw() {
    const world = worlds[index],
      course = world.bahnen[selected];
    paintMap(dialog, world, course.linie, course.name);
    start.disabled = !Object.hasOwn(courses, course.id);
    start.textContent = start.disabled ? "Bahn in Planung" : "Bahn spielen";
    dialog.querySelector(".atlas-wertung")!.textContent = start.disabled
      ? ""
      : standing(scores, course.id as CourseId);
    placeStops(stops, world, selected);
  }
  worlds.forEach((w, i) => selector.add(new Option(w.name, String(i))));
  selector.addEventListener(
    "change",
    () => {
      index = selector.selectedIndex;
      selected = 0;
      draw();
    },
    options,
  );
  const launch = () => {
    dialog.close();
    play(worlds[index].bahnen[selected].id as CourseId);
  };
  start.addEventListener("click", launch, options);
  function open(id?: CourseId) {
    if (id) {
      index = worlds.findIndex((world) => world.bahnen.some((b) => b.id === id));
      selected = worlds[index].bahnen.findIndex((b) => b.id === id);
      selector.selectedIndex = index;
    }
    draw();
    dialog.showModal();
    dialog.scrollTop = 0;
  }
  document.getElementById("atlas-oeffnen")!.addEventListener("click", () => open(), options);
  dialog.querySelector(".atlas-zurueck")!.addEventListener("click", () => dialog.close(), options);
  return open;
}
