import React, { useEffect, useRef, useState } from 'react';
import { Clapperboard, Trash2, Upload } from 'lucide-react';
import { assetImageStore, assetImageUrl, forgetAssetUrl } from '../../utils/assetImages';
import { useDialogs } from '../dialog/DialogProvider';
import { useLanguage } from '../../i18n/LanguageContext';
import type { Shot } from '../../types';

interface PrevisVideoProps {
  shot: Shot;
  updateShot: (shotId: string, patch: Partial<Shot>) => void;
}

/**
 * Storyboard previs (分镜预演): one reference video per shot.
 *
 * The bytes live in the IndexedDB asset store like storyboard art — project
 * state only carries the asset id, so undo snapshots and project saves stay
 * small. Because `collectAssetIds` finds asset ids anywhere in the project
 * JSON, the video travels inside exported project packages (which therefore
 * grow by the video's size; the hint under the player says so).
 */
export const PrevisVideo: React.FC<PrevisVideoProps> = ({ shot, updateShot }) => {
  const { t } = useLanguage();
  const { notice } = useDialogs();
  const [open, setOpen] = useState(false);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const assetId = shot.previewVideo;

  useEffect(() => {
    let alive = true;
    if (!assetId) {
      setUrl(null);
      return undefined;
    }
    void assetImageUrl(assetId).then((resolved) => {
      if (alive) setUrl(resolved);
    });
    return () => {
      alive = false;
    };
  }, [assetId]);

  const store = async (file: File) => {
    setBusy(true);
    try {
      const ref = await assetImageStore.put(file, { source: 'storyboard-previs' }, `shot:${shot.id}`);
      updateShot(shot.id, { previewVideo: ref.id, previewVideoName: file.name });
      setOpen(true);
    } catch {
      void notice({ title: t('storyboard.previs'), message: t('storyboard.previsUnreadable') });
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (assetId) forgetAssetUrl(assetId);
    updateShot(shot.id, { previewVideo: undefined, previewVideoName: undefined });
    setUrl(null);
  };

  const btn = 'min-h-7 px-2 rounded-md border border-line-strong text-[11px] font-semibold flex items-center gap-1 hover:bg-surface-hover disabled:opacity-40';

  return (
    <div className="flex flex-col gap-1.5" onClick={(event) => event.stopPropagation()}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className={`${btn} self-start ${assetId ? 'text-accent-ink' : 'text-ink-muted'}`}
      >
        <Clapperboard className="w-3.5 h-3.5" />
        {t('storyboard.previs')}
        {assetId && <span className="w-1.5 h-1.5 rounded-full bg-accent" aria-hidden="true" />}
      </button>
      {open && (
        <div className="flex flex-col gap-1.5">
          {assetId && url ? (
            // User-supplied previs footage has no caption track to offer.
            // eslint-disable-next-line jsx-a11y/media-has-caption
            <video
              src={url}
              controls
              preload="metadata"
              className="w-full rounded-lg bg-black"
              style={{ aspectRatio: '16 / 9' }}
              aria-label={shot.previewVideoName || t('storyboard.previs')}
            />
          ) : null}
          {shot.previewVideoName && (
            <p className="text-[10px] text-ink-muted truncate" title={shot.previewVideoName}>
              {shot.previewVideoName}
            </p>
          )}
          <div className="flex flex-wrap gap-1">
            <button type="button" disabled={busy} onClick={() => inputRef.current?.click()} className={btn}>
              <Upload className="w-3 h-3" />
              {assetId ? t('storyboard.previsReplace') : t('storyboard.previsUpload')}
            </button>
            {assetId && (
              <button type="button" disabled={busy} onClick={remove} className={`${btn} text-rose-500`}>
                <Trash2 className="w-3 h-3" />
                {t('storyboard.previsRemove')}
              </button>
            )}
          </div>
          <p className="text-[10px] text-ink-muted">{t('storyboard.previsHint')}</p>
          <input
            ref={inputRef}
            type="file"
            accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
            className="hidden"
            aria-label={t('storyboard.previsUpload')}
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void store(file);
            }}
          />
        </div>
      )}
    </div>
  );
};
