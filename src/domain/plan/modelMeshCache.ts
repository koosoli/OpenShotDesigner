import type { ModelFormat, ModelMesh } from './modelImport';

/**
 * Parsed imported-model meshes, keyed by asset id.
 *
 * buildAssetPreview is synchronous (it runs inside render memos), but a model
 * file lives in IndexedDB and parsing is async. So the preview asks this
 * cache: a hit returns the mesh, a miss returns null (the caller draws a
 * placeholder box) and kicks off a load; when the load lands, subscribers are
 * notified and the 3D views rebuild with the real mesh.
 *
 * The loader itself is registered from the utils layer (which owns the asset
 * store) so this domain module stays free of storage imports. Surfaces that
 * never register a loader (unit tests, print paths without the canvas) simply
 * keep the placeholder.
 */

export type ModelMeshLoader = (assetId: string, format: ModelFormat) => Promise<ModelMesh>;

type Entry =
  | { status: 'loading' }
  | { status: 'ready'; mesh: ModelMesh }
  | { status: 'error'; message: string };

const entries = new Map<string, Entry>();
const listeners = new Set<() => void>();
let loader: ModelMeshLoader | null = null;
let version = 0;

function notify() {
  version += 1;
  for (const listener of listeners) listener();
}

export function registerModelMeshLoader(next: ModelMeshLoader): void {
  if (loader === next) return;
  loader = next;
  // Entries that failed only because no loader existed get another chance.
  let retry = false;
  for (const [assetId, entry] of entries) {
    if (entry.status === 'error' && entry.message === 'no-loader') {
      entries.delete(assetId);
      retry = true;
    }
  }
  if (retry) notify();
}

/** Monotonic counter for useSyncExternalStore; bumps whenever a mesh lands. */
export function modelMeshCacheVersion(): number {
  return version;
}

export function subscribeModelMeshCache(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * The parsed mesh, or null while it loads / if it failed. Calling this for a
 * new asset id starts the load; the placeholder is the caller's job.
 */
export function getCachedModelMesh(assetId: string, format: ModelFormat): ModelMesh | null {
  const entry = entries.get(assetId);
  if (entry) return entry.status === 'ready' ? entry.mesh : null;
  if (!loader) {
    entries.set(assetId, { status: 'error', message: 'no-loader' });
    return null;
  }
  entries.set(assetId, { status: 'loading' });
  loader(assetId, format).then(
    (mesh) => {
      entries.set(assetId, { status: 'ready', mesh });
      notify();
    },
    (error: unknown) => {
      entries.set(assetId, {
        status: 'error',
        message: error instanceof Error ? error.message : 'load-failed',
      });
      notify();
    },
  );
  return null;
}

/** Seed the cache with an already-parsed mesh (the import flow just parsed it). */
export function primeModelMeshCache(assetId: string, mesh: ModelMesh): void {
  entries.set(assetId, { status: 'ready', mesh });
  notify();
}

/** Load state for the inspector ("loading…" / failed), without starting a load. */
export function modelMeshState(assetId: string): 'loading' | 'ready' | 'error' | 'unknown' {
  return entries.get(assetId)?.status ?? 'unknown';
}
