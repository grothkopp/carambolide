import type { Anlauf } from "./anfahrten";
import { zufall } from "./anfahrtsbild-gelaende";
import { bandenplan } from "./bandenplan";
import type { Course } from "./hofplan";
import { kursrand } from "./kursrand";
import { bilder, programm, setze, ziel, type GL, type Ziel } from "./livegl";
import type { Quelle } from "./livelicht";
import { GRUNDRISS_FS, SZENE_FS, SZENE_VS } from "./liveszene-glsl";
import type { Stadtdaten } from "./stadtbau";
import { korridorFuer } from "./stadtkorridor";
import { stadtszene } from "./stadtszene";
import { laternenOrte, stadtBauten } from "./stadtwelt";

// The fully live study (`?grafik=live`): nothing is rendered ahead. The city's geometry is built in the browser
// from the course's own data, drawn into the scene's layers for the current view every frame with its materials
// worked out in the shader, and once from straight above as the height map the shadows are marched through.
const UEBER = 160;

// What the city of a course is made of, from the game's own plans; nothing for a course outside the city.
export function stadtdaten(id: string, bahn: Anlauf, course: Course, height: number): Stadtdaten | undefined {
  if (bahn.biom !== "stadt") return;
  const torY = height * 0.6 + course.park[1],
    waende = kursrand(bahn, height, torY),
    info = { bahn, height, id, torY, korridor: korridorFuer(course, height), biom: bahn.biom },
    punkte = waende.flatMap((w) => [w.von, w.bis]),
    x = Math.floor(Math.min(...punkte.map((p) => p.x))) - 168,
    y = Math.floor(Math.min(...punkte.map((p) => p.y))) - 210,
    innen = {
      x,
      y,
      w: Math.ceil(Math.max(...punkte.map((p) => p.x))) - x + 168,
      h: Math.ceil(Math.max(...punkte.map((p) => p.y))) - y + 168,
    };
  return {
    rect: { x: x - UEBER, y: y - UEBER, w: innen.w + 2 * UEBER, h: innen.h + 2 * UEBER },
    height,
    strasse: [...bahn.links, ...[...bahn.rechts].reverse()],
    mitte: bahn.punkte,
    gasse: bahn.abkuerzung?.haus ? { ...bahn.abkuerzung, haus: bahn.abkuerzung.haus } : undefined,
    stuecke: bandenplan(
      waende.filter((w) => !w.bruch && !w.unsichtbar),
      info,
    ),
    bauten: stadtBauten(innen, info, zufall(id)),
    lampen: laternenOrte(info),
  };
}

export function liveszene(gl: GL, daten: Stadtdaten): Quelle {
  const { ecken, lampen } = stadtszene(daten),
    eingaben = ["ort", "norm", "stoff"],
    szene = programm(gl, SZENE_VS, SZENE_FS, eingaben),
    oben = programm(gl, SZENE_VS, GRUNDRISS_FS, eingaben),
    vao = gl.createVertexArray(),
    r = daten.rect,
    karte = [r.x - 60, r.y - 60, r.w + 120, r.h + 120],
    grundriss = ziel(gl, Math.round(karte[2] * 2), Math.round(karte[3] * 2), 1);
  gl.bindVertexArray(vao);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, ecken, gl.STATIC_DRAW);
  for (const [i, zahl, ab] of [
    [0, 3, 0],
    [1, 3, 12],
    [2, 1, 24],
  ]) {
    gl.enableVertexAttribArray(i);
    gl.vertexAttribPointer(i, zahl, gl.FLOAT, false, 28, ab);
  }
  const zeichne = (p: WebGLProgram, nach: Ziel, feld: number[], vonOben: number) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, nach.fbo);
    gl.viewport(0, 0, nach.w, nach.h);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(p);
    setze(gl, p, "feld", feld);
    setze(gl, p, "grundriss", [vonOben]);
    bilder(gl, p, {});
    gl.bindVertexArray(vao);
    gl.drawArrays(gl.TRIANGLES, 0, ecken.length / 7);
  };
  zeichne(oben, grundriss, karte, 1);
  let schichten: Ziel | undefined;
  return {
    lampen,
    karte,
    grundriss: grundriss.tex[0],
    schichten(sicht) {
      const { width, height } = gl.canvas;
      if (schichten?.w !== width || schichten.h !== height) schichten = ziel(gl, width, height, 3);
      zeichne(szene, schichten, sicht, 0);
      return { tex: schichten.tex, feld: sicht };
    },
  };
}
