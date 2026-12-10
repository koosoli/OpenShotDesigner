import { useRef } from 'react';
import { useWorkspaceUI, type ExportSection } from '../../context/WorkspaceUIContext';
import { printSectionLabels } from './PrintPacketOrder';

export function PrintSectionTabs() {
  const { exportSection, setExportSection } = useWorkspaceUI();
  const previous = useRef<Exclude<ExportSection, 'combined'>>('floorplan');
  const folder = exportSection === 'combined';
  const switchMode = (mode: 'folder' | 'single') => {
    if (exportSection !== 'combined') previous.current = exportSection;
    setExportSection(mode === 'folder' ? 'combined' : previous.current);
  };
  return (
    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
      <div role="group" aria-label="Print mode" className="studio-segmented">
        <button type="button" aria-pressed={folder} onClick={() => switchMode('folder')}
          className="px-2.5">Production folder</button>
        <button type="button" aria-pressed={!folder} onClick={() => switchMode('single')}
          className="px-2.5">Single document</button>
      </div>
      {!folder && <label className="flex items-center gap-2">
        Document
        <select value={exportSection} onChange={(event) => setExportSection(event.target.value as ExportSection)}
          className="min-w-0 rounded-lg border border-line bg-field px-2 py-1.5">
          {Object.entries(printSectionLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
        </select>
      </label>}
    </div>
  );
}
