import { useCallback, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { EDITIONS } from '../../i18n/dictionary';
import type { I18nKey } from '../../i18n/dictionary';
import { useDismiss } from './useDismiss';

/**
 * Edition picker （中国版 / 原版 / future country editions) as a dropdown
 * menu, rendered from the data-driven `EDITIONS` list — adding an
 * edition is one list entry plus dictionary strings, no picker changes
 * (Jamie, 2026-12-29: side-by-side buttons would cap how many editions
 * fit). Used at the top of the left navigator, in the narrow-screen
 * workspace menu, and inside the language menu, so all three surfaces
 * behave identically. Switching only changes navigation and terms;
 * project data is untouched and the choice is remembered.
 */
export function EditionSelect({ className = '', align = 'left' }: { className?: string; align?: 'left' | 'right' }) {
  const { t, edition, setEdition } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useDismiss(open, useCallback(() => setOpen(false), []), rootRef);
  const current = EDITIONS.find((option) => option.id === edition) ?? EDITIONS[0];

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('edition.select')}
        title={t('edition.switchNote')}
        onClick={() => setOpen((value) => !value)}
        className="flex min-h-10 w-full items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-ink hover:bg-surface-hover"
      >
        <span className="text-ink-muted">{t('edition.label')}</span>
        <span className="flex-1 text-left">{t(current.labelKey as I18nKey)}</span>
        <ChevronDown className="size-3.5 shrink-0 opacity-60" />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={t('edition.label')}
          className={`absolute top-full z-50 mt-1 min-w-52 rounded-xl border border-line bg-surface p-1 shadow-xl ${align === 'right' ? 'right-0' : 'left-0 right-0'}`}
        >
          {EDITIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitemradio"
              aria-checked={edition === option.id}
              title={t('edition.switchNote')}
              onClick={() => { setEdition(option.id); setOpen(false); }}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-surface-hover ${edition === option.id ? 'text-accent-ink' : 'text-ink'}`}
            >
              <span>
                {t(option.labelKey as I18nKey)}
                <span className="block text-[10px] font-normal text-ink-muted">{t(option.hintKey as I18nKey)}</span>
              </span>
              {edition === option.id && <Check className="size-3.5 shrink-0" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
