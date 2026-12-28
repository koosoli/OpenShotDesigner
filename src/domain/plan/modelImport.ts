/**
 * Imported 3D models: OBJ and glTF (binary .glb, or .gltf with embedded
 * data-URI buffers) parsed into one triangle mesh the scene preview can draw.
 *
 * Deliberately no three.js: the preview renderer is a small custom WebGL
 * pipeline, and these two formats cover what people actually export from
 * Blender/SketchUp for a set piece. FBX is not supported (no parser library
 * in the bundle; the format is proprietary and versioned) — the UI says so
 * and points at OBJ/GLB instead. A .gltf that references external .bin or
 * texture files is rejected with a clear message: only the single file the
 * user picked is available, so external siblings cannot be resolved.
 *
 * Model space is Y-up as authored (both formats' convention), units read as
 * metres. `parts` keeps one entry per material so multi-material models keep
 * their colours; the top-level arrays are the merged mesh for bounds/tests.
 */

export type ModelFormat = 'obj' | 'glb' | 'gltf';

export interface ModelMeshPart {
  positions: Float32Array;
  normals: Float32Array;
  /** UVs per vertex, or null when the source had none. */
  uvs: Float32Array | null;
  indices: Uint32Array;
  /** Base colour as #rrggbb, when the material named one. */
  color?: string;
  roughness?: number;
  metalness?: number;
}

export interface ModelMesh {
  format: ModelFormat;
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array | null;
  indices: Uint32Array;
  parts: ModelMeshPart[];
  bounds: { min: [number, number, number]; max: [number, number, number] };
  /** First base-colour texture embedded in the file (GLB), if any. */
  embeddedTexture?: { bytes: Uint8Array; mimeType: string };
  triangleCount: number;
}

/** Refuse meshes that would stall the preview rebuild on every edit. */
export const MAX_MODEL_TRIANGLES = 1_000_000;

export class ModelImportError extends Error {}

export function modelFormatForName(name: string): ModelFormat | null {
  const lower = name.toLowerCase();
  if (lower.endsWith('.obj')) return 'obj';
  if (lower.endsWith('.glb')) return 'glb';
  if (lower.endsWith('.gltf')) return 'gltf';
  return null;
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v));
const rgbHex = (r: number, g: number, b: number) =>
  '#' + [r, g, b].map((c) => Math.round(clamp01(c) * 255).toString(16).padStart(2, '0')).join('');

/** Smooth vertex normals from indexed triangles (area-weighted). */
function computeNormals(positions: Float32Array, indices: Uint32Array): Float32Array {
  const normals = new Float32Array(positions.length);
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const [a, b, c] = [indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3];
    const ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2];
    const vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const at of [a, b, c]) { normals[at] += nx; normals[at + 1] += ny; normals[at + 2] += nz; }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const len = Math.hypot(normals[i], normals[i + 1], normals[i + 2]);
    if (len > 0) { normals[i] /= len; normals[i + 1] /= len; normals[i + 2] /= len; }
    else normals[i + 1] = 1;
  }
  return normals;
}

function finishMesh(format: ModelFormat, parts: ModelMeshPart[], embeddedTexture?: ModelMesh['embeddedTexture']): ModelMesh {
  const usable = parts.filter((part) => part.indices.length >= 3);
  if (!usable.length) throw new ModelImportError('no-triangles');
  const triangleCount = usable.reduce((sum, part) => sum + part.indices.length / 3, 0);
  if (triangleCount > MAX_MODEL_TRIANGLES) throw new ModelImportError('too-many-triangles');
  for (const part of usable) {
    if (part.normals.length !== part.positions.length) part.normals = computeNormals(part.positions, part.indices);
  }
  const vertexTotal = usable.reduce((sum, part) => sum + part.positions.length / 3, 0);
  const positions = new Float32Array(vertexTotal * 3);
  const normals = new Float32Array(vertexTotal * 3);
  const hasUvs = usable.every((part) => part.uvs);
  const uvs = hasUvs ? new Float32Array(vertexTotal * 2) : null;
  const indices = new Uint32Array(triangleCount * 3);
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  let vAt = 0, iAt = 0;
  for (const part of usable) {
    positions.set(part.positions, vAt * 3);
    normals.set(part.normals, vAt * 3);
    if (uvs && part.uvs) uvs.set(part.uvs, vAt * 2);
    for (const index of part.indices) indices[iAt++] = index + vAt;
    for (let i = 0; i < part.positions.length; i += 3) {
      for (let axis = 0; axis < 3; axis++) {
        const value = part.positions[i + axis];
        if (!Number.isFinite(value)) throw new ModelImportError('non-finite-vertex');
        min[axis] = Math.min(min[axis], value);
        max[axis] = Math.max(max[axis], value);
      }
    }
    vAt += part.positions.length / 3;
  }
  return { format, positions, normals, uvs, indices, parts: usable, bounds: { min, max }, embeddedTexture, triangleCount };
}

