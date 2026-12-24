import type { Project } from '../../types';

/**
 * v55 -> v56: productions may carry a `storyBoard` (acts, beats, links).
 * It is absent until someone uses it, so only the version moves.
 */
export function migrateV55ToV56(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 56 } as unknown as Project;
}
