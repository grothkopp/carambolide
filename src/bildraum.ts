import type Phaser from "phaser";

export const WIDTH = 320;
export const APRON = 43;
export const BOTTOM = 11;
export const DETAIL = Math.max(
  2,
  Math.min(3, Math.ceil(((globalThis.innerWidth || WIDTH) * (globalThis.devicePixelRatio || 1)) / WIDTH)),
);
export const fieldHeight = (scene: Phaser.Scene) => scene.scale.height / DETAIL - APRON - BOTTOM;
export const canvasHeight = (height: number) => DETAIL * (height + APRON + BOTTOM);
