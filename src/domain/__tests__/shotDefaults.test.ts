import { describe, expect, it } from 'vitest';
import { buildShotForSetup } from '../shots/createShot';
import { freeShotNumber } from '../shots/defaults';
import { sortByScriptOrder } from '../shots/scriptOrder';

describe('new shot defaults', () => {
  it('numbers in the chosen style without reusing a taken number', () => {
    expect(freeShotNumber('scene_alphabetic', '4', [])).toBe('4A');
    expect(freeShotNumber('numeric', '1', [{ shotNumber: '2' }])).toBe('3');
  });

  it('applies camera settings to the shot and its new camera', () => {
    const { shot, camera } = buildShotForSetup({
      setup: { sceneNumber: '2', shots: [], elements: [] },
      shotId: 's', cameraId: 'c', cameraColors: ['#000'],
      defaults: { numberStyle: 'scene_alphabetic', aspectRatio: '9:16', frameRate: 30, lensMm: 28, sensorFormat: 'FullFrame' },
    });
    expect(shot).toMatchObject({ shotNumber: '2A', aspectRatio: '9:16', frameRate: 30, lensMm: 28 });
    expect(camera).toMatchObject({ aspectRatio: '9:16', focalLength: 28, sensorFormat: 'FullFrame' });
  });
});

describe('script order', () => {
  it('follows linings, then linked lines, then leaves the rest last', () => {
    const lines = [{ id: 'l1' }, { id: 'l2' }, { id: 'l3' }];
    const mark = { id: 'm', shotId: 'c', startLineId: 'l1', endLineId: 'l1', label: '', color: '' };
    const shots = [{ id: 'none' }, { id: 'b', scriptLineId: 'l2' }, { id: 'c' }];
    expect(sortByScriptOrder(shots, [mark], lines).map((shot) => shot.id)).toEqual(['c', 'b', 'none']);
  });
});
