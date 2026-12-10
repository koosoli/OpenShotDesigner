import { useMemo } from 'react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { productionNeeds } from '../../domain/reports/productionNeeds';

export function useProductionNeeds() {
  const { project } = useFloorPlan();
  return useMemo(() => productionNeeds(project), [project]);
}
