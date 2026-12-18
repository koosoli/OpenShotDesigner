/**
 * Technical connections workspace.
 *
 * Two views over the same persisted `connectionDiagrams`:
 * - Diagram: an editable SVG signal-flow sheet plus the device/cable inspector.
 * - Patch list: the derived, searchable cable schedule with inline edits.
 *
 * The patch list is never stored separately; both views read the same
 * diagrams, so they cannot drift apart. All writes go through domain
 * commands via `runCommand`.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  Cable,
  FileDown,
  Info,
  List,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { PanelHeader } from '../common/PanelHeader';
import { ViewSwitcher } from '../common/ViewSwitcher';
import { EmptyState } from '../common/EmptyState';
import { PdfExportButton } from '../common/PdfExportButton';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { useDialogs } from '../dialog/DialogProvider';
import {
  addConnectionDiagramCommand,
  removeConnectionDiagramCommand,
  updateConnectionDiagramCommand,
} from '../../domain/commands';
import {
  createExampleConnectionDiagram,
  findDevice,
  type ConnectionDiagram,
} from '../../domain/connections';
import {
  downloadConnectionDiagramPdf,
  downloadConnectionPatchListPdf,
} from '../../utils/connections';
import { ConnectionDiagramCanvas } from './ConnectionDiagramCanvas';
import { DiagramInspector } from './DiagramInspector';
import { PatchListView } from './PatchListView';
import type { ConnectionSelection } from './selection';
import { errorMessage } from './fields';

type ConnectionsView = 'diagram' | 'patch';

const ICON_BUTTON =
  'h-8 w-8 inline-flex items-center justify-center rounded-md border border-line text-ink-soft hover:bg-surface-hover';
const SECONDARY_BUTTON =
  'inline-flex items-center gap-1 h-8 px-2.5 rounded-md border border-line text-[11px] font-semibold text-ink-soft hover:bg-surface-hover disabled:opacity-40 disabled:cursor-not-allowed';

export const ConnectionsPanel: React.FC = () => {
  const { project, runCommand } = useFloorPlan();
  const { openExportModal } = useWorkspaceUI();
  const { confirm, prompt } = useDialogs();

  const diagrams = useMemo<ConnectionDiagram[]>(
    () => project.connectionDiagrams ?? [],
    [project.connectionDiagrams],
  );

  const [view, setView] = useState<ConnectionsView>('diagram');
  const [selectedDiagramId, setSelectedDiagramId] = useState<string | null>(null);
  const [selection, setSelection] = useState<ConnectionSelection>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'diagram-pdf' | 'patch-pdf' | null>(null);

  const selectedDiagram = useMemo(
    () => diagrams.find((diagram) => diagram.id === selectedDiagramId) ?? diagrams[0],
    [diagrams, selectedDiagramId],
  );
  const selectedDiagramKey = selectedDiagram?.id ?? '';

  // Switching diagrams or projects drops the canvas selection.
  useEffect(() => {
    setSelection(null);
  }, [selectedDiagramKey]);

  // Drop a selection whose target disappeared through another path.
  useEffect(() => {
    if (!selection || !selectedDiagram) return;
    const exists = selection.type === 'device'
      ? !!findDevice(selectedDiagram, selection.id)
      : selectedDiagram.cables.some((cable) => cable.id === selection.id);
    if (!exists) setSelection(null);
  }, [selectedDiagram, selection]);

  const addDiagram = (prefill?: ConnectionDiagram) => {
    try {
      const result = runCommand(addConnectionDiagramCommand, prefill ? { diagram: prefill } : {});
      setError(null);
      if (typeof result.entityId === 'string') {
        setSelectedDiagramId(result.entityId);
        setSelection(null);
        setView('diagram');
      }
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const renameDiagram = async (diagram: ConnectionDiagram) => {
    const next = await prompt({
      title: 'Rename diagram',
      message: 'The diagram name appears on tabs, exports and print packets.',
      label: 'Diagram name',
      defaultValue: diagram.name,
      requireValue: true,
      confirmLabel: 'Rename',
    });
    const name = next?.trim();
    if (!name || name === diagram.name) return;
    try {
      runCommand(updateConnectionDiagramCommand, { diagramId: diagram.id, updates: { name } });
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const deleteDiagram = async (diagram: ConnectionDiagram) => {
    const deviceCount = diagram.devices.length;
    const cableCount = diagram.cables.length;
    const approved = await confirm({
      title: `Delete diagram "${diagram.name}"?`,
      message: `This removes ${deviceCount} device${deviceCount === 1 ? '' : 's'} and ${cableCount} cable${cableCount === 1 ? '' : 's'}. This can be undone.`,
      confirmLabel: 'Delete diagram',
      danger: true,
    });
    if (!approved) return;
    try {
      runCommand(removeConnectionDiagramCommand, { diagramId: diagram.id });
      setError(null);
      const remaining = diagrams.filter((candidate) => candidate.id !== diagram.id);
      setSelectedDiagramId(remaining[0]?.id ?? null);
      setSelection(null);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const exportDiagramPdf = async () => {
    if (!selectedDiagram) return;
    setBusy('diagram-pdf');
    try {
      await downloadConnectionDiagramPdf(project, selectedDiagram);
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const exportPatchPdf = async () => {
    if (!selectedDiagram) return;
    setBusy('patch-pdf');
    try {
      await downloadConnectionPatchListPdf(project, selectedDiagram);
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const errorBanner = error ? (
    <div
      role="alert"
      className="flex items-start justify-between gap-2 rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-2.5 py-1.5 text-[11px] text-red-700 dark:text-red-200"
    >
      <span>{error}</span>
      <button
        type="button"
        onClick={() => setError(null)}
        className="font-semibold underline underline-offset-2 shrink-0"
      >
        Dismiss
      </button>
    </div>
  ) : null;

  if (!selectedDiagram) {
    return (
      <div className="h-full overflow-y-auto p-3 space-y-3">
        <PanelHeader
          icon={<Cable />}
          title="Technical connections"
          subtitle="Signal-flow diagrams and derived patch lists for broadcast, AV and IT."
        />
        <EmptyState
          icon={<Cable className="w-6 h-6" />}
          title="No connection diagrams yet"
          offerExamples={false}
          action={{
            label: 'Add diagram',
            icon: <Plus className="w-3.5 h-3.5" />,
            onClick: () => addDiagram(),
          }}
        >
          Sketch cameras, switchers, audio, network, displays and speakers, then drag between port dots to wire
          them. The patch list derives itself from the diagram - nothing is typed twice.
        </EmptyState>
        <div className="text-center">
          <button
            type="button"
            onClick={() => addDiagram(createExampleConnectionDiagram())}
            className="inline-flex items-center gap-1.5 h-8 px-3 rounded-lg border border-line text-xs font-semibold text-ink-soft hover:bg-surface-hover"
          >
            <Sparkles className="w-3.5 h-3.5" />
            Load example broadcast diagram
          </button>
        </div>
        {errorBanner}
      </div>
    );
  }

  return (
    <div className="h-full overflow-y-auto p-3 space-y-3">
      <PanelHeader
        icon={<Cable />}
        title="Technical connections"
        subtitle="Signal-flow diagrams and the patch list derived from them."
        count={diagrams.length}
        actions={
          <>
            <button
              type="button"
              onClick={() => addDiagram()}
              aria-label="New diagram"
              title="New blank diagram"
              className="inline-flex items-center gap-1 h-8 px-2.5 rounded-md bg-accent hover:bg-accent-hover text-white text-[11px] font-semibold"
            >
              <Plus className="w-3.5 h-3.5" />
              New diagram
            </button>
            <PdfExportButton
              onClick={() => openExportModal('connections')}
              title="Open Export Studio for technical connections"
            />
          </>
        }
      />

      {errorBanner}

      <div className="flex flex-wrap items-center gap-2">
        <ViewSwitcher
          label="Connections view"
          value={view}
          onChange={setView}
          items={[
            { id: 'diagram', label: 'Diagram', icon: Cable },
            { id: 'patch', label: 'Patch list', icon: List, count: selectedDiagram.cables.length },
          ]}
        />
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => void exportDiagramPdf()}
            disabled={busy !== null}
            aria-label="Download diagram PDF"
            title="Download this diagram as a PDF"
            className={SECONDARY_BUTTON}
          >
            <FileDown className="w-3.5 h-3.5" />
            {busy === 'diagram-pdf' ? 'Building...' : 'Diagram PDF'}
          </button>
          <button
            type="button"
            onClick={() => void exportPatchPdf()}
            disabled={busy !== null}
            aria-label="Download patch list PDF"
            title="Download this diagram's patch list as a PDF"
            className={SECONDARY_BUTTON}
          >
            <FileDown className="w-3.5 h-3.5" />
            {busy === 'patch-pdf' ? 'Building...' : 'Patch list PDF'}
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <div role="tablist" aria-label="Connection diagrams" className="flex items-center gap-1.5 flex-wrap min-w-0">
          {diagrams.map((diagram) => {
            const active = diagram.id === selectedDiagram.id;
            return (
              <button
                key={diagram.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedDiagramId(diagram.id);
                  setSelection(null);
                  setError(null);
                }}
                className={`h-8 px-2.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-1.5 max-w-full transition-colors ${
                  active
                    ? 'border-accent bg-accent-soft text-accent-ink'
                    : 'border-line bg-surface text-ink-soft hover:bg-surface-hover'
                }`}
              >
                <span className="truncate max-w-[180px]">{diagram.name}</span>
                <span className="text-[10px] tabular-nums opacity-70" title="Devices / cables">
                  {diagram.devices.length}d / {diagram.cables.length}c
                </span>
              </button>
            );
          })}
        </div>
        <div className="flex items-center gap-1 ml-auto">
          <button
            type="button"
            onClick={() => void renameDiagram(selectedDiagram)}
            aria-label={`Rename diagram ${selectedDiagram.name}`}
            title="Rename diagram"
            className={ICON_BUTTON}
          >
            <Pencil className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => void deleteDiagram(selectedDiagram)}
            aria-label={`Delete diagram ${selectedDiagram.name}`}
            title="Delete diagram"
            className={`${ICON_BUTTON} hover:text-red-600 hover:border-red-300`}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {selectedDiagram.description?.trim() && (
        <p className="text-[11px] text-ink-muted leading-relaxed flex items-start gap-1.5">
          <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
          <span>{selectedDiagram.description}</span>
        </p>
      )}

      {view === 'diagram' ? (
        <div className="connections-layout">
          <div className="min-w-0">
            <ConnectionDiagramCanvas
              diagram={selectedDiagram}
              selection={selection}
              onSelect={setSelection}
              height="clamp(520px, 72vh, 960px)"
            />
          </div>
          <DiagramInspector
            diagram={selectedDiagram}
            selection={selection}
            onSelect={setSelection}
          />
        </div>
      ) : (
        <PatchListView
          project={project}
          diagram={selectedDiagram}
          onShowDiagram={() => setView('diagram')}
        />
      )}
    </div>
  );
};
