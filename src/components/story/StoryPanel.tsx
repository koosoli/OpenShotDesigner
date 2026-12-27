import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight, ArrowUpRight, ChevronsDownUp, ChevronsUpDown, ChevronDown, ChevronRight, FilePlus2, Flag, LayoutGrid, Maximize, Minus, Plus,
  SquareDashed, Trash2, Waypoints, X,
} from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { createId } from '../../domain/ids';
import { setStoryBoardCommand } from '../../domain/commands/story';
import {
  actBox, actOfBeat, addAct, addCanvas, addToCollapsedAct, BEAT_HEIGHT, BEAT_WIDTH, beatsInAct, canLink, canvasList, collapseAct, collapseAll,
  dropActAt, dropBeats, emptyStoryBoard, expandAct, expandAll, linkBeats, makeRoomInAct, moveAct, moveToCanvas, onCanvas, openThreads, overlaps,
  removeAct, removeBeat, removeCanvas, renameCanvas, snapIntoAct, tidyBoard,
} from '../../domain/story/logic';
import type { StoryAct, StoryBeat, StoryBoard } from '../../domain/story/types';
import { EmptyState } from '../common/EmptyState';
import { Minimap, type MinimapItem } from '../common/Minimap';
import { screenToDiagram, viewCenteredOn, zoomViewAt, type CanvasView } from '../connections/view';
import { useDialogs } from '../dialog/DialogProvider';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import { CanvasTabs, MAIN_KEY, TAB_ATTRIBUTE } from './CanvasTabs';
import { useCanvasGestures } from './useCanvasGestures';
import { useLanguage } from '../../i18n/LanguageContext';

type Drag =
  | { kind: 'pan'; x: number; y: number }
  /** Shift-drag on the background; corners in board units. */
  | { kind: 'marquee'; x0: number; y0: number; x1: number; y1: number }
  | { kind: 'beats'; ids: string[]; id: string; x: number; y: number; dx: number; dy: number }
  | { kind: 'act' | 'resize'; id: string; x: number; y: number; dx: number; dy: number }
  | { kind: 'link'; id: string; toX: number; toY: number };

const HOME_VIEW: CanvasView = { x: 40, y: 40, k: 1 };

const toolButton = 'flex items-center gap-1.5 rounded-lg border border-line-strong px-2.5 py-1.5 text-xs font-semibold text-ink-soft hover:bg-surface-hover';

const curve = (x1: number, y1: number, x2: number, y2: number) => {
  const bend = Math.max(40, Math.abs(x2 - x1) / 2);
  return `M ${x1} ${y1} C ${x1 + bend} ${y1}, ${x2 - bend} ${y2}, ${x2} ${y2}`;
};

