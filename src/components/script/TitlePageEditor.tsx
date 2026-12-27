import React from 'react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { TitlePageView } from './TitlePageView';
import { useLanguage } from '../../i18n/LanguageContext';

interface TitlePageEditorProps {
  isLight: boolean;
}

/**
 * The screenplay's cover, edited beside a live preview of itself.
 *
 * The fields are Fountain's standard title-page keys, so a script imported with
 * a cover arrives with these filled in and an exported one carries them back
 * out. Printing the cover is opt-in — plenty of productions print sides and
 * lined pages far more often than a submission draft — and the DRAFT stamp is
 * off until someone asks for it, because stamping a script that is going to a
 * financier is the expensive mistake here.
 */

/** Today's date in the same words the static placeholder used to show — a suggestion only, never written. */
const todayPlaceholder = (): string =>
  new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
export const TitlePageEditor: React.FC<TitlePageEditorProps> = ({ isLight }) => {
  const { t } = useLanguage();
  const { project, setTitlePage } = useFloorPlan();
  const page = project.titlePage ?? {};

  const inputCls = `w-full rounded-md border px-2 py-1.5 text-xs outline-none ${
    'border-line-strong bg-field text-ink-soft focus:border-violet-400 dark:focus:border-violet-500'
  }`;
  const labelCls = `text-[10px] font-bold uppercase tracking-wider text-ink-muted`;

  const field = (
    key: 'title' | 'credit' | 'authors' | 'source' | 'draftLabel' | 'date' | 'contact' | 'copyright' | 'notes',
    label: string,
    placeholder: string,
    rows = 0,
  ) => (
    <label className="block space-y-1">
      <span className={labelCls}>{label}</span>
      {rows > 0 ? (
        <textarea
          value={page[key] ?? ''}
          rows={rows}
          onChange={(event) => setTitlePage({ [key]: event.target.value || undefined })}
          placeholder={placeholder}
          className={`${inputCls} resize-y`}
        />
      ) : (
        <input
          value={page[key] ?? ''}
          onChange={(event) => setTitlePage({ [key]: event.target.value || undefined })}
          placeholder={placeholder}
          className={inputCls}
        />
      )}
    </label>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,320px)_minmax(0,1fr)] p-3 sm:p-5">
      <div className="space-y-2.5">
        <div>
          <h3 className="text-sm font-black">{t('script.titlePage')}</h3>
          <p className={`text-[10px] text-ink-muted`}>
            {t('script.fountainSStandardFieldsSoAnImported')}
          </p>
        </div>

        <label className={`flex items-center gap-2 rounded-lg border p-2 text-[11px] font-semibold border-line-strong bg-field`}>
          <input
            type="checkbox"
            checked={page.enabled === true}
            onChange={(event) => setTitlePage({ enabled: event.target.checked })}
            className="accent-violet-600"
          />
          {t('script.printATitlePageWithTheScript')}
        </label>

        {/* Off by default: the opposite of a call sheet, where an unfinished
            sheet going out looking final is the costly mistake. */}
        <label className={`flex items-center gap-2 rounded-lg border p-2 text-[11px] font-semibold border-line-strong bg-field`}>
          <input
            type="checkbox"
            checked={page.draft === true}
            onChange={(event) => setTitlePage({ draft: event.target.checked || undefined })}
            className="accent-rose-600"
          />
          {t('script.markAsADraftDRAFTStampOn')}
        </label>

        {field('title', t('script.title'), project.scriptTitle || t('script.untitledScreenplay'))}
        {field('credit', t('script.credit'), t('script.writtenBy'))}
        {field('authors', t('script.authorS'), t('script.oneNamePerLine'), 2)}
        {field('source', t('script.source'), t('script.basedOnTheNovelBy'))}
        <div className="grid grid-cols-2 gap-2">
          {field('draftLabel', t('script.draft'), t('script.firstDraft'))}
          {field('date', t('script.date'), todayPlaceholder())}
        </div>
        {field('contact', t('script.contact'), t('script.agencyAddressPhone'), 3)}
        {field('copyright', t('script.copyright'), '© 2026 Lantern Pictures')}
        {field('notes', t('script.notes'), t('script.anythingElseTheCoverShouldCarry'), 2)}
      </div>

      <div className={`rounded-xl border overflow-hidden border-line-strong bg-surface`}>
        <div className={`px-3 py-1.5 text-[10px] font-black uppercase tracking-wider border-b border-line text-ink-muted`}>
          {t('script.preview')}{page.enabled === true ? '' : t('script.notPrintedUntilTheBoxAboveIs')}
        </div>
        <div className={page.enabled === true ? '' : 'opacity-50'}>
          <TitlePageView page={page} fallbackTitle={project.scriptTitle} isLight={isLight} />
        </div>
      </div>
    </div>
  );
};
