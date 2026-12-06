import type Phaser from "phaser";
import { bilder, programm, setze, type GL } from "./livegl";
import { BILD, VOLL, WAGEN_FS, WAGEN_VS } from "./livelicht-glsl";
import { kegel } from "./stadthof-bild";

// The live-lit studies (branch sg/grafik-studie, Stefan, 6 December 2026: "Mischform" and "ganz live" beside the
// rendered one). Both light the scene while the game runs: street lamps, the car's headlights and tail lights,
// shadows from a height map of the ground plan and from the car, gloss on the wet ground. The car is the game's
// model drawn live in that light. They differ in where the scene's layers come from, a `Quelle`: rendered ahead
// by Blender (`mischkarte.ts`, `?grafik=misch`) or drawn each frame from the city's geometry (`liveszene.ts`,
// `?grafik=live`). The lit picture goes into the game as two layers, the scene under everything and the car at
// the car's depth, so tracks, props and aiming marks stay the game's.
export type Quelle = {
  lampen: number[][];
  karte: number[];
  grundriss: WebGLTexture;
  // The scene's layers for this view (three, or four where roughness, height and openness have their own), and
  // the ground rectangle they cover.
  schichten: (sicht: number[]) => { tex: WebGLTexture[]; feld: number[] };
};
type Bild = Phaser.GameObjects.Image;
const ERSETZT = [
    "anlauf-waende",
    "hof-kulisse",
    "stadthof",
    "anlauf-umland",
    "anlauf-fernstrasse",
    "stadt-fernkorridor",
  ],
  WAGENBILDER = ["anlaufwagen", "anlaufstange", "anlaufschatten"];

// The car model's vertices and triangles out of the game's mesh library.
function wagenmodell(gl: GL, daten: ArrayBuffer) {
  const lang = new DataView(daten).getUint32(0, true),
    kopf = JSON.parse(new TextDecoder().decode(new Uint8Array(daten, 4, lang))) as {
      meshes: Record<string, number[]>;
      vertices: number;
    },
    [ab, indexAb, zahl] = kopf.meshes.car,
    ende = Math.min(
      ...Object.values(kopf.meshes)
        .map((m) => m[0])
        .filter((o) => o > ab),
      kopf.vertices,
    ),
    vao = gl.createVertexArray();
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(daten, 4 + lang + ab, ende - ab), gl.STATIC_DRAW);
  gl.vertexAttribPointer(0, 3, gl.SHORT, false, 12, 0);
  gl.vertexAttribPointer(1, 3, gl.BYTE, true, 12, 6);
  gl.vertexAttribPointer(2, 3, gl.UNSIGNED_BYTE, true, 12, 9);
  for (const i of [0, 1, 2]) gl.enableVertexAttribArray(i);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ELEMENT_ARRAY_BUFFER,
    new Uint8Array(daten, 4 + lang + kopf.vertices + indexAb, zahl * 2),
    gl.STATIC_DRAW,
  );
  gl.bindVertexArray(null);
  return { vao, zahl };
}

class Livelicht {
  private readonly scene: Phaser.Scene;
  private readonly gl: GL;
  private readonly blatt: HTMLCanvasElement;
  private readonly bild: WebGLProgram[];
  private readonly wagen: WebGLProgram;
  private readonly flaeche: WebGLVertexArrayObject;
  private readonly modell: ReturnType<typeof wagenmodell>;
  private readonly ebenen: { textur: Phaser.Textures.CanvasTexture; bild: Bild }[];
  quelle?: Quelle;

  constructor(scene: Phaser.Scene, blatt: HTMLCanvasElement, gl: GL) {
    this.scene = scene;
    this.blatt = blatt;
    this.gl = gl;
    this.bild = [false, true].map((getrennt) => programm(gl, VOLL, BILD(getrennt), ["p"]));
    this.wagen = programm(gl, WAGEN_VS, WAGEN_FS, ["ort", "norm", "farbe"]);
    this.flaeche = gl.createVertexArray();
    gl.bindVertexArray(this.flaeche);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.modell = wagenmodell(gl, scene.cache.binary.get("comic-modelle") as ArrayBuffer);
    const { width, height } = scene.game.canvas;
    this.ebenen = [
      ["livelicht-szene", -1.4],
      ["livelicht-wagen", 3],
    ].map(([key, tiefe]) => ({
      textur: scene.textures.createCanvas(key as string, width, height)!,
      bild: scene.add
        .image(0, 0, key as string)
        .setOrigin(0)
        .setDepth(tiefe as number)
        .setName(key as string),
    }));
  }

