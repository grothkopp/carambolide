import { lackId, lackRGB } from "./lackiererei";
import { WAGENDICHTE } from "./bildraum";
import type Phaser from "phaser";

export const WAGENFELD = 48 * WAGENDICHTE;

// Teal bodywork is the only paint on the car whose green and blue both outweigh red this far.
export function umlackieren(g: CanvasRenderingContext2D, w: number, h: number, rgb: readonly number[]) {
  const bild = g.getImageData(0, 0, w, h),
    d = bild.data;
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 1] <= d[i] * 2.2 || d[i + 2] <= d[i] * 2.2) continue;
    const hell = Math.min(255, (d[i + 1] / 216) * 255);
    d[i] = rgb[0] * hell;
    d[i + 1] = rgb[1] * hell;
    d[i + 2] = rgb[2] * hell;
  }
  g.putImageData(bild, 0, 0);
}

export function wagenTextur(scene: Phaser.Scene) {
  return lackRGB[0] < 0 ? "anlaufwagen" : lackierteTextur(scene, "anlaufwagen-" + lackId(), lackRGB);
}

// The barrel roll's sheet (`werkstatt/anfahrtsbild.mjs --rolle`) in the car's paint: 16 headings by 16 roll angles,
// 96 px frames at 2 px a unit.
export const ROLLFELD = 96;
export function rollTextur(scene: Phaser.Scene) {
  if (lackRGB[0] < 0) return "anlaufrolle";
  return lackierteTextur(scene, "anlaufrolle-" + lackId(), lackRGB, "anlaufrolle", ROLLFELD);
}

// A car sheet (`von`, frames `feld` px wide) repainted in `rgb`, under `key`, with its frames.
export function lackierteTextur(
  scene: Phaser.Scene,
  key: string,
  rgb: readonly number[],
  von = "anlaufwagen",
  feld = WAGENFELD,
) {
  if (scene.textures.exists(key)) return key;
  const quelle = scene.textures.get(von).getSourceImage() as HTMLImageElement,
    canvas = document.createElement("canvas");
  canvas.width = quelle.width;
  canvas.height = quelle.height;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(quelle, 0, 0);
  umlackieren(g, canvas.width, canvas.height, rgb);
  const textur = scene.textures.addImage(key, canvas as unknown as HTMLImageElement)!,
    spalten = Math.floor(canvas.width / feld);
  for (let i = 0; i < spalten * Math.floor(canvas.height / feld); i++)
    textur.add(i, 0, (i % spalten) * feld, Math.floor(i / spalten) * feld, feld, feld);
  return key;
}