// --------------------------------------------------------------------- OBJ

interface ObjMaterial { color?: string; roughness?: number }

export function parseObj(text: string): ModelMesh {
  const verts: number[][] = [];
  const texCoords: number[][] = [];
  const vertNormals: number[][] = [];
  const materials = new Map<string, ObjMaterial>();
  let currentMaterial: string | undefined;
  // One builder per material name; vertices deduped by v/vt/vn triple.
  const builders = new Map<string, {
    positions: number[]; normals: number[]; uvs: number[]; indices: number[];
    seen: Map<string, number>; hasUv: boolean; hasNormal: boolean;
  }>();
  const builderFor = (name: string) => {
    let builder = builders.get(name);
    if (!builder) {
      builder = { positions: [], normals: [], uvs: [], indices: [], seen: new Map(), hasUv: true, hasNormal: true };
      builders.set(name, builder);
    }
    return builder;
  };
  const resolve = (raw: string, count: number): number => {
    const n = Number(raw);
    if (!Number.isInteger(n) || n === 0) throw new ModelImportError('bad-obj-index');
    const index = n > 0 ? n - 1 : count + n;
    if (index < 0 || index >= count) throw new ModelImportError('bad-obj-index');
    return index;
  };

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const [keyword, ...rest] = line.split(/\s+/);
    if (keyword === 'v') verts.push(rest.slice(0, 3).map(Number));
    else if (keyword === 'vt') texCoords.push(rest.slice(0, 2).map(Number));
    else if (keyword === 'vn') vertNormals.push(rest.slice(0, 3).map(Number));
    else if (keyword === 'newmtl') {
      currentMaterial = rest.join(' ');
      if (!materials.has(currentMaterial)) materials.set(currentMaterial, {});
    } else if (keyword === 'Kd' && currentMaterial !== undefined) {
      const [r, g, b] = rest.map(Number);
      if ([r, g, b].every(Number.isFinite)) materials.get(currentMaterial)!.color = rgbHex(r, g, b);
    } else if (keyword === 'Ns' && currentMaterial !== undefined) {
      // MTL shininess 0..1000 -> roughness approximation.
      const ns = Number(rest[0]);
      if (Number.isFinite(ns)) materials.get(currentMaterial)!.roughness = clamp01(1 - Math.sqrt(clamp01(ns / 1000)));
    } else if (keyword === 'usemtl') {
      currentMaterial = rest.join(' ') || undefined;
    } else if (keyword === 'f') {
      const builder = builderFor(currentMaterial ?? '');
      const corners = rest.map((token) => {
        const [v, vt, vn] = token.split('/');
        const vi = resolve(v, verts.length);
        const ti = vt ? resolve(vt, texCoords.length) : -1;
        const ni = vn ? resolve(vn, vertNormals.length) : -1;
        if (ti < 0) builder.hasUv = false;
        if (ni < 0) builder.hasNormal = false;
        const key = `${vi}/${ti}/${ni}`;
        let at = builder.seen.get(key);
        if (at === undefined) {
          at = builder.positions.length / 3;
          builder.seen.set(key, at);
          builder.positions.push(...verts[vi]);
          builder.uvs.push(ti >= 0 ? texCoords[ti][0] : 0, ti >= 0 ? 1 - texCoords[ti][1] : 0);
          builder.normals.push(...(ni >= 0 ? vertNormals[ni] : [0, 0, 0]));
        }
        return at;
      });
      // Fan triangulation; OBJ faces may be quads or n-gons.
      for (let i = 1; i + 1 < corners.length; i++) builder.indices.push(corners[0], corners[i], corners[i + 1]);
    }
    // mtllib / o / g / s and anything else: external .mtl files are not read
    // (only the picked file is available); inline newmtl/Kd above still works.
  }

  const parts: ModelMeshPart[] = [...builders.entries()].map(([name, builder]) => {
    const material = materials.get(name);
    const positions = new Float32Array(builder.positions);
    const indices = new Uint32Array(builder.indices);
    return {
      positions,
      normals: builder.hasNormal ? new Float32Array(builder.normals) : computeNormals(positions, indices),
      uvs: builder.hasUv && builder.uvs.length ? new Float32Array(builder.uvs) : null,
      indices,
      color: material?.color,
      roughness: material?.roughness,
    };
  });
  return finishMesh('obj', parts);
}

