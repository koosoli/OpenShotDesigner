import { useId, useState } from 'react';
import { COVER_TEMPLATES, type CoverTemplate } from '../../domain/productionWriting/coverTemplates';
import type { CoverStyle } from '../../domain/productionWriting/coverPresentation';
import { CoverPaper } from './CoverPaper';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/** Display names for domain cover templates; template contents stay untouched. */
const TEMPLATE_LABEL_KEYS: Record<string, I18nKey> = {
  classic: 'writing.template.classic',
  pitch: 'writing.template.pitch',
  crew: 'writing.template.crew',
  photo: 'writing.template.photo',
};

export function CoverTemplatePicker({ current, hasContent, onApply, onLayout, onClear }: {
  current?: CoverStyle;
  hasContent: boolean;
  onApply: (template: CoverTemplate) => void | Promise<void>;
  onLayout: (template: CoverTemplate) => void;
  onClear: () => void;
}) {
  const { t } = useLanguage();
  const [selected, setSelected] = useState<CoverStyle>();
  const groupName = useId();
  const template = COVER_TEMPLATES.find((choice) => choice.id === (selected ?? current));
  const button = 'rounded border border-line px-2.5 py-1.5 font-semibold hover:bg-surface-hover disabled:opacity-40';
  return <div className="cover-options flex flex-wrap items-end gap-x-4 gap-y-2 border-b border-line px-4 py-2.5 text-xs">
    <fieldset className="min-w-0">
      <legend className="mb-1.5 font-semibold">{t('writing.coverTemplate')}</legend>
      <div className="flex flex-wrap gap-1.5">
        {COVER_TEMPLATES.map((choice) => <label key={choice.id}
          className="relative flex cursor-pointer items-center gap-2 rounded-md border border-line px-2 py-1.5 hover:bg-surface-hover has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-accent">
          <input type="radio" name={groupName} value={choice.id} className="sr-only"
            checked={template?.id === choice.id} onChange={() => setSelected(choice.id)} />
          <div aria-hidden="true" className="w-8 shrink-0 border border-black/10 shadow-sm">
            <CoverPaper styleId={choice.id} font={choice.font}>
              <div className="cover-template-sample" style={{ textAlign: choice.id === 'classic' ? 'center' : 'left' }}>
                <p>{t('shell.cover.sampleProduction')}</p><strong>{t('shell.cover.sampleFilmTitle')}</strong>
              </div>
            </CoverPaper>
          </div>
          <span className="font-medium">{TEMPLATE_LABEL_KEYS[choice.id] ? t(TEMPLATE_LABEL_KEYS[choice.id]) : choice.name}</span>
        </label>)}
      </div>
    </fieldset>
    <div className="flex flex-wrap gap-1.5">
      <button type="button" disabled={!template} className={button}
        onClick={() => { if (template) void onApply(template); }}>{t('writing.useTemplate')}</button>
      {hasContent && <button type="button" disabled={!template || template.id === current} className={button}
        onClick={() => { if (template) onLayout(template); }}>{t('writing.applyLayoutOnly')}</button>}
      {current && <button type="button" className="rounded px-2 py-1.5 text-ink-muted hover:bg-surface-hover"
        onClick={() => { setSelected(undefined); onClear(); }}>{t('writing.clearLayout')}</button>}
    </div>
  </div>;
}
