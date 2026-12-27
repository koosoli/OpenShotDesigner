import { useRef, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { movePhotoFrame, resizePhotoFrame, type PhotoFrame, type PhotoFrameCorner } from '../../domain/productionWriting/photoFrame';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

const CORNER_LABEL_KEYS: Record<string, I18nKey> = {
  'top left': 'writing.corner.topLeft',
  'top right': 'writing.corner.topRight',
  'bottom left': 'writing.corner.bottomLeft',
  'bottom right': 'writing.corner.bottomRight',
};

type Handle = 'move' | PhotoFrameCorner;
const corners = [
  ['top left', 'left-0 top-0 cursor-nwse-resize'],
  ['top right', 'right-0 top-0 cursor-nesw-resize'],
  ['bottom left', 'bottom-0 left-0 cursor-nesw-resize'],
  ['bottom right', 'bottom-0 right-0 cursor-nwse-resize'],
] as const;

const transform = (frame: PhotoFrame, handle: Handle, dx: number, dy: number) =>
  handle === 'move' ? movePhotoFrame(frame, dx, dy) : resizePhotoFrame(frame, handle, dx, dy);

export function PhotoFrameHandles({ page, frame, onPreview, onCommit }: {
  page: RefObject<HTMLDivElement | null>;
  frame: PhotoFrame;
  onPreview: (frame: PhotoFrame | undefined) => void;
  onCommit: (frame: PhotoFrame) => void;
}) {
  const { t } = useLanguage();
  const gesture = useRef<{ handle: Handle; frame: PhotoFrame; x: number; y: number; width: number; height: number } | undefined>(undefined);
  const pending = useRef<PhotoFrame | undefined>(undefined);
  const start = (handle: Handle, event: PointerEvent<HTMLButtonElement>) => {
    const bounds = page.current?.getBoundingClientRect();
    if (!bounds?.width || !bounds.height || !event.isPrimary || event.button !== 0) return;
    gesture.current = { handle, frame, x: event.clientX, y: event.clientY, width: bounds.width, height: bounds.height };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const active = gesture.current;
    if (!active) return;
    pending.current = transform(active.frame, active.handle, (event.clientX - active.x) / active.width, (event.clientY - active.y) / active.height);
    onPreview(pending.current);
  };
  const stop = (commit: boolean) => {
    if (commit && pending.current) onCommit(pending.current);
    gesture.current = undefined;
    pending.current = undefined;
    onPreview(undefined);
  };
  const nudge = (handle: Handle, event: KeyboardEvent<HTMLButtonElement>) => {
    const delta = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!delta) return;
    event.preventDefault();
    const step = event.shiftKey ? .05 : .01;
    onCommit(transform(frame, handle, delta[0] * step, delta[1] * step));
  };
  const bind = (handle: Handle) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => start(handle, event),
    onPointerMove: move,
    onPointerUp: () => stop(true),
    onPointerCancel: () => stop(false),
    onLostPointerCapture: () => stop(false),
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => nudge(handle, event),
  });
  return <>
    <button type="button" aria-label={t('writing.movePhotoFrame')} title={t('writing.dragMoveFrame')}
      className="absolute inset-0 touch-none cursor-move border-2 border-sky-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
      {...bind('move')} />
    {corners.map(([corner, position]) => <button key={corner} type="button" aria-label={t('writing.resizeFrameFrom', { corner: t(CORNER_LABEL_KEYS[corner]) })}
      title={t('writing.dragResizeFrom', { corner: t(CORNER_LABEL_KEYS[corner]) })} className={`absolute z-10 size-5 touch-none rounded-sm border-2 border-sky-600 bg-white shadow-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-800 ${position}`}
      {...bind(corner)} />)}
  </>;
}
