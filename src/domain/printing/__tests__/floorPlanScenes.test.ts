import { describe, expect, it } from 'vitest';
import { floorPlanSceneSetups } from '../productionFolder';

describe('floorPlanSceneSetups', () => {
  const setups = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('returns nothing when no scenes are ticked, so only the open scene prints', () => {
    expect(floorPlanSceneSetups(setups, undefined)).toEqual([]);
    expect(floorPlanSceneSetups(setups, [])).toEqual([]);
  });
  it('keeps project order and ignores scenes that no longer exist', () => {
    expect(floorPlanSceneSetups(setups, ['c', 'gone', 'a']).map((s) => s.id)).toEqual(['a', 'c']);
  });
});
