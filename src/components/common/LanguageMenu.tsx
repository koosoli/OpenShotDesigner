import React, { useCallback, useRef, useState } from 'react';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { LANGUAGE_LABELS, SUPPORTED_LANGUAGES } from '../../i18n/dictionary';
import { useDismiss } from './useDismiss';

/**
 * Interface-language picker: a "Language / 语言" button that opens a small
 * menu to choose from. Used on the project dashboard and in the top bar so
 * the language can be changed from either screen.
 */
export const LanguageMenu: React.FC<{ compact?: boolean }> = ({ compact = false }) => {
  const { lang, setLang, edition, setEdition, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  useDismiss(open, useCallback(() => setOpen(false), []), rootRef);

  return (
    <div className="relative shrink-0" ref={rootRef}>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={t('nav.language')}
        title={t('nav.language')}
        className={`flex items-center gap-1.5 rounded-lg border border-line-strong font-semibold transition-colors hover:bg-surface-hover ${
          compact ? 'px-2 py-1 text-[11px]' : 'px-2.5 py-2 text-xs'
        }`}
      >
        <Globe className={compact ? 'w-3.5 h-3.5' : 'w-4 h-4'} />
        <span>{t('nav.language')}</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-60" />
      </button>
      {open && (
        <div
          role="menu"
          aria-label={t('nav.language')}
          className="absolute right-0 top-full z-50 mt-1.5 min-w-36 rounded-xl border border-line bg-surface p-1 shadow-xl"
        >
          <div role="group" aria-label={t('edition.label')} className="mb-1 border-b border-line pb-1">
            <p className="px-2.5 pb-1 pt-1 text-[10px] font-bold uppercase tracking-wider text-ink-muted">{t('edition.label')}</p>
            {(['cn', 'intl'] as const).map((mode) => (
              <button key={mode} type="button" role="menuitemradio" aria-checked={edition === mode}
                title={t('edition.switchNote')}
                onClick={() => { setEdition(mode); setOpen(false); }}
                className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-surface-hover ${edition === mode ? 'text-accent-ink' : 'text-ink'}`}>
                <span>{t(mode === 'cn' ? 'edition.cn' : 'edition.intl')}
                  <span className="block text-[10px] font-normal text-ink-muted">{t(mode === 'cn' ? 'edition.cnHint' : 'edition.intlHint')}</span>
                </span>
                {edition === mode && <Check className="w-3.5 h-3.5" />}
              </button>
            ))}
          </div>
          {SUPPORTED_LANGUAGES.map((code) => (
            <button
              key={code}
              type="button"
              role="menuitemradio"
              aria-checked={lang === code}
              onClick={() => {
                setLang(code);
                setOpen(false);
              }}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-2.5 py-2 text-left text-xs font-medium transition-colors hover:bg-surface-hover ${
                lang === code ? 'text-accent-ink' : 'text-ink'
              }`}
            >
              <span>{LANGUAGE_LABELS[code]}</span>
              {lang === code && <Check className="w-3.5 h-3.5" />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
};
