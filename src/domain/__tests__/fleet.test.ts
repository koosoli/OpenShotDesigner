import { expect, it } from 'vitest';
import { fleetSummary } from '../logistics/fleet';

it('distinguishes an unknown fleet weight from an explicitly empty load', () => {
  const containers = [{ id: 'truck' }];
  const loads = new Map([['truck', { rolledUpWeightKg: null }]]);
  expect(fleetSummary(containers, [{}], loads)).toMatchObject({
    knownWeightKg: null, topLevelWithUnknownWeight: 1, unknownWeightItemCount: 1,
  });
  expect(fleetSummary(containers, [], new Map([['truck', { rolledUpWeightKg: 0 }]])).knownWeightKg).toBe(0);
});

it('sums known top-level loads once and flags missing loads separately', () => {
  const containers = [{ id: 'van' }, { id: 'case', parentContainerId: 'van' }, { id: 'truck' }, { id: 'cart' }];
  const loads = new Map([['van', { rolledUpWeightKg: 20 }], ['case', { rolledUpWeightKg: 5 }], ['cart', { rolledUpWeightKg: 3 }]]);
  expect(fleetSummary(containers, [{ unitWeightKg: 0 }], loads)).toEqual({
    containerCount: 4, knownWeightKg: 23, topLevelWithUnknownWeight: 1, unknownWeightItemCount: 0,
  });
});
