import type Phaser from "phaser";
import type { Anlauf } from "./anfahrten";
import { fieldHeight } from "./bildraum";
import type { Course } from "./hofplan";
import { korridorFuer } from "./stadtkorridor";
import { BILD, HELL, VS, WEICH } from "./nachtglanz-shader";
import { laternenOrte } from "./stadtwelt";

// Graphics study (branch sg/grafik-studie, Stefan, 6 December 2026): how close the game's picture gets to a
// rendered night street, wet and lit by sodium lamps. A second canvas lies over the game's and shows the same frame
// run through a few shader passes. What the game painted counts as the surface, and the light comes from the
// street lamps' places and the car: warm pools, the lamps' mirror images running down the wet ground, headlights
// and tail lights. Bright things bloom, puddles anchored to the world carry rain rings and a little cold sky, and
// the frame gets a vignette and grain. `?grafik=nacht` turns it on, on city courses only.
type Ziel = { fbo: WebGLFramebuffer | null; tex: WebGLTexture };

function programm(gl: WebGLRenderingContext, fs: string) {
  const p = gl.createProgram();
  for (const [art, quelle] of [
    [gl.VERTEX_SHADER, VS],
    [gl.FRAGMENT_SHADER, fs],
  ] as const) {
    const s = gl.createShader(art)!;
    gl.shaderSource(s, quelle);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) ?? "shader");
    gl.attachShader(p, s);
  }
  gl.bindAttribLocation(p, 0, "p");
  gl.linkProgram(p);
  return p;
}

function textur(gl: WebGLRenderingContext) {
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  for (const [k, v] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(gl.TEXTURE_2D, k, v);
  return tex;
}

function ziel(gl: WebGLRenderingContext, w: number, h: number): Ziel {
  const tex = textur(gl);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
  const fbo = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
  return { fbo, tex };
}

type Pinsel = ReturnType<typeof pinsel>;

// Binds a pass: its program, target and source picture; returns a setter for its float uniforms.
function pinsel(gl: WebGLRenderingContext) {
  return (p: WebGLProgram, nach: Ziel | null, tex: WebGLTexture, [w, h]: [number, number]) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, nach ? nach.fbo : null);
    gl.viewport(0, 0, w, h);
    gl.useProgram(p);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(gl.getUniformLocation(p, "bild"), 0);
    return (name: string, ...v: number[]) => {
      const ort = gl.getUniformLocation(p, name);
      if (v.length === 1) gl.uniform1f(ort, v[0]);
      else gl.uniform2f(ort, v[0], v[1]);
      return gl;
    };
  };
}

function flaeche(gl: WebGLRenderingContext) {
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
}

class Nachtglanz {
  private readonly scene: Phaser.Scene;
  private readonly blatt: HTMLCanvasElement;
  private readonly gl: WebGLRenderingContext;
  private readonly hell: WebGLProgram;
  private readonly weich: WebGLProgram;
  private readonly bild: WebGLProgram;
  private readonly quelle: WebGLTexture;
  private readonly zeichne: Pinsel;
  private readonly orte = new Float32Array(32);
  private zahl = 0;
  private klein: [number, number] = [0, 0];
  private ziele: Ziel[] = [];
  private readonly ruhig = matchMedia("(prefers-reduced-motion: reduce)").matches ? 1 : 0;

  constructor(scene: Phaser.Scene, blatt: HTMLCanvasElement, gl: WebGLRenderingContext) {
    this.scene = scene;
    this.blatt = blatt;
    this.gl = gl;
    this.hell = programm(gl, HELL);
    this.weich = programm(gl, WEICH);
    this.bild = programm(gl, BILD);
    this.quelle = textur(gl);
    this.zeichne = pinsel(gl);
    flaeche(gl);
  }

