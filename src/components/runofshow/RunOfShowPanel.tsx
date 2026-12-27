import React, { useMemo, useRef, useState } from 'react';
import { PanelTitle } from '../common/PanelHeader';
import { EmptyState } from '../common/EmptyState';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ListOrdered,
  Plus,
  Trash2,
} from 'lucide-react';
import { setRunOfShowCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { createId } from '../../domain/ids';
import {
  sortCues,
  totalRunTime,
  validateCueList,
} from '../../domain/scheduling';
import type { RunOfShowCue } from '../../domain/scheduling';
import {
  CUE_NOTE_FIELDS,
  cueTimeline,
  parseTimeToSeconds,
  moveCueInList,
  renumberCuesByPosition,
  sortAndRenumberCues,
} from '../../domain/scheduling/runOfShow';
import { removeRunOfShowCue } from '../../domain';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Display labels for domain cue-note fields and issue severities. */
const NOTE_FIELD_LABEL_KEYS: Record<string, I18nKey> = {
  cameraNotes: 'runofshow.noteField.cameraNotes',
  lightingNotes: 'runofshow.noteField.lightingNotes',
  audioNotes: 'runofshow.noteField.audioNotes',
  videoNotes: 'runofshow.noteField.videoNotes',
  stageNotes: 'runofshow.noteField.stageNotes',
  productionNotes: 'runofshow.noteField.productionNotes',
};
const SEVERITY_LABEL_KEYS: Record<string, I18nKey> = {
  error: 'runofshow.severity.error',
  warning: 'runofshow.severity.warning',
  note: 'runofshow.severity.note',
};


const formatClock = (seconds: number): string => {
  const norm = ((seconds % 86400) + 86400) % 86400;
  const h = Math.floor(norm / 3600);
  const m = Math.floor((norm % 3600) / 60);
  const s = norm % 60;
  const mm = String(m).padStart(2, '0');
  const ss = String(s).padStart(2, '0');
  return s > 0 ? `${h}:${mm}:${ss}` : `${h}:${mm}`;
};

const formatDuration = (seconds: number): string => {
  if (seconds <= 0) return '0s';
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  const parts: string[] = [];
  if (h > 0) parts.push(`${h}h`);
  if (m > 0) parts.push(`${m}m`);
  if (s > 0) parts.push(`${s}s`);
  return parts.join(' ');
};

export const RunOfShowPanel: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { theme, openExportModal } = useWorkspaceUI();
  const isLight = theme === 'light';

  // Memoised so the cue-timing memos below actually memoise.
  const cues = useMemo(() => project.runOfShowCues ?? [], [project.runOfShowCues]);
  const segments = useMemo(() => project.productionSegments ?? [], [project.productionSegments]);

  const [showStartText, setShowStartText] = useState('20:00');
  const [expandedCueIds, setExpandedCueIds] = useState<Set<string>>(new Set());
  const [draggedCueId, setDraggedCueId] = useState<string | null>(null);
  const [dropTargetId, setDropTargetId] = useState<string | null>(null);

  const sorted = useMemo(() => sortCues(cues), [cues]);

  const timeline = useMemo(() => cueTimeline(sorted, parseTimeToSeconds(showStartText) ?? undefined), [sorted, showStartText]);
  const list = useRef<HTMLUListElement>(null);
  function jumpToCue(id: string) {
    const row = Array.from(list.current?.children ?? []).find(item => item.getAttribute('data-cue') === id);
    row?.querySelector('input')?.focus({ preventScroll: true });
    row?.scrollIntoView({ block: 'center' });
  }

  const totalRuntime = useMemo(() => totalRunTime(sorted), [sorted]);

  const issues = useMemo(() => {
    const seen = new Set<string>();
    const out = [];
    for (const issue of validateCueList(sorted)) {
      const key = `${issue.code}:${issue.entityId ?? ''}:${issue.message}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(issue);
    }
    return out;
  }, [sorted]);

  // --- Mutations ---

  const setCues = (next: RunOfShowCue[]) => {
    runCommand(setRunOfShowCommand, { cues: next });
  };

  const addCue = () => {
    const cue: RunOfShowCue = {
      id: createId('cue'),
      label: `Cue ${sorted.length + 1}`,
      order: sorted.length,
    };
    // Appended to the running order, not to the stored array: a list whose
    // stored orders have gaps would otherwise swallow the new cue somewhere in
    // the middle instead of at the bottom where it was asked for.
    setCues(renumberCuesByPosition([...sorted, cue]));
  };

  const duplicateCue = (cueId: string) => {
    const index = sorted.findIndex((c) => c.id === cueId);
    if (index < 0) return;
    const source = sorted[index];
    const copy: RunOfShowCue = { ...source, id: createId('cue'), label: `${source.label} (copy)` };
    const next = [...sorted];
    // The copy sits directly under its original, and carries the original's
    // `order` until the renumber below settles it — so the array's position,
    // not the duplicated number, is what decides where it lands.
    next.splice(index + 1, 0, copy);
    setCues(renumberCuesByPosition(next));
  };

  const deleteCue = (cueId: string) => {
    // The coverage row keyed by this cue goes too. It used to be filtered out
    // of the editor's display but left in the project forever, and the print
    // builder still emitted it under a "Row abcdef" stub.
    const next = removeRunOfShowCue(
      { runOfShowCues: cues, coverageMatrix: project.coverageMatrix },
      cueId,
    );
    runCommand(setRunOfShowCommand, {
      // The filtered project array is in storage order, not running order, so
      // it has to be sorted before the gap the deleted cue left is closed up.
      cues: sortAndRenumberCues(next.runOfShowCues as RunOfShowCue[]),
      ...(next.coverageMatrix ? { coverageMatrix: next.coverageMatrix } : {}),
      description: 'Delete cue',
    });
    setExpandedCueIds((prev) => {
      if (!prev.has(cueId)) return prev;
      const next = new Set(prev);
      next.delete(cueId);
      return next;
    });
  };

  const updateCue = (cueId: string, updates: Partial<RunOfShowCue>) => {
    setCues(cues.map((c) => (c.id === cueId ? { ...c, ...updates } : c)));
  };

  const moveCue = (fromIndex: number, toIndex: number) => {
    // A move that changes nothing is dropped here rather than in the domain:
    // writing an identical cue list back would still mark the project dirty.
    if (fromIndex < 0 || fromIndex >= sorted.length) return;
    if (Math.max(0, Math.min(toIndex, sorted.length - 1)) === fromIndex) return;
    setCues(moveCueInList(sorted, fromIndex, toIndex));
  };

  const toggleExpanded = (cueId: string) => {
    setExpandedCueIds((prev) => {
      const next = new Set(prev);
      if (next.has(cueId)) next.delete(cueId);
      else next.add(cueId);
      return next;
    });
  };

  // --- Drag & drop ---

  const handleDragStart = (cueId: string) => (e: React.DragEvent) => {
    setDraggedCueId(cueId);
    e.dataTransfer.setData('text/plain', cueId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedCueId(null);
    setDropTargetId(null);
  };

  const allowDrop = (cueId: string) => (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDropTargetId(cueId);
  };

  const handleDrop = (targetId: string) => (e: React.DragEvent) => {
    e.preventDefault();
    const draggedId = draggedCueId ?? e.dataTransfer.getData('text/plain');
    const fromIndex = sorted.findIndex((c) => c.id === draggedId);
    const toIndex = sorted.findIndex((c) => c.id === targetId);
    if (fromIndex >= 0 && toIndex >= 0) moveCue(fromIndex, toIndex);
    setDraggedCueId(null);
    setDropTargetId(null);
  };

  // --- Styles ---

  const surfaceClass = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-950/60 border-slate-800';
  const cardClass = isLight
    ? 'bg-white border-slate-200'
    : 'bg-slate-900 border-slate-700';
  const mutedText = 'text-ink-muted';
  const inputClass = `min-h-[36px] px-2 py-1 rounded-lg border text-xs w-full transition-colors ${
    isLight
      ? 'bg-white border-slate-300 text-slate-800 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500'
      : 'bg-slate-950 border-slate-700 text-slate-100 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500'
  }`;
  const iconBtnClass = `flex items-center justify-center min-w-[36px] min-h-[36px] rounded-lg transition-colors ${
    'text-ink-muted hover:text-ink hover:bg-surface-hover'
  }`;

  const renderCueRow = (cue: RunOfShowCue, index: number) => {
    const isDragging = draggedCueId === cue.id;
    const isDropTarget = dropTargetId === cue.id && draggedCueId !== cue.id;
    const expanded = expandedCueIds.has(cue.id);

    return (
      <li
        key={cue.id}
        data-cue={cue.id}
        draggable
        onDragStart={handleDragStart(cue.id)}
        onDragEnd={handleDragEnd}
        onDragOver={allowDrop(cue.id)}
        onDrop={handleDrop(cue.id)}
        className={`rounded-xl border transition-all ${cardClass} ${
          isDragging ? 'opacity-40' : ''
        } ${
          isDropTarget
            ? isLight
              ? 'border-sky-400 ring-2 ring-sky-400/40'
              : 'border-sky-500 ring-2 ring-sky-500/40'
            : ''
        }`}
      >
        <div className="cue-row flex items-start gap-1 p-2">
          <span
            title={t('runofshow.dragReorderTitle')}
            aria-hidden="true"
            className={`cursor-grab select-none px-1 py-2 text-xs ${mutedText}`}
          >
            ⠿
          </span>
          <div className="flex flex-col flex-shrink-0">
            <button
              onClick={() => moveCue(index, index - 1)}
              disabled={index === 0}
              title={t('runofshow.moveUp')}
              aria-label={t('runofshow.moveCueUp', { number: index + 1 })}
              className={`${iconBtnClass} !min-w-[28px] !min-h-[18px] disabled:opacity-30`}
            >
              <ChevronUp className="w-3 h-3" />
            </button>
            <button
              onClick={() => moveCue(index, index + 1)}
              disabled={index === sorted.length - 1}
              title={t('runofshow.moveDown')}
              aria-label={t('runofshow.moveCueDown', { number: index + 1 })}
              className={`${iconBtnClass} !min-w-[28px] !min-h-[18px] disabled:opacity-30`}
            >
              <ChevronDown className="w-3 h-3" />
            </button>
          </div>
          <div className="cue-fields flex-1 min-w-0 grid gap-2">
            <label>{t('runofshow.cueNumber', { number: index + 1 })}
            <input
              value={cue.label}
              onChange={(e) => updateCue(cue.id, { label: e.target.value })}
              placeholder={t('runofshow.cueLabelPlaceholder', { number: index + 1 })}
              aria-label={t('runofshow.labelForCue', { number: index + 1 })}
              className={`${inputClass} font-medium`}
            />
            </label>
            <label>{t('runofshow.segment')}
            <select
              value={cue.segmentId ?? ''}
              onChange={(e) =>
                updateCue(cue.id, { segmentId: e.target.value || undefined })
              }
              aria-label={t('runofshow.segmentForCue', { number: index + 1 })}
              className={inputClass}
            >
              <option value="">{t('runofshow.none')}</option>
              {segments.map((segment) => (
                <option key={segment.id} value={segment.id}>
                  {segment.name}
                </option>
              ))}
            </select>
            </label>
            <label>{t('runofshow.start')}
            <input
              value={cue.plannedStart ?? ''}
              onChange={(e) =>
                updateCue(cue.id, { plannedStart: e.target.value.trim() || undefined })
              }
              placeholder="HH:MM"
              aria-label={t('runofshow.plannedStartForCue', { number: index + 1 })}
              className={`${inputClass} font-mono`}
            />
            </label>
            <label>{t('runofshow.minutes')}
            <input
              type="number"
              min={0}
              step={1}
              value={
                cue.plannedDurationSeconds === undefined
                  ? ''
                  : String(Math.round(cue.plannedDurationSeconds / 60))
              }
              onChange={(e) => {
                const raw = e.target.value.trim();
                if (raw === '') {
                  updateCue(cue.id, { plannedDurationSeconds: undefined });
                  return;
                }
                const minutes = Number(raw);
                if (Number.isFinite(minutes) && minutes >= 0) {
                  updateCue(cue.id, { plannedDurationSeconds: Math.round(minutes * 60) });
                }
              }}
              placeholder="min"
              aria-label={t('runofshow.plannedDurationForCue', { number: index + 1 })}
              className={`${inputClass} font-mono`}
            />
            </label>
          </div>
          <div className="flex flex-shrink-0">
            <button
              onClick={() => toggleExpanded(cue.id)}
              title={expanded ? t('runofshow.hideNotes') : t('runofshow.showNotes')}
              aria-label={expanded ? t('runofshow.hideNotesForCue', { number: index + 1 }) : t('runofshow.showNotesForCue', { number: index + 1 })}
              aria-expanded={expanded}
              className={`${iconBtnClass} ${expanded ? ('text-sky-600 dark:text-sky-400') : ''}`}
            >
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
            <button
              onClick={() => duplicateCue(cue.id)}
              title={t('runofshow.duplicateCue')}
              aria-label={t('runofshow.duplicateCueNumber', { number: index + 1 })}
              className={iconBtnClass}
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => deleteCue(cue.id)}
              title={t('runofshow.deleteCue')}
              aria-label={t('runofshow.deleteCueNumber', { number: index + 1 })}
              className={`${iconBtnClass} hover:!text-red-500`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        {expanded && (
          <div
            className={`grid grid-cols-1 @2xl/workspace:grid-cols-2 gap-2 px-2 pb-2 pt-1 mx-2 mb-2 rounded-lg border-t ${
              'border-line bg-surface-sunken'
            }`}
          >
            {CUE_NOTE_FIELDS.map(({ key, label }) => (
              <label key={key} className="flex flex-col gap-1">
                <span className={`text-[10px] font-semibold uppercase tracking-wide ${mutedText}`}>
                  {NOTE_FIELD_LABEL_KEYS[key] ? t(NOTE_FIELD_LABEL_KEYS[key]) : label}
                </span>
                <textarea
                  value={cue[key] ?? ''}
                  onChange={(e) =>
                    updateCue(cue.id, { [key]: e.target.value.trim() || undefined })
                  }
                  rows={2}
                  aria-label={t('runofshow.notesForCue', { field: NOTE_FIELD_LABEL_KEYS[key] ? t(NOTE_FIELD_LABEL_KEYS[key]) : label, number: index + 1 })}
                  className={`${inputClass} resize-y leading-relaxed`}
                />
              </label>
            ))}
          </div>
        )}
      </li>
    );
  };

  return (
    <div className="show-desk h-full overflow-y-auto p-3 space-y-3">
      {/* Header: show start + add */}
      <div className={`rounded-xl border p-2.5 flex flex-wrap items-center gap-2 ${surfaceClass}`}>
        <PanelTitle title={t('runofshow.title')} icon={<ListOrdered />} count={sorted.length} className="mr-auto"
          subtitle={t('runofshow.totalRuntime', { duration: totalRuntime === null ? t('runofshow.unknownRuntime') : formatDuration(totalRuntime) })} />
        <label className="flex items-center gap-1.5">
          <span className={`text-xs flex items-center gap-1 ${mutedText}`}>
            <Clock className="w-3.5 h-3.5" />
            {t('runofshow.showStart')}
          </span>
          <input
            value={showStartText}
            onChange={(e) => setShowStartText(e.target.value)}
            placeholder="20:00"
            aria-label={t('runofshow.showStartTime')}
            className={`${inputClass} !w-24 font-mono`}
          />
        </label>
        {/* The show caller works from paper, and the printed sheet uses the
            same show start typed above. */}
        <PdfExportButton onClick={() => openExportModal('runofshow')} title={t('runofshow.pdfTitle')} />
        <button
          onClick={addCue}
          title={t('runofshow.addCue')}
          className={`flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-semibold transition-colors flex-shrink-0 ${
            isLight
              ? 'bg-accent hover:bg-accent-hover text-white'
              : 'bg-accent hover:bg-accent-hover text-white'
          }`}
        >
          <Plus className="w-3.5 h-3.5" />
          {t('runofshow.addCue')}
        </button>
      </div>

      {/* Timeline strip */}
      <div className={`rounded-xl border p-2.5 flex flex-col gap-2 ${surfaceClass}`}>
        {sorted.length > 0 && <div className="flex items-center flex-wrap gap-2">
          <h3 className="mr-auto">{t('runofshow.cueTimeline')}</h3>
          <select aria-label={t('runofshow.jumpToCue')} className={`${inputClass} !w-auto max-w-full`} value="" onChange={e => jumpToCue(e.target.value)}>
            <option value="" disabled>{t('runofshow.jumpToCueEllipsis')}</option>
            {sorted.map((cue, i) => <option key={cue.id} value={cue.id}>{t('runofshow.jumpOption', { number: i + 1, label: cue.label || t('runofshow.untitled') })}</option>)}
          </select>
        </div>}
        <div
          className={`relative h-14 rounded-lg overflow-hidden border ${
            'border-line-strong bg-surface'
          }`}
          role="group"
          aria-label={t('runofshow.cueTimeline')}
        >
          {timeline.resolved.map(({ cue, start, duration, leftPct, widthPct }) => {
            const wideEnough = widthPct !== null && widthPct >= 10;
            const clock = formatClock(start);
            return (
              <button type="button" onClick={() => jumpToCue(cue.id)}
                key={cue.id}
                aria-label={t('runofshow.goToCueAt', { label: cue.label || t('runofshow.untitledCue'), clock })}
                title={duration !== null ? t('runofshow.cueAtDuration', { label: cue.label || t('runofshow.untitledCue'), clock, duration: formatDuration(duration) }) : t('runofshow.cueAtNoDuration', { label: cue.label || t('runofshow.untitledCue'), clock })}
                className={`absolute top-1 bottom-1 rounded-md overflow-hidden border-x border-surface text-xs font-medium truncate ${
                  duration !== null
                    ? 'bg-accent text-white hover:bg-accent-hover'
                    : isLight
                    ? 'bg-sky-200 text-sky-900 border border-dashed border-sky-400'
                    : 'bg-sky-900/70 text-sky-200 border border-dashed border-sky-600'
                }`}
                style={{ left: `min(${leftPct}%, 100% - 8px)`, width: `max(8px, ${widthPct ?? 0}%)` }}
              >
                {wideEnough && <><span className="block font-mono">{clock}</span>{cue.label || '—'}</>}
              </button>
            );
          })}
          {timeline.resolved.length === 0 && (
            <div
              className={`absolute inset-0 flex items-center justify-center text-[11px] ${mutedText}`}
            >
              {t('runofshow.noResolvableCues')}
            </div>
          )}
        </div>
        {timeline.unresolved.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`text-[10px] font-semibold uppercase tracking-wide ${mutedText}`}>
              {t('runofshow.unscheduled')}
            </span>
            {timeline.unresolved.map((cue) => (
              <button type="button" onClick={() => jumpToCue(cue.id)}
                key={cue.id}
                title={t('runofshow.unresolvedTitle', { label: cue.label || t('runofshow.untitledCue') })}
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono border border-dashed ${
                  isLight
                    ? 'border-amber-400 bg-amber-50 text-amber-800'
                    : 'border-amber-600 bg-amber-950/50 text-amber-300'
                }`}
              >
                {cue.label || t('runofshow.untitled')}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Cue list */}
      {sorted.length > 0 ? (
        <ul ref={list} className="flex flex-col gap-3">{sorted.map(renderCueRow)}</ul>
      ) : (
        <div>
          <EmptyState
            icon={<ListOrdered className="w-5 h-5" />}
            title={t('runofshow.noCuesYet')}
            action={{ label: t('runofshow.addFirstCue'), onClick: addCue, icon: <Plus className="w-3.5 h-3.5" /> }}
          >
            {t('runofshow.emptyHint')}
          </EmptyState>
        </div>
      )}

      {/* Footer stats */}
      <div className={`rounded-xl border p-2.5 flex flex-col gap-2 ${surfaceClass}`}>
        {issues.length > 0 ? (
          <ul className="flex flex-col gap-1" role="alert">
            {issues.map((issue, i) => (
              <li
                key={`${issue.code}-${i}`}
                className={`text-xs flex items-start gap-2 leading-relaxed rounded-lg px-2 py-1.5 ${
                  issue.severity === 'error'
                    ? isLight
                      ? 'bg-red-50 text-red-800'
                      : 'bg-red-950/50 text-red-300'
                    : isLight
                    ? 'bg-amber-50 text-amber-900'
                    : 'bg-amber-950/50 text-amber-200'
                }`}
              >
                <AlertTriangle
                  className={`w-3.5 h-3.5 mt-0.5 flex-shrink-0 ${
                    issue.severity === 'error' ? 'text-red-500' : 'text-warn'
                  }`}
                />
                <span>
                  <span className="font-semibold uppercase text-[10px] mr-1.5">
                    {SEVERITY_LABEL_KEYS[issue.severity] ? t(SEVERITY_LABEL_KEYS[issue.severity]) : issue.severity}
                  </span>
                  {issue.message}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p
            className={`text-xs flex items-center gap-1.5 ${
              'text-ok'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            {t('runofshow.noIssues')}
          </p>
        )}
      </div>
    </div>
  );
};
