import { useRef } from 'react';
import { useWorkspaceUI, type ExportSection } from '../../context/WorkspaceUIContext';
import { printSectionLabelKey, printSectionLabels } from './PrintPacketOrder';
import type { BuiltInPrintSection } from '../../domain/printing/productionFolder';
import { useLanguage } from '../../i18n/LanguageContext';

export function PrintSectionTabs() {
  const { t } = useLanguage();
  const { exportSection, setExportSection } = useWorkspaceUI();
  const previous = useRef<Exclude<ExportSection, 'combined'>>('floorplan');
  const folder = exportSection === 'combined';
  const switchMode = (mode: 'folder' | 'single') => {
    if (exportSection !== 'combined') previous.current = exportSection;
    setExportSection(mode === 'folder' ? 'combined' : previous.current);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
      <div role="group" aria-label={t('export.printMode')} className="studio-segmented">
        <button type="button" aria-pressed={folder} onClick={() => switchMode('folder')}
          className="px-2.5">{t('export.productionFolder')}</button>
        <button type="button" aria-pressed={!folder} onClick={() => switchMode('single')}
          className="px-2.5">{t('export.singleDocument')}</button>
      </div>
      {!folder && <label className="flex items-center gap-2">
        {t('export.document')}
        <select value={exportSection} onChange={(event) => setExportSection(event.target.value as ExportSection)}
          className="min-w-0 rounded-lg border border-line bg-field px-2 py-1.5">
          {Object.keys(printSectionLabels).map((id) => <option key={id} value={id}>{t(printSectionLabelKey(id as BuiltInPrintSection))}</option>)}
        </select>
      </label>}
    </div>
  );
}
