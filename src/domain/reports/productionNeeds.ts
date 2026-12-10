import type { Project } from '../../types';
import { countNeedDays, deriveDayNeeds, equipmentKey, equipmentLabel } from './dayNeeds';
import { deriveAllScenesEquipment, deriveSceneEquipment } from '../../utils/equipmentList';

export interface PricedEquipmentItem {
  key: string;
  label: string;
  category: string;
  /** Peak quantity any single setup needs — what gets rented. */
  quantity: number;
  /** Shooting days on which a setup using it is scheduled. */
  days: number;
  /** Which setups use it, for the reader. */
  setupNames: string[];
}

export function productionNeeds({ productionDays: days, scheduleBlocks: blocks, people, setups, scriptScenes, castAssignments }: Project) {
  const needs = deriveDayNeeds({
    days: days ?? [],
    blocks: blocks ?? [],
    people,
    setups,
    scriptScenes,
    castAssignments,
    equipmentForSetup: (setupId) => {
      const setup = setups.find((candidate) => candidate.id === setupId);
      return setup ? deriveSceneEquipment(setup) : [];
    },
  });
  const counts = countNeedDays(needs);
  const equipment: PricedEquipmentItem[] = deriveAllScenesEquipment(setups).map((item) => {
    const key = equipmentKey(item);
    return {
      key,
      label: equipmentLabel(item),
      category: item.category,
      quantity: item.maxConcurrentQuantity,
      days: counts.equipmentDays.get(key) ?? 0,
      setupNames: item.usedInSetups.map((use) => use.name),
    };
  });
  return { needs, shootDays: counts.shootDays, personDays: counts.personDays, equipment };
}
