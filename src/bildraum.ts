import type Phaser from "phaser";

export const RAND = 64;
export const UMLAND = 320;
export const WIDTH = 320;
export const APRON = 9;
export const BOTTOM = 9;
// A car's top speed in units a second, at a full pull.
export const MAX_SPEED = 444;
export type Punkt = { x: number; y: number };
// Support of the rolling car's 24 × 12 ground footprint on a separating axis.
export function carReach(along: number, across: number) {
  return 12 * Math.abs(along) + 6 * Math.abs(across);
}
// A wide window with a mouse shows one unit on four or more device pixels; phones keep the lighter canvas and bake.
export const GROSS =
  (globalThis.innerWidth || 0) >= 900 && !!globalThis.matchMedia?.("(pointer: fine)").matches;
export const DICHTE = GROSS ? 4 : 2;
// The approach car and its bumper keep 4 px per unit on phones too: the camera zooms in on them, and the
// 2 px sheets looked soft there. On Dust Bowl at 375 × 667 that took the textures from 172 to 184 MB (5 December 2026).
export const WAGENDICHTE = 4;
export const DETAIL = Math.max(
  2,
  Math.min(
    GROSS ? 4 : 3,
    Math.ceil(((globalThis.innerWidth || WIDTH) * (globalThis.devicePixelRatio || 1)) / WIDTH),
  ),
);
export const fieldHeight = (scene: Phaser.Scene) => scene.scale.height / DETAIL - APRON - BOTTOM;
export const canvasHeight = (height: number) => DETAIL * (height + APRON + BOTTOM);

// A heading on the screen as the angle the slanted view's models and sheets are turned by.
export function groundAngle(a: number) {
  return Math.atan2(-Math.sin(a) / 0.78, Math.cos(a));
}
