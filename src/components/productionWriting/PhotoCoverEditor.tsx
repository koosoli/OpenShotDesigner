import { useRef, useState, type ReactNode } from 'react';
import { createId } from '../../domain/ids';
import { DEFAULT_PHOTO_CROP, MAX_PHOTO_ZOOM, MAX_PHOTO_TITLE_SIZE, MIN_PHOTO_TITLE_SIZE, photoCoverFrame, photoCoverIncludesText, type PhotoCover } from '../../domain/productionWriting/photoCover';
import { PHOTO_COVER_FIELD, FULL_PAGE_PHOTO_FRAME, isFullPagePhotoFrame, type PhotoFrame } from '../../domain/productionWriting/photoFrame';
import type { WritingFont } from '../../domain/productionWriting/document';
import { storeImageAsset } from '../../utils/assetImages';
import { PhotoCoverStage } from './PhotoCoverStage';
import { useLanguage } from '../../i18n/LanguageContext';

const control = 'rounded border border-line bg-field px-2 py-1.5';
const button = 'rounded border border-line px-2.5 py-1.5 font-semibold hover:bg-surface-hover disabled:opacity-40';
const modeButton = `${button} aria-pressed:border-accent aria-pressed:bg-accent-soft`;
export interface PhotoCoverPageLayout { frame: PhotoFrame; includesText: boolean; editingFrame: boolean }

export function PhotoCoverEditor({ value, title, font, onChange, onTitleChange, children }: {
  value: PhotoCover;
  title: string;
  font: WritingFont;
  onChange: (patch: Partial<PhotoCover>) => void;
  onTitleChange: (title: string, finished?: boolean) => void;
  children: (toolbar: ReactNode, picture: ReactNode, layout: PhotoCoverPageLayout) => ReactNode;
}) {
  const { t } = useLanguage();
  const input = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<'title' | 'crop' | 'frame'>('title');
  const cropping = mode === 'crop';
  const editingFrame = mode === 'frame';
  const frame = photoCoverFrame(value);
  const includesText = photoCoverIncludesText(value);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const chooseImage = () => input.current?.click();
  const upload = async (file: File) => {
    if (uploading) return;
    setUploading(true);
    setError('');
    try {
      const { assetId } = await storeImageAsset(file, { maxSize: 3600, quality: .94, source: 'production cover photo' });
      onChange({ image: { id: createId('cover-image'), assetId, name: file.name }, crop: DEFAULT_PHOTO_CROP });
      setMode('crop');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('writing.coverPhotoError'));
    } finally {
      setUploading(false);
    }
  };
  const toolbar = <section aria-label={t('writing.photoCoverSettings')} className="space-y-2 border-b border-line bg-surface px-4 py-2.5 text-xs">
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <button type="button" className={button} onClick={chooseImage} disabled={uploading}>
        {uploading ? t('writing.loadingPhoto') : value.image?.assetId ? t('writing.replacePhoto') : t('writing.addPhoto')}
      </button>
      <input type="file" ref={input} hidden accept="image/*" aria-label={t('writing.uploadCoverPhoto')} onChange={(event) => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (file) void upload(file);
      }} />
      {value.image?.assetId && <button type="button" className={modeButton}
        aria-pressed={cropping} onClick={() => setMode(cropping ? 'title' : 'crop')}>{t('writing.cropPhoto')}</button>}
      <button type="button" className={modeButton} aria-pressed={editingFrame}
        onClick={() => setMode(editingFrame ? 'title' : 'frame')}>{t('writing.editPhotoFrame')}</button>
      <label className="flex min-w-40 flex-1 items-center gap-2 font-medium">{t('writing.coverTitle')}
        <input className={`w-full min-w-0 ${control}`} value={title}
          onChange={(event) => onTitleChange(event.currentTarget.value)} onBlur={(event) => onTitleChange(event.currentTarget.value, true)} />
      </label>
      <label className="flex items-center gap-1">{t('writing.titleSize')}
        <input type="range" min={MIN_PHOTO_TITLE_SIZE} max={MAX_PHOTO_TITLE_SIZE} value={value.title.size}
          className="w-16 accent-accent" onChange={(event) => onChange({ title: { ...value.title, size: event.currentTarget.valueAsNumber } })} />
      </label>
      <label className="flex items-center gap-1">{t('writing.titleColour')}
        <select className={control} value={value.title.tone}
          onChange={(event) => onChange({ title: { ...value.title, tone: event.currentTarget.value === 'dark' ? 'dark' : 'light' } })}>
          <option value="light">{t('writing.light')}</option><option value="dark">{t('writing.dark')}</option>
        </select>
      </label>
    </div>
    {cropping && value.image?.assetId && <div className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-md bg-surface-muted p-2">
      <label className="flex items-center gap-1">{t('writing.zoom')}
        <input aria-label={t('writing.photoZoom')} type="range" min="1" max={MAX_PHOTO_ZOOM} step=".01" value={value.crop.zoom} className="w-20 accent-accent"
          onChange={(event) => onChange({ crop: { ...value.crop, zoom: event.currentTarget.valueAsNumber } })} />
      </label>
      {(['x', 'y'] as const).map((axis) => <label key={axis} className="flex items-center gap-1">{axis === 'x' ? t('writing.horizontalCrop') : t('writing.verticalCrop')}
        <input type="range" min="0" max="1" step=".01" value={value.crop[axis]} className="w-16 accent-accent"
          onChange={(event) => onChange({ crop: { ...value.crop, [axis]: event.currentTarget.valueAsNumber } })} />
      </label>)}
      <button type="button" className={button} onClick={() => onChange({ crop: DEFAULT_PHOTO_CROP })}>{t('writing.resetCrop')}</button>
    </div>}
    {editingFrame && <div className="flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md bg-surface-muted p-2">
      <button type="button" className={button} disabled={isFullPagePhotoFrame(frame)}
        onClick={() => onChange({ frame: FULL_PAGE_PHOTO_FRAME })}>{t('writing.fullPage')}</button>
      <button type="button" className={button} onClick={() => onChange({ frame: PHOTO_COVER_FIELD })}>{t('writing.resetFrame')}</button>
      <label className="flex items-center gap-1.5"><input type="checkbox" checked={includesText}
        onChange={(event) => onChange({ includeText: event.currentTarget.checked })} /> {t('writing.includeExtraText')}</label>
      <span className="text-ink-muted">{t('writing.dragFrameHint')}</span>
      <button type="button" className={`${button} ml-auto`} onClick={() => setMode('title')}>{t('writing.done')}</button>
    </div>}
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
  </section>;
  return children(toolbar, <PhotoCoverStage value={value} title={title} font={font} cropping={cropping} editingFrame={editingFrame}
    onChange={onChange} onChooseImage={chooseImage} />, { frame, includesText, editingFrame });
}
