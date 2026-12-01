import { APRON, BOTTOM, DETAIL, WIDTH } from "./bildraum";

const vertex = `
attribute vec3 position, normal, pigment;
uniform vec2 viewport, heading;
uniform vec3 origin;
uniform float size;
uniform mediump float pass;
varying mediump vec3 ink;
void main(){
  vec3 p = position * (size / 128.0);
  vec2 xy = vec2(heading.x*p.x-heading.y*p.y, heading.y*p.x+heading.x*p.y);
  vec3 n = vec3(heading.x*normal.x-heading.y*normal.y, heading.y*normal.x+heading.x*normal.y,normal.z);
  float z = origin.z + p.z;
  vec2 ground = origin.xy + vec2(xy.x,-xy.y*.78);
  vec2 point = ground + vec2(0.,-z*.74);
  if(pass==1.) point=ground+vec2(.72,-.36)*z;
  float depth=(ground.y*.74+z*.78)/700.;
  gl_Position=vec4(point.x*2./viewport.x-1.,1.-point.y*2./viewport.y,-depth,1.);
  float light=dot(n,normalize(vec3(-.55,-.55,.85)));
  float band=smoothstep(.04,.18,light)*.18+smoothstep(.47,.60,light)*.17;
  ink=pigment*(vec3(.69,.65,.69)+band);
}`;
const fragment = `
precision mediump float;
uniform float pass;
varying mediump vec3 ink;
void main(){
  if(pass==1.) gl_FragColor=vec4(.13,.075,.22,.33);
  else if(pass==2.) gl_FragColor=vec4(.16,.10,.21,.65);
  else gl_FragColor=vec4(ink,1.);
}`;

type Slice = [vertexOffset: number, indexOffset: number, triangleIndices: number, lineIndices: number];
type Header = { meshes: Record<string, Slice>; vertices: number };
export type Model = { mesh: string; x: number; y: number; size: number; angle?: number; z?: number };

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
      ["viewport", "origin", "size", "heading", "pass"].map((name) => [
        name,
        gl.getUniformLocation(this.program, name)!,
      ]),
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
      gl.uniform2f(u.heading, Math.cos(model.angle ?? 0), Math.sin(model.angle ?? 0));
      if (pass === 2) gl.drawElements(gl.LINES, lines, gl.UNSIGNED_SHORT, index + count * 2);
      else gl.drawElements(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, index);
    }
  }

  render(layer: CanvasRenderingContext2D, height: number, models: Model[], ground?: Model) {
    const gl = this.gl!;
    const h = height + APRON + BOTTOM;
    if (this.canvas.width !== WIDTH * DETAIL || this.canvas.height !== h * DETAIL) {
      this.canvas.width = WIDTH * DETAIL;
      this.canvas.height = h * DETAIL;
    }
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.uniform2f(this.uniforms.viewport, WIDTH, h);
    gl.clearColor(0, 0, 0, 0);
    gl.stencilMask(255);
    gl.depthMask(true);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.BLEND);
    if (ground) this.draw([ground], 0);
    // Stencil clips overlapping shadow triangles to a single translucent impression.
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.STENCIL_TEST);
    gl.stencilFunc(gl.EQUAL, 0, 255);
    gl.stencilOp(gl.KEEP, gl.KEEP, gl.INCR);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.draw(models, 1);
    gl.disable(gl.STENCIL_TEST);
    gl.disable(gl.BLEND);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    gl.polygonOffset(1, 1);
    this.draw(models, 0);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.enable(gl.BLEND);
    this.draw(models, 2);
    layer.clearRect(0, 0, layer.canvas.width, layer.canvas.height);
    layer.drawImage(this.canvas, 0, 0);
  }

  destroy() {
    const gl = this.gl;
    if (!gl) return;
    gl.deleteBuffer(this.verts);
    gl.deleteBuffer(this.indices);
    gl.deleteProgram(this.program);
  }
}
