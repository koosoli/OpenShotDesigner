import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { Person } from '../../domain/people';
import { forgetAssetUrl, storeImageAsset, useAssetImageSrc } from '../../utils/assetImages';
import { PersonAvatar } from './PersonAvatar';
import { HeadshotReframer } from './HeadshotReframer';
import { useLanguage } from '../../i18n/LanguageContext';

interface HeadshotFieldProps {
  draft: Person;
  onChange: (person: Person) => void;
  isLight: boolean;
  /** False hides the crop control, for places that commit every change. */
  reframe?: boolean;
}

/**
 * Headshot upload for the person editor.
 *
 * The photo goes to the content-addressed asset store and only its id is kept
 * on the person (rule 26). It is downscaled to 512 px on the way in: a headshot
 * is shown at 32–64 px on screen and about 15 mm on paper, so anything larger
 * is bytes nobody ever sees — and unlike a floor-plan background, nobody zooms
 * into a contact sheet.
 *
 * Removing clears the id and forgets the cached object URL. The blob itself is
 * left in the store deliberately: it is content-addressed, so another person
 * may reference the same bytes, and orphan collection is a store-wide job
 * rather than something a form should do on a keystroke.
 */
export const HeadshotField: React.FC<HeadshotFieldProps> = ({ draft, onChange, isLight, reframe = true }) => {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const src = useAssetImageSrc(draft.headshotAssetId);

  const pick = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      const { assetId } = await storeImageAsset(file, {
        maxSize: 512,
        quality: 0.85,
        source: `headshot:${file.name}`,
      });
      // A new photo starts centred rather than inheriting the last one's crop.
      onChange({ ...draft, headshotAssetId: assetId, headshotFraming: undefined });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('contacts.imageUnreadable'));
    } finally {
      setBusy(false);
    }
  };

  const remove = () => {
    if (draft.headshotAssetId) forgetAssetUrl(draft.headshotAssetId);
    // Framing goes with the picture it framed: keeping it would silently apply
    // one photo's crop to the next one uploaded.
    onChange({ ...draft, headshotAssetId: undefined, headshotFraming: undefined });
  };

  const button = `text-[10px] font-semibold px-2 py-1 rounded-lg border ${
    'border-line-strong hover:bg-surface-hover'
  }`;

  return (
    <div className="col-span-2 space-y-2">
      <div className="flex items-center gap-3">
      <PersonAvatar person={draft} size={56} />
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        hidden
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = '';
          if (file) void pick(file);
        }}
      />
      <div className="min-w-0">
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => inputRef.current?.click()} disabled={busy} className={button}>
            <span className="flex items-center gap-1">
              <ImagePlus className="w-3 h-3" />
              {busy ? t('contacts.adding') : draft.headshotAssetId ? t('contacts.replaceHeadshot') : t('contacts.addHeadshot')}
            </span>
          </button>
          {draft.headshotAssetId && (
            <button type="button" onClick={remove} className={button} title={t('contacts.removeHeadshot')} aria-label={t('contacts.removeHeadshot')}>
              <Trash2 className="w-3 h-3" />
            </button>
          )}
        </div>
        <p className={`text-[10px] mt-1 text-ink-muted`}>
          {error ?? t('contacts.headshotHint')}
        </p>
      </div>
      </div>

      {/* Reframing needs the picture on screen to be any use, so it appears
          only once there is one — and only when it has actually resolved, since
          a project can arrive without its assets. */}
      {reframe && src && (
        <HeadshotReframer
          src={src}
          framing={draft.headshotFraming}
          onChange={(headshotFraming) => onChange({ ...draft, headshotFraming })}
          isLight={isLight}
        />
      )}
    </div>
  );
};
