import Phaser from "phaser";
import { WIDTH, DETAIL, canvasHeight } from "./bildraum";

export const portrait = matchMedia("(orientation: portrait)");
export const orientationHeight = () => (portrait.matches ? 240 : 180);

export function startGame(scene: typeof Phaser.Scene) {
  const game = new Phaser.Game({
    type: Phaser.CANVAS,
    parent: "yard",
    input: { mouse: false, touch: false, keyboard: false },
    width: WIDTH * DETAIL,
    height: canvasHeight(orientationHeight()),
    pixelArt: false,
    backgroundColor: "#ad805e",
    scale: { mode: Phaser.Scale.NONE },
    scene,
  });
  Object.assign(window, { game });
}
