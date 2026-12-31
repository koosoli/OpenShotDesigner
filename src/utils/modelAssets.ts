import { useSyncExternalStore } from 'react';
import {
  ModelImportError, modelFormatForName, parseModel,
  type ModelFormat, type ModelMesh,
} from '../domain/plan/modelImport';
import {
  modelMeshCacheVersion, primeModelMeshCache, registerModelMeshLoader,
  subscribeModelMeshCache,
} from '../domain/plan/modelMeshCache';
import { assetImageStore, storeImageAsset } from './assetImages';

/**
 * Imported 3D models in the asset store.
 *
 * The model file is stored as bytes under its content hash, exactly like
 * project images, so `collectAssetIds` carries it in export packages and the
 * element only holds the asset id. This module also registers the mesh-cache
 * loader: buildAssetPreview is synchronous, so it reads parsed meshes from
 * the cache and this loader fills the cache from IndexedDB on demand.
 */

registerModelMeshLoader(async (assetId, format) => {
  const blob = await assetImageStore.get(assetId);
  if (!blob) throw new ModelImportError('asset-missing');
  return parseModel(new Uint8Array(await blob.arrayBuffer()), format);
});

/** Re-render when a model mesh finishes loading (3D views subscribe). */
export function useModelMeshVersion(): number {
  return useSyncExternalStore(subscribeModelMeshCache, modelMeshCacheVersion, modelMeshCacheVersion);
}

export const MAX_MODEL_FILE_BYTES = 64 * 1024 * 1024;

export interface ImportedModel {
  assetId: string;
  name: string;
  format: ModelFormat;
  mesh: ModelMesh;
  /** Asset id of the texture embedded in the file, when it had one. */
  textureAssetId?: string;
}

/**
 * Parse + store one picked model file. Throws ModelImportError with a stable
 * code ('unsupported-format', 'external-buffer', …) the UI maps to copy.
 */
export async function importModelFile(file: File): Promise<ImportedModel> {
  const format = modelFormatForName(file.name);
  if (!format) throw new ModelImportError('unsupported-format');
  if (file.size > MAX_MODEL_FILE_BYTES) throw new ModelImportError('file-too-large');
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mesh = parseModel(bytes, format);
  const ref = await assetImageStore.put(
    new Blob([bytes], { type: file.type || 'application/octet-stream' }),
    { source: `model-import:${format}` },
  );
  primeModelMeshCache(ref.id, mesh);
  let textureAssetId: string | undefined;
  if (mesh.embeddedTexture) {
    try {
      const stored = await storeImageAsset(
        new Blob([mesh.embeddedTexture.bytes as BlobPart], { type: mesh.embeddedTexture.mimeType }),
        { maxSize: 1024, source: 'model-texture' },
      );
      textureAssetId = stored.assetId;
    } catch {
      // A texture we cannot decode should not sink the model import.
      textureAssetId = undefined;
    }
  }
  return { assetId: ref.id, name: file.name, format, mesh, textureAssetId };
}

/**
 * Plan footprint (px) for a model at a given scale: bounds are metres,
 * the plan grid is pixels per metre/foot. Clamped so a unit-confused model
 * (centimetres exported as metres) still lands as a selectable placeholder.
 */
export function modelFootprintPx(
  boundsM: { x: number; y: number; z: number },
  scale3d: number,
  scaleXyz: { x?: number; y?: number; z?: number } | undefined,
  grid: { unit: 'm' | 'ft'; pixelsPerUnit: number },
): { width: number; height: number } {
  const pxPerMetre = grid.pixelsPerUnit / (grid.unit === 'ft' ? 0.3048 : 1);
  const clamp = (value: number) => Math.max(20, Math.min(3000, Math.round(value) || 20));
  return {
    width: clamp(boundsM.x * scale3d * (scaleXyz?.x ?? 1) * pxPerMetre),
    height: clamp(boundsM.z * scale3d * (scaleXyz?.z ?? 1) * pxPerMetre),
  };
}

/** i18n key for an import failure, by ModelImportError code. */
export function modelImportErrorKey(error: unknown):
  | 'model.unsupportedFormat' | 'model.externalBuffer' | 'model.fileTooLarge'
  | 'model.noTriangles' | 'model.tooManyTriangles' | 'model.importFailed' {
  const code = error instanceof ModelImportError ? error.message : '';
  switch (code) {
    case 'unsupported-format': return 'model.unsupportedFormat';
    case 'external-buffer': return 'model.externalBuffer';
    case 'file-too-large': return 'model.fileTooLarge';
    case 'no-triangles': return 'model.noTriangles';
    case 'too-many-triangles': return 'model.tooManyTriangles';
    default: return 'model.importFailed';
  }
}

/** Store a replacement/base-colour texture image for a model element. */
export async function importModelTexture(file: File): Promise<string> {
  const stored = await storeImageAsset(file, { maxSize: 1024, source: 'model-texture' });
  return stored.assetId;
}
