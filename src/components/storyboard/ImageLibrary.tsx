import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import type { LibraryImage } from '../../domain/storyboard/slides';
import { useDialogFocusTrap } from '../../utils/useDialogFocusTrap';
import { ProjectImage } from '../common/ProjectImage';

interface ImageLibraryProps {
  images: LibraryImage[];
  onPick: (ref: string) => void;
  onClose: () => void;
}

/** Pick a picture the project already uses. */
export const ImageLibrary: React.FC<ImageLibraryProps> = ({ images, onPick, onClose }) => {
  const [source, setSource] = useState<'all' | LibraryImage['source']>('all');
  const dialogRef = useDialogFocusTrap(true);
  const shown = images.filter((image) => source === 'all' || image.source === source);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      onClose();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[90] bg-black/70 flex items-center justify-center p-2 sm:p-6" onClick={onClose}>
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Image library"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-3xl max-h-full flex flex-col rounded-xl bg-surface text-ink border border-line shadow-2xl"
      >
        <div className="flex flex-wrap items-center gap-2 p-2 border-b border-line">
          <h2 className="mr-auto text-sm font-bold">Image library</h2>
          <select
            value={source}
            onChange={(event) => setSource(event.target.value as typeof source)}
            aria-label="Image source"
            className="min-h-9 rounded-lg border border-line-strong bg-field text-ink text-xs px-1"
          >
            <option value="all">All images</option>
            <option value="storyboard">Storyboard frames</option>
            <option value="moodboard">Mood boards</option>
          </select>
          <button type="button" onClick={onClose} aria-label="Close image library" className="min-h-9 min-w-9 flex items-center justify-center rounded-lg hover:bg-surface-hover">
            <X className="w-4 h-4" />
          </button>
        </div>
        {shown.length === 0 ? (
          <p className="p-6 text-center text-xs text-ink-muted">
            No images yet. Pictures on storyboard frames and mood boards appear here.
          </p>
        ) : (
          <ul className="overflow-y-auto custom-scrollbar p-2 grid gap-2 grid-cols-[repeat(auto-fill,minmax(9rem,1fr))]">
            {shown.map((image) => (
              <li key={image.ref}>
                <button
                  type="button"
                  onClick={() => onPick(image.ref)}
                  className="w-full text-left rounded-lg border border-line overflow-hidden hover:border-accent focus-visible:ring-2 focus-visible:ring-sky-500"
                >
                  <ProjectImage imageRef={image.ref} alt="" loading="lazy" className="w-full aspect-video object-cover bg-surface-sunken" />
                  <span className="block px-1.5 py-1 text-[10px] text-ink-muted truncate">{image.label}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>,
    document.body,
  );
};