// -------------------------------------------------------------------- glTF

type Json = Record<string, unknown>;
const asArray = (value: unknown): Json[] => (Array.isArray(value) ? value as Json[] : []);
const asNumbers = (value: unknown): number[] =>
  (Array.isArray(value) ? value.filter((n): n is number => typeof n === 'number') : []);

const COMPONENT_READERS: Record<number, { size: number; read: (view: DataView, at: number) => number; normalizedScale?: number }> = {
  5120: { size: 1, read: (v, at) => v.getInt8(at), normalizedScale: 127 },
  5121: { size: 1, read: (v, at) => v.getUint8(at), normalizedScale: 255 },
  5122: { size: 2, read: (v, at) => v.getInt16(at, true), normalizedScale: 32767 },
  5123: { size: 2, read: (v, at) => v.getUint16(at, true), normalizedScale: 65535 },
  5125: { size: 4, read: (v, at) => v.getUint32(at, true) },
  5126: { size: 4, read: (v, at) => v.getFloat32(at, true) },
};
const TYPE_COMPONENTS: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };

function decodeDataUri(uri: string): Uint8Array {
  const comma = uri.indexOf(',');
  if (comma < 0) throw new ModelImportError('bad-data-uri');
  const meta = uri.slice(0, comma);
  const data = uri.slice(comma + 1);
  if (meta.endsWith(';base64')) {
    const binary = atob(data);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  return new TextEncoder().encode(decodeURIComponent(data));
}

/** Column-major 4x4 helpers (glTF node matrices are column-major). */
type Mat4 = number[];
const IDENTITY: Mat4 = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];
function multiply(a: Mat4, b: Mat4): Mat4 {
  const out = new Array(16).fill(0);
  for (let col = 0; col < 4; col++) for (let row = 0; row < 4; row++) {
    let sum = 0;
    for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k];
    out[col * 4 + row] = sum;
  }
  return out;
}
function nodeMatrix(node: Json): Mat4 {
  const matrix = asNumbers(node.matrix);
  if (matrix.length === 16) return matrix;
  const [tx, ty, tz] = [...asNumbers(node.translation), 0, 0, 0];
  const [qx, qy, qz, qw] = [...asNumbers(node.rotation), 0, 0, 0, 1];
  const [sx, sy, sz] = [...asNumbers(node.scale), 1, 1, 1];
  const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
  const xx = qx * x2, xy = qx * y2, xz = qx * z2, yy = qy * y2, yz = qy * z2, zz = qz * z2;
  const wx = qw * x2, wy = qw * y2, wz = qw * z2;
  // Rotation columns, each scaled by its axis scale, then translation.
  return [
    (1 - (yy + zz)) * sx, (xy + wz) * sx, (xz - wy) * sx, 0,
    (xy - wz) * sy, (1 - (xx + zz)) * sy, (yz + wx) * sy, 0,
    (xz + wy) * sz, (yz - wx) * sz, (1 - (xx + yy)) * sz, 0,
    tx, ty, tz, 1,
  ];
}
const applyPoint = (m: Mat4, x: number, y: number, z: number): [number, number, number] => [
  m[0] * x + m[4] * y + m[8] * z + m[12],
  m[1] * x + m[5] * y + m[9] * z + m[13],
  m[2] * x + m[6] * y + m[10] * z + m[14],
];
/** Inverse-transpose of the upper 3x3, for normals under non-uniform scale. */
function normalMatrix(m: Mat4): number[] {
  const [a, b, c, d, e, f, g, h, i] = [m[0], m[4], m[8], m[1], m[5], m[9], m[2], m[6], m[10]];
  const det = a * (e * i - f * h) - b * (d * i - f * g) + c * (d * h - e * g);
  if (!det || !Number.isFinite(det)) return [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const inv = 1 / det;
  // Cofactor matrix = inverse-transpose.
  return [
    (e * i - f * h) * inv, (c * h - b * i) * inv, (b * f - c * e) * inv,
    (f * g - d * i) * inv, (a * i - c * g) * inv, (c * d - a * f) * inv,
    (d * h - e * g) * inv, (b * g - a * h) * inv, (a * e - b * d) * inv,
  ];
}

export function parseGltf(json: Json, binaryChunk: Uint8Array | null, format: 'glb' | 'gltf'): ModelMesh {
  const buffers = asArray(json.buffers).map((buffer, index) => {
    const uri = typeof buffer.uri === 'string' ? buffer.uri : undefined;
    if (!uri) {
      if (index === 0 && binaryChunk) return binaryChunk;
      throw new ModelImportError('external-buffer');
    }
    if (uri.startsWith('data:')) return decodeDataUri(uri);
    throw new ModelImportError('external-buffer');
  });
  if (!buffers.length && binaryChunk) buffers.push(binaryChunk);
  const bufferViews = asArray(json.bufferViews);
  const accessors = asArray(json.accessors);

  const readAccessor = (index: number): { values: Float32Array; components: number; count: number } => {
    const accessor = accessors[index];
    if (!accessor || accessor.sparse) throw new ModelImportError('unsupported-accessor');
    const view = bufferViews[Number(accessor.bufferView ?? 0)];
    const buffer = buffers[Number(view?.buffer ?? 0)];
    if (!view || !buffer) throw new ModelImportError('unsupported-accessor');
    const reader = COMPONENT_READERS[Number(accessor.componentType)];
    const components = TYPE_COMPONENTS[String(accessor.type)] ?? 0;
    const count = Number(accessor.count ?? 0);
    if (!reader || !components || !count) throw new ModelImportError('unsupported-accessor');
    const stride = Number(view.byteStride ?? reader.size * components);
    const start = Number(view.byteOffset ?? 0) + Number(accessor.byteOffset ?? 0);
    const dataView = new DataView(buffer.buffer, buffer.byteOffset, buffer.byteLength);
    const values = new Float32Array(count * components);
    for (let i = 0; i < count; i++) {
      for (let c = 0; c < components; c++) {
        let value = reader.read(dataView, start + i * stride + c * reader.size);
        if (accessor.normalized && reader.normalizedScale) {
          value = Math.max(-1, value / reader.normalizedScale);
        }
        values[i * components + c] = value;
      }
    }
    return { values, components, count };
  };

  const materials = asArray(json.materials);
  const textures = asArray(json.textures);
  const images = asArray(json.images);
  let embeddedTexture: ModelMesh['embeddedTexture'];
  const textureImage = (material: Json | undefined) => {
    if (embeddedTexture || !material) return;
    const pbr = (material.pbrMetallicRoughness ?? {}) as Json;
    const baseColorTexture = pbr.baseColorTexture as Json | undefined;
    const texture = baseColorTexture ? textures[Number(baseColorTexture.index ?? -1)] : undefined;
    const image = texture ? images[Number(texture.source ?? -1)] : undefined;
    if (!image) return;
    const mimeType = typeof image.mimeType === 'string' ? image.mimeType : 'image/png';
    if (typeof image.uri === 'string' && image.uri.startsWith('data:')) {
      embeddedTexture = { bytes: decodeDataUri(image.uri), mimeType };
    } else if (image.bufferView !== undefined) {
      const view = bufferViews[Number(image.bufferView)];
      const buffer = buffers[Number(view?.buffer ?? 0)];
      if (view && buffer) {
        const start = Number(view.byteOffset ?? 0);
        embeddedTexture = { bytes: buffer.slice(start, start + Number(view.byteLength ?? 0)), mimeType };
      }
    }
    // External texture files are skipped, not fatal: colour still renders.
  };

  const meshes = asArray(json.meshes);
  const parts: ModelMeshPart[] = [];
  const addPrimitive = (primitive: Json, matrix: Mat4) => {
    const mode = Number(primitive.mode ?? 4);
    if (![4, 5, 6].includes(mode)) return; // points/lines carry no surface
    const attributes = (primitive.attributes ?? {}) as Json;
    if (attributes.POSITION === undefined) return;
    const positionData = readAccessor(Number(attributes.POSITION));
    const normalData = attributes.NORMAL !== undefined ? readAccessor(Number(attributes.NORMAL)) : null;
    const uvData = attributes.TEXCOORD_0 !== undefined ? readAccessor(Number(attributes.TEXCOORD_0)) : null;
    const count = positionData.count;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      const [x, y, z] = applyPoint(matrix,
        positionData.values[i * 3], positionData.values[i * 3 + 1], positionData.values[i * 3 + 2]);
      positions.set([x, y, z], i * 3);
    }
    let normals = new Float32Array(0);
    if (normalData) {
      const nm = normalMatrix(matrix);
      normals = new Float32Array(count * 3);
      for (let i = 0; i < count; i++) {
        const [x, y, z] = [normalData.values[i * 3], normalData.values[i * 3 + 1], normalData.values[i * 3 + 2]];
        const nx = nm[0] * x + nm[1] * y + nm[2] * z;
        const ny = nm[3] * x + nm[4] * y + nm[5] * z;
        const nz = nm[6] * x + nm[7] * y + nm[8] * z;
        const len = Math.hypot(nx, ny, nz) || 1;
        normals.set([nx / len, ny / len, nz / len], i * 3);
      }
    }
    let sourceIndices: number[];
    if (primitive.indices !== undefined) {
      sourceIndices = Array.from(readAccessor(Number(primitive.indices)).values);
    } else {
      sourceIndices = Array.from({ length: count }, (_, i) => i);
    }
    const indices: number[] = [];
    if (mode === 4) indices.push(...sourceIndices.slice(0, Math.floor(sourceIndices.length / 3) * 3));
    else if (mode === 5) {
      for (let i = 0; i + 2 < sourceIndices.length; i++) {
        if (i % 2 === 0) indices.push(sourceIndices[i], sourceIndices[i + 1], sourceIndices[i + 2]);
        else indices.push(sourceIndices[i + 1], sourceIndices[i], sourceIndices[i + 2]);
      }
    } else {
      for (let i = 1; i + 1 < sourceIndices.length; i++) indices.push(sourceIndices[0], sourceIndices[i], sourceIndices[i + 1]);
    }
    const material = primitive.material !== undefined ? materials[Number(primitive.material)] : undefined;
    textureImage(material);
    const pbr = (material?.pbrMetallicRoughness ?? {}) as Json;
    const baseColor = asNumbers(pbr.baseColorFactor);
    parts.push({
      positions,
      normals,
      uvs: uvData ? new Float32Array(uvData.values) : null,
      indices: new Uint32Array(indices),
      color: baseColor.length >= 3 ? rgbHex(baseColor[0], baseColor[1], baseColor[2]) : undefined,
      roughness: typeof pbr.roughnessFactor === 'number' ? clamp01(pbr.roughnessFactor) : undefined,
      metalness: typeof pbr.metallicFactor === 'number' ? clamp01(pbr.metallicFactor) : undefined,
    });
  };

  const nodes = asArray(json.nodes);
  const visited = new Set<number>();
  const walk = (nodeIndex: number, parent: Mat4) => {
    if (visited.has(nodeIndex)) return;
    visited.add(nodeIndex);
    const node = nodes[nodeIndex];
    if (!node) return;
    const matrix = multiply(parent, nodeMatrix(node));
    if (node.mesh !== undefined) {
      for (const primitive of asArray(meshes[Number(node.mesh)]?.primitives)) addPrimitive(primitive, matrix);
    }
    for (const child of asNumbers(node.children)) walk(child, matrix);
  };
  const scenes = asArray(json.scenes);
  const scene = scenes[Number(json.scene ?? 0)] ?? scenes[0];
  const roots = scene ? asNumbers(scene.nodes) : nodes.map((_, i) => i);
  for (const root of roots) walk(root, IDENTITY);
  // A file with meshes but no scene graph still imports, untransformed.
  if (!parts.length && meshes.length) {
    for (const mesh of meshes) for (const primitive of asArray(mesh.primitives)) addPrimitive(primitive, IDENTITY);
  }
  return finishMesh(format, parts, embeddedTexture);
}

