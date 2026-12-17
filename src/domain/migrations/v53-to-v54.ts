import type { Project } from '../../types';

/**
 * v53 -> v54: adds optional `connectionDiagrams` (technical connections).
 *
 * Existing projects had no diagrams. The field stays absent rather than being
 * filled with an invented diagram, so "never set up" remains distinguishable
 * from "deliberately empty"; validation and the UI both treat absent as none.
 * The migration is deterministic and touches nothing else.
 */
export function migrateV53ToV54(raw: Record<string, unknown>): Project {
  const next: Record<string, unknown> = { ...raw, schemaVersion: 54 };
  if (next.connectionDiagrams === undefined) delete next.connectionDiagrams;
  return next as unknown as Project;
}
