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

// The approach car's sheet repainted in `rgb`, under `key`, with its frames.
export function lackierteTextur(scene: Phaser.Scene, key: string, rgb: readonly number[]) {
  if (scene.textures.exists(key)) return key;
  const quelle = scene.textures.get("anlaufwagen").getSourceImage() as HTMLImageElement,
    canvas = document.createElement("canvas");
  canvas.width = quelle.width;
  canvas.height = quelle.height;
  const g = canvas.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(quelle, 0, 0);
  umlackieren(g, canvas.width, canvas.height, rgb);
  const textur = scene.textures.addImage(key, canvas as unknown as HTMLImageElement)!,
    spalten = Math.floor(canvas.width / WAGENFELD);
  for (let i = 0; i < spalten * Math.floor(canvas.height / WAGENFELD); i++)
    textur.add(i, 0, (i % spalten) * WAGENFELD, Math.floor(i / spalten) * WAGENFELD, WAGENFELD, WAGENFELD);
  return key;
}
