import { ListFilter, Sliders } from 'lucide-react';
import { Children, isValidElement, useRef, type ReactNode } from 'react';
import { RubricSection, sentenceCase } from './shared/InspectorPrimitives';
import { useLanguage } from '../../i18n/LanguageContext';

/** Build the jump list from the actual sections, including optional reference images. */
export function PlanSettingsHeader({ children }: { children: ReactNode }) {
  const { t } = useLanguage();
  const sections = useRef<HTMLDivElement>(null);
  const titles = Children.toArray(children).flatMap(child =>
    isValidElement<{ title: string }>(child) && child.type === RubricSection ? [sentenceCase(child.props.title)] : []);
  return (
    <>
    <div className="settings-heading">
      <h3 className="flex items-center gap-2"><Sliders className="size-4 text-accent-ink" />{t('inspector.planSceneSettings')}</h3>
      <p className="mt-1 text-ink-muted">{t('inspector.selectAnElementOnThePlanToInspectIt')}</p>
      <label className="relative flex items-center mt-3">
        <ListFilter className="absolute left-3 size-4 text-accent-ink pointer-events-none" />
        <select aria-label={t('inspector.jumpToPlanSettings')} className="w-full rounded-lg border border-line-strong pl-9 pr-2 py-2.5 text-xs font-medium bg-surface"
          onChange={event => {
            const select = event.currentTarget;
            const buttons = sections.current?.querySelectorAll<HTMLButtonElement>('[data-settings-section]');
            const target = buttons && Array.from(buttons).find(button => button.dataset.settingsSection === select.value);
            select.selectedIndex = 0;
            if (!target) return;
            if (target.getAttribute('aria-expanded') === 'false') target.click();
            target.focus({ preventScroll: true });
            requestAnimationFrame(() => target.scrollIntoView({ block: 'start' }));
          }}>
          <option value="">{t('inspector.jumpToSettings')}</option>
          {titles.map(title => <option key={title}>{title}</option>)}
        </select>
      </label>
    </div>
    <div ref={sections} className="space-y-3">{children}</div>
    </>
  );
}
