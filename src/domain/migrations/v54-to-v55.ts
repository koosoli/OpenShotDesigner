import type { Project } from '../../types';

/**
 * v54 -> v55: connection devices may carry an optional `color` override.
 *
 * Existing diagrams have no overrides, so every device keeps rendering with
 * the default colour of its kind. Nothing is rewritten; only the version moves.
 */
export function migrateV54ToV55(raw: Record<string, unknown>): Project {
  return { ...raw, schemaVersion: 55 } as unknown as Project;
}
