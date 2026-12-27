import { useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ProjectImage } from '../common/ProjectImage';
import { WRITING_FONTS, type WritingFont } from '../../domain/productionWriting/document';
import { photoCoverFrame, photoImageBox, photoTitleBox, PHOTO_COVER_PAGE, unitPosition, type PhotoCover } from '../../domain/productionWriting/photoCover';
import type { PhotoFrame } from '../../domain/productionWriting/photoFrame';
import { PhotoFrameHandles } from './PhotoFrameHandles';
import { useLanguage } from '../../i18n/LanguageContext';

type Gesture = {
  target: 'crop' | 'title'; startX: number; startY: number;
  x: number; y: number; travelX: number; travelY: number;
};

const percent = (fraction: number) => `${fraction * 100}%`;
const pagePoints = (points: number) => `${points / PHOTO_COVER_PAGE.width * 100}cqw`;

export function PhotoCoverStage({ value, title, font, cropping, editingFrame, onChange, onChooseImage }: {
  value: PhotoCover;
  title: string;
  font: WritingFont;
  cropping: boolean;
  editingFrame: boolean;
  onChange: (patch: Partial<PhotoCover>) => void;
  onChooseImage: () => void;
}) {
  const { t } = useLanguage();
  const frame = useRef<HTMLDivElement>(null);
  const page = useRef<HTMLDivElement>(null);
  const drag = useRef<Gesture | undefined>(undefined);
  const pending = useRef<Partial<PhotoCover> | undefined>(undefined);
  const [draft, setDraft] = useState<Partial<PhotoCover>>();
  const [frameDraft, setFrameDraft] = useState<PhotoFrame>();
  const [loaded, setLoaded] = useState<{ id?: string; width: number; height: number }>();
  const settings = { ...value, ...draft };
  const layout = (editingFrame && frameDraft) || photoCoverFrame(value);
  const aspectRatio = (layout.width * PHOTO_COVER_PAGE.width) / (layout.height * PHOTO_COVER_PAGE.height);
  const measure = useMemo(() => {
    const canvas = document.createElement('canvas').getContext('2d');
    let activeSize = 0;
    return (text: string, size: number) => {
      if (!canvas) return text.length * size * .5;
      if (size !== activeSize) {
        canvas.font = `700 ${size}px ${WRITING_FONTS[font].family}`;
        activeSize = size;
      }
      return canvas.measureText(text).width;
    };
  }, [font]);
  const textBox = useMemo(() => photoTitleBox(title, settings.title, measure, layout), [title, settings.title, measure, layout]);
  const image = settings.image;
  const cropBox = loaded && loaded.id === image?.id
    ? photoImageBox(1, 1 / aspectRatio, loaded.width, loaded.height, settings.crop) : undefined;
  const begin = (target: Gesture['target'], event: PointerEvent<HTMLButtonElement>) => {
    const bounds = frame.current?.getBoundingClientRect();
    if (!bounds || !event.isPrimary || event.button !== 0) return;
    const { x, y } = settings[target];
    drag.current = {
      target, startX: event.clientX, startY: event.clientY, x, y,
      travelX: bounds.width * (target === 'crop' ? 1 - (cropBox?.width ?? 1) : textBox.travelX / textBox.frameWidth),
      travelY: bounds.height * (target === 'crop' ? 1 - (cropBox ? cropBox.height * aspectRatio : 1) : textBox.travelY / textBox.frameHeight),
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const active = drag.current;
    if (!active) return;
    const dx = event.clientX - active.startX;
    const dy = event.clientY - active.startY;
    if (!pending.current && Math.abs(dx) + Math.abs(dy) < 2) return;
    const x = unitPosition(active.x + (active.travelX ? dx / active.travelX : 0));
    const y = unitPosition(active.y + (active.travelY ? dy / active.travelY : 0));
    pending.current = active.target === 'crop' ? { crop: { ...value.crop, x, y } } : { title: { ...value.title, x, y } };
    setDraft(pending.current);
  };
  const finish = (commit: boolean) => {
    if (commit && pending.current) onChange(pending.current);
    pending.current = undefined;
    drag.current = undefined;
    setDraft(undefined);
  };
  const nudge = (target: Gesture['target'], event: KeyboardEvent<HTMLButtonElement>) => {
    const direction = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[event.key];
    if (!direction) return;
    event.preventDefault();
    const step = (event.shiftKey ? .05 : .01) * (target === 'crop' ? -1 : 1);
    const x = unitPosition(value[target].x + direction[0] * step);
    const y = unitPosition(value[target].y + direction[1] * step);
    onChange(target === 'crop' ? { crop: { ...value.crop, x, y } } : { title: { ...value.title, x, y } });
  };
  const gestures = (target: Gesture['target']) => ({
    onPointerDown: (event: PointerEvent<HTMLButtonElement>) => begin(target, event),
    onPointerMove: move,
    onPointerUp: () => finish(true),
    onPointerCancel: () => finish(false),
    onLostPointerCapture: () => finish(false),
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => nudge(target, event),
  });

  const light = settings.title.tone === 'light';
  return <div ref={page} className="pointer-events-none absolute inset-0">
    <div ref={frame} role="group" aria-label={t('writing.coverPhotoFrame')} className="pointer-events-auto absolute isolate overflow-hidden bg-[#353b43]"
      style={{ left: percent(layout.x), top: percent(layout.y), width: percent(layout.width), height: percent(layout.height) }}>
    <ProjectImage imageRef={image?.assetId} alt={image?.name ?? ''} draggable={false}
      className="pointer-events-none absolute max-w-none"
      style={cropBox ? { left: percent(cropBox.x), top: percent(cropBox.y * aspectRatio), width: percent(cropBox.width), height: percent(cropBox.height * aspectRatio) }
        : { inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
      onLoad={(event) => setLoaded({ id: image?.id, width: event.currentTarget.naturalWidth, height: event.currentTarget.naturalHeight })} />
    {light && <div className="pointer-events-none absolute inset-0 bg-black/20" />}
    {!editingFrame && (!image?.assetId ? <button type="button" className="absolute left-1/2 top-[40%] -translate-x-1/2 rounded-md border border-white/35 bg-black/40 px-3 py-2 text-sm font-medium text-white hover:bg-black/60"
      onClick={onChooseImage}>{t('writing.chooseCoverPhoto')}</button> : cropping && <button type="button" aria-label={t('writing.movePhotoCrop')}
      title={t('writing.dragToCrop')}
      className="absolute inset-0 cursor-move touch-none border border-white/35 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white" {...gestures('crop')} />)}
    {title && <button type="button" aria-label={t('writing.moveCoverTitle')}
      tabIndex={editingFrame ? -1 : undefined} aria-hidden={editingFrame || undefined}
      className={`absolute block cursor-move touch-none select-none whitespace-pre text-left font-bold focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-sky-400 ${editingFrame ? 'pointer-events-none' : ''}`}
      style={{
        left: percent(textBox.x / textBox.frameWidth), top: percent(textBox.y / textBox.frameHeight),
        fontFamily: WRITING_FONTS[font].family, fontSize: pagePoints(textBox.size), lineHeight: pagePoints(textBox.lineHeight),
        color: light ? '#FFFFFF' : '#191C21',
      }} {...gestures('title')}>
      {textBox.lines.map((line, index) => <span className="block" key={index}>{line.runs.map(({ text }) => text).join('') || '\u00a0'}</span>)}
    </button>}
    {editingFrame && <PhotoFrameHandles page={page} frame={layout} onPreview={setFrameDraft} onCommit={(frame) => onChange({ frame })} />}
    </div>
  </div>;
}
