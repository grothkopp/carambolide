import { Holztransport, woodFrame } from "../holztransport";
import { Eisbrecher, bowFrame } from "../eisbrecher";
import { fixtures, type Course } from "../hofplan";
import { type Model } from "../comic-renderer";
import { tipperFrame, positionTipper, type Sandgrube } from "../sandgrube";
import type { ComicRenderer } from "../comic-renderer";
import type { SandTracks } from "../fahrspuren";
import { DETAIL, APRON, BOTTOM, WIDTH } from "../bildraum";

export function surface(width: number, height: number) {
  const canvas = document.createElement("canvas");
  canvas.width = width * DETAIL;
  canvas.height = height * DETAIL;
  const context = canvas.getContext("2d");
  if (!context) throw Error("Canvas 2D unavailable");
  return context;
}

function motionSheet(
  yard: HTMLCanvasElement,
  height: number,
  draw: (progress: number) => void,
  f: typeof tipperFrame,
) {
  const width = f.width * DETAIL,
    h = f.height * DETAIL;
  const ctx = surface(f.width * 3, f.height * 3);
  for (let i = 0; i < f.count; i++) {
    draw(i / (f.count - 1));
    ctx.drawImage(
      yard,
      f.x * DETAIL,
      (height * 0.6 + APRON + f.y) * DETAIL,
      width,
      h,
      (i % 3) * width,
      Math.floor(i / 3) * h,
      width,
      h,
    );
  }
  return ctx.canvas;
}

export function deckPicture(renderer: ComicRenderer, mesh: string, tracks: SandTracks) {
  const yard = surface(WIDTH, 180 + APRON + BOTTOM);
  renderer.render(yard, 180, [{ mesh, x: 160, y: 108, size: 8 }], null, tracks);
  const deck = surface(70, 36);
  deck.drawImage(
    yard.canvas,
    125 * DETAIL,
    (90 + APRON) * DETAIL,
    deck.canvas.width,
    deck.canvas.height,
    0,
    0,
    deck.canvas.width,
    deck.canvas.height,
  );
  return deck.canvas;
}

type Drawing = { height: number; yard: HTMLCanvasElement; draw: (parts: Model[]) => void };
export function mechanismSheet(course: Course, pit: Sandgrube, drawing: Drawing) {
  const { height, yard, draw } = drawing;
  if (height !== 180) return;
  if ("tipper" in course) {
    const canvas = motionSheet(
      yard,
      height,
      (progress) => {
        positionTipper(pit.models, course, height * 0.6, progress);
        draw(pit.models.filter((m) => m.size > 0));
      },
      tipperFrame,
    );
    positionTipper(pit.models, course, height * 0.6, 0);
    return { name: "schuettung", canvas };
  }
  if ("trosse" in course) {
    const ship = new Eisbrecher();
    ship.place(course, fixtures(height, course), height * 0.6);
    const canvas = motionSheet(
      yard,
      height,
      (progress) => {
        ship.pose(progress);
        draw([ship.bow!, ship.line]);
      },
      bowFrame,
    );
    return { name: "eisbrecher-bug", canvas };
  }
  if (!("holz" in course)) return;
  const wood = new Holztransport();
  wood.place(course, height, []);
  if (!wood.models.length) return;
  const canvas = motionSheet(
    yard,
    height,
    (t) => {
      wood.position(t);
      draw(wood.models);
    },
    woodFrame,
  );
  return { name: wood.id === "stauholz" ? "stammfahrt" : "brueckenfahrt", canvas };
}
