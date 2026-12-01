import { APRON, BOTTOM, DETAIL } from "./bildraum";

import { vertex, fragment, texture, shadowTarget } from "./hoflicht";
import { TRACK_HEIGHT, type SandTracks } from "./fahrspuren";

type Slice = [vertexOffset: number, indexOffset: number, triangleIndices: number, lineIndices: number];
type Header = { meshes: Record<string, Slice>; vertices: number };
export type Model = {
  mesh: string;
  x: number;
  y: number;
  size: number;
  angle?: number;
  z?: number;
  stretch?: number;
  pitch?: number;
  hingeX?: number;
  hingeZ?: number;
};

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
  private meshes!: Record<string, Slice>;
  private uniforms!: Record<string, WebGLUniformLocation>;
  private attributes!: number[];

  load(data: ArrayBuffer) {
    const gl = this.gl!;
    const headerSize = new DataView(data).getUint32(0, true);
    const header: Header = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, headerSize)));
    this.meshes = header.meshes;
    const start = 4 + headerSize;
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
        "origin",
        "size",
        "heading",
        "pass",
        "shadows",
        "tread",
        "apron",
        "trackHeight",
        "stretch",
        "hinge",
      ].map((name) => [name, gl.getUniformLocation(this.program, name)!]),
    );
    this.attributes = ["position", "normal", "pigment"].map((name) =>
      gl.getAttribLocation(this.program, name),
    );
    this.attributes.forEach((i) => gl.enableVertexAttribArray(i));
    this.verts = gl.createBuffer()!;
    gl.bindBuffer(gl.ARRAY_BUFFER, this.verts);
    gl.bufferData(gl.ARRAY_BUFFER, new Uint8Array(data, start, header.vertices), gl.STATIC_DRAW);
    this.indices = gl.createBuffer()!;
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indices);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint8Array(data, start + header.vertices), gl.STATIC_DRAW);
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
      gl.uniform4f(
        u.hinge,
        model.hingeX ?? 0,
        model.hingeZ ?? 0,
        Math.cos(model.pitch ?? 0),
        Math.sin(model.pitch ?? 0),
      );
      gl.uniform1f(u.stretch, model.stretch ?? 1);
      gl.uniform2f(u.heading, Math.cos(model.angle ?? 0), Math.sin(model.angle ?? 0));
      if (pass === 2) gl.drawElements(gl.LINES, lines, gl.UNSIGNED_SHORT, index + count * 2);
      else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, index);
    }
  }

  render(
    layer: CanvasRenderingContext2D,
    height: number,
    models: Model[],
    ground: Model,
    tracks: SandTracks,
  ) {
    const width = layer.canvas.width / DETAIL;
    const gl = this.gl!,
      h = height + APRON + BOTTOM;
    if (this.canvas.width !== width * DETAIL || this.canvas.height !== h * DETAIL) {
      this.canvas.width = width * DETAIL;
      this.canvas.height = h * DETAIL;
    }
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.tracks);
    if (this.revision !== tracks.revision) {
      tracks.compose();
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tracks.texture.canvas);
      this.revision = tracks.revision;
    }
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
    this.draw([ground], 3);
    this.draw(models, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.bindTexture(gl.TEXTURE_2D, this.shadow.map);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    this.draw([ground], 4);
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
