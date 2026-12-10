import { useCallback, useMemo, useSyncExternalStore } from 'react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { BUILT_IN_ASSEMBLIES, placeAssembly, type AssemblyDefinition } from '../../domain/plan/assemblies';
import { getAssembliesRevision, loadCustomAssemblies, subscribeAssemblies } from '../../utils/userAssemblies';

export function useAssemblyLibrary() {
  const revision = useSyncExternalStore(subscribeAssemblies, getAssembliesRevision);
  return useMemo(() => {
    void revision;
    return [...BUILT_IN_ASSEMBLIES, ...loadCustomAssemblies()];
  }, [revision]);
}

export function useInsertAssembly() {
  const { activeSetup, updateSetupMeta, getCanvasCenterPosition, selectElements } = useFloorPlan();
  return useCallback((template: AssemblyDefinition) => {
    const { elements, group } = placeAssembly(template, activeSetup.gridSettings, getCanvasCenterPosition());
    if (!elements.length) return;
    updateSetupMeta({
      elements: [...activeSetup.elements, ...elements],
      groups: [...(activeSetup.groups ?? []), group],
    });
    selectElements(group.childIds);
  }, [activeSetup, getCanvasCenterPosition, selectElements, updateSetupMeta]);
}
