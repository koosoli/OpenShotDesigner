import { cloneSetupWithNewIds } from '../domain/clone';
import type { SceneSetup } from '../types';

/** Template IDs are lookup keys for the bundled linings and schedule, never live IDs. */
export function instantiateSampleSetup(template: SceneSetup) {
  const setup = cloneSetupWithNewIds(structuredClone(template));
  const ids = new Map([[template.id, setup.id]]);
  template.shots.forEach((shot, index) => ids.set(shot.id, setup.shots[index].id));
  return { setup, ids };
}
