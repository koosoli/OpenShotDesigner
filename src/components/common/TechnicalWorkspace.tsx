import { Children, isValidElement, useRef, type ReactNode } from 'react';
import { ChevronRight, type LucideIcon } from 'lucide-react';
import { PanelHeader } from './PanelHeader';
import { useLanguage } from '../../i18n/LanguageContext';

interface SectionProps {
  title: string;
  icon: LucideIcon;
  count?: number;
  open?: boolean;
  children: ReactNode;
}

export function TechnicalSection({ title, icon: Icon, count, open, children }: SectionProps) {
  return (
    <details className="technical-section" open={open}>
      <summary>
        <Icon size={18} className="text-accent-ink" />
        <h3>{title}</h3>
        {count !== undefined && <span className="rounded-md bg-surface-muted px-2 py-1 text-xs tabular-nums">{count}</span>}
        <ChevronRight className="ml-auto text-ink-muted" size={16} />
      </summary>
      <div className="technical-body">{children}</div>
    </details>
  );
}

/** Leave every section mounted: navigating must never discard a partially edited form. */
export function TechnicalWorkspace({ title, icon: Icon, subtitle, actions, children }: {
  title: string; icon: LucideIcon; subtitle: string; actions: ReactNode; children: ReactNode;
}) {
  const { t } = useLanguage();
  const root = useRef<HTMLDivElement>(null);
  const sections = Children.toArray(children).flatMap(child =>
    isValidElement<SectionProps>(child) && child.type === TechnicalSection ? [child.props] : []);
  function jump(index: number) {
    const section = root.current?.querySelectorAll<HTMLDetailsElement>(':scope > .technical-section')[index];
    if (!section) return;
    section.open = true;
    section.querySelector('summary')?.focus({ preventScroll: true });
    section.scrollIntoView({ block: 'start' });
  }
  return (
    <div className="technical-workspace h-full overflow-y-auto p-3 space-y-3" ref={root}>
      <PanelHeader icon={<Icon />} title={title} subtitle={subtitle} actions={actions} />
      <div className="technical-index" role="group" aria-label={t('shell.tech.shortcuts', { title })}>
        <select aria-label={t('shell.tech.jumpToSection', { title })} value="" onChange={e => jump(Number(e.target.value))}>
          <option value="" disabled>{t('shell.tech.jumpToSectionPlaceholder')}</option>
          {sections.map((s, i) => <option key={s.title} value={i}>{s.title}</option>)}
        </select>
        {sections.map(({ title: name, icon: SectionIcon, count }, i) => (
          <button key={name} type="button" onClick={() => jump(i)} aria-label={t('shell.tech.goTo', { name })}>
            <SectionIcon size={16} />{name}
            {count !== undefined && <span>{count}</span>}
          </button>
        ))}
      </div>
      {children}
    </div>
  );
}
