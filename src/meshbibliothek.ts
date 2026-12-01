type Slice = [vertexOffset: number, indexOffset: number, triangleIndices: number, lineIndices: number];
type Header = { meshes: Record<string, Slice>; vertices: number };

function upload(gl: WebGLRenderingContext, target: number, chunks: Uint8Array[]) {
  const buffer = gl.createBuffer()!;
  gl.bindBuffer(target, buffer);
  gl.bufferData(
    target,
    chunks.reduce((sum, chunk) => sum + chunk.byteLength, 0),
    gl.STATIC_DRAW,
  );
  let offset = 0;
  for (const chunk of chunks) {
    gl.bufferSubData(target, offset, chunk);
    offset += chunk.byteLength;
  }
  return buffer;
}

export function loadMeshes(gl: WebGLRenderingContext, libraries: ArrayBuffer[]) {
  const meshes: Record<string, Slice> = {};
  const vertices: Uint8Array[] = [],
    indices: Uint8Array[] = [];
  let vertexOffset = 0,
    indexOffset = 0;
  for (const data of libraries) {
    const size = new DataView(data).getUint32(0, true);
    const header = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 4, size))) as Header;
    const vertex = new Uint8Array(data, 4 + size, header.vertices);
    const index = new Uint8Array(data, 4 + size + header.vertices);
    for (const [name, [base, offset, triangles, lines]] of Object.entries(header.meshes))
      meshes[name] = [vertexOffset + base, indexOffset + offset, triangles, lines];
    vertices.push(vertex);
    indices.push(index);
    vertexOffset += vertex.byteLength;
    indexOffset += index.byteLength;
  }
  return {
    meshes,
    verts: upload(gl, gl.ARRAY_BUFFER, vertices),
    indices: upload(gl, gl.ELEMENT_ARRAY_BUFFER, indices),
  };
}
