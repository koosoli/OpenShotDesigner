import React, { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import type { Person, PersonPhoto } from '../../domain/people';
import { createId } from '../../domain/ids';
import { forgetAssetUrl, storeImageAsset, useAssetImageSrc } from '../../utils/assetImages';
import { useLanguage } from '../../i18n/LanguageContext';

/**
 * Named photos on an actor (Jamie, 2026-12-30): 定妆照 / 造型参考 /
 * 生活照， several per person, each with the name written under it.
 * Bytes go to the same content-addressed IndexedDB asset store as the
 * headshot and storyboard frames; the person record keeps only
 * `{ id, assetId, name }`, so refresh keeps them and project-package
 * export carries them via the asset inventory. Deleting removes the
 * entry (the blob stays, content-addressed, like headshot removal).
 */
const PhotoCard: React.FC<{
  photo: PersonPhoto;
  onRename: (name: string | undefined) => void;
  onDelete: () => void;
}> = ({ photo, onRename, onDelete }) => {
  const { t } = useLanguage();
  const src = useAssetImageSrc(photo.assetId);
  return (
    <figure data-person-photo={photo.id} className="space-y-1">
      <div className="relative overflow-hidden rounded-lg border border-line-strong bg-surface-sunken">
        {src
          ? <img src={src} alt={photo.name ?? ''} className="aspect-[3/4] w-full object-cover" />
          : <div className="aspect-[3/4] w-full" aria-hidden />}
        <button
          type="button"
          data-photo-delete={photo.id}
          onClick={onDelete}
          title={t('contacts.deletePhoto')}
          aria-label={t('contacts.deletePhoto')}
          className="absolute right-1 top-1 rounded-md border border-line-strong bg-surface/90 p-1 text-ink-soft hover:text-red-500"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
      <input
        data-photo-name={photo.id}
        aria-label={t('contacts.photoName')}
        value={photo.name ?? ''}
        onChange={(event) => onRename(event.target.value || undefined)}
        placeholder={t('contacts.photoNamePlaceholder')}
        className="min-h-[30px] w-full rounded-md border border-line-strong bg-field px-2 py-1 text-center text-xs text-ink outline-none focus:border-accent"
      />
    </figure>
  );
};

export const PersonPhotosField: React.FC<{
  draft: Person;
  onChange: (person: Person) => void;
}> = ({ draft, onChange }) => {
  const { t } = useLanguage();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photos = draft.photos ?? [];

  const pick = async (files: File[]) => {
    setBusy(true);
    setError(null);
    try {
      const added: PersonPhoto[] = [];
      for (const file of [...files]) {
        const { assetId } = await storeImageAsset(file, {
          maxSize: 1024,
          quality: 0.85,
          source: `person-photo:${file.name}`,
        });
        added.push({ id: createId('photo'), assetId });
      }
      onChange({ ...draft, photos: [...photos, ...added] });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : t('contacts.imageUnreadable'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div data-person-photos className="col-span-2 space-y-2">
      <div className="flex items-center gap-2">
        <span className="text-[10px] font-bold uppercase tracking-wider text-ink-muted">
          {t('contacts.photos')}
        </span>
        <input
          ref={inputRef}
          data-photo-upload
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(event) => {
            // Copy first: FileList is live, clearing the input empties it.
            const files = [...(event.target.files ?? [])];
            event.target.value = '';
            if (files.length) void pick(files);
          }}
        />
        <button
          type="button"
          data-photo-add
          onClick={() => inputRef.current?.click()}
          disabled={busy}
          className="flex items-center gap-1 rounded-lg border border-line-strong px-2 py-1 text-[10px] font-semibold hover:bg-surface-hover disabled:opacity-40"
        >
          <ImagePlus className="h-3 w-3" />
          {busy ? t('contacts.adding') : t('contacts.addPhotos')}
        </button>
      </div>
      <p className="text-[10px] text-ink-muted">{error ?? t('contacts.photosHint')}</p>
      {photos.length > 0 && (
        <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
          {photos.map((photo) => (
            <PhotoCard
              key={photo.id}
              photo={photo}
              onRename={(name) => onChange({
                ...draft,
                photos: photos.map((existing) =>
                  existing.id === photo.id ? { ...existing, name } : existing),
              })}
              onDelete={() => {
                forgetAssetUrl(photo.assetId);
                onChange({ ...draft, photos: photos.filter((existing) => existing.id !== photo.id) });
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
};
