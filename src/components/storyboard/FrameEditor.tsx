import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Eraser, Minus, MoveUpRight, Pencil, Redo2, Trash2, Undo2, X } from 'lucide-react';
import {
  addStroke,
  clearStrokes,
  emptyHistory,
  fitRect,
  frameCanvasSize,
  paintStroke,
  pointPressure,
  redoStroke,
  undoStroke,
  type DrawTool,
  type Stroke,
} from '../../domain/storyboard/drawing';
import { useImageRefSrc } from '../../utils/assetImages';
import { loadStoryboardImageFile } from '../../utils/image';
import { useDialogFocusTrap } from '../../utils/useDialogFocusTrap';
import { useDialogs } from '../dialog/DialogProvider';

type UnderlayMode = 'keep' | 'trace' | 'hide';

interface Drawing {
  strokes: Stroke[];
  underlayRef?: string;
  underlayFit: 'cover' | 'contain';
  underlayMode: UnderlayMode;
}

/**
 * Keeps a saved drawing editable until the page is reloaded, keyed by the
 * flattened image it produced. Deliberately not project data.
 */
const editableDrawings = new Map<string, Drawing>();

const INK = ['#111827', '#6b7280', '#ffffff', '#dc2626', '#2563eb', '#16a34a', '#f59e0b'];

const TOOLS: Array<{ tool: DrawTool; label: string; key: string; icon: React.ReactNode }> = [
  { tool: 'pen', label: 'Pen', key: 'P', icon: <Pencil className="w-4 h-4" /> },
  { tool: 'eraser', label: 'Eraser', key: 'E', icon: <Eraser className="w-4 h-4" /> },
  { tool: 'line', label: 'Line', key: 'L', icon: <Minus className="w-4 h-4" /> },
  { tool: 'arrow', label: 'Camera move arrow', key: 'A', icon: <MoveUpRight className="w-4 h-4" /> },
];

const loadImg = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('The underlying image could not be read.'));
    image.src = src;
  });

interface FrameEditorProps {
  title: string;
  ratio: number;
  image?: string;
  fit: 'cover' | 'contain';
  /** The previous frame on the board, shown as onion skin. */
  previousImage?: string;
  previousFit?: 'cover' | 'contain';
  onSave: (assetId: string) => void;
  onClose: () => void;
}