export const StoryPanel: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand, setScriptLines } = useFloorPlan();
  const { openExportModal } = useWorkspaceUI();
  const { confirm, prompt } = useDialogs();
  const saved = project.storyBoard ?? emptyStoryBoard();
  const canvases = canvasList(saved);
  const [chosenCanvas, setCanvasId] = useState<string | undefined>(undefined);
  // Undo can take away the canvas being shown.
  const canvasId = canvases.some((canvas) => canvas.id === chosenCanvas) ? chosenCanvas : undefined;
  const canvasKey = canvasId ?? MAIN_KEY;
  const [views, setViews] = useState<Record<string, CanvasView>>({});
  const view = views[canvasKey] ?? HOME_VIEW;
  const setView = React.useCallback((next: React.SetStateAction<CanvasView>) => {
    setViews((all) => ({ ...all, [canvasKey]: typeof next === 'function' ? next(all[canvasKey] ?? HOME_VIEW) : next }));
  }, [canvasKey]);
  const [selection, setSelection] = useState<string[]>([]);
  const [drag, setDrag] = useState<Drag | null>(null);
  const [dropKey, setDropKey] = useState<string | null>(null);
  const [showThreads, setShowThreads] = useState(true);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const areaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const downOnBackground = useRef(false);

  useEffect(() => {
    const element = canvasRef.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const gestures = useCanvasGestures(areaRef, view, setView, () => { setDrag(null); setDropKey(null); });

  const save = (next: StoryBoard, description: string) => {
    if (next !== saved) runCommand(setStoryBoardCommand, { board: next, description }, { domain: 'project' });
  };

  /** The saved board with the gesture in progress applied, so one drag is one undo step. */
  const preview = (): StoryBoard => {
    if (drag?.kind === 'act') return moveAct(saved, drag.id, drag.dx, drag.dy);
    if (drag?.kind === 'resize') {
      return { ...saved, acts: saved.acts.map((act) => (act.id === drag.id
        ? { ...act, width: Math.max(BEAT_WIDTH + 48, act.width + drag.dx), height: Math.max(BEAT_HEIGHT + 80, act.height + drag.dy) }
        : act)) };
    }
    if (drag?.kind === 'beats') {
      return { ...saved, beats: saved.beats.map((beat) => (drag.ids.includes(beat.id) ? { ...beat, x: beat.x + drag.dx, y: beat.y + drag.dy } : beat)) };
    }
    return saved;
  };
  const board = preview();
  const shown = onCanvas(board, canvasId);
  const visibleBeats = shown.beats.filter((beat) => !beat.collapsedInto);
  const beatById = new Map(board.beats.map((beat) => [beat.id, beat]));
  const actById = new Map(board.acts.map((act) => [act.id, act]));
  const here = selection.filter((id) => visibleBeats.some((beat) => beat.id === id));
  const selected = here.length === 1 ? beatById.get(here[0]) : undefined;
  const threads = openThreads(board);
  const scenes = (project.scriptScenes ?? []).filter((scene) => !scene.omitted);
  const characters = project.characters ?? [];
  const canvasTitle = (id: string | undefined) => canvases.find((canvas) => canvas.id === id)?.title ?? canvases[0].title;

  const dragged = drag?.kind === 'beats' && (drag.dx || drag.dy) ? beatById.get(drag.id) : undefined;
  const dropAct = dragged && !dropKey ? dropActAt(saved, dragged) : undefined;
  const draggedFrom = drag?.kind === 'beats' ? saved.beats.find((beat) => beat.id === drag.id) : undefined;
  const leaving = dragged && !dropKey && !dropAct && draggedFrom ? actOfBeat(saved, draggedFrom) : undefined;
  const dragHint = dropAct ? t('story.dropIntoAct', { title: dropAct.title || t('story.thisAct') })
    : leaving ? t('story.dropOutOfAct', { title: leaving.title || t('story.theAct') })
      : dropKey && dropKey !== canvasKey ? t('story.dropMoveToCanvas', { title: canvasTitle(dropKey === MAIN_KEY ? undefined : dropKey) }) : '';

  /** Where a link attaches: the beat's card, or the collapsed act hiding it. */
  const anchor = (beat: StoryBeat) => {
    const act = beat.collapsedInto ? actById.get(beat.collapsedInto) : undefined;
    return act ? { key: act.id, ...actBox(act) } : { key: beat.id, x: beat.x, y: beat.y, width: BEAT_WIDTH, height: BEAT_HEIGHT };
  };
  const drawn = new Set<string>();

  const toBoard = (clientX: number, clientY: number) => {
    const rect = canvasRef.current!.getBoundingClientRect();
    return screenToDiagram(view, clientX - rect.left, clientY - rect.top);
  };
  const centre = () => {
    const rect = canvasRef.current?.getBoundingClientRect();
    return rect ? toBoard(rect.left + rect.width / 2, rect.top + rect.height / 2) : { x: 0, y: 0 };
  };

  const addBeat = (at: { x: number; y: number }, after?: StoryBeat) => {
    const placed = { ...at, canvasId };
    const spot = after ? placed : snapIntoAct(saved, placed);
    const beat: StoryBeat = { id: createId('beat'), title: '', x: Math.round(spot.x), y: Math.round(spot.y), ...(canvasId ? { canvasId } : {}) };
    // Never drop a new card exactly on top of another one, or under a collapsed box.
    const taken = onCanvas(saved, canvasId);
    const boxes = [
      ...taken.beats.filter((other) => !other.collapsedInto).map((other) => ({ x: other.x, y: other.y, width: BEAT_WIDTH, height: BEAT_HEIGHT })),
      ...taken.acts.filter((act) => act.collapsed).map(actBox),
    ];
    while (boxes.some((box) => overlaps(box, { x: beat.x, y: beat.y, width: BEAT_WIDTH, height: BEAT_HEIGHT }))) beat.y += 24;
    // A consequence stays in its cause's act, which grows to hold it.
    const act = after && actOfBeat(saved, after);
    const roomy = act ? makeRoomInAct(saved, act.id, beat) : saved;
    const next = { ...roomy, beats: [...roomy.beats, beat] };
    save(after ? linkBeats(next, after.id, beat.id) : next, after ? 'Add consequence' : 'Add beat');
    setSelection([beat.id]);
  };
  const addBeatAtCentre = () => {
    const point = centre();
    addBeat({ x: point.x - BEAT_WIDTH / 2, y: point.y - BEAT_HEIGHT / 2 });
  };

  const updateBeat = (id: string, patch: Partial<StoryBeat>, description: string) =>
    save({ ...saved, beats: saved.beats.map((beat) => (beat.id === id ? { ...beat, ...patch } : beat)) }, description);

  const deleteBeats = (ids: string[]) => {
    save(ids.reduce(removeBeat, saved), ids.length > 1 ? 'Delete beats' : 'Delete beat');
    setSelection([]);
  };

  const sendTo = (beatIds: string[], actIds: string[], target: string | undefined) => {
    save(moveToCanvas(saved, beatIds, actIds, target), 'Move to another canvas');
    setSelection([]);
  };

  const writeScene = (beat: StoryBeat) => {
    const lines = project.scriptLines ?? [];
    const id = createId('line');
    setScriptLines([...lines, { id, lineNumber: lines.length + 1, type: 'scene', isSceneHeading: true, text: `INT. ${(beat.title || 'NEW SCENE').toUpperCase()} - DAY` }]);
    updateBeat(beat.id, { sceneIds: [...(beat.sceneIds ?? []), id] }, 'Write beat as a new scene');
  };

  /** Show a beat: switch to its canvas and open its act if it is hidden. */
  const focusBeat = (beat: StoryBeat) => {
    const opened = beat.collapsedInto ? expandAct(saved, beat.collapsedInto) : saved;
    save(opened, 'Expand act');
    const target = opened.beats.find((item) => item.id === beat.id) ?? beat;
    const key = target.canvasId ?? MAIN_KEY;
    setCanvasId(target.canvasId);
    setSelection([beat.id]);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    setViews((all) => ({ ...all, [key]: viewCenteredOn(all[key] ?? HOME_VIEW, { x: target.x + BEAT_WIDTH / 2, y: target.y + BEAT_HEIGHT / 2 }, rect.width, rect.height) }));
  };

  const boxesOf = (source: StoryBoard) => [
    ...source.acts.map(actBox),
    ...source.beats.filter((beat) => !beat.collapsedInto).map((beat) => ({ x: beat.x, y: beat.y, width: BEAT_WIDTH, height: BEAT_HEIGHT })),
  ];
  const boundsOf = (boxes: Array<{ x: number; y: number; width: number; height: number }>) => {
    if (!boxes.length) return null;
    const x = Math.min(...boxes.map((box) => box.x));
    const y = Math.min(...boxes.map((box) => box.y));
    return { x, y, width: Math.max(...boxes.map((box) => box.x + box.width)) - x, height: Math.max(...boxes.map((box) => box.y + box.height)) - y };
  };

  const fit = (target: StoryBoard = saved) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    const bounds = boundsOf(boxesOf(onCanvas(target, canvasId)));
    if (!rect || !bounds) return;
    const k = Math.max(0.2, Math.min(1, (rect.width - 64) / bounds.width, (rect.height - 64) / bounds.height));
    setView({ k, x: 32 - bounds.x * k, y: 32 - bounds.y * k });
  };

  const zoom = (factor: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (rect) setView((current) => zoomViewAt(current, rect.width / 2, rect.height / 2, factor));
  };

  const start = (event: React.PointerEvent, next: Drag) => {
    if (event.button !== 0) return;
    event.stopPropagation();
    downOnBackground.current = next.kind === 'pan';
    canvasRef.current?.setPointerCapture(event.pointerId);
    setDrag(next);
  };

  const onBackgroundDown = (event: React.PointerEvent) => {
    if (event.shiftKey) {
      const point = toBoard(event.clientX, event.clientY);
      start(event, { kind: 'marquee', x0: point.x, y0: point.y, x1: point.x, y1: point.y });
      return;
    }
    setSelection([]);
    start(event, { kind: 'pan', x: event.clientX, y: event.clientY });
  };

  const onBeatDown = (event: React.PointerEvent, beat: StoryBeat) => {
    if (event.button !== 0) return;
    if (event.shiftKey) {
      // Toggle without the focus that follows, which would select it again.
      event.preventDefault();
      event.stopPropagation();
      downOnBackground.current = false;
      setSelection(here.includes(beat.id) ? here.filter((id) => id !== beat.id) : [...here, beat.id]);
      return;
    }
    const ids = here.includes(beat.id) ? here : [beat.id];
    setSelection(ids);
    start(event, { kind: 'beats', ids, id: beat.id, x: event.clientX, y: event.clientY, dx: 0, dy: 0 });
  };

  const tabUnder = (event: React.PointerEvent) => document.elementFromPoint?.(event.clientX, event.clientY)
    ?.closest(`[${TAB_ATTRIBUTE}]`)?.getAttribute(TAB_ATTRIBUTE) ?? null;

  const onPointerMove = (event: React.PointerEvent) => {
    if (!drag) return;
    if (drag.kind === 'pan') {
      setView((current) => ({ ...current, x: current.x + event.clientX - drag.x, y: current.y + event.clientY - drag.y }));
      setDrag({ kind: 'pan', x: event.clientX, y: event.clientY });
    } else if (drag.kind === 'link') {
      const point = toBoard(event.clientX, event.clientY);
      setDrag({ ...drag, toX: point.x, toY: point.y });
    } else if (drag.kind === 'marquee') {
      const point = toBoard(event.clientX, event.clientY);
      setDrag({ ...drag, x1: point.x, y1: point.y });
    } else {
      setDrag({ ...drag, dx: Math.round((event.clientX - drag.x) / view.k), dy: Math.round((event.clientY - drag.y) / view.k) });
      if (drag.kind !== 'resize') setDropKey(tabUnder(event));
    }
  };

  const onPointerUp = (event: React.PointerEvent) => {
    setDrag(null);
    setDropKey(null);
    if (!drag || drag.kind === 'pan') return;
    if (drag.kind === 'marquee') {
      const area = { x: Math.min(drag.x0, drag.x1), y: Math.min(drag.y0, drag.y1), width: Math.abs(drag.x1 - drag.x0), height: Math.abs(drag.y1 - drag.y0) };
      const hit = visibleBeats.filter((beat) => overlaps(area, { x: beat.x, y: beat.y, width: BEAT_WIDTH, height: BEAT_HEIGHT })).map((beat) => beat.id);
      setSelection([...new Set([...here, ...hit])]);
      return;
    }
    if (drag.kind === 'link') {
      const onBox = (box: { x: number; y: number; width: number; height: number }) =>
        drag.toX >= box.x && drag.toX <= box.x + box.width && drag.toY >= box.y && drag.toY <= box.y + box.height;
      const target = visibleBeats.find((beat) => onBox({ x: beat.x, y: beat.y, width: BEAT_WIDTH, height: BEAT_HEIGHT }));
      if (target) save(linkBeats(saved, drag.id, target.id), 'Link cause and effect');
      return;
    }
    if (!drag.dx && !drag.dy) {
      // A click on one beat of a selection narrows it to that one.
      if (drag.kind === 'beats') setSelection([drag.id]);
      return;
    }
    const tab = drag.kind === 'resize' ? null : tabUnder(event);
    if (tab && tab !== canvasKey) {
      const target = tab === MAIN_KEY ? undefined : tab;
      if (drag.kind === 'beats') sendTo(drag.ids, [], target);
      else sendTo([], [drag.id], target);
    } else if (drag.kind === 'beats') {
      save(dropBeats(board, drag.ids), drag.ids.length > 1 ? 'Move beats' : 'Move beat');
      setSelection(drag.ids);
    } else {
      save(board, drag.kind === 'act' ? 'Move act' : 'Resize act');
    }
  };

  const onBeatKey = (event: React.KeyboardEvent, beat: StoryBeat) => {
    if (event.target !== event.currentTarget) return;
    const ids = here.includes(beat.id) ? here : [beat.id];
    const step = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[event.key];
    if (step) save({ ...saved, beats: saved.beats.map((item) => (ids.includes(item.id) ? { ...item, x: item.x + step[0], y: item.y + step[1] } : item)) }, 'Move beat');
    else if (event.key === 'Delete' || event.key === 'Backspace') deleteBeats(ids);
    else if (event.key === 'Enter') setSelection([beat.id]);
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const onActKey = (event: React.KeyboardEvent, act: StoryAct) => {
    if (event.target !== event.currentTarget) return;
    const step = { ArrowLeft: [-16, 0], ArrowRight: [16, 0], ArrowUp: [0, -16], ArrowDown: [0, 16] }[event.key];
    if (step) save(moveAct(saved, act.id, step[0], step[1]), 'Move act');
    else if (event.key === 'Enter') save(expandAct(saved, act.id), 'Expand act');
    else return;
    event.preventDefault();
    event.stopPropagation();
  };

  const addNewCanvas = () => {
    const added = addCanvas(saved);
    save(added.board, 'Add canvas');
    setCanvasId(added.canvas.id);
    setSelection([]);
  };
  const rename = async (id: string | undefined) => {
    const title = (await prompt({ title: t('story.renameCanvas'), label: t('story.canvasName'), defaultValue: canvasTitle(id), confirmLabel: t('common.rename') }))?.trim();
    if (title && title !== canvasTitle(id)) save(renameCanvas(saved, id, title), 'Rename canvas');
  };
  const deleteCanvas = async (id: string) => {
    const content = onCanvas(saved, id);
    if (content.beats.length || content.acts.length) {
      const approved = await confirm({
        title: t('story.deleteCanvasConfirm', { title: canvasTitle(id) }),
        message: t('story.deleteCanvasMessage', { title: canvases[0].title }),
        confirmLabel: t('story.deleteCanvas'),
        danger: true,
      });
      if (!approved) return;
    }
    save(removeCanvas(saved, id), 'Delete canvas');
    setSelection([]);
  };

  const toggle = (list: string[] | undefined, id: string) => (list?.includes(id) ? list.filter((item) => item !== id) : [...(list ?? []), id]);

  const moveSelect = (label: string, onPick: (target: string | undefined) => void, className: string) => canvases.length > 1 && (
    <select
      aria-label={label}
      value=""
      onPointerDown={(event) => event.stopPropagation()}
      onChange={(event) => onPick(event.target.value === MAIN_KEY ? undefined : event.target.value)}
      className={className}
    >
      <option value="">{t('story.moveToCanvasEllipsis')}</option>
      {canvases.filter((canvas) => canvas.id !== canvasId).map((canvas) => <option key={canvas.id ?? MAIN_KEY} value={canvas.id ?? MAIN_KEY}>{canvas.title}</option>)}
    </select>
  );

  /** Links from these beats to other canvases, as buttons that jump there. */
  const elsewhere = (ids: Set<string>) => {
    const far = new Map<string, StoryBeat>();
    for (const link of board.links) {
      const other = ids.has(link.from) ? beatById.get(link.to) : ids.has(link.to) ? beatById.get(link.from) : undefined;
      if (other && !ids.has(other.id) && (other.canvasId ?? undefined) !== canvasId) far.set(other.id, other);
    }
    if (!far.size) return null;
    return (
      <div className="absolute -top-2.5 right-3 z-10 flex gap-1">
        {[...far.values()].map((other) => (
          <button
            key={other.id}
            type="button"
            title={t('story.linkedBeatTitle', { beat: other.title || t('story.untitledBeat'), canvas: canvasTitle(other.canvasId) })}
            aria-label={t('story.goToLinkedBeat', { beat: other.title || t('story.untitledBeat'), canvas: canvasTitle(other.canvasId) })}
            onPointerDown={(event) => { event.stopPropagation(); downOnBackground.current = false; }}
            onClick={() => focusBeat(other)}
            className="flex max-w-24 items-center gap-0.5 rounded-full border border-accent bg-surface px-1.5 text-[10px] font-semibold text-accent-ink"
          >
            <ArrowUpRight className="size-3 shrink-0" /><span className="truncate">{canvasTitle(other.canvasId)}</span>
          </button>
        ))}
      </div>
    );
  };

  const minimapItems: MinimapItem[] = [
    ...shown.acts.map((act) => ({ id: act.id, ...actBox(act), fill: 'var(--osd-accent)', opacity: act.collapsed ? 0.55 : 0.15 })),
    ...visibleBeats.map((beat) => ({ id: beat.id, x: beat.x, y: beat.y, width: BEAT_WIDTH, height: BEAT_HEIGHT, fill: here.includes(beat.id) ? 'var(--osd-accent)' : '#8a8f98' })),
  ];
  const empty = shown.beats.length === 0 && shown.acts.length === 0;

  return (
    <div className="flex h-full min-h-0 flex-col bg-surface text-ink">
      <label className="block border-b border-line px-4 py-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">{t('overview.logline')}</span>
        <textarea
          key={saved.logline ?? ''}
          defaultValue={saved.logline ?? ''}
          rows={2}
          placeholder={t('story.loglinePlaceholder')}
          onBlur={(event) => {
            if (event.target.value !== (saved.logline ?? '')) save({ ...saved, logline: event.target.value }, 'Edit logline');
          }}
          className="block w-full resize-none bg-transparent text-sm text-ink placeholder:italic focus:outline-none"
        />
      </label>

      <CanvasTabs
        canvases={canvases}
        activeId={canvasId}
        dropKey={dropKey}
        onSelect={(id) => { setCanvasId(id); setSelection([]); }}
        onAdd={addNewCanvas}
        onRename={rename}
        onDelete={deleteCanvas}
      />

      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-2">
        <button type="button" className="flex items-center gap-1.5 rounded-lg bg-accent px-3 py-1.5 text-xs font-semibold text-white hover:bg-accent-hover" onClick={addBeatAtCentre}>
          <Plus className="size-3.5" /> {t('story.addBeat')}
        </button>
        <button type="button" className={toolButton} onClick={() => save(addAct(saved, undefined, canvasId), 'Add act')}><SquareDashed className="size-3.5" /> {t('story.addAct')}</button>
        <button type="button" className={toolButton} disabled={!shown.beats.length} onClick={() => { const next = tidyBoard(saved, canvasId); save(next, 'Tidy up story board'); fit(next); }}><LayoutGrid className="size-3.5" /> {t('story.tidyUp')}</button>
        {shown.acts.length > 0 && (
          <>
            <button type="button" className={toolButton} disabled={shown.acts.every((act) => act.collapsed)} onClick={() => save(collapseAll(saved, canvasId), 'Collapse all acts')}><ChevronsDownUp className="size-3.5" /> {t('story.collapseAll')}</button>
            <button type="button" className={toolButton} disabled={!shown.acts.some((act) => act.collapsed)} onClick={() => save(expandAll(saved, canvasId), 'Expand all acts')}><ChevronsUpDown className="size-3.5" /> {t('story.expandAll')}</button>
          </>
        )}
        <span className="ml-auto flex items-center gap-1" title={t('story.zoomHint')}>
          <button type="button" className={toolButton} aria-label={t('story.zoomOut')} onClick={() => zoom(0.8)}><Minus className="size-3.5" /></button>
          <span className="w-10 text-center text-xs tabular-nums text-ink-muted">{Math.round(view.k * 100)}%</span>
          <button type="button" className={toolButton} aria-label={t('story.zoomIn')} onClick={() => zoom(1.25)}><Plus className="size-3.5" /></button>
          <button type="button" className={toolButton} aria-label={t('story.fitBoard')} title={t('story.fitBoard')} onClick={() => fit()}><Maximize className="size-3.5" /></button>
          <button type="button" className={toolButton} aria-pressed={showThreads} onClick={() => setShowThreads(!showThreads)}><Waypoints className="size-3.5" /> {t('story.openThreadsCount', { count: threads.length })}</button>
          <PdfExportButton onClick={() => openExportModal('storybeats')} title={t('story.pdfTitle')} />
        </span>
      </div>

      <div className="flex min-h-0 flex-1">
        <div ref={areaRef} className="relative min-w-0 flex-1 touch-none overflow-clip">
          <div
            ref={canvasRef}
            data-testid="story-canvas"
            className="absolute inset-0 touch-none select-none overflow-clip bg-surface-sunken cursor-grab"
            style={{ backgroundImage: 'radial-gradient(var(--color-line-strong, #8884) 1px, transparent 1px)', backgroundSize: `${24 * view.k}px ${24 * view.k}px`, backgroundPosition: `${view.x}px ${view.y}px` }}
            {...gestures}
            onPointerDown={onBackgroundDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={() => { setDrag(null); setDropKey(null); }}
            onDoubleClick={(event) => {
              // With the pointer captured the event names the canvas, so ask where the press began.
              if (!downOnBackground.current) return;
              const point = toBoard(event.clientX, event.clientY);
              addBeat({ x: point.x - BEAT_WIDTH / 2, y: point.y - BEAT_HEIGHT / 2 });
            }}
          >
            {empty && (
              <div className="absolute inset-0 grid place-items-center p-6" onPointerDown={(event) => { event.stopPropagation(); downOnBackground.current = false; }}>
                <div className="flex flex-col items-center gap-2">
                  <EmptyState
                    icon={<Waypoints className="size-6" />}
                    title={t('story.emptyTitle')}
                    offerExamples={false}
                    action={{ label: t('story.justAddBeats'), onClick: addBeatAtCentre }}
                  >
                    {t('story.emptyHint')}
                  </EmptyState>
                  <button type="button" className={toolButton} onClick={() => save(addAct(addAct(addAct(saved, 'Act 1', canvasId), 'Act 2', canvasId), 'Act 3', canvasId), 'Add three acts')}>
                    <SquareDashed className="size-3.5" /> {t('story.startThreeActs')}
                  </button>
                </div>
              </div>
            )}

            <div className="absolute left-0 top-0 origin-top-left" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
              {shown.acts.map((act) => {
                const members = beatsInAct(board, act.id);
                const box = actBox(act);
                const open = openThreads(board).filter((beat) => members.some((member) => member.id === beat.id)).length;
                const target = dropAct?.id === act.id;
                const actDrag = (event: React.PointerEvent) => start(event, { kind: 'act', id: act.id, x: event.clientX, y: event.clientY, dx: 0, dy: 0 });
                const collapseButton = (
                  <button
                    type="button"
                    aria-expanded={!act.collapsed}
                    aria-label={act.collapsed ? t('story.expandActLabel', { title: act.title }) : t('story.collapseActLabel', { title: act.title })}
                    title={act.collapsed ? t('story.expandAct') : t('story.collapseAct')}
                    className="text-ink-muted hover:text-ink"
                    onPointerDown={(event) => { event.stopPropagation(); downOnBackground.current = false; }}
                    onClick={() => save(act.collapsed ? expandAct(saved, act.id) : collapseAct(saved, act.id), act.collapsed ? 'Expand act' : 'Collapse act')}
                  >
                    {act.collapsed ? <ChevronRight className="size-4" /> : <ChevronDown className="size-4" />}
                  </button>
                );
                const actMove = moveSelect(t('story.moveActToCanvas', { title: act.title }), (to) => sendTo([], [act.id], to), 'w-5 shrink-0 rounded border border-line bg-field text-[10px] text-ink');
                const title = (
                  <input
                    key={act.title}
                    defaultValue={act.title}
                    aria-label={t('story.actTitle')}
                    onPointerDown={(event) => { event.stopPropagation(); downOnBackground.current = false; }}
                    onBlur={(event) => {
                      if (event.target.value !== act.title) save({ ...saved, acts: saved.acts.map((item) => (item.id === act.id ? { ...item, title: event.target.value } : item)) }, 'Rename act');
                    }}
                    className="min-w-0 flex-1 bg-transparent text-xs font-bold uppercase tracking-wider text-ink-muted focus:outline-none"
                  />
                );
                if (act.collapsed) {
                  return (
                    <div
                      key={act.id}
                      role="group"
                      aria-label={t('story.collapsedActLabel', { title: act.title })}
                      tabIndex={0}
                      onKeyDown={(event) => onActKey(event, act)}
                      onPointerDown={actDrag}
                      className={`absolute z-[5] flex cursor-move flex-col justify-center gap-1 rounded-xl border-2 px-2 shadow ${target ? 'border-accent bg-accent/20' : 'border-line-strong bg-surface'}`}
                      style={{ left: box.x, top: box.y, width: box.width, height: box.height }}
                    >
                      <div className="flex items-center gap-1">{collapseButton}{title}{actMove}</div>
                      <p className="pl-5 text-[11px] text-ink-muted">{t(members.length === 1 ? (open === 1 ? 'story.beatsThreadsOneOne' : 'story.beatsThreadsOneMany') : (open === 1 ? 'story.beatsThreadsManyOne' : 'story.beatsThreadsManyMany'), { beats: members.length, threads: open })}</p>
                      {elsewhere(new Set(members.map((beat) => beat.id)))}
                    </div>
                  );
                }
                return (
                  <div key={act.id} data-testid="story-act" className={`absolute rounded-2xl border-2 ${target ? 'border-accent bg-accent/10' : 'border-line bg-surface/40'}`} style={{ left: box.x, top: box.y, width: box.width, height: box.height }}>
                    <div className="flex h-10 cursor-move items-center gap-2 px-3" onPointerDown={actDrag}>
                      {collapseButton}
                      {title}
                      <span className="whitespace-nowrap text-[10px] text-ink-muted">{t(members.length === 1 ? 'story.beatCountOne' : 'story.beatCountMany', { count: members.length })}</span>
                      {actMove}
                      <button type="button" aria-label={t('story.deleteActLabel', { title: act.title })} title={t('story.deleteActTitle')} className="text-ink-muted hover:text-rose-500" onPointerDown={(event) => { event.stopPropagation(); downOnBackground.current = false; }} onClick={() => save(removeAct(saved, act.id), 'Delete act')}><X className="size-3.5" /></button>
                    </div>
                    <div aria-hidden="true" className="absolute bottom-0 right-0 size-5 cursor-nwse-resize rounded-br-2xl border-b-4 border-r-4 border-line-strong" onPointerDown={(event) => start(event, { kind: 'resize', id: act.id, x: event.clientX, y: event.clientY, dx: 0, dy: 0 })} />
                  </div>
                );
              })}

              <svg className="pointer-events-none absolute left-0 top-0 overflow-visible text-ink-muted" width="1" height="1">
                <defs>
                  <marker id="story-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
                    <path d="M0 0 L10 5 L0 10 z" fill="currentColor" />
                  </marker>
                </defs>
                {shown.links.map((link) => {
                  const fromBeat = beatById.get(link.from);
                  const toBeat = beatById.get(link.to);
                  if (!fromBeat || !toBeat) return null;
                  const from = anchor(fromBeat);
                  const to = anchor(toBeat);
                  // Inside one collapsed act there is nothing to draw; several links between two boxes draw once.
                  const pair = `${from.key}>${to.key}`;
                  if (from.key === to.key || drawn.has(pair)) return null;
                  drawn.add(pair);
                  const path = curve(from.x + from.width, from.y + from.height / 2, to.x, to.y + to.height / 2);
                  const active = here.includes(link.from) || here.includes(link.to);
                  const rerouted = !!(fromBeat.collapsedInto || toBeat.collapsedInto);
                  return (
                    <g key={link.id} className="group">
                      <path d={path} data-testid="story-link" fill="none" stroke="currentColor" strokeWidth={active ? 2.5 : 1.5} strokeDasharray={rerouted ? '5 4' : undefined} markerEnd="url(#story-arrow)" className={active ? 'text-accent-ink' : rerouted ? undefined : 'group-hover:text-rose-500'} />
                      {!rerouted && (
                        <path d={path} fill="none" stroke="transparent" strokeWidth="14" className="pointer-events-auto cursor-pointer" onPointerDown={(event) => { event.stopPropagation(); downOnBackground.current = false; }} onClick={() => save({ ...saved, links: saved.links.filter((item) => item.id !== link.id) }, 'Remove link')}>
                          <title>{t('story.removeLinkTitle')}</title>
                        </path>
                      )}
                    </g>
                  );
                })}
                {drag?.kind === 'link' && beatById.get(drag.id) && (
                  <path d={curve(beatById.get(drag.id)!.x + BEAT_WIDTH, beatById.get(drag.id)!.y + BEAT_HEIGHT / 2, drag.toX, drag.toY)} fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="6 4" />
                )}
              </svg>

              {visibleBeats.map((beat) => {
                const written = scenes.filter((scene) => beat.sceneIds?.includes(scene.id));
                const cast = characters.filter((character) => beat.characterIds?.includes(character.id));
                const isSelected = here.includes(beat.id);
                return (
                  <div
                    key={beat.id}
                    role="group"
                    aria-label={t('story.beatLabel', { title: beat.title || t('story.untitled') })}
                    data-selected={isSelected || undefined}
                    tabIndex={0}
                    onKeyDown={(event) => onBeatKey(event, beat)}
                    onFocus={() => setSelection((current) => (current.includes(beat.id) ? current : [beat.id]))}
                    onPointerDown={(event) => onBeatDown(event, beat)}
                    className={`absolute flex cursor-move flex-col rounded-xl border bg-surface p-2.5 shadow-sm ${isSelected ? 'z-10 border-accent ring-2 ring-accent' : 'border-line-strong'}`}
                    style={{ left: beat.x, top: beat.y, width: BEAT_WIDTH, height: BEAT_HEIGHT }}
                  >
                    {elsewhere(new Set([beat.id]))}
                    <div className="flex items-start gap-1">
                      <input
                        key={beat.title}
                        defaultValue={beat.title}
                        autoFocus={selected?.id === beat.id && !beat.title}
                        aria-label={t('story.beatTitle')}
                        title={beat.title}
                        placeholder={t('story.whatHappens')}
                        onPointerDown={(event) => { event.stopPropagation(); downOnBackground.current = false; setSelection([beat.id]); }}
                        onKeyDown={(event) => { if (event.key === 'Enter') event.currentTarget.blur(); }}
                        onBlur={(event) => { if (event.target.value !== beat.title) updateBeat(beat.id, { title: event.target.value }, 'Rename beat'); }}
                        className="min-w-0 flex-1 bg-transparent text-xs font-semibold text-ink focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-pressed={!!beat.endsThread}
                        aria-label={t('story.endsThread')}
                        title={t('story.endsThread')}
                        onPointerDown={(event) => { event.stopPropagation(); downOnBackground.current = false; }}
                        onClick={() => updateBeat(beat.id, { endsThread: !beat.endsThread }, beat.endsThread ? 'Reopen thread' : 'End thread')}
                        className={beat.endsThread ? 'text-emerald-500' : 'text-ink-muted opacity-50 hover:opacity-100'}
                      >
                        <Flag className="size-3.5" fill={beat.endsThread ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <p className="mt-1 line-clamp-2 text-[11px] leading-tight text-ink-muted">{beat.notes}</p>
                    <p className="mt-auto truncate text-[10px] text-ink-muted">
                      {written.length ? t('story.sceneNumbers', { numbers: written.map((scene) => scene.sceneNumber).join(', ') }) : t('story.notWritten')}
                      {cast.length > 0 && ` · ${cast.map((character) => character.canonicalName).join(', ')}`}
                    </p>
                    <div aria-hidden="true" className="absolute -left-1.5 top-1/2 size-3 -translate-y-1/2 rounded-full border-2 border-line-strong bg-surface" />
                    <div
                      aria-hidden="true"
                      title={t('story.dragToCausedBeat')}
                      onPointerDown={(event) => start(event, { kind: 'link', id: beat.id, toX: beat.x + BEAT_WIDTH, toY: beat.y + BEAT_HEIGHT / 2 })}
                      className="absolute -right-2.5 top-1/2 size-5 -translate-y-1/2 cursor-crosshair rounded-full border-2 border-accent bg-surface hover:bg-accent"
                    />
                  </div>
                );
              })}
              {drag?.kind === 'marquee' && (
                <div aria-hidden="true" className="absolute z-20 border border-accent bg-accent/10" style={{ left: Math.min(drag.x0, drag.x1), top: Math.min(drag.y0, drag.y1), width: Math.abs(drag.x1 - drag.x0), height: Math.abs(drag.y1 - drag.y0) }} />
              )}
            </div>
          </div>

          {dragHint && <p role="status" className="pointer-events-none absolute left-1/2 top-2 -translate-x-1/2 whitespace-nowrap rounded-full bg-accent px-3 py-1 text-xs font-semibold text-white shadow">{dragHint}</p>}

          {!empty && <Minimap testId="story-minimap" label={t('story.minimapLabel')} items={minimapItems} bounds={boundsOf(boxesOf(shown))} view={view} size={size} onView={setView} className="right-2 top-2 max-sm:scale-75 max-sm:origin-top-right" />}

          {here.length > 1 && !drag && (
            <div className="absolute bottom-3 left-3 flex items-center gap-2 rounded-xl border border-line-strong bg-surface p-2 text-xs shadow-lg">
              <span className="font-semibold">{t('story.beatsSelected', { count: here.length })}</span>
              {moveSelect(t('story.moveToCanvas'), (to) => sendTo(here, [], to), 'rounded-lg border border-line-strong bg-field px-2 py-1.5 text-xs text-ink')}
              <button type="button" className={toolButton} onClick={() => deleteBeats(here)}><Trash2 className="size-3.5" /> {t('common.delete')}</button>
            </div>
          )}

          {selected && !drag && (
            <div data-scrolls className="absolute bottom-3 left-3 right-3 flex max-h-[45%] touch-pan-y flex-wrap items-start gap-3 overflow-auto rounded-xl border border-line-strong bg-surface p-3 shadow-lg">
              <textarea
                key={`${selected.id}:${selected.notes ?? ''}`}
                defaultValue={selected.notes ?? ''}
                aria-label={t('story.beatNotes')}
                placeholder={t('story.notesPlaceholder')}
                rows={3}
                onBlur={(event) => { if (event.target.value !== (selected.notes ?? '')) updateBeat(selected.id, { notes: event.target.value }, 'Edit beat notes'); }}
                className="min-w-48 flex-1 rounded-lg border border-line bg-field p-2 text-xs text-ink"
              />
              {([
                [t('story.scenes'), scenes.map((scene) => ({ id: scene.id, label: `${scene.sceneNumber}. ${scene.heading}` })), 'sceneIds', t('story.noScenesYet')],
                [t('story.characters'), characters.map((character) => ({ id: character.id, label: character.canonicalName })), 'characterIds', t('story.noCharactersYet')],
              ] as const).map(([title, options, field, none]) => (
                <fieldset key={field} className="max-h-28 w-52 overflow-auto">
                  <legend className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">{title}</legend>
                  {options.length === 0 && <p className="text-[11px] text-ink-muted">{none}</p>}
                  {options.map((option) => (
                    <label key={option.id} className="flex items-center gap-1.5 text-[11px]">
                      <input type="checkbox" checked={!!selected[field]?.includes(option.id)} onChange={() => updateBeat(selected.id, { [field]: toggle(selected[field], option.id) }, `Link ${title.toLowerCase()} to beat`)} />
                      <span className="truncate">{option.label}</span>
                    </label>
                  ))}
                </fieldset>
              ))}
              <div className="flex flex-col gap-1.5">
                <button type="button" className={toolButton} onClick={() => addBeat({ x: selected.x + BEAT_WIDTH + 72, y: selected.y }, selected)}><ArrowRight className="size-3.5" /> {t('story.addConsequence')}</button>
                <select
                  aria-label={t('story.leadsTo')}
                  value=""
                  onChange={(event) => save(linkBeats(saved, selected.id, event.target.value), 'Link cause and effect')}
                  className="rounded-lg border border-line-strong bg-field px-2 py-1.5 text-xs text-ink"
                >
                  <option value="">{t('story.leadsToEllipsis')}</option>
                  {saved.beats.filter((beat) => canLink(saved, selected.id, beat.id)).map((beat) => (
                    <option key={beat.id} value={beat.id}>{canvases.length > 1 ? t('story.untitledBeatOnCanvas', { beat: beat.title || t('story.untitledBeat'), canvas: canvasTitle(beat.canvasId) }) : beat.title || t('story.untitledBeat')}</option>
                  ))}
                </select>
                {saved.acts.some((act) => act.collapsed && (act.canvasId ?? undefined) === canvasId) && (
                  <select
                    aria-label={t('story.putIntoCollapsedAct')}
                    value=""
                    onChange={(event) => { save(addToCollapsedAct(saved, selected.id, event.target.value), 'Move beat into act'); setSelection([]); }}
                    className="rounded-lg border border-line-strong bg-field px-2 py-1.5 text-xs text-ink"
                  >
                    <option value="">{t('story.intoActEllipsis')}</option>
                    {saved.acts.filter((act) => act.collapsed && (act.canvasId ?? undefined) === canvasId).map((act) => <option key={act.id} value={act.id}>{act.title}</option>)}
                  </select>
                )}
                {moveSelect(t('story.moveToCanvas'), (to) => sendTo([selected.id], [], to), 'rounded-lg border border-line-strong bg-field px-2 py-1.5 text-xs text-ink')}
                <button type="button" className={toolButton} onClick={() => writeScene(selected)}><FilePlus2 className="size-3.5" /> {t('story.newScene')}</button>
                <button type="button" className={toolButton} onClick={() => deleteBeats([selected.id])}><Trash2 className="size-3.5" /> {t('common.delete')}</button>
              </div>
            </div>
          )}
        </div>

        {showThreads && saved.beats.length > 0 && (
          <aside aria-label={t('story.openThreads')} className="flex w-56 shrink-0 flex-col border-l border-line max-sm:hidden">
            <h3 className="px-3 py-2 text-sm font-semibold">{t('story.openThreads')} <span className="text-ink-muted">{threads.length}</span></h3>
            <ul className="min-h-0 flex-1 overflow-auto">
              {threads.map((beat) => (
                <li key={beat.id}>
                  <button type="button" onClick={() => focusBeat(beat)} className="flex w-full items-start gap-2 px-3 py-1.5 text-left text-xs hover:bg-surface-hover">
                    <span aria-hidden="true" className="mt-1 size-2 shrink-0 rounded-full bg-amber-500" />
                    <span>
                      {beat.title || t('story.untitledBeat')}
                      {canvases.length > 1 && <span className="block text-[10px] text-ink-muted">{canvasTitle(beat.canvasId)}</span>}
                    </span>
                  </button>
                </li>
              ))}
              {threads.length === 0 && <li className="px-3 py-1.5 text-xs text-ink-muted">{t('story.everyThreadPaysOff')}</li>}
            </ul>
            <p className="border-t border-line p-3 text-[11px] text-ink-muted">{t('story.threadsHint')}</p>
          </aside>
        )}
      </div>
    </div>
  );
};
