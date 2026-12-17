/**
 * Derived patch list for one connection diagram.
 *
 * The rows come straight from `buildConnectionPatchRows(diagram)`; every
 * inline edit is a command against the diagram, so the diagram and this list
 * can never disagree. Search and the issues-only filter are view state only.
 */
import React, { useMemo, useState } from 'react';
import { Download, FileDown, Info, Search } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import type { Project } from '../../types';
import {
  removeConnectionCableCommand,
  updateConnectionCableCommand,
} from '../../domain/commands';
import {
  buildConnectionPatchRows,
  CONNECTIONS_DISCLAIMER,
  SIGNAL_TYPE_META,
  type ConnectionDiagram,
} from '../../domain/connections';
import {
  downloadConnectionPatchCsv,
  downloadConnectionPatchListPdf,
} from '../../utils/connections';
import { errorMessage } from './fields';
import { PatchRow, type ConnectionCableUpdates } from './PatchRow';

interface PatchListViewProps {
  project: Project;
  diagram: ConnectionDiagram;
  onShowDiagram: () => void;
}

const TH = 'px-2 py-2 font-semibold whitespace-nowrap';

export const PatchListView: React.FC<PatchListViewProps> = ({ project, diagram, onShowDiagram }) => {
  const { runCommand } = useFloorPlan();
  const [query, setQuery] = useState('');
  const [issuesOnly, setIssuesOnly] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'pdf' | null>(null);

  const rows = useMemo(() => buildConnectionPatchRows(diagram), [diagram]);

  const issueCount = useMemo(
    () => rows.filter((row) => row.dangling || row.warnings.length > 0 || !!row.advisory).length,
    [rows],
  );

  const visibleRows = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return rows.filter((row) => {
      if (issuesOnly && !row.dangling && row.warnings.length === 0 && !row.advisory) return false;
      if (!needle) return true;
      const haystack = [
        row.label,
        row.from.deviceLabel,
        row.from.portName,
        row.to.deviceLabel,
        row.to.portName,
        row.profileName ?? '',
        row.notes ?? '',
        row.advisory ?? '',
        ...row.warnings,
        SIGNAL_TYPE_META[row.signalType].label,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(needle);
    });
  }, [rows, query, issuesOnly]);

  const updateCable = (cableId: string, updates: ConnectionCableUpdates): boolean => {
    try {
      runCommand(updateConnectionCableCommand, { diagramId: diagram.id, cableId, updates });
      setError(null);
      return true;
    } catch (caught) {
      setError(errorMessage(caught));
      return false;
    }
  };

  const removeCable = (cableId: string) => {
    try {
      runCommand(removeConnectionCableCommand, { diagramId: diagram.id, cableId });
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const exportCsv = () => {
    try {
      downloadConnectionPatchCsv(project, diagram);
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    }
  };

  const exportPdf = async () => {
    setBusy('pdf');
    try {
      await downloadConnectionPatchListPdf(project, diagram);
      setError(null);
    } catch (caught) {
      setError(errorMessage(caught));
    } finally {
      setBusy(null);
    }
  };

  const exportDisabled = rows.length === 0 || busy !== null;

  return (
    <div className="space-y-2.5 min-w-0">
      <div className="flex flex-wrap items-center gap-1.5">
        <div className="relative flex-1 min-w-[150px]">
          <Search className="pointer-events-none absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-ink-muted" />
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            aria-label="Search patch list"
            placeholder="Search cables, devices, ports, notes"
            className="h-8 w-full rounded-md border border-line bg-surface pl-7 pr-2 text-xs text-ink placeholder:text-ink-subtle"
          />
        </div>
        <label className="inline-flex items-center gap-1.5 h-8 px-2 rounded-md border border-line bg-surface text-[11px] font-medium text-ink-soft cursor-pointer">
          <input
            type="checkbox"
            checked={issuesOnly}
            onChange={(event) => setIssuesOnly(event.target.checked)}
            aria-label="Show only issues"
            className="accent-[var(--osd-accent)]"
          />
          Issues only{issueCount > 0 ? ` (${issueCount})` : ''}
        </label>
        <button
          type="button"
          onClick={exportCsv}
          disabled={exportDisabled}
          aria-label="Download patch list CSV"
          title="Download the patch list as CSV"
          className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-line text-[11px] font-semibold text-ink-soft hover:bg-surface-hover disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" />
          CSV
        </button>
        <button
          type="button"
          onClick={() => void exportPdf()}
          disabled={exportDisabled}
          aria-label="Download patch list PDF"
          title="Download the patch list as PDF"
          className="inline-flex items-center gap-1 h-8 px-2 rounded-md border border-line text-[11px] font-semibold text-ink-soft hover:bg-surface-hover disabled:opacity-40"
        >
          <FileDown className="w-3.5 h-3.5" />
          {busy === 'pdf' ? 'Building...' : 'PDF'}
        </button>
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-2.5 py-1.5 text-[11px] text-red-700 dark:text-red-200"
        >
          {error}
        </p>
      )}

      {rows.length === 0 ? (
        <div className="rounded-xl border border-dashed border-line p-5 text-center space-y-2">
          <p className="text-sm font-semibold text-ink">No cables on this diagram yet</p>
          <p className="text-xs text-ink-muted leading-relaxed max-w-md mx-auto">
            Connect two ports on the diagram and the patch list derives itself from the devices, ports and cables.
            Nothing is typed twice.
          </p>
          <button
            type="button"
            onClick={onShowDiagram}
            className="mt-1 h-8 px-3 rounded-md bg-accent hover:bg-accent-hover text-white text-xs font-semibold"
          >
            Back to diagram
          </button>
        </div>
      ) : (
        <>
          <p className="text-[11px] text-ink-muted">
            {visibleRows.length === rows.length
              ? `${rows.length} cable${rows.length === 1 ? '' : 's'}`
              : `Showing ${visibleRows.length} of ${rows.length} cables`}
            {issueCount > 0
              ? ` - ${issueCount} with warnings or advisories`
              : ' - no compatibility warnings'}
          </p>
          <div className="overflow-x-auto rounded-xl border border-line bg-surface">
            <table className="w-full text-left text-xs border-separate border-spacing-0 min-w-[1080px]">
              <caption className="sr-only">Derived patch list for {diagram.name}</caption>
              <thead className="bg-surface-sunken text-[10px] uppercase tracking-wider text-ink-muted">
                <tr>
                  <th scope="col" className={`${TH} w-8`}>#</th>
                  <th scope="col" className={TH}>Label</th>
                  <th scope="col" className={TH}>From (device / port)</th>
                  <th scope="col" className={TH}>To (device / port)</th>
                  <th scope="col" className={TH}>Signal</th>
                  <th scope="col" className={TH}>Cable profile</th>
                  <th scope="col" className={TH}>Length (m)</th>
                  <th scope="col" className={TH}>Notes</th>
                  <th scope="col" className={TH}>Warnings / advisories</th>
                  <th scope="col" className={`${TH} w-10`}><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {visibleRows.map((row) => (
                  <PatchRow
                    key={row.cableId}
                    diagram={diagram}
                    row={row}
                    onUpdate={(updates) => updateCable(row.cableId, updates)}
                    onDelete={() => removeCable(row.cableId)}
                  />
                ))}
              </tbody>
            </table>
          </div>
          {visibleRows.length === 0 && (
            <p className="text-xs text-ink-muted text-center py-3">
              No cables match the current filter.
            </p>
          )}
        </>
      )}

      <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-muted">
        <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
        <span>{CONNECTIONS_DISCLAIMER}</span>
      </p>
    </div>
  );
};