  // The lamps of a city course; any other course shows the game's own picture.
  kurs(bahn: Anlauf, course: Course) {
    const height = fieldHeight(this.scene),
      info = { bahn, height, korridor: korridorFuer(course, height) },
      lampen = bahn.biom === "stadt" ? laternenOrte(info).slice(0, 16) : [];
    this.zahl = lampen.length;
    for (const [i, l] of lampen.entries()) this.orte.set([l.x, l.y], i * 2);
    // `#yard canvas` sets display, so the hidden attribute alone would not hide it.
    this.blatt.style.display = this.zahl ? "" : "none";
  }

  private passend(w: number, h: number) {
    if (this.blatt.width === w && this.blatt.height === h) return;
    const gl = this.gl;
    this.blatt.width = w;
    this.blatt.height = h;
    this.klein = [Math.ceil(w / 4), Math.ceil(h / 4)];
    this.ziele = [0, 1, 2].map(() => ziel(gl, ...this.klein));
  }

  // Glow and mirror image, at a quarter of the frame: what is bright, blurred across and down for the glow, and
  // smeared down the screen for the reflection on wet ground.
  private schein(w: number, h: number) {
    const { gl, klein, weich } = this,
      [a, b, c] = this.ziele;
    this.zeichne(this.hell, c, this.quelle, klein)("px", 1 / w, 1 / h).drawArrays(gl.TRIANGLES, 0, 3);
    this.zeichne(weich, b, c.tex, klein)("schritt", 1.6 / klein[0], 0);
    gl.uniform1f(gl.getUniformLocation(weich, "nach"), 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    this.zeichne(weich, a, b.tex, klein)("schritt", 0, 1.6 / klein[1]).drawArrays(gl.TRIANGLES, 0, 3);
    this.zeichne(weich, b, c.tex, klein)("schritt", 0, 2.2 / klein[1]);
    gl.uniform1f(gl.getUniformLocation(weich, "nach"), 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  rahmen = () => {
    if (!this.zahl) return;
    const { gl, bild, scene } = this,
      spiel = scene.game.canvas,
      w = spiel.width,
      h = spiel.height;
    this.passend(w, h);
    this.blatt.style.objectPosition = spiel.style.objectPosition;
    gl.bindTexture(gl.TEXTURE_2D, this.quelle);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, spiel);
    this.schein(w, h);
    const kamera = scene.cameras.main,
      wagen = scene.children.getByName("wagen") as Phaser.GameObjects.Image,
      setze = this.zeichne(bild, null, this.quelle, [w, h]);
    for (const [i, name] of ["schein", "spiegel"].entries()) {
      gl.activeTexture(gl.TEXTURE1 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.ziele[i].tex);
      gl.uniform1i(gl.getUniformLocation(bild, name), 1 + i);
    }
    setze("groesse", w, h);
    setze("rollen", kamera.scrollX, kamera.scrollY);
    setze("zoom", kamera.zoom);
    setze("zeit", (scene.time.now / 1000) % 600);
    setze("ruhig", this.ruhig);
    setze("wagen", wagen.x, wagen.y);
    setze("blick", Math.cos(wagen.rotation), Math.sin(wagen.rotation));
    gl.uniform2fv(gl.getUniformLocation(bild, "lampen"), this.orte);
    gl.uniform1i(gl.getUniformLocation(bild, "zahl"), this.zahl);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
}

export function nachtglanz(scene: Phaser.Scene, kursJetzt: () => { bahn: Anlauf; course: Course }) {
  const blatt = document.createElement("canvas"),
    gl = blatt.getContext("webgl", { alpha: false, antialias: false, powerPreference: "high-performance" });
  if (!gl) return;
  blatt.id = "nachtglanz";
  blatt.style.pointerEvents = "none";
  scene.game.canvas.after(blatt);
  const glanz = new Nachtglanz(scene, blatt, gl);
  const kurs = () => glanz.kurs(kursJetzt().bahn, kursJetzt().course);
  kurs();
  scene.events.on("bahnstart", kurs);
  scene.game.events.on("postrender", glanz.rahmen);
  scene.events.once("shutdown", () => {
    scene.game.events.off("postrender", glanz.rahmen);
    blatt.remove();
  });
}
