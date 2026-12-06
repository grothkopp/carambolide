import { packeis } from "./eiskulissen";
import { stadt } from "./stadtkulissen";
import type { Model } from "./comic-renderer";

// Keep tall silhouettes behind the reflective bank and outside the drivable foreground.
type Prop = [mesh: string, x: number, y: number, size: number, heading?: number];
export type Setting = { north: Prop[]; south: Prop[]; distant: Prop[] };
const places: Record<string, Setting> = {
  staubtrichter: {
    north: [
      ["bluff", 17, 22, 10, 0.6],
      ["windPump", 52, 48, 7.8, -0.22],
      ["windSock", 88, 39, 6.8],
      ["bluff", 227, 15, 13, 0.4],
    ],
    south: [
      ["rocks", 12, 4, 9],
      ["windSock", 272, 9, 6.6, -0.3],
    ],
    distant: [
      ["bluff", -32, -98, 16, 0.6],
      ["bluff", 84, -181, 18],
      ["windPump", 126, -163, 9.8, 0.2],
      ["bluff", 255, -65, 15, 0.4],
      ["rocks", 341, 133, 14],
      ["bluff", 75, 342, 17, 0.7],
      ["bluff", 226, 423, 13],
    ],
  },
  kippwerk: {
    north: [
      ["shed", 38, 29, 7.8, 0.1],
      ["conveyor", 90, 26, 7],
      ["crane", 284, 29, 8.6, -0.25],
    ],
    south: [["rocks", 14, 8, 10, 0.33]],
    distant: [
      ["bluff", 18, -224, 17],
      ["conveyor", 112, -135, 12],
      ["shed", 229, -147, 10],
      ["bluff", 306, -76, 18],
      ["rocks", -27, 80, 11],
      ["conveyor", 142, 367, 11],
      ["bluff", 314, 437, 18],
    ],
  },
  seilfaehre: {
    north: [
      ["kapokPalm", 23, 23, 7.8, 1.4],
      ["timberShed", 103, 23, 7, 0.23],
      ["kapokPalm", 196, 19, 8, 2.8],
      ["jungleLogs", 280, 28, 5],
    ],
    south: [
      ["kapokPalm", 5, 6, 8.3],
      ["jungleLogs", 62, 16, 5, 0.2],
      ["kapokPalm", 295, 15, 7, 1.8],
    ],
    distant: [
      ["kapokPalm", 20, -196, 9.2],
      ["timberShed", 195, -152, 8.6],
      ["kapokPalm", 251, -83, 8, 0.4],
      ["kapokPalm", -37, 46, 9, 2],
      ["jungleLogs", 341, 103, 7.1],
      ["kapokPalm", 48, 362, 9, 2.2],
      ["timberShed", 212, 421, 8.3],
    ],
  },
  wurzelbogen: {
    north: [
      ["kapokPalm", 32, 30, 9, 0.7],
      ["kapokPalm", 76, 18, 6, -0.65],
      ["jungleLogs", 117, 30, 6, -0.4],
      ["kapokPalm", 209, 21, 8.2, 1.1],
      ["kapokPalm", 267, 13, 7.7, -1.34],
    ],
    south: [
      ["kapokPalm", 29, 12, 8.9, 1.3],
      ["kapokPalm", 228, 14, 9, 2],
      ["jungleLogs", 299, 6, 5.5, 0.4],
    ],
    distant: [
      ["kapokPalm", 91, -85, 8.9, 0.45],
      ["wurzelbogen", 208, -195, 8],
      ["kapokPalm", 262, -150, 10, 1.6],
      ["timberShed", 10, -250, 7],
      ["jungleLogs", 153, 359, 9, 0.58],
      ["kapokPalm", 38, 435, 10, 1.5],
      ["kapokPalm", 280, 405, 8.9, 0.2],
    ],
  },
  stauholz: {
    north: [
      ["timberShed", 29, 37, 8.5, 0.13],
      ["jungleLogs", 76, 29, 6, 0.22],
      ["jungleLogs", 98, 24, 5.1, 0.22],
      ["kapokPalm", 214, 13, 6.8, 0.66],
      ["kapokPalm", 301, 20, 7.8, 1.2],
    ],
    south: [
      ["jungleLogs", 42, 7, 5.8, -0.4],
      ["timberShed", 164, 17, 7.5, -0.4],
      ["kapokPalm", 305, 15, 8.7, 0.67],
    ],
    distant: [
      ["jungleLogs", 27, -140, 12, -0.33],
      ["kapokPalm", 220, -165, 9, 2.1],
      ["timberShed", 178, -240, 8.4, 0.15],
      ["kapokPalm", 293, 368, 9, 1.4],
      ["timberShed", 39, 405, 8, 0.4],
      ["jungleLogs", 91, 382, 7, 0.54],
    ],
  },
  kronenwinde: {
    north: [
      ["kapokPalm", 30, 32, 8.2, -1],
      ["timberShed", 68, 22, 6.4, 0.13],
      ["kapokPalm", 237, 27, 9.3, 0.65],
      ["canopyWinch", 277, 30, 6, 0.08],
    ],
    south: [
      ["kapokPalm", 42, 15, 8.1, -0.8],
      ["jungleLogs", 182, 6, 5.8, 0.55],
      ["kapokPalm", 286, 13, 8.9, 1.22],
    ],
    distant: [
      ["canopyWinch", 87, -115, 8, 0.25],
      ["kapokPalm", 135, -147, 8.4, -1.4],
      ["kapokPalm", 249, -211, 10, 1.5],
      ["jungleLogs", 310, -146, 6, 0.4],
      ["kapokPalm", 38, 331, 8, -0.45],
      ["canopyWinch", 198, 377, 9, -0.35],
      ["kapokPalm", 241, 429, 8.9, 0.9],
    ],
  },
  palmenlager: {
    north: [
      ["kapokPalm", 12, 35, 7.8, 0.48],
      ["kapokPalm", 44, 18, 5.7, 2.4],
      ["timberShed", 103, 23, 6.1, -0.12],
      ["jungleLogs", 185, 15, 5.1, 0.17],
      ["kapokPalm", 226, 18, 6.7, -0.75],
      ["kapokPalm", 309, 27, 8.6, 2.61],
    ],
    south: [
      ["kapokPalm", 7, 9, 6.9, 0.88],
      ["jungleLogs", 73, 10, 4.9, -0.22],
      ["kapokPalm", 309, 10, 7.2, 1.31],
    ],
    distant: [
      ["timberShed", 266, -186, 6, 0.22],
      ["jungleLogs", 199, -183, 6, -0.28],
      ["kapokPalm", 29, -222, 8, 0.27],
      ["kapokPalm", 64, -200, 6, -0.33],
      ["kapokPalm", 141, -146, 7, 1.15],
      ["kapokPalm", 200, -64, 8, 0.27],
      ["kapokPalm", 176, -70, 5, 1.55],
      ["kapokPalm", -32, -8, 8, 2.4],
      ["kapokPalm", 350, 161, 7, 1.23],
      ["kapokPalm", 14, 358, 8, 2.66],
      ["timberShed", 165, 400, 7, -0.31],
      ["jungleLogs", 221, 393, 7, 0.16],
      ["kapokPalm", 256, 457, 8, 1.53],
      ["kapokPalm", 277, 442, 6, 2.06],
    ],
  },
  ...packeis,
  ...stadt,
  raeumhof: {
    north: [
      ["iceBank", 20, 26, 8.4, 0.45],
      ["iceCabin", 77, 29, 6.4, -0.12],
      ["windSock", 109, 29, 5.6],
      ["iceBank", 201, 15, 7.8, -0.49],
      ["iceBank", 280, 21, 9.5, 0.15],
      ["iceBank", 312, 28, 6.5, 0.56],
    ],
    south: [
      ["iceBank", 1, 0, 7.3, 0.42],
      ["iceBank", 43, 9, 6.5, 0.66],
      ["windSock", 242, 5, 6.1, 0.21],
      ["iceBank", 297, 7, 7.7, -0.22],
    ],
    distant: [
      ["iceBank", 15, -211, 10, -0.27],
      ["iceBank", 82, -220, 11, 0.33],
      ["iceBank", 253, -115, 12, 0.21],
      ["iceBank", 305, -127, 7, -0.65],
      ["iceCabin", 51, -75, 6, 0.24],
      ["windSock", 80, -67, 6, 0.22],
      ["iceBank", -32, 143, 8, -0.52],
      ["iceBank", 339, 66, 8, 0.65],
      ["iceBank", 21, 327, 8, 0.25],
      ["iceBank", 90, 361, 12, 0.63],
      ["iceCabin", 225, 431, 7, -0.26],
      ["iceBank", 314, 456, 9, 0.33],
    ],
  },
  hinterhof: {
    north: [
      ["brickWorks", 32, 34, 6.9, -0.05],
      ["waterTower", 79, 24, 6.2],
      ["brickWorks", 221, 21, 6.6, 0.08],
      ["brickWorks", 296, 25, 7.1, 0.08],
    ],
    south: [
      ["citySkip", 13, 6, 6.5, 0.25],
      ["waterTower", 315, 17, 7],
    ],
    distant: [
      ["brickWorks", 43, -225, 8, 0.01],
      ["brickWorks", 117, -232, 8, 0.01],
      ["waterTower", 174, -225, 7],
      ["brickWorks", 261, -124, 8, 0.15],
      ["waterTower", 319, -128, 6],
      ["brickWorks", -43, 112, 6, 0.13],
      ["citySkip", 353, 153, 6, 0.33],
      ["waterTower", 49, 351, 7],
      ["brickWorks", 120, 367, 8, -0.17],
      ["brickWorks", 193, 377, 8, -0.17],
      ["citySkip", 191, 396, 6, 0.19],
      ["brickWorks", 300, 460, 8, 0.13],
    ],
  },
};

function place(props: Prop[], dy: number): Model[] {
  return props.map(([mesh, x, y, size, angle]) => ({ mesh, x, y: y + dy, size, angle }));
}

// The row inside the yard's north edge: it also stops the car (`kulissenfuss.ts`).
export const biomNord = (id: string, height: number) => place(places[id].north, height * 0.6 - 108);

export function biomKulisse(id: string, height: number) {
  return [...biomNord(id, height), ...place(places[id].south, height)];
}

// Only the baked panorama needs the models beyond the edge of the live 3D viewport.
export function biomUmland(id: string, height: number) {
  return place(places[id].distant, height * 0.6 - 108);
}
