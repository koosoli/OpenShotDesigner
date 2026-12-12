import type { ContainerLoadResult, LogisticsContainer, PackedItem } from './types';
import { containerBelongsToDay, type ContainerAssignment } from './logic';

/** Leave unrouted containers and loose gear in scope on every day. */
export function fleetScope(all: LogisticsContainer[], items: PackedItem[],
  assignments: ReadonlyMap<string, ContainerAssignment>, dayId?: string) {
  const containers = all.filter(c => containerBelongsToDay(assignments.get(c.id), dayId));
  const ids = new Set(containers.map(c => c.id));
  const excluded = new Set(all.filter(c => !ids.has(c.id)).map(c => c.id));
  return {
    containers,
    roots: containers.filter(c => !c.parentContainerId || !ids.has(c.parentContainerId)),
    items: items.filter(item => !excluded.has(item.containerId)),
  };
}

/** A nested case is already included in its parent's rolled-up load. */
export function fleetSummary(
  containers: readonly Pick<LogisticsContainer, 'id' | 'parentContainerId'>[],
  items: readonly Pick<PackedItem, 'unitWeightKg'>[],
  loads: ReadonlyMap<string, Pick<ContainerLoadResult, 'rolledUpWeightKg'>>,
) {
  let knownWeightKg: number | null = null;
  let topLevelWithUnknownWeight = 0;
  const ids = new Set(containers.map(c => c.id));
  for (const container of containers) {
    if (container.parentContainerId && ids.has(container.parentContainerId)) continue;
    const kg = loads.get(container.id)?.rolledUpWeightKg;
    if (kg == null) topLevelWithUnknownWeight++;
    else knownWeightKg = knownWeightKg === null ? kg : knownWeightKg + kg;
  }
  return {
    containerCount: containers.length,
    knownWeightKg,
    topLevelWithUnknownWeight,
    unknownWeightItemCount: items.filter(item => item.unitWeightKg == null).length,
  };
}
