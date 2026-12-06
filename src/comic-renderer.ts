import type { Course } from "./hofplan";
import { APRON, BOTTOM, DETAIL } from "./bildraum";

import { vertex, fragment, texture, shadowTarget } from "./hoflicht";
import { TRACK_HEIGHT, type SandTracks } from "./fahrspuren";

import { lackRGB } from "./lackiererei";
import { schaden } from "./wagenschaden";
import { loadMeshes } from "./meshbibliothek";

export type Model = {
  mesh: string;
  x: number;
  y: number;
  size: number;
  angle?: number;
  z?: number;
  stretch?: number;
  pitch?: number;
  // Turned about its long axis, about 0.7 of its size above the ground: the car's barrel roll in the workshop.
  roll?: number;
  hingeX?: number;
  hingeZ?: number;
};

type Floor = Model & { clipWidth?: number; landscape?: number; mood?: number; ramp?: number[] };

const SEAMLESS = new Set(["groundIce", "groundJungle", "groundCity", "groundBowl", "groundQuarry"]);
const MOOD: Record<string, number> = { groundJungle: 1, groundIce: 2, groundCity: 3 };

export function yardFloor(course: Course, height: number, suffix = ""): Floor {
  const habitat = "habitat" in course ? course.habitat : course.ground;
  const ramp = course.ground === "groundPressruecken" && "ramp" in course ? course.ramp : undefined;
  return {
    mesh: course.ground + height + suffix,
    x: 0,
    y: 0,
    size: 6,
    landscape: SEAMLESS.has(habitat) ? 2 : 1,
    mood: MOOD[habitat] ?? 0,
    ramp: ramp ? [ramp.foot, height * 0.6 - ramp.lane, ramp.lip, height * 0.6 + ramp.lane] : undefined,
  };
}

function compile(gl: WebGLRenderingContext, type: number, source: string) {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, source);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(sh) ?? "Comic-Shader");
  return sh;
}

export class ComicRenderer {
  readonly canvas = document.createElement("canvas");
  readonly gl = this.canvas.getContext("webgl", {
    antialias: true,
    stencil: true,
    alpha: true,
    premultipliedAlpha: true,
  });
  private shadow!: ReturnType<typeof shadowTarget>;
  private tracks!: WebGLTexture;
  private revision = -1;
  private program!: WebGLProgram;
  private verts!: WebGLBuffer;
  private indices!: WebGLBuffer;
  private meshes!: ReturnType<typeof loadMeshes>["meshes"];
  private uniforms!: Record<string, WebGLUniformLocation>;
  private attributes!: number[];

