import { useState } from 'react';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { clientPlanFolder } from '../../domain/printing/clientDocuments';
import { DEFAULT_PRINT_SECTIONS, isBuiltInPrintSection, type FolderPdf, type ProductionFolder } from '../../domain/printing/productionFolder';
import { importFolderPdf } from '../../utils/pdf/folderPdfAssets';
import type { PagePlacement } from '../../domain/printing/pagePlacement';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { usePersistentUiState } from '../../utils/usePersistentUiState';
import { useLanguage } from '../../i18n/LanguageContext';

export function useProductionFolder() {
  const { t } = useLanguage();
  const { project, commitProject } = useFloorPlan();
  const { exportPreset } = useWorkspaceUI();
  // A preset is a working copy: arranging it never rewrites the saved folder.
  const [presetFolder, setPresetFolder] = useState<ProductionFolder>();
  const [legacyOrder] = usePersistentUiState<string[]>(`print.sections.${project.id}`, DEFAULT_PRINT_SECTIONS);
  const [legacyLayout] = usePersistentUiState<Record<string, PagePlacement>>(`print.placements.${project.id}`, {});
  const fallback: ProductionFolder = {
    sections: [...new Set(legacyOrder.filter(isBuiltInPrintSection))],
    placements: Object.fromEntries(Object.entries(legacyLayout).filter(([id]) => isBuiltInPrintSection(id))),
  };
  const folder = exportPreset ? presetFolder ?? clientPlanFolder(project) : project.productionFolder ?? fallback;
  const updateFolder = (update: (current: ProductionFolder) => ProductionFolder, label: string) => {
    if (exportPreset) {
      setPresetFolder((current) => update(current ?? clientPlanFolder(project)));
      return;
    }
    commitProject((previous) => previous.id === project.id
      ? { productionFolder: update(previous.productionFolder ?? fallback) }
      : {}, { label, domain: 'project' });
  };
  async function addDocuments(files: File[], slot?: number, replaceId?: string) {
    const documents: FolderPdf[] = [];
    const errors: string[] = [];
    // Convert sequentially to bound peak memory for batches of large Word files.
    for (const file of replaceId ? files.slice(0, 1) : files) {
      try { documents.push(await importFolderPdf(file)); }
      catch (error) { errors.push(`${file.name}: ${error instanceof Error ? error.message : t('shell.export.importFailed')}`); }
    }
    if (documents.length) updateFolder(current => {
      if (replaceId) return { ...current, pdfs: current.pdfs?.map(pdf => pdf.id === replaceId ? { ...documents[0], id: pdf.id } : pdf) };
      const index = slot ?? current.sections.length;
      return {
        ...current, pdfs: [...(current.pdfs ?? []), ...documents],
        sections: [...current.sections.slice(0, index), ...documents.map(pdf => pdf.id), ...current.sections.slice(index)],
      };
    }, replaceId ? 'Replace imported document' : 'Add documents to production folder');
    return { id: documents.length ? replaceId ?? documents[0].id : undefined, errors };
  }
  return { folder, presetFolder, updateFolder, addDocuments };
}
