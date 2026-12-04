import type Phaser from "phaser";

export const RAND = 64;
export const UMLAND = 320;
export const WIDTH = 320;
export const APRON = 9;
export const BOTTOM = 9;
// Support of the rolling car's 24 × 12 ground footprint on a separating axis.
export function carReach(along: number, across: number) {
  return 12 * Math.abs(along) + 6 * Math.abs(across);
}
// A wide window with a mouse shows one unit on four or more device pixels; phones keep the lighter canvas and bake.
const GROSS = (globalThis.innerWidth || 0) >= 900 && !!globalThis.matchMedia?.("(pointer: fine)").matches;
export const DICHTE = GROSS ? 4 : 2;
export const DETAIL = Math.max(
  2,
  Math.min(
    GROSS ? 4 : 3,
    Math.ceil(((globalThis.innerWidth || WIDTH) * (globalThis.devicePixelRatio || 1)) / WIDTH),
  ),
);
export const fieldHeight = (scene: Phaser.Scene) => scene.scale.height / DETAIL - APRON - BOTTOM;
export const canvasHeight = (height: number) => DETAIL * (height + APRON + BOTTOM);