  load(...libraries: ArrayBuffer[]) {
    const gl = this.gl!;
    this.program = gl.createProgram()!;
    const vs = compile(gl, gl.VERTEX_SHADER, vertex),
      fs = compile(gl, gl.FRAGMENT_SHADER, fragment);
    gl.attachShader(this.program, vs);
    gl.attachShader(this.program, fs);
    gl.linkProgram(this.program);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(this.program) ?? "Comic-Programm");
    gl.useProgram(this.program);
    this.uniforms = Object.fromEntries(
      [
        "viewport",
        "insetX",
        "origin",
        "size",
        "heading",
        "pass",
        "shadows",
        "tread",
        "apron",
        "trackHeight",
        "yardHeight",
        "landscape",
        "mood",
        "rampRect",
        "stretch",
        "hinge",
        "roll",
        "lack",
        "schaden",
      ].map((name) => [name, gl.getUniformLocation(this.program, name)!]),
    );
    this.attributes = ["position", "normal", "pigment"].map((name) =>
      gl.getAttribLocation(this.program, name),
    );
    this.attributes.forEach((i) => gl.enableVertexAttribArray(i));
    const buffers = loadMeshes(gl, libraries);
    this.verts = buffers.verts;
    this.indices = buffers.indices;
    this.meshes = buffers.meshes;
    // The exported yard ends with eight tread plates and their edge stripes, two sides and an end cap.
    const deckIndices = (8 * 3 + 3) * 6;
    for (const height of [180, 240]) {
      const key = "groundDock" + height;
      const [base, offset, count] = this.meshes[key];
      this.meshes[key + "-yard"] = [base, offset, count - deckIndices, 0];
      this.meshes[key + "-deck"] = [base, offset + (count - deckIndices) * 2, deckIndices, 0];
    }
    this.shadow = shadowTarget(gl);
    this.tracks = texture(gl, true);
    this.revision = -1;
    gl.uniform1i(this.uniforms.shadows, 0);
    gl.uniform1i(this.uniforms.tread, 1);
    gl.uniform1f(this.uniforms.apron, APRON);
    gl.uniform1f(this.uniforms.trackHeight, TRACK_HEIGHT);
  }

  private draw(models: Model[], pass: number) {
    const gl = this.gl!,
      u = this.uniforms;
    gl.uniform1f(u.pass, pass);
    for (const model of models) {
      const [base, index, count, lines] = this.meshes[model.mesh];
      gl.vertexAttribPointer(this.attributes[0], 3, gl.SHORT, false, 12, base);
      gl.vertexAttribPointer(this.attributes[1], 3, gl.BYTE, true, 12, base + 6);
      gl.vertexAttribPointer(this.attributes[2], 3, gl.UNSIGNED_BYTE, true, 12, base + 9);
      gl.uniform3f(u.origin, model.x, model.y + APRON, model.z ?? 0);
      gl.uniform1f(u.size, model.size);
      const wagen = model.mesh === "car";
      gl.uniform3f(u.lack, wagen ? lackRGB[0] : -1, lackRGB[1], lackRGB[2]);
      gl.uniform1f(u.schaden, Number(wagen) * schaden.stufe);
      this.pose(model);
      if (pass === 2) gl.drawElements(gl.LINES, lines, gl.UNSIGNED_SHORT, index + count * 2);
      else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, index);
    }
  }

  // How the model stands: stretched, pitched about its hinge, rolled about its long axis, turned to its heading.
  private pose(model: Model) {
    const gl = this.gl!,
      u = this.uniforms,
      { pitch = 0, roll = 0, angle = 0 } = model;
    gl.uniform4f(u.hinge, model.hingeX ?? 0, model.hingeZ ?? 0, Math.cos(pitch), Math.sin(pitch));
    gl.uniform1f(u.stretch, model.stretch ?? 1);
    gl.uniform3f(u.roll, Math.cos(roll), Math.sin(roll), model.size * 0.7);
    gl.uniform2f(u.heading, Math.cos(angle), Math.sin(angle));
  }

  private drawGround(ground: Floor, width: number, insetX: number) {
    const gl = this.gl!;
    // Keep the baked panorama visible underneath models crossing either side of the court.
    if (insetX > 0) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(insetX * DETAIL, 0, width * DETAIL, this.canvas.height);
      gl.clearColor(0, 0, 0, ground.landscape ? 0 : 1);
      gl.clear(gl.COLOR_BUFFER_BIT);
    }
    this.draw([ground], 4);
    gl.disable(gl.SCISSOR_TEST);
  }

  private uploadTracks(tracks: SandTracks) {
    const gl = this.gl!;
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.tracks);
    if (this.revision !== tracks.revision) {
      tracks.compose();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tracks.texture.canvas);
      this.revision = tracks.revision;
    }
  }

  private setFloor(ground: Floor | null, height: number) {
    const gl = this.gl!;
    gl.uniform1f(this.uniforms.landscape, ground?.landscape ?? 0);
    gl.uniform1f(this.uniforms.mood, ground?.mood ?? 0);
    gl.uniform1f(this.uniforms.yardHeight, height);
    gl.uniform4fv(this.uniforms.rampRect, ground?.ramp ?? [-100, -100, -100, -100]);
  }

  render(
    layer: CanvasRenderingContext2D,
    height: number,
    models: Model[],
    ground: Floor | null,
    tracks: SandTracks,
  ) {
    const width = layer.canvas.width / DETAIL;
    const groundWidth = ground?.clipWidth ?? width;
    const gl = this.gl!,
      h = height + APRON + BOTTOM;
    if (this.canvas.width !== width * DETAIL || this.canvas.height !== h * DETAIL) {
      this.canvas.width = width * DETAIL;
      this.canvas.height = h * DETAIL;
    }
    this.uploadTracks(tracks);
    const insetX = (width - groundWidth) / 2;
    gl.uniform1f(this.uniforms.insetX, insetX);
    this.setFloor(ground, height);
    gl.uniform2f(this.uniforms.viewport, width, h);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.depthMask(true);
    gl.disable(gl.BLEND);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.tracks);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.shadow.fbo);
    gl.viewport(0, 0, 1024, 1024);
    gl.clearColor(0, 0, 0, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (ground) this.draw([ground], 3);
    this.draw(models, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, this.shadow.map);
    gl.clearColor(0, 0, 0, ground && !ground.landscape && groundWidth === width ? 1 : 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    if (ground) this.drawGround(ground, groundWidth, insetX);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 1);
    this.draw(models, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.draw(models, 2);
    layer.drawImage(this.canvas, 0, 0);
  }

  destroy() {
    const gl = this.gl;
    if (!gl) return;
    gl.deleteTexture(this.shadow?.map);
    gl.deleteFramebuffer(this.shadow?.fbo);
    gl.deleteRenderbuffer(this.shadow?.depth);
    gl.deleteTexture(this.tracks);
    gl.deleteBuffer(this.verts);
    gl.deleteBuffer(this.indices);
    gl.deleteProgram(this.program);
  }
}