export const FrameEditor: React.FC<FrameEditorProps> = ({
  title, ratio, image, fit, previousImage, previousFit = 'cover', onSave, onClose,
}) => {
  const { confirm, notice } = useDialogs();
  const [initial] = useState<Drawing>(
    () => (image ? editableDrawings.get(image) : undefined)
      ?? { strokes: [], underlayRef: image, underlayFit: fit, underlayMode: 'keep' },
  );
  const [history, setHistory] = useState(() => emptyHistory(initial.strokes));
  const [tool, setTool] = useState<DrawTool>('pen');
  const [inkColor, setInkColor] = useState(INK[0]);
  const [arrowColor, setArrowColor] = useState(INK[3]);
  const [width, setWidth] = useState(6);
  const [underlayMode, setUnderlayMode] = useState<UnderlayMode>(initial.underlayMode);
  const [onion, setOnion] = useState(false);
  const [underlayReady, setUnderlayReady] = useState(false);
  const [saving, setSaving] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const draft = useRef<{ pointerId: number; stroke: Stroke } | null>(null);
  const dialogRef = useDialogFocusTrap(true);
  const underlaySrc = useImageRefSrc(initial.underlayRef);
  const previousSrc = useImageRefSrc(previousImage);
  const size = frameCanvasSize(ratio);
  const color = tool === 'arrow' ? arrowColor : inkColor;
  const dirty = history.present !== initial.strokes || underlayMode !== initial.underlayMode;
  // Saving while the kept art is still loading would silently replace it.
  const canSave = dirty && !saving && (!initial.underlayRef || underlayMode !== 'keep' || underlayReady);

  const redraw = useCallback((strokes: Stroke[]) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    strokes.forEach((stroke) => paintStroke(ctx, stroke));
  }, []);

  useEffect(() => redraw(history.present), [history.present, redraw, size.width, size.height]);

  const close = useCallback(async () => {
    if (dirty && !(await confirm({
      title: 'Discard drawing?',
      message: 'Your changes to this frame have not been saved.',
      confirmLabel: 'Discard',
      cancelLabel: 'Keep drawing',
      danger: true,
    }))) return;
    onClose();
  }, [dirty, confirm, onClose]);

  const save = useCallback(async () => {
    const layer = canvasRef.current;
    if (!layer || !canSave) return;
    setSaving(true);
    try {
      const out = document.createElement('canvas');
      out.width = size.width;
      out.height = size.height;
      const ctx = out.getContext('2d');
      if (!ctx) throw new Error('This browser cannot process images.');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, out.width, out.height);
      if (underlayMode === 'keep' && underlaySrc) {
        const underlay = await loadImg(underlaySrc);
        const rect = fitRect(underlay.naturalWidth, underlay.naturalHeight, out.width, out.height, initial.underlayFit);
        ctx.drawImage(underlay, rect.x, rect.y, rect.width, rect.height);
      }
      ctx.drawImage(layer, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) => out.toBlob(resolve, 'image/png'));
      if (!blob) throw new Error('Could not encode the drawing.');
      const assetId = await loadStoryboardImageFile(new File([blob], 'drawing.png', { type: 'image/png' }));
      editableDrawings.set(assetId, { ...initial, strokes: history.present, underlayMode });
      onSave(assetId);
      onClose();
    } catch (error) {
      setSaving(false);
      void notice({ title: 'Drawing not saved', message: error instanceof Error ? error.message : 'Unknown error.' });
    }
  }, [canSave, size.width, size.height, underlayMode, underlaySrc, initial, history.present, onSave, onClose, notice]);

  // Capture phase: the plan's global undo and the app's save must not also run.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (document.querySelector('[role="alertdialog"]')) return;
      const key = event.key.toLowerCase();
      const mod = event.ctrlKey || event.metaKey;
      const picked = !mod && !event.altKey && TOOLS.find((entry) => entry.key.toLowerCase() === key);
      if (mod && key === 'z') setHistory(event.shiftKey ? redoStroke : undoStroke);
      else if (mod && key === 'y') setHistory(redoStroke);
      else if (mod && key === 's') void save();
      else if (key === 'escape') void close();
      else if (picked) setTool(picked.tool);
      else return;
      event.preventDefault();
      event.stopPropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [save, close]);

  const pointAt = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / (rect.width || 1)) * size.width,
      y: ((event.clientY - rect.top) / (rect.height || 1)) * size.height,
      p: pointPressure(event.pointerType, event.pressure),
    };
  };

  const onPointerDown = (event: React.PointerEvent<HTMLCanvasElement>) => {
    // One pointer at a time, so a resting palm cannot join a stylus stroke.
    if (draft.current || event.button > 0) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    draft.current = { pointerId: event.pointerId, stroke: { tool, color, width, points: [pointAt(event)] } };
    const ctx = canvasRef.current?.getContext('2d');
    if (ctx) paintStroke(ctx, draft.current.stroke);
  };

  const onPointerMove = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const current = draft.current;
    if (!current || current.pointerId !== event.pointerId) return;
    const { stroke } = current;
    const ctx = canvasRef.current?.getContext('2d');
    if (stroke.tool === 'line' || stroke.tool === 'arrow') {
      stroke.points = [stroke.points[0], pointAt(event)];
      redraw(history.present);
      if (ctx) paintStroke(ctx, stroke);
    } else {
      stroke.points.push(pointAt(event));
      if (ctx) paintStroke(ctx, stroke, stroke.points.length - 1);
    }
  };

  const endStroke = (event: React.PointerEvent<HTMLCanvasElement>) => {
    const current = draft.current;
    if (!current || current.pointerId !== event.pointerId) return;
    draft.current = null;
    setHistory((previous) => addStroke(previous, current.stroke));
  };

  const button = 'min-h-9 min-w-9 px-2 rounded-lg border border-line-strong flex items-center justify-center gap-1 text-xs font-semibold disabled:opacity-40';
  const toggled = (on: boolean) => `${button} ${on ? 'bg-accent text-white' : 'bg-surface hover:bg-surface-hover'}`;

  return createPortal(
    <div className="fixed inset-0 z-[90] bg-black/70 flex items-stretch justify-center sm:p-4">
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="w-full max-w-6xl flex flex-col min-h-0 bg-surface text-ink border border-line sm:rounded-xl shadow-2xl"
      >
        <div className="flex items-center gap-2 p-2 border-b border-line">
          <h2 className="mr-auto text-sm font-bold truncate">{title}</h2>
          <button type="button" className={toggled(false)} onClick={() => void close()}>
            <X className="w-4 h-4" /> Cancel
          </button>
          <button type="button" className={`${button} bg-accent hover:bg-accent-hover text-white`} disabled={!canSave} onClick={() => void save()}>
            {saving ? 'Saving…' : 'Save frame'}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 p-2 border-b border-line">
          {TOOLS.map((entry) => (
            <button
              key={entry.tool}
              type="button"
              className={toggled(tool === entry.tool)}
              aria-pressed={tool === entry.tool}
              aria-label={entry.label}
              title={`${entry.label} (${entry.key})`}
              onClick={() => setTool(entry.tool)}
            >
              {entry.icon}
            </button>
          ))}
          <div className="flex flex-wrap items-center gap-1" role="group" aria-label={tool === 'arrow' ? 'Arrow colour' : 'Ink colour'}>
            {INK.map((swatch) => (
              <button
                key={swatch}
                type="button"
                aria-label={`Colour ${swatch}`}
                aria-pressed={color === swatch}
                disabled={tool === 'eraser'}
                onClick={() => (tool === 'arrow' ? setArrowColor : setInkColor)(swatch)}
                className={`w-7 h-7 rounded-full border border-line-strong disabled:opacity-30 ${color === swatch ? 'ring-2 ring-offset-1 ring-sky-500' : ''}`}
                style={{ background: swatch }}
              />
            ))}
          </div>
          <label className="flex items-center gap-1 text-xs text-ink-muted">
            Width
            <input type="range" min={2} max={48} value={width} onChange={(event) => setWidth(event.target.valueAsNumber)} className="w-24 h-9 accent-sky-600" />
          </label>
          <button type="button" className={toggled(false)} aria-label="Undo" title="Undo (Ctrl/⌘+Z)" disabled={!history.past.length} onClick={() => setHistory(undoStroke)}>
            <Undo2 className="w-4 h-4" />
          </button>
          <button type="button" className={toggled(false)} aria-label="Redo" title="Redo (Ctrl/⌘+Shift+Z)" disabled={!history.future.length} onClick={() => setHistory(redoStroke)}>
            <Redo2 className="w-4 h-4" />
          </button>
          <button type="button" className={toggled(false)} disabled={!history.present.length} onClick={() => setHistory(clearStrokes)}>
            <Trash2 className="w-4 h-4" /> Clear
          </button>
          {initial.underlayRef && (
            <label className="flex items-center gap-1 text-xs text-ink-muted" title="Only “Keep” is part of the saved frame">
              Existing art
              <select
                value={underlayMode}
                onChange={(event) => setUnderlayMode(event.target.value as UnderlayMode)}
                className="min-h-9 rounded-lg border border-line-strong bg-field text-ink px-1"
              >
                <option value="keep">Keep</option>
                <option value="trace">Trace (dimmed, not saved)</option>
                <option value="hide">Hide (not saved)</option>
              </select>
            </label>
          )}
          {previousImage && (
            <button type="button" className={toggled(onion)} aria-pressed={onion} onClick={() => setOnion(!onion)}>
              Onion skin
            </button>
          )}
        </div>

        <div className="flex-1 min-h-0 p-2 bg-surface-sunken">
          <div className="w-full h-full flex items-center justify-center" style={{ containerType: 'size' }}>
            <div
              className="relative bg-white shadow-lg overflow-hidden"
              style={{ width: `min(100cqw, calc(100cqh * ${ratio}))`, aspectRatio: String(ratio) }}
            >
              {underlaySrc && (
                <img
                  src={underlaySrc}
                  alt="Existing frame art"
                  onLoad={() => setUnderlayReady(true)}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  style={{ objectFit: initial.underlayFit, opacity: underlayMode === 'keep' ? 1 : underlayMode === 'trace' ? 0.3 : 0 }}
                />
              )}
              {onion && previousSrc && (
                <img
                  src={previousSrc}
                  alt="Previous frame (onion skin)"
                  className="absolute inset-0 w-full h-full pointer-events-none opacity-25 mix-blend-multiply"
                  style={{ objectFit: previousFit }}
                />
              )}
              <canvas
                ref={canvasRef}
                width={size.width}
                height={size.height}
                aria-label="Drawing surface"
                className="absolute inset-0 w-full h-full touch-none cursor-crosshair"
                onPointerDown={onPointerDown}
                onPointerMove={onPointerMove}
                onPointerUp={endStroke}
                onPointerCancel={endStroke}
              />
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body,
  );
};
