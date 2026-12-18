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

import { isBlueprintPortion } from '../productionFolder';
describe('isBlueprintPortion', () => {
  it('accepts a zoomed and panned portion and rejects nonsense', () => {
    expect(isBlueprintPortion({ id: 'v1', name: 'Kitchen', z: 2.5, panX: -40, panY: 12 })).toBe(true);
    expect(isBlueprintPortion({ id: 'v1', z: 0.5, panX: 0, panY: 0 })).toBe(false);
    expect(isBlueprintPortion({ id: '', z: 2, panX: 0, panY: 0 })).toBe(false);
    expect(isBlueprintPortion({ id: 'v', z: 2, panX: Infinity, panY: 0 })).toBe(false);
  });
});

import { moveScenePrintOrder, orderPrintScenes } from '../productionFolder';
describe('scene print order', () => {
  const setups = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
  it('puts the saved order first and never repeats a scene', () => {
    expect(orderPrintScenes(setups, ['c', 'a', 'c', 'gone']).map((s) => s.id)).toEqual(['c', 'a', 'b']);
    expect(orderPrintScenes([...setups, { id: 'a' }], undefined).map((s) => s.id)).toEqual(['a', 'b', 'c']);
  });
  it('moves a scene one place and stays put at the ends', () => {
    expect(moveScenePrintOrder(setups, undefined, 'b', -1)).toEqual(['b', 'a', 'c']);
    expect(moveScenePrintOrder(setups, ['b', 'a', 'c'], 'b', -1)).toEqual(['b', 'a', 'c']);
  });
  it('prints ticked floor plans in the chosen order', () => {
    expect(floorPlanSceneSetups(setups, ['a', 'c'], ['c', 'b', 'a']).map((s) => s.id)).toEqual(['c', 'a']);
  });
});
