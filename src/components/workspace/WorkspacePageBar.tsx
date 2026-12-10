import { ChevronDown, ChevronRight, ChevronUp, Columns2, Maximize2, PanelRight, PanelTop, X } from 'lucide-react';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { ProductionReadiness } from '../dashboard/ProductionReadiness';
import { ReviewNotes } from '../dashboard/ReviewNotes';
import { MODULE_PICKER_GROUPS } from '../../domain/workspace';
import { useScheduleView } from './useScheduleView';
import { useWorkspaceLayout } from './useWorkspaceLayout';
import { writeWorkspaceLayout } from '../../utils/uiPrefs';
import { scheduleDestinations, shortLabels } from './workspaceDestinations';

interface Props {
  fullPage: boolean;
  onToggleFullPage: () => void;
  onClose: () => void;
  /** Phones show the panel as a bottom sheet with three heights. */
  sheet?: { shrink: () => void; enlarge: () => void };
  /** Desktop side panel width presets. */
  width?: { value: number; cycle: () => void };
}

/** Says where you are, and holds the one layout choice: full page or beside the plan. */
export function WorkspacePageBar({ fullPage, onToggleFullPage, onClose, sheet, width }: Props) {
  const { activeRightTab } = useWorkspaceUI();
  const group = MODULE_PICKER_GROUPS.find(entry => entry.modules.some(module => module.id === activeRightTab));
  const module = group?.modules.find(entry => entry.id === activeRightTab);
  const scheduleView = useScheduleView();
  const layout = useWorkspaceLayout();
  const label = activeRightTab === 'inspector' ? 'Inspector'
    : activeRightTab === 'schedule' ? scheduleDestinations.find(entry => entry.view === scheduleView)?.label ?? 'Schedule'
      : shortLabels[activeRightTab] ?? module?.label ?? '';
  const section = activeRightTab === 'inspector' ? 'Floor plan' : group?.label;

  return (
    <div className="studio-pagebar">
      <p className="studio-breadcrumb" title={section && section !== label ? `${section} / ${label}` : label}>
        {section && section !== label && <><span>{section}</span><ChevronRight className="size-3 shrink-0" aria-hidden="true" /></>}
        <strong>{label}</strong>
      </p>
      <div className="studio-pagebar-actions">
        {fullPage && <><ProductionReadiness inline /><ReviewNotes inline /></>}
        {!sheet && (
          <div role="group" aria-label="Open workspaces as" className="studio-segmented">
            <button type="button" aria-pressed={layout === 'pages'} onClick={() => writeWorkspaceLayout('pages')}
              title="Open each workspace as a full page"><PanelTop className="size-3.5" /> Pages</button>
            <button type="button" aria-pressed={layout === 'tabs'} onClick={() => writeWorkspaceLayout('tabs')}
              title="Open workspaces as tabs beside the floor plan"><PanelRight className="size-3.5" /> Tabs</button>
          </div>
        )}
        {activeRightTab !== 'inspector' && (
          <button type="button" className="studio-ghost-button" onClick={onToggleFullPage}
            aria-label={fullPage ? 'Show beside plan' : 'Full page'}
            title={fullPage ? 'Keep the floor plan visible next to this workspace' : 'Give this workspace the whole page'}>
            {fullPage ? <Columns2 className="size-4" /> : <Maximize2 className="size-4" />}
            <span>{fullPage ? 'Show beside plan' : 'Full page'}</span>
          </button>
        )}
        {!fullPage && sheet && <>
          <button type="button" className="studio-ghost-button" onClick={sheet.shrink} title="Shrink panel" aria-label="Shrink the side panel">
            <ChevronDown className="size-4" />
          </button>
          <button type="button" className="studio-ghost-button" onClick={sheet.enlarge} title="Enlarge panel" aria-label="Enlarge the side panel">
            <ChevronUp className="size-4" />
          </button>
        </>}
        {!fullPage && width && (
          <button type="button" className="studio-ghost-button font-mono" onClick={width.cycle}
            title="Change the side panel width (standard, wide, extra wide)" aria-label="Change the side panel width">
            {width.value > 900 ? '‹‹|››' : width.value > 650 ? '‹|›' : '›|‹'}
          </button>
        )}
        <button type="button" className="studio-ghost-button" onClick={onClose}
          title={fullPage ? 'Close and return to the floor plan' : 'Hide this panel'}
          aria-label={fullPage ? 'Close and return to the floor plan' : sheet ? 'Hide the side panel' : 'Collapse the sidebar'}>
          {fullPage || sheet ? <X className="size-4" /> : <ChevronRight className="size-4" />}
        </button>
      </div>
    </div>
  );
}