export function parseGlb(bytes: Uint8Array): ModelMesh {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 20 || view.getUint32(0, true) !== 0x46546c67) throw new ModelImportError('bad-glb');
  let at = 12;
  let json: Json | null = null;
  let binary: Uint8Array | null = null;
  while (at + 8 <= bytes.length) {
    const length = view.getUint32(at, true);
    const type = view.getUint32(at + 4, true);
    const chunk = bytes.subarray(at + 8, at + 8 + length);
    if (type === 0x4e4f534a) json = JSON.parse(new TextDecoder().decode(chunk)) as Json;
    else if (type === 0x004e4942) binary = chunk;
    at += 8 + length;
  }
  if (!json) throw new ModelImportError('bad-glb');
  return parseGltf(json, binary, 'glb');
}

/** Parse by format; `bytes` is the whole picked file. */
export function parseModel(bytes: Uint8Array, format: ModelFormat): ModelMesh {
  if (format === 'obj') return parseObj(new TextDecoder().decode(bytes));
  if (format === 'glb') return parseGlb(bytes);
  let json: Json;
  try {
    json = JSON.parse(new TextDecoder().decode(bytes)) as Json;
  } catch {
    throw new ModelImportError('bad-gltf');
  }
  return parseGltf(json, null, 'gltf');
}
