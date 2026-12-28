import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PanelTitle } from '../common/PanelHeader';
import { useDismiss } from '../common/useDismiss';
import {
  ArrowRight,
  EyeOff,
  GripVertical,
  Image as ImageIcon,
  Layers,
  Images,
  Maximize2,
  Pencil,
  Play,
  Plus,
  SlidersHorizontal,
  Trash2,
  Upload,
  Video,
  X,
} from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import { AspectRatio, CameraElement, Shot } from '../../types';
import { ASPECT_RATIOS, SHOT_SIZES } from '../../constants/presets';
import { shotScriptExcerpt } from '../../domain/script/shotExcerpt';
import { collectLibraryImages } from '../../domain/storyboard/slides';
import { readUiPref, writeUiPref } from '../../utils/uiPrefs';
import { FrameEditor } from './FrameEditor';
import { PrevisVideo } from './PrevisVideo';
import { ImageLibrary } from './ImageLibrary';
import { PresentMode } from './PresentMode';
import { orderedStoryboardShots } from '../../utils/storyboardOrder';
import {
  FrameSlot,
  START_SLOT,
  isSlotOmitted,
  setFramePatch,
  setSlotOmittedPatch,
  setSlotsPresetPatch,
  slotsOf,
  toggleSlotOmittedPatch,
  visibleStoryboardSlots,
} from '../../utils/storyboardFrames';
import { loadStoryboardImageFile } from '../../utils/image';
import { isAssetRef } from '../../domain/media';
import { ProjectImage } from '../common/ProjectImage';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

const MOVEMENT_VALUE_KEYS: Record<string, I18nKey> = {
  Static: 'storyboard.movementValue.static', Pan: 'storyboard.movementValue.pan', Tilt: 'storyboard.movementValue.tilt',
  'Dolly In': 'storyboard.movementValue.dollyIn', 'Dolly Out': 'storyboard.movementValue.dollyOut',
  Tracking: 'storyboard.movementValue.tracking', Pedestal: 'storyboard.movementValue.pedestal',
  'Boom / Crane': 'storyboard.movementValue.boomCrane', Handheld: 'storyboard.movementValue.handheld',
  Steadicam: 'storyboard.movementValue.steadicam', 'Whip Pan': 'storyboard.movementValue.whipPan',
  Zoom: 'storyboard.movementValue.zoom',
};

/** A moving shot is boarded on each of its camera's keyframes. */
export const shotHasMove = (shot: Shot): boolean =>
  !!shot.movement && shot.movement !== 'Static';

const PER_ROW = ['2', '3', '4'] as const;
/** Container queries, so a narrow side panel drops columns by itself. */
const PER_ROW_GRID: Record<(typeof PER_ROW)[number], string> = {
  '2': 'grid-cols-1 @md:grid-cols-2',
  '3': 'grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-3',
  '4': 'grid-cols-1 @md:grid-cols-2 @2xl:grid-cols-3 @4xl:grid-cols-4',
};

interface FrameRef {
  shotId: string;
  slotKey: string;
}

const ratioOf = (value?: AspectRatio): number =>
  ASPECT_RATIOS.find((entry) => entry.value === (value || '16:9'))?.ratio || 16 / 9;

/**
 * Storyboard-only view of the active scene: one frame per shot (two for shots
 * with a camera move).
 *
 * It is the same data as the shot list — adding a frame here also creates the
 * shot and drops its camera on the floor plan, and shots created anywhere else
 * appear here (blank until a storyboard image is attached). Frames drag into
 * order and their description is editable in place.
 */