  // A new course: the game's own picture of it gives way where there is a scene to light.
  kurs(quelle: Quelle | undefined) {
    this.quelle = quelle;
    kegel.an = true;
    for (const e of this.ebenen) e.bild.setVisible(!!quelle);
    if (!quelle) return;
    this.scene.cameras.main.setBackgroundColor("#06080c");
    kegel.an = false;
  }

  // Turning the phone changes the game's canvas; the sheet and both layers follow.
  private passend() {
    const { width, height } = this.scene.game.canvas;
    if (this.blatt.width === width && this.blatt.height === height) return;
    this.blatt.width = width;
    this.blatt.height = height;
    for (const e of this.ebenen) e.textur.setSize(width, height);
  }

  // The light's uniforms, the same for the scene and the car.
  private licht(p: WebGLProgram, q: Quelle, selbst: number) {
    const { gl } = this,
      w = this.scene.children.getByName("wagen") as Bild;
    gl.useProgram(p);
    gl.uniform3fv(gl.getUniformLocation(p, "lampen"), new Float32Array(q.lampen.slice(0, 16).flat()));
    gl.uniform1i(gl.getUniformLocation(p, "zahl"), Math.min(16, q.lampen.length));
    setze(gl, p, "karte", q.karte);
    setze(gl, p, "wagen", [w.x, w.y, Math.cos(w.rotation), Math.sin(w.rotation)]);
    setze(gl, p, "selbst", [selbst]);
  }

  private ablegen(nr: number) {
    const { textur, bild } = this.ebenen[nr],
      kamera = this.scene.cameras.main;
    textur.context.globalCompositeOperation = "copy";
    textur.context.drawImage(this.blatt, 0, 0);
    bild.setPosition(kamera.scrollX, kamera.scrollY).setScale(1 / kamera.zoom);
  }

  rahmen = () => {
    const { gl, scene, quelle } = this;
    if (!quelle) return;
    // The game shows some of what the study replaces again as it plays, the headlight cones among it.
    for (const altes of scene.children.list)
      if (ERSETZT.includes(altes.name) && (altes as Bild).visible) (altes as Bild).setVisible(false);
    this.passend();
    const kamera = scene.cameras.main,
      { width, height } = this.blatt,
      sicht = [kamera.scrollX, kamera.scrollY, width / kamera.zoom, height / kamera.zoom],
      { tex, feld } = quelle.schichten(sicht);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, width, height);
    gl.disable(gl.DEPTH_TEST);
    const bild = this.bild[tex.length > 3 ? 1 : 0];
    this.licht(bild, quelle, 0);
    bilder(gl, bild, {
      g0: tex[0],
      g1: tex[1],
      g2: tex[2],
      g3: tex[3] ?? tex[0],
      grundriss: quelle.grundriss,
    });
    setze(gl, bild, "feld", feld);
    setze(gl, bild, "sicht", sicht);
    gl.bindVertexArray(this.flaeche);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.ablegen(0);
    // The car alone on a clear sheet, where the game shows its approach car.
    const alt = scene.children.getByName("anlaufwagen") as Bild | null,
      zeigen = !!alt?.visible;
    for (const name of WAGENBILDER) (scene.children.getByName(name) as Bild | null)?.setVisible(false);
    this.ebenen[1].bild.setVisible(zeigen);
    if (!zeigen) return;
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    this.licht(this.wagen, quelle, 1);
    bilder(gl, this.wagen, { grundriss: quelle.grundriss });
    setze(gl, this.wagen, "sicht", sicht);
    gl.bindVertexArray(this.modell.vao);
    gl.drawElements(gl.TRIANGLES, this.modell.zahl, gl.UNSIGNED_SHORT, 0);
    this.ablegen(1);
  };
}

// `quelle` makes the scene for the course that just started, or nothing where the study has none.
export function livelicht(scene: Phaser.Scene, quelle: (gl: GL) => Quelle | undefined) {
  const blatt = document.createElement("canvas"),
    gl = blatt.getContext("webgl2", { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return;
  blatt.width = scene.game.canvas.width;
  blatt.height = scene.game.canvas.height;
  const licht = new Livelicht(scene, blatt, gl);
  const kurs = () => licht.kurs(quelle(gl));
  kurs();
  scene.events.on("bahnstart", kurs);
  scene.events.on("prerender", licht.rahmen);
  scene.events.once("shutdown", () => {
    scene.events.off("bahnstart", kurs);
    scene.events.off("prerender", licht.rahmen);
  });
  return kurs;
}
