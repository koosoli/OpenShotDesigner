import { DEFAULT_PRINT_SECTIONS, isBuiltInPrintSection, type ProductionFolder } from '../../domain/printing/productionFolder';
import type { PagePlacement } from '../../domain/printing/pagePlacement';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { usePersistentUiState } from '../../utils/usePersistentUiState';

export function useProductionFolder() {
  const { project, commitProject } = useFloorPlan();
  const [legacyOrder] = usePersistentUiState<string[]>(`print.sections.${project.id}`, DEFAULT_PRINT_SECTIONS);
  const [legacyLayout] = usePersistentUiState<Record<string, PagePlacement>>(`print.placements.${project.id}`, {});
  const fallback: ProductionFolder = {
    sections: [...new Set(legacyOrder.filter(isBuiltInPrintSection))],
    placements: Object.fromEntries(Object.entries(legacyLayout).filter(([id]) => isBuiltInPrintSection(id))),
  };
  const folder = project.productionFolder ?? fallback;
  const updateFolder = (update: (current: ProductionFolder) => ProductionFolder, label: string) => {
    commitProject((previous) => previous.id === project.id
      ? { productionFolder: update(previous.productionFolder ?? fallback) }
      : {}, { label, domain: 'project' });
  };
  return { folder, updateFolder };
}
