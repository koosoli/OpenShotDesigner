import { describe, expect, it } from 'vitest';
import { ModelImportError, modelFormatForName, parseGlb, parseModel, parseObj } from '../modelImport';

const CUBE_OBJ = `
# unit cube, quad faces, one material
newmtl paint
Kd 1 0 0
v 0 0 0
v 1 0 0
v 1 1 0
v 0 1 0
v 0 0 1
v 1 0 1
v 1 1 1
v 0 1 1
vt 0 0
vt 1 0
vt 1 1
vt 0 1
usemtl paint
f 1/1 2/2 3/3 4/4
f 5/1 8/4 7/3 6/2
f 1/1 5/2 6/3 2/4
f 2/1 6/2 7/3 3/4
f 3/1 7/2 8/3 4/4
f 4/1 8/2 5/3 1/4
`;

describe('parseObj', () => {
  it('triangulates quads, keeps UVs/material colour, computes normals', () => {
    const mesh = parseObj(CUBE_OBJ);
    expect(mesh.format).toBe('obj');
    expect(mesh.triangleCount).toBe(12);
    expect(mesh.bounds).toEqual({ min: [0, 0, 0], max: [1, 1, 1] });
    expect(mesh.uvs).not.toBeNull();
    expect(mesh.parts).toHaveLength(1);
    expect(mesh.parts[0].color).toBe('#ff0000');
    // Computed normals are unit length.
    const [nx, ny, nz] = mesh.normals;
    expect(Math.hypot(nx, ny, nz)).toBeCloseTo(1);
  });

  it('supports negative indices and v//vn faces', () => {
    const mesh = parseObj(`
v 0 0 0
v 2 0 0
v 0 3 0
vn 0 0 1
f -3//1 -2//1 -1//1
`);
    expect(mesh.triangleCount).toBe(1);
    expect(mesh.bounds.max).toEqual([2, 3, 0]);
    expect(mesh.uvs).toBeNull();
    expect(Array.from(mesh.normals.slice(0, 3))).toEqual([0, 0, 1]);
  });

  it('rejects a file with no faces', () => {
    expect(() => parseObj('v 0 0 0\n')).toThrow(ModelImportError);
  });
});

/** Minimal GLB: one indexed triangle, translated node, red PBR material. */
function makeGlb(): Uint8Array {
  const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const uvs = new Float32Array([0, 0, 1, 0, 0, 1]);
  const indices = new Uint16Array([0, 1, 2]);
  const bin = new Uint8Array(positions.byteLength + uvs.byteLength + indices.byteLength);
  bin.set(new Uint8Array(positions.buffer), 0);
  bin.set(new Uint8Array(uvs.buffer), positions.byteLength);
  bin.set(new Uint8Array(indices.buffer), positions.byteLength + uvs.byteLength);
  const json = {
    asset: { version: '2.0' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, translation: [10, 2, 3] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, TEXCOORD_0: 1 }, indices: 2, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorFactor: [0, 1, 0, 1], roughnessFactor: 0.25, metallicFactor: 0.5 } }],
    buffers: [{ byteLength: bin.byteLength }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: positions.byteLength },
      { buffer: 0, byteOffset: positions.byteLength, byteLength: uvs.byteLength },
      { buffer: 0, byteOffset: positions.byteLength + uvs.byteLength, byteLength: indices.byteLength },
    ],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' },
      { bufferView: 1, componentType: 5126, count: 3, type: 'VEC2' },
      { bufferView: 2, componentType: 5123, count: 3, type: 'SCALAR' },
    ],
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const pad = (n: number) => (4 - (n % 4)) % 4;
  const total = 12 + 8 + jsonBytes.length + pad(jsonBytes.length) + 8 + bin.length + pad(bin.length);
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  let at = 12;
  view.setUint32(at, jsonBytes.length + pad(jsonBytes.length), true);
  view.setUint32(at + 4, 0x4e4f534a, true);
  out.set(jsonBytes, at + 8);
  out.fill(0x20, at + 8 + jsonBytes.length, at + 8 + jsonBytes.length + pad(jsonBytes.length));
  at += 8 + jsonBytes.length + pad(jsonBytes.length);
  view.setUint32(at, bin.length + pad(bin.length), true);
  view.setUint32(at + 4, 0x004e4942, true);
  out.set(bin, at + 8);
  return out;
}

describe('parseGlb / glTF', () => {
  it('reads accessors, node translation and PBR material', () => {
    const mesh = parseGlb(makeGlb());
    expect(mesh.format).toBe('glb');
    expect(mesh.triangleCount).toBe(1);
    expect(mesh.bounds.min).toEqual([10, 2, 3]);
    expect(mesh.bounds.max).toEqual([11, 3, 3]);
    expect(mesh.parts[0].color).toBe('#00ff00');
    expect(mesh.parts[0].roughness).toBe(0.25);
    expect(mesh.parts[0].metalness).toBe(0.5);
    expect(mesh.uvs).not.toBeNull();
    // No NORMAL attribute: computed, facing +Z.
    expect(mesh.normals[2]).toBeCloseTo(1);
  });

  it('supports .gltf with an embedded data-URI buffer', () => {
    const positions = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
    const base64 = btoa(String.fromCharCode(...new Uint8Array(positions.buffer)));
    const gltf = JSON.stringify({
      asset: { version: '2.0' },
      scenes: [{ nodes: [0] }],
      nodes: [{ mesh: 0 }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      buffers: [{ byteLength: positions.byteLength, uri: `data:application/octet-stream;base64,${base64}` }],
      bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: positions.byteLength }],
      accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
    });
    const mesh = parseModel(new TextEncoder().encode(gltf), 'gltf');
    expect(mesh.triangleCount).toBe(1);
  });

  it('rejects .gltf with an external buffer', () => {
    const gltf = JSON.stringify({
      asset: { version: '2.0' },
      buffers: [{ byteLength: 36, uri: 'model.bin' }],
      bufferViews: [{ buffer: 0, byteLength: 36 }],
      accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3' }],
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      nodes: [{ mesh: 0 }],
      scenes: [{ nodes: [0] }],
    });
    expect(() => parseModel(new TextEncoder().encode(gltf), 'gltf'))
      .toThrowError(expect.objectContaining({ message: 'external-buffer' }));
  });
});

describe('modelFormatForName', () => {
  it('maps extensions and rejects FBX', () => {
    expect(modelFormatForName('chair.OBJ')).toBe('obj');
    expect(modelFormatForName('chair.glb')).toBe('glb');
    expect(modelFormatForName('chair.gltf')).toBe('gltf');
    expect(modelFormatForName('chair.fbx')).toBeNull();
  });
});
