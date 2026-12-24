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
      .catch(() => { void notice({ title: 'Image unreadable', message: 'That image could not be read.' }); });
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
      .catch(() => { void notice({ title: 'Image unreadable', message: 'That image could not be read.' }); });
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
    const name = `${slot.label} frame for shot ${shot.shotNumber}`;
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
              <span>{showLabel ? slot.label : 'Drop or click to add art'}</span>
            </button>
            <div className="flex flex-wrap justify-center gap-1">
              <button type="button" onClick={stop(() => setEditing(ref))} className="min-h-7 pointer-coarse:min-h-9 px-2 rounded-md border border-line-strong flex items-center gap-1 hover:bg-surface-hover hover:text-ink">
                <Pencil className="w-3 h-3" /> Draw
              </button>
              <button type="button" onClick={stop(() => setPicking(ref))} className="min-h-7 pointer-coarse:min-h-9 px-2 rounded-md border border-line-strong flex items-center gap-1 hover:bg-surface-hover hover:text-ink">
                <Images className="w-3 h-3" /> Library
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
            {slot.short || slot.label}
          </span>
        )}

        {/* Quick omit button for waypoint frames without art */}
        {!isStart && !image && (
          <button
            onClick={(event) => {
              event.stopPropagation();
              updateShot(shot.id, setSlotOmittedPatch(shot, slot.key, true, camera, hideBlankWaypoints));
            }}
            title="Omit this waypoint picture from storyboard"
            className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/60 hover:bg-black/80 text-white/90 hover:text-white text-[10px] font-semibold flex items-center gap-1 z-10"
          >
            <EyeOff className="w-2.5 h-2.5" />
            <span>Omit</span>
          </button>
        )}

        {image && (
          <div className="absolute bottom-1.5 inset-x-1.5 flex flex-wrap justify-end gap-1 [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity">
            <button type="button" onClick={stop(() => setEditing(ref))} title="Draw on this frame" aria-label="Draw on this frame" className={action}>
              <Pencil className="w-3 h-3" />
            </button>
            <button type="button" onClick={stop(() => setPicking(ref))} title="Pick from the image library" aria-label="Pick from the image library" className={action}>
              <Images className="w-3 h-3" />
            </button>
            <button type="button" onClick={stop(() => toggleFit(shot, slot))} title={fit === 'contain' ? 'Fill the frame' : 'Fit the whole image'} className={action}>
              {fit === 'contain' ? 'Fit' : 'Fill'}
            </button>
            <button type="button" onClick={stop(browse)} title="Replace image" aria-label="Replace image" className={action}>
              <Upload className="w-3 h-3" />
            </button>
            {!isStart && (
              <button
                type="button"
                onClick={stop(() => updateShot(shot.id, setSlotOmittedPatch(shot, slot.key, true, camera, hideBlankWaypoints)))}
                title="Omit this waypoint picture from storyboard (keeps artwork safe)"
                aria-label="Omit this waypoint picture from storyboard (keeps artwork safe)"
                className={action}
              >
                <EyeOff className="w-3 h-3" />
              </button>
            )}
            <button type="button" onClick={stop(() => setImage(shot.id, slot.key, undefined))} title="Remove image (Ctrl/⌘+Z restores it)" aria-label="Remove image" className={action}>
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
          title="Storyboard"
          count={shots.length}
          subtitle="Drag to arrange without reordering shots. Ctrl/⌘+V pastes onto a frame."
        />
        <div role="group" aria-label="Frames per row" className="flex items-center gap-0.5 rounded-lg border border-line bg-surface-sunken p-0.5">
          <span className="px-1 text-[10px] text-ink-muted">Per row</span>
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
        <label className="flex items-center gap-1" title="Storyboard aspect ratio">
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
              ? 'Currently omitting blank waypoint frames across all shots. Click to show all unboarded keyframes.'
              : 'Click to omit unboarded waypoint frames from the storyboard.'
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
          <span>{hideBlankWaypoints ? 'Blank waypoints omitted' : 'Omit blank waypoints'}</span>
        </button>

        <button
          type="button"
          onClick={() => setPresenting(true)}
          disabled={!project.setups.some((setup) => setup.shots.length)}
          className="px-2.5 py-1.5 rounded-lg border border-line-strong hover:bg-surface-hover text-[11px] font-semibold flex items-center gap-1 disabled:opacity-40"
        >
          <Play className="w-3.5 h-3.5" /> Present
        </button>

        <PdfExportButton onClick={() => openExportModal('storyboard')} title="Download the storyboard as a PDF" />

        <button
          onClick={() => createCameraAndShot()}
          title="Add a frame — also adds the shot to the list and its camera to the floor plan"
          className="px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-semibold flex items-center gap-1"
        >
          <Plus className="w-3.5 h-3.5" /> Add frame
        </button>
      </div>

      {/* Frames */}
      <div className="@container flex-1 overflow-y-auto custom-scrollbar p-2.5">
        {shots.length === 0 ? (
          <div className={`m-2 p-6 text-center border border-dashed rounded-xl border-line-strong`}>
            <ImageIcon className="w-8 h-8 mx-auto mb-2 opacity-40" />
            <p className="text-xs font-semibold">No frames yet</p>
            <p className="text-[11px] opacity-60 mt-1">
              “Add frame” creates a shot with its camera on the floor plan. Shots added in the shot list or from the
              script show up here too — blank until you drop artwork on them.
            </p>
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
                          <span className="text-[11px] font-bold uppercase tracking-wider">Framing Beats</span>
                        </div>
                        <button
                          onClick={() => setOpenWaypointsShotId(null)}
                          title="Close the framing beats panel"
                          aria-label="Close the framing beats panel"
                          className="p-1 rounded-md text-slate-400 hover:text-slate-200"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      {/* Presets */}
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => updateShot(shot.id, setSlotsPresetPatch(shot, camera, 'all'))}
                          title="Show all waypoint keyframes"
                          className="flex-1 px-1.5 py-1 rounded-md text-[10px] font-semibold border border-slate-300 dark:border-slate-700 hover:bg-violet-500/10 hover:border-violet-500 transition-colors text-center"
                        >
                          All ({allSlots.length})
                        </button>
                        <button
                          onClick={() => updateShot(shot.id, setSlotsPresetPatch(shot, camera, 'start-end'))}
                          title="Only show the start framing and end framing (omit intermediate beats)"
                          className="flex-1 px-1.5 py-1 rounded-md text-[10px] font-semibold border border-slate-300 dark:border-slate-700 hover:bg-violet-500/10 hover:border-violet-500 transition-colors text-center"
                        >
                          Start & End
                        </button>
                        <button
                          onClick={() => updateShot(shot.id, setSlotsPresetPatch(shot, camera, 'omit-blank'))}
                          title="Omit unboarded waypoint frames on this shot"
                          className="flex-1 px-1.5 py-1 rounded-md text-[10px] font-semibold border border-slate-300 dark:border-slate-700 hover:bg-violet-500/10 hover:border-violet-500 transition-colors text-center"
                        >
                          With Art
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
                                  {s.short || s.label}
                                </span>
                                <span>{s.label}</span>
                              </div>

                              <div className="flex items-center gap-1 font-mono text-[10px]">
                                {hasArt ? (
                                  <span className="text-ok font-semibold">Art</span>
                                ) : (
                                  <span className="text-slate-500">Blank</span>
                                )}
                                {!isStart && (
                                  <span className={isOmitted ? 'text-warn font-semibold' : 'text-slate-400'}>
                                    {isOmitted ? 'Omitted' : 'Shown'}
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
                          {hiddenWaypointCount} waypoint{hiddenWaypointCount === 1 ? '' : 's'} omitted
                        </span>
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              setOpenWaypointsShotId(shot.id);
                            }}
                            title="Manage exactly which waypoint frames are shown"
                            className="text-accent-ink hover:text-sky-400 font-semibold underline underline-offset-2"
                          >
                            Manage
                          </button>
                          <span className="opacity-30">·</span>
                          <button
                            onClick={(event) => {
                              event.stopPropagation();
                              updateShot(shot.id, setSlotsPresetPatch(shot, camera, 'all'));
                            }}
                            title="Show all waypoint frames for this shot"
                            className="text-slate-400 hover:text-slate-200 font-semibold"
                          >
                            Show all
                          </button>
                        </div>
                      </div>
                    )}

                    {/* What the move is, between the keyframes */}
                    {slots.length > 1 && shotHasMove(shot) && (
                      <span className="absolute top-1 left-1/2 -translate-x-1/2 z-10 px-1.5 py-0.5 rounded-full bg-black/75 text-white text-[10px] font-bold flex items-center gap-1 pointer-events-none">
                        <ArrowRight className="w-3 h-3" />
                        {shot.movement}
                      </span>
                    )}

                  </div>

                  {/* Shot info line and its controls */}
                  <div className="px-2 pt-2 flex flex-wrap items-center gap-x-1.5 gap-y-1">
                    <span
                      className="w-2 h-2 rounded-full shrink-0"
                      style={{ background: camera?.color || '#0ea5e9' }}
                      title={camera ? `Camera ${(camera.cameraLabel || 'A').toUpperCase()}` : 'No camera'}
                    />
                    <span className="font-mono font-bold text-sm">{shot.shotNumber}</span>
                    <span className="mr-auto text-[11px] text-ink-muted">
                      {[
                        camera ? `Cam ${(camera.cameraLabel || 'A').toUpperCase()}` : '',
                        sizeCode,
                        shot.movement,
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
                        title={`Manage waypoint frames (${slots.length}/${allSlots.length} active)`}
                        aria-label={`Manage waypoint frames (${slots.length}/${allSlots.length} active)`}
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
                        title="Open the viewfinder for this shot — take a storyboard photo with this device's camera"
                        aria-label="Open the viewfinder for this shot — take a storyboard photo with this device's camera"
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
                      title="Drag to reorder (or use the arrow keys)"
                      aria-label={`Reorder shot ${shot.shotNumber} with the arrow keys or by dragging`}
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
                      placeholder="Shot name"
                      className={`w-full text-[11px] font-semibold bg-transparent border-b border-transparent focus:border-sky-500 focus:outline-none ${
                        'text-ink'
                      }`}
                    />
                    <textarea
                      value={shot.framingDescription || ''}
                      onClick={(event) => event.stopPropagation()}
                      onChange={(event) => updateShot(shot.id, { framingDescription: event.target.value })}
                      rows={2}
                      placeholder="Description — framing, action, camera move…"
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
                        <span className="font-bold uppercase tracking-wide opacity-70">From script · </span>
                        {shot.actionScriptNotes}
                      </p>
                    )}

                    <div className="flex items-center justify-end mt-auto pt-0.5">
                      <button
                        onClick={(event) => {
                          event.stopPropagation();
                          deleteShot(shot.id);
                        }}
                        title="Delete this shot (removes it from the shot list and its camera from the plan)"
                        aria-label="Delete this shot (removes it from the shot list and its camera from the plan)"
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
          title={`Draw shot ${edited.shot.shotNumber}${edited.slot.short ? ` · ${edited.slot.label}` : ''}`}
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
