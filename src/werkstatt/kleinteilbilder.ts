import { APRON, DETAIL, WIDTH } from "../bildraum";
import { Buskeil } from "../buskeil";
import { yardFloor, type ComicRenderer, type Model } from "../comic-renderer";
import type { SandTracks } from "../fahrspuren";
import { fixtures, scenery, type Course } from "../hofplan";
import { smallMeshes } from "../kleinteileplan";
import { surface } from "./bildflaeche";

function propSheet(renderer: ComicRenderer, tracks: SandTracks) {
  const tile = 32;
  const atlas = surface(tile * 8, tile * smallMeshes.length);
  const strip = surface(tile * 8, tile);
  const y = tile / 2 - APRON;
  const models: Model[] = [];
  for (let i = 0; i < 8; i++)
    models.push({ mesh: "", x: tile * (i + 0.5), y, size: 8, angle: (i * Math.PI) / 4 });
  for (const [i, mesh] of smallMeshes.entries()) {
    for (const part of models) part.mesh = mesh;
    strip.clearRect(0, 0, strip.canvas.width, strip.canvas.height);
    renderer.render(strip, tile - 2 * APRON, models, null, tracks);
    atlas.drawImage(strip.canvas, 0, i * tile * DETAIL);
  }
  return atlas.canvas;
}

// Earlier fallback plates included the loose props in the bus ramp's animation crop as well.
function desertPlates(renderer: ComicRenderer, tracks: SandTracks, course: Course, height: number) {
  const yard = surface(WIDTH, height + 2 * APRON);
  const objects = fixtures(height, course);
  const ground = yardFloor(course, height);
  yard.globalCompositeOperation = "copy";
  const fixed = scenery(height, objects, course);
  if (!("ramp" in course)) {
    renderer.render(yard, height, fixed, ground, tracks);
    return { yard: yard.canvas };
  }
  const latch = new Buskeil();
  const bus = objects.find((o) => o.mesh === "bus");
  latch.place(bus, course.ramp, course.wreck, height);
  if (!latch.deck || !bus) throw Error("Busrampe ohne Bus");
  const frames = surface(130 * 3, 112 * 3);
  const draw = [...fixed, latch.deck];
  for (let i = 0; i <= 8; i++) {
    renderer.render(yard, height, draw, { ...ground, mesh: ground.mesh + "-yard" }, tracks);
    frames.drawImage(
      yard.canvas,
      68 * DETAIL,
      (height * 0.6 - 88 + APRON) * DETAIL,
      130 * DETAIL,
      112 * DETAIL,
      (i % 3) * 130 * DETAIL,
      Math.floor(i / 3) * 112 * DETAIL,
      130 * DETAIL,
      112 * DETAIL,
    );
    latch.moving = true;
    latch.tick(700 / 8);
  }
  return { yard: yard.canvas, ramp: frames.canvas };
}

export function smallPlates(
  renderer: ComicRenderer,
  tracks: SandTracks,
  courses: Record<string, Course>,
  ids: string[],
  webp: (canvas: HTMLCanvasElement) => string,
) {
  const pictures: Record<string, string> = {};
  if (!ids.length || ids.includes("kleinteile")) pictures.kleinteile = webp(propSheet(renderer, tracks));
  for (const [id, course] of Object.entries(courses)) {
    if ("kulisse" in course || (ids.length && !ids.includes(id))) continue;
    const name = id === "prallhof" ? "prall" : id;
    for (const h of [180, 240]) {
      const plates = desertPlates(renderer, tracks, course, h);
      pictures[name + "-" + h] = webp(plates.yard);
      if (plates.ramp) pictures["busrampe-" + h] = webp(plates.ramp);
    }
  }
  return pictures;
}