export const StoryboardPanel: React.FC = () => {
  const { t } = useLanguage();
  /** Display label for a frame slot; the slot data keeps its English label. */
  const slotLabel = (label: string): string => {
    if (label === 'Start') return t('storyboard.slot.start');
    if (label === 'End') return t('storyboard.slot.end');
    if (label === 'Frame') return t('storyboard.slot.frame');
    const beat = /^Beat (\d+)$/.exec(label);
    return beat ? t('storyboard.slot.beat', { number: beat[1] }) : label;
  };
  const slotShort = (short: string): string =>
    short === 'START' ? t('storyboard.slot.startShort') : short === 'END' ? t('storyboard.slot.endShort') : short;
  const movementLabel = (movement?: string): string =>
    movement && MOVEMENT_VALUE_KEYS[movement] ? t(MOVEMENT_VALUE_KEYS[movement]) : movement ?? '';
  const { activeSetup, selectedShotId, selectShot, updateShot, deleteShot, setStoryboardOrder, createCameraAndShot, openViewfinder, updateSetupMeta, displaySettings, updateDisplaySettings, project, allScriptMarks } = useFloorPlan();
  const { notice } = useDialogs();
  const { openExportModal, theme } = useWorkspaceUI();

  const isLight = theme === 'light';
  const hideBlankWaypoints = displaySettings.hideBlankStoryboardWaypoints ?? false;
  const [openWaypointsShotId, setOpenWaypointsShotId] = useState<string | null>(null);
  const [perRow, setPerRow] = useState(() => readUiPref('storyboard_per_row', PER_ROW, '3'));
  const [editing, setEditing] = useState<FrameRef | null>(null);
  const [picking, setPicking] = useState<FrameRef | null>(null);
  const [presenting, setPresenting] = useState(false);
  // Where Ctrl/⌘+V lands: the hovered frame, else the focused one, else the selected shot's.
  const hoveredFrame = useRef<FrameRef | null>(null);
  const focusedFrame = useRef<FrameRef | null>(null);
  const [clickedFrame, setClickedFrame] = useState<FrameRef | null>(null);
  const waypointsCardRef = useRef<HTMLDivElement>(null);
  useDismiss(openWaypointsShotId !== null, useCallback(() => setOpenWaypointsShotId(null), []), waypointsCardRef);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [uploadTarget, setUploadTarget] = useState<{ shotId: string; slotKey: string } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Board order is its own thing — see orderedStoryboardShots.
  const shots = orderedStoryboardShots(activeSetup);
  const cameras = activeSetup.elements.filter((element) => element.type === 'camera') as CameraElement[];
  const ratioValue = (activeSetup.aspectRatio || '16:9') as AspectRatio;
  const ratio = ratioOf(ratioValue);
  const cameraOf = (shot: Shot) => cameras.find((item) => item.id === shot.cameraId);
  /** Every frame on the board, in viewing order. */
  const boardSlots = shots.flatMap((shot) =>
    visibleStoryboardSlots(shot, cameraOf(shot), hideBlankWaypoints).map((slot) => ({ shot, slot })));
  const findFrame = (ref: FrameRef | null) =>
    ref ? boardSlots.findIndex((entry) => entry.shot.id === ref.shotId && entry.slot.key === ref.slotKey) : -1;

  // Images arrive asynchronously; write onto the shot as it is by then.
  const latest = useRef({ shots, updateShot });
  useEffect(() => {
    latest.current = { shots, updateShot };
  });

  const setImage = (shotId: string, slotKey: string, image: string | undefined) => {
    const shot = latest.current.shots.find((item) => item.id === shotId);
    if (!shot) return;
    latest.current.updateShot(shot.id, setFramePatch(shot, slotKey, image ? { image, fit: 'cover' } : null));
  };

  const toggleFit = (shot: Shot, slot: FrameSlot) =>
    updateShot(
      shot.id,
      setFramePatch(shot, slot.key, { fit: slot.frame?.fit === 'contain' ? 'cover' : 'contain' })
    );

  const handleImageFile = (shotId: string, slotKey: string, file: File) => {
    // Downscaled on the way in so a phone-sized photo can't blow the quota.
    loadStoryboardImageFile(file)
      .then((dataUrl) => setImage(shotId, slotKey, dataUrl))
      .catch(() => { void notice({ title: t('storyboard.imageUnreadableTitle'), message: t('overview.imageUnreadable') }); });
  };

  const pasteTarget = (): FrameRef | null => {
    const explicit = hoveredFrame.current ?? focusedFrame.current;
    if (explicit) return explicit;
    if (findFrame(clickedFrame) >= 0 && clickedFrame?.shotId === selectedShotId) return clickedFrame;
    const selected = boardSlots.find((entry) => entry.shot.id === selectedShotId);
    return selected ? { shotId: selected.shot.id, slotKey: selected.slot.key } : null;
  };

  useEffect(() => {
    const isTyping = (target: EventTarget | null) =>
      target instanceof Element && !!target.closest('input, textarea, select, [contenteditable="true"]');
    const onPaste = (event: ClipboardEvent) => {
      if (event.defaultPrevented || isTyping(event.target)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      const file = Array.from(event.clipboardData?.files ?? []).find((item) => item.type.startsWith('image/'));
      const target = file && pasteTarget();
      if (!file || !target) return;
      event.preventDefault();
      handleImageFile(target.shotId, target.slotKey, file);
    };
    // The floor plan claims Ctrl+V for its elements, which would suppress the
    // paste event; over a frame the clipboard belongs to the frame.
    const onKey = (event: KeyboardEvent) => {
      if (!(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== 'v') return;
      if (isTyping(event.target) || !(hoveredFrame.current || focusedFrame.current)) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      event.stopPropagation();
    };
    document.addEventListener('paste', onPaste);
    window.addEventListener('keydown', onKey, true);
    return () => {
      document.removeEventListener('paste', onPaste);
      window.removeEventListener('keydown', onKey, true);
    };
  });

  const pickFromLibrary = (ref: string) => {
    if (!picking) return;
    const { shotId, slotKey } = picking;
    setPicking(null);
    if (isAssetRef(ref)) {
      setImage(shotId, slotKey, ref);
      return;
    }
    // Legacy inline art goes into the asset store rather than being duplicated.
    void fetch(ref)
      .then((response) => response.blob())
      .then((blob) => handleImageFile(shotId, slotKey, new File([blob], 'library.jpg', { type: blob.type })))
      .catch(() => { void notice({ title: t('storyboard.imageUnreadableTitle'), message: t('overview.imageUnreadable') }); });
  };

  const moveShot = (from: number, to: number) => {
    if (from === to || to < 0 || to >= shots.length) return;
    // Rearranging frames only moves the board — the shot list keeps its order.
    const ids = shots.map((shot) => shot.id);
    const [moved] = ids.splice(from, 1);
    ids.splice(to, 0, moved);
    setStoryboardOrder(ids);
  };

  const handleDrop = (index: number) => {
    if (draggedIndex !== null) moveShot(draggedIndex, index);
    setDraggedIndex(null);
    setDragOverIndex(null);
  };

  const card = 'bg-surface border-line text-ink';
  const control = `rounded-lg border px-2 py-1 text-[11px] ${
    'bg-field border-line-strong text-ink'
  }`;

  /** One storyboard frame: the art (or a blank drop target) plus its controls. */
  const renderFrame = (
    shot: Shot,
    slot: FrameSlot,
    showLabel: boolean,
    camera?: CameraElement | null
  ) => {
    const image = slot.frame?.image;
    const fit = slot.frame?.fit || 'cover';
    const isStart = slot.key === START_SLOT;
    const ref: FrameRef = { shotId: shot.id, slotKey: slot.key };
    const name = t('storyboard.frameName', { label: slotLabel(slot.label), number: shot.shotNumber });
    const browse = () => {
      setUploadTarget(ref);
      fileInputRef.current?.click();
    };
    const action = 'min-h-7 min-w-7 pointer-coarse:min-h-9 pointer-coarse:min-w-9 px-1.5 rounded-md bg-black/65 hover:bg-black/85 text-white text-[10px] font-semibold flex items-center justify-center gap-1';
    const stop = (run: () => void) => (event: React.MouseEvent) => {
      event.stopPropagation();
      selectShot(shot.id, true);
      setClickedFrame(ref);
      run();
    };

    return (
      <div
        key={slot.key}
        role="group"
        aria-label={name}
        tabIndex={0}
        className="group relative w-full bg-surface-sunken outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-sky-500 hover:ring-1 hover:ring-inset hover:ring-sky-500/60"
        style={{ aspectRatio: String(ratio) }}
        onClick={() => setClickedFrame(ref)}
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') hoveredFrame.current = ref;
        }}
        onPointerLeave={() => { hoveredFrame.current = null; }}
        onFocus={() => { focusedFrame.current = ref; }}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) focusedFrame.current = null;
        }}
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          const file = event.dataTransfer?.files?.[0];
          if (file && file.type.startsWith('image/')) {
            event.preventDefault();
            event.stopPropagation();
            handleImageFile(shot.id, slot.key, file);
          }
        }}
      >
        {image ? (
          <ProjectImage
            imageRef={image}
            alt={name}
            className="absolute inset-0 w-full h-full"
            style={{ objectFit: fit }}
          />
        ) : (
          // A keyframe without artwork keeps its frame — blank on purpose
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-1.5 p-1 text-[10px] text-ink-muted">
            <button type="button" onClick={stop(browse)} className="flex flex-col items-center gap-1 hover:text-ink">
              <Upload className="w-4 h-4" />
              <span>{showLabel ? slotLabel(slot.label) : t('storyboard.dropOrClick')}</span>
            </button>
            <div className="flex flex-wrap justify-center gap-1">
              <button type="button" onClick={stop(() => setEditing(ref))} className="min-h-7 pointer-coarse:min-h-9 px-2 rounded-md border border-line-strong flex items-center gap-1 hover:bg-surface-hover hover:text-ink">
                <Pencil className="w-3 h-3" /> {t('storyboard.draw')}
              </button>
              <button type="button" onClick={stop(() => setPicking(ref))} className="min-h-7 pointer-coarse:min-h-9 px-2 rounded-md border border-line-strong flex items-center gap-1 hover:bg-surface-hover hover:text-ink">
                <Images className="w-3 h-3" /> {t('storyboard.library')}
              </button>
            </div>
          </div>
        )}

        {showLabel && (
          <span
            className={`absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold pointer-events-none ${
              slot.short === 'END' ? 'bg-amber-500 text-black' : 'bg-accent text-white'
            }`}
          >
            {slotShort(slot.short) || slotLabel(slot.label)}
          </span>
        )}

        {/* Quick omit button for waypoint frames without art */}
        {!isStart && !image && (
          <button
            onClick={(event) => {
              event.stopPropagation();
              updateShot(shot.id, setSlotOmittedPatch(shot, slot.key, true, camera, hideBlankWaypoints));
            }}
            title={t('storyboard.omitWaypointTitle')}
            className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/60 hover:bg-black/80 text-white/90 hover:text-white text-[10px] font-semibold flex items-center gap-1 z-10"
          >
            <EyeOff className="w-2.5 h-2.5" />
            <span>{t('storyboard.omit')}</span>
          </button>
        )}

        {image && (
          <div className="absolute bottom-1.5 inset-x-1.5 flex flex-wrap justify-end gap-1 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
            <button type="button" onClick={stop(() => setEditing(ref))} title={t('storyboard.drawOnFrame')} aria-label={t('storyboard.drawOnFrame')} className={action}>
              <Pencil className="w-3 h-3" />
            </button>
            <button type="button" onClick={stop(() => setPicking(ref))} title={t('storyboard.pickFromLibrary')} aria-label={t('storyboard.pickFromLibrary')} className={action}>
              <Images className="w-3 h-3" />
            </button>
            <button type="button" onClick={stop(() => toggleFit(shot, slot))} title={fit === 'contain' ? t('storyboard.fillFrame') : t('storyboard.fitWholeImage')} className={action}>
              {fit === 'contain' ? t('storyboard.fit') : t('storyboard.fill')}
            </button>
            <button type="button" onClick={stop(browse)} title={t('storyboard.replaceImage')} aria-label={t('storyboard.replaceImage')} className={action}>
              <Upload className="w-3 h-3" />
            </button>
            {!isStart && (
              <button
                type="button"
                onClick={stop(() => updateShot(shot.id, setSlotOmittedPatch(shot, slot.key, true, camera, hideBlankWaypoints)))}
                title={t('storyboard.omitWaypointSafe')}
                aria-label={t('storyboard.omitWaypointSafe')}
                className={action}
              >
                <EyeOff className="w-3 h-3" />
              </button>
            )}
            <button type="button" onClick={stop(() => setImage(shot.id, slot.key, undefined))} title={t('storyboard.removeImageTitle')} aria-label={t('storyboard.removeImage')} className={action}>
              <X className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>
    );
  };

  const editIndex = findFrame(editing);
  const edited = boardSlots[editIndex];
  const previous = editIndex > 0 ? boardSlots[editIndex - 1] : undefined;

  return (
    <div className={`h-full flex flex-col min-h-0 bg-surface text-ink`}>
      {/* Header */}
      <div className={`p-2.5 border-b flex flex-wrap items-center gap-2 ${isLight ? 'border-slate-200 bg-slate-50' : 'border-slate-800'}`}>
        <PanelTitle
          className="mr-auto"
          icon={<ImageIcon />}
          title={t('workspace.storyboard')}
          count={shots.length}
          subtitle={t('storyboard.subtitle')}
        />
        <div role="group" aria-label={t('storyboard.framesPerRow')} className="flex items-center gap-0.5 rounded-lg border border-line bg-surface-sunken p-0.5">
          <span className="px-1 text-[10px] text-ink-muted">{t('storyboard.perRow')}</span>
          {PER_ROW.map((value) => (
            <button
              key={value}
              type="button"
              aria-pressed={perRow === value}
              onClick={() => {
                setPerRow(value);
                writeUiPref('storyboard_per_row', value);
              }}
              className={`min-w-7 min-h-7 rounded-md text-[11px] font-semibold ${
                perRow === value ? 'bg-accent text-white' : 'text-ink-muted hover:bg-surface-hover'
              }`}
            >
              {value}
            </button>
          ))}
        </div>

        {/* Aspect ratio of every frame (and of the storyboards on the plan) */}
        <label className="flex items-center gap-1" title={t('storyboard.aspectRatioTitle')}>
          <Maximize2 className="w-3.5 h-3.5 opacity-60" />
          <select
            value={ratioValue}
            onChange={(event) => updateSetupMeta({ aspectRatio: event.target.value as AspectRatio })}
            className={control}
          >
            {ASPECT_RATIOS.map((entry) => (
              <option key={entry.value} value={entry.value}>
                {entry.value}
              </option>
            ))}
          </select>
        </label>

        {/* Toggle to leave out / include blank waypoint frames */}
        <button
          onClick={() =>
            updateDisplaySettings({ hideBlankStoryboardWaypoints: !hideBlankWaypoints })
          }
          title={
            hideBlankWaypoints
              ? t('storyboard.omittingBlankTitle')
              : t('storyboard.omitBlankTitle')
          }
          aria-pressed={hideBlankWaypoints}
          className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
            hideBlankWaypoints
              ? 'bg-accent text-white border-violet-500 shadow-xs'
              : isLight
                ? 'border-slate-300 hover:bg-slate-100 text-slate-700'
                : 'border-slate-700 hover:bg-slate-800 text-slate-300'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span>{hideBlankWaypoints ? t('storyboard.blankOmitted') : t('storyboard.omitBlank')}</span>
        </button>

        <button
          type="button"
          onClick={() => setPresenting(true)}
          disabled={!project.setups.some((setup) => setup.shots.length)}
          className="px-2.5 py-1.5 rounded-lg border border-line-strong hover:bg-surface-hover text-[11px] font-semibold flex items-center gap-1 disabled:opacity-40"
        >
          <Play className="w-3.5 h-3.5" /> {t('storyboard.present')}
        </button>

        <PdfExportButton onClick={() => openExportModal('storyboard')} title={t('storyboard.downloadPdfTitle')} />

        <button
          onClick={() => createCameraAndShot()}
          title={t('storyboard.addFrameTitle')}
          className="px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-semibold flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> {t('storyboard.addFrame')}
        </button>
      </div>

      {/* Frames */}
      <div className="@container flex-1 overflow-y-auto custom-scrollbar p-2.5">
        {shots.length === 0 ? (
          <div className={`m-2 p-6 text-center border border-dashed rounded-xl border-line-strong`}>
            <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-xs font-semibold">{t('storyboard.noFramesYet')}</p>
            <p className="text-[11px] opacity-60 mt-1">{t('storyboard.noFramesHint')}</p>
          </div>
        ) : (
          <div className={`frame-grid grid items-start gap-4 ${PER_ROW_GRID[perRow]}`}>
            {shots.map((shot: Shot, index) => {
              const camera = cameras.find((item) => item.id === shot.cameraId);
              const isSelected = selectedShotId === shot.id;
              const isDragging = draggedIndex === index;
              const isDragOver = dragOverIndex === index && draggedIndex !== index;
              const isWaypointsOpen = openWaypointsShotId === shot.id;

              const excerpt = shotScriptExcerpt(shot, allScriptMarks, project.scriptLines ?? []);
              const sizeCode = SHOT_SIZES.find((entry) => entry.value === shot.shotSize)?.code ?? shot.shotSize;

              // All slots vs visible slots
              const allSlots = slotsOf(shot, camera);
              const slots = visibleStoryboardSlots(shot, camera, hideBlankWaypoints);
              const hiddenWaypointCount = allSlots.length - slots.length;

              return (
                <div
                  key={shot.id}
                  id={`storyboard-frame-${shot.id}`}
                  ref={isWaypointsOpen ? waypointsCardRef : undefined}
                  onDragOver={(event) => {
                    event.preventDefault();
                    setDragOverIndex(index);
                  }}
                  onDrop={(event) => {
                    event.preventDefault();
                    handleDrop(index);
                  }}
                  onDragEnd={() => {
                    setDraggedIndex(null);
                    setDragOverIndex(null);
                  }}
                  onClick={() => selectShot(shot.id, true)}
                  className={`relative border rounded-xl overflow-hidden flex flex-col transition-all cursor-pointer ${card} ${
                    isSelected ? 'ring-2 ring-sky-500/70' : ''
                  } ${isDragging ? 'opacity-40' : ''} ${isDragOver ? 'ring-2 ring-violet-500' : ''}`}
                >
                  {/* Waypoints Frame Manager Popover */}
                  {isWaypointsOpen && (
                    <div
                      onClick={(e) => e.stopPropagation()}
                      className={`absolute z-30 inset-x-1.5 top-1.5 rounded-xl p-2.5 shadow-2xl border flex flex-col gap-2 backdrop-blur-md ${
                        isLight
                          ? 'bg-white/95 border-slate-300 text-slate-900 shadow-slate-400/40'
                          : 'bg-slate-900/95 border-slate-700 text-slate-100 shadow-black/80'
                      }`}
                    >
                      <div className="flex items-center justify-between border-b pb-1.5 border-slate-200 dark:border-slate-800">
                        <div className="flex items-center gap-1.5">
                          <SlidersHorizontal className="w-3.5 h-3.5 text-violet-500" />
                          <span className="text-[11px] font-bold uppercase tracking-wider">{t('storyboard.framingBeats')}</span>
                        </div>
                        <button
                          onClick={() => setOpenWaypointsShotId(null)}
                          title={t('storyboard.closeFramingBeats')}
                          aria-label={t('storyboard.closeFramingBeats')}
                          className="p-1 rounded-md text-slate-400 hover:text-slate-200"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Presets */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => updateShot(shot.id, setSlotsPresetPatch(shot, camera, 'all'))}
                          title={t('storyboard.showAllWaypointsTitle')}
                          className="flex-1 px-1.5 py-1 rounded-md text-[10px] font-semibold border border-slate-300 dark:border-slate-700 hover:bg-violet-500/10 hover:border-violet-500 transition-colors text-center"
                        >
                          {t('storyboard.allCount', { count: allSlots.length })}
                        </button>
                        <button
                          onClick={() => updateShot(shot.id, setSlotsPresetPatch(shot, camera, 'start-end'))}
                          title={t('storyboard.startEndTitle')}
                          className="flex-1 px-1.5 py-1 rounded-md text-[10px] font-semibold border border-slate-300 dark:border-slate-700 hover:bg-violet-500/10 hover:border-violet-500 transition-colors text-center"
                        >
                          {t('storyboard.startAndEnd')}
                        </button>
                        <button
                          onClick={() => updateShot(shot.id, setSlotsPresetPatch(shot, camera, 'omit-blank'))}
                          title={t('storyboard.omitUnboardedTitle')}
                          className="flex-1 px-1.5 py-1 rounded-md text-[10px] font-semibold border border-slate-300 dark:border-slate-700 hover:bg-violet-500/10 hover:border-violet-500 transition-colors text-center"
                        >
                          {t('storyboard.withArt')}
                        </button>
                      </div>

                      {/* Keyframes checklist */}
                      <div className="flex flex-col gap-1 max-h-40 overflow-y-auto custom-scrollbar pr-0.5">
                        {allSlots.map((s) => {
                          const isOmitted = isSlotOmitted(shot, s.key, hideBlankWaypoints, s.frame?.image);
                          const isStart = s.key === START_SLOT;
                          const hasArt = !!s.frame?.image;

                          return (
                            <div
                              key={s.key}
                              onClick={() => {
                                if (isStart) return;
                                updateShot(
                                  shot.id,
                                  toggleSlotOmittedPatch(shot, s.key, camera, hideBlankWaypoints)
                                );
                              }}
                              className={`flex items-center justify-between p-1.5 rounded-lg text-[10px] transition-colors ${
                                isStart
                                  ? 'opacity-80 cursor-default bg-slate-500/10'
                                  : isOmitted
                                    ? 'bg-slate-500/5 text-ink-muted hover:bg-slate-500/10 cursor-pointer'
                                    : 'bg-violet-500/10 font-semibold text-violet-700 dark:text-violet-300 hover:bg-violet-500/20 cursor-pointer'
                              }`}
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`w-3.5 h-3.5 rounded border flex items-center justify-center text-[10px] font-bold ${
                                    !isOmitted
                                      ? 'bg-accent text-white border-violet-500'
                                      : 'border-slate-500 text-transparent'
                                  }`}
                                >
                                  ✓
                                </span>
                                <span className="font-mono font-bold">
                                  {slotShort(s.short) || slotLabel(s.label)}
                                </span>
                                <span>{slotLabel(s.label)}</span>
                              </div>

                              <div className="flex items-center gap-1 font-mono text-[10px]">
                                {hasArt ? (
                                  <span className="text-ok font-semibold">{t('storyboard.art')}</span>
                                ) : (
                                  <span className="text-slate-500">{t('storyboard.blank')}</span>
                                )}
                                {!isStart && (
                                  <span className={isOmitted ? 'text-warn font-semibold' : 'text-slate-400'}>
                                    {isOmitted ? t('storyboard.omitted') : t('storyboard.shown')}
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* One frame per camera keyframe */}
                  <div className="relative">
                    {slots.length > 1 ? (
                      <div className="flex flex-col gap-1.5 p-1 bg-slate-700/40">
                        {slots.map((slot) => renderFrame(shot, slot, true, camera))}
                      </div>
                    ) : (
                      renderFrame(shot, slots[0], allSlots.length > 1, camera)
                    )}

                    {/* Hidden blank/omitted waypoints indicator */}
                    {hiddenWaypointCount > 0 && (
                      <div
                        className={`px-2 py-1 flex items-center justify-between text-[10px] border-b ${
                          'bg-slate-100/90 dark:bg-slate-950/80 border-line text-ink-soft'
                        }`}
                      >
                        <span className="font-mono flex items-center gap-1">
                          <Layers className="w-3 h-3 text-warn" />
                          {t(hiddenWaypointCount === 1 ? 'storyboard.waypointOmitted' : 'storyboard.waypointsOmitted', { count: hiddenWaypointCount })}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              setOpenWaypointsShotId(shot.id);
                            }}
                            title={t('storyboard.manageWaypointsTitle')}
                            className="text-accent-ink hover:text-sky-400 font-semibold underline underline-offset-2"
                          >
                            {t('storyboard.manage')}
                          </button>
                          <span className="opacity-30">·</span>
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              updateShot(shot.id, setSlotsPresetPatch(shot, camera, 'all'));
                            }}
                            title={t('storyboard.showAllForShotTitle')}
                            className="text-slate-400 hover:text-slate-200 font-semibold"
                          >
                            {t('storyboard.showAll')}
                          </button>
                        </div>
                      </div>
                    )}

                    {/* What the move is, between the keyframes */}
                    {slots.length > 1 && shotHasMove(shot) && (
                      <span className="absolute top-1 left-1/2 -translate-x-1/2 z-10 px-1.5 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-bold flex items-center gap-1 pointer-events-none">
                        <ArrowRight className="w-3 h-3" />
                        {movementLabel(shot.movement)}
                      </span>
                    )}

                  </div>

                  {/* Shot info line and its controls */}
                  <div className="px-2 pt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: camera?.color || '#0ea5e9' }}
                      title={camera ? t('storyboard.cameraTitle', { label: (camera.cameraLabel || 'A').toUpperCase() }) : t('storyboard.noCamera')}
                    />
                    <span className="font-mono font-bold text-sm">{shot.shotNumber}</span>
                    <span className="mr-auto text-[11px] text-ink-muted">
                      {[
                        camera ? t('storyboard.camLabel', { label: (camera.cameraLabel || 'A').toUpperCase() }) : '',
                        sizeCode,
                        movementLabel(shot.movement),
                        shot.lensMm ? `${shot.lensMm}mm` : '',
                        shot.estDurationSeconds ? `${shot.estDurationSeconds}s` : '',
                      ].filter(Boolean).join(' · ')}
                    </span>
                    {/* Waypoints Framing Beats button when camera has moves */}
                    {allSlots.length > 1 && (
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          setOpenWaypointsShotId(isWaypointsOpen ? null : shot.id);
                        }}
                        title={t('storyboard.manageWaypointsCount', { shown: slots.length, total: allSlots.length })}
                        aria-label={t('storyboard.manageWaypointsCount', { shown: slots.length, total: allSlots.length })}
                        aria-expanded={isWaypointsOpen}
                        className={`min-h-7 px-1 rounded-md text-[10px] font-mono font-bold flex items-center gap-1 transition-colors ${
                          slots.length < allSlots.length ? 'bg-amber-500 text-black' : 'text-ink-muted hover:bg-surface-hover'
                        }`}
                      >
                        <SlidersHorizontal className="w-3 h-3" />
                        <span>{slots.length}/{allSlots.length}</span>
                      </button>
                    )}

                    {/* Shoot this frame with the device camera through the finder */}
                    {shot.cameraId && (
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          selectShot(shot.id, true);
                          openViewfinder(shot.cameraId);
                        }}
                        title={t('storyboard.viewfinderTitle')}
                        aria-label={t('storyboard.viewfinderTitle')}
                        className="min-h-7 min-w-7 flex items-center justify-center rounded-md text-ink-muted hover:bg-surface-hover"
                      >
                        <Video className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      draggable
                      onDragStart={(event) => {
                        event.stopPropagation();
                        setDraggedIndex(index);
                      }}
                      onKeyDown={(event) => {
                        const step = event.key === 'ArrowLeft' || event.key === 'ArrowUp' ? -1
                          : event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : 0;
                        if (!step) return;
                        event.preventDefault();
                        event.stopPropagation();
                        moveShot(index, index + step);
                      }}
                      onClick={(event) => event.stopPropagation()}
                      title={t('storyboard.reorderTitle')}
                      aria-label={t('storyboard.reorderLabel', { number: shot.shotNumber })}
                      className="min-h-7 min-w-7 flex items-center justify-center rounded-md text-ink-muted hover:bg-surface-hover cursor-grab active:cursor-grabbing"
                    >
                      <GripVertical className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Description, editable from the board */}
                  <div className="p-2 flex flex-col gap-1.5 flex-1">
                    <input
                      value={shot.name || ''}
                      onClick={(event) => event.stopPropagation()}
                      onChange={(event) => updateShot(shot.id, { name: event.target.value })}
                      placeholder={t('storyboard.shotNamePlaceholder')}
                      className={`w-full text-[11px] font-semibold bg-transparent border-b border-transparent focus:border-sky-500 focus:outline-none ${
                        'text-ink'
                      }`}
                    />
                    <textarea
                      value={shot.framingDescription || ''}
                      onClick={(event) => event.stopPropagation()}
                      onChange={(event) => updateShot(shot.id, { framingDescription: event.target.value })}
                      rows={2}
                      placeholder={t('storyboard.descriptionPlaceholder')}
                      className={`w-full text-[11px] leading-snug rounded-lg border p-1.5 resize-y ${
                        'bg-surface-sunken border-line'
                      }`}
                    />
                    {excerpt && (
                      // Padding sits outside the clamp, or a fourth line shows through it.
                      <div className="rounded-lg bg-surface-sunken p-2">
                        <p title={excerpt} className="osd-script-excerpt line-clamp-3 text-ink-soft">{excerpt}</p>
                      </div>
                    )}
                    {shot.actionScriptNotes && shot.actionScriptNotes.trim() !== excerpt && (
                      <p
                        title={shot.actionScriptNotes}
                        className={`text-[10px] leading-snug rounded-lg px-1.5 py-1 line-clamp-3 ${
                          'bg-violet-50 dark:bg-violet-500/10 text-violet-900 dark:text-violet-200'
                        }`}
                      >
                        <span className="font-bold uppercase tracking-wide opacity-70">{t('storyboard.fromScript')}</span>
                        {shot.actionScriptNotes}
                      </p>
                    )}

                    <PrevisVideo shot={shot} updateShot={updateShot} />

                    <div className="flex items-center justify-end mt-auto pt-0.5">
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          deleteShot(shot.id);
                        }}
                        title={t('storyboard.deleteShotTitle')}
                        aria-label={t('storyboard.deleteShotTitle')}
                        className="p-1 rounded text-rose-500 hover:bg-rose-500/10"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {edited && (
        <FrameEditor
          key={`${edited.shot.id}:${edited.slot.key}`}
          title={edited.slot.short ? t('storyboard.drawShotSlotTitle', { number: edited.shot.shotNumber, label: slotLabel(edited.slot.label) }) : t('storyboard.drawShotTitle', { number: edited.shot.shotNumber })}
          ratio={ratio}
          image={edited.slot.frame?.image}
          fit={edited.slot.frame?.fit ?? 'cover'}
          previousImage={previous?.slot.frame?.image}
          previousFit={previous?.slot.frame?.fit}
          onSave={(assetId) => setImage(edited.shot.id, edited.slot.key, assetId)}
          onClose={() => setEditing(null)}
        />
      )}
      {picking && (
        <ImageLibrary images={collectLibraryImages(project)} onPick={pickFromLibrary} onClose={() => setPicking(null)} />
      )}
      {presenting && (
        <PresentMode
          setups={project.setups}
          activeSetupId={activeSetup.id}
          startShotId={selectedShotId}
          omitBlankWaypoints={hideBlankWaypoints}
          marks={allScriptMarks}
          lines={project.scriptLines ?? []}
          ratioOf={(setup) => ratioOf(setup.aspectRatio)}
          onClose={() => setPresenting(false)}
        />
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file && uploadTarget) handleImageFile(uploadTarget.shotId, uploadTarget.slotKey, file);
          setUploadTarget(null);
          event.target.value = '';
        }}
      />
    </div>
  );
};
