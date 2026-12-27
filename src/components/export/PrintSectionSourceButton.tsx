import { Pencil } from 'lucide-react';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { isBuiltInPrintSection } from '../../domain/printing/productionFolder';
import { requestScheduleView } from '../../utils/uiPrefs';
import { printSectionDestination } from './printSectionDestinations';
import { useLanguage } from '../../i18n/LanguageContext';

export function PrintSectionSourceButton({ section }: { section: string }) {
  const { t } = useLanguage();
  const { closeExportModal, setActiveRightTab, setRightPanelOpen } = useWorkspaceUI();
  const destination = isBuiltInPrintSection(section) ? printSectionDestination[section] : undefined;
  if (!destination) return null;
  return <button type="button" className="inline-flex items-center gap-1.5 rounded-md border border-line px-2.5 py-1.5 text-xs font-semibold hover:bg-surface-hover"
    onClick={() => {
      if (destination.schedule) requestScheduleView(destination.schedule);
      setActiveRightTab(destination.workspace);
      setRightPanelOpen(true);
      closeExportModal();
    }}><Pencil size={14} /> {t('export.editSource')}</button>;
}
