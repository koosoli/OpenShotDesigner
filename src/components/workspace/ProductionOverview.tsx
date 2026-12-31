import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Layers, Search, X } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import type { RightTab } from '../../context/WorkspaceUIContext';
import { CN_DEPARTMENTS, CN_PHASES, MODULE_PICKER_GROUPS } from '../../domain/workspace';
import { moduleGuideFor } from '../../domain/workspace/moduleGuide';
import { workspaceIcons } from './workspaceDestinations';
import { useLanguage } from '../../i18n/LanguageContext';
import { cnDepartmentLabel, cnPhaseLabel, groupLabel, moduleLabel, moduleShortLabel } from '../../i18n/workspaceLabels';

export function ProductionOverview({ onChoose, onClose }: {
  onChoose: (id: RightTab) => void;
  onClose: () => void;
}) {
  const { project, activeSetup } = useFloorPlan();
  const { lang, t, edition } = useLanguage();
  const dialog = useRef<HTMLDialogElement>(null);
  const [query, setQuery] = useState('');
  useEffect(() => {
    const element = dialog.current;
    element?.showModal();
    element?.querySelector('input')?.focus();
    return () => element?.close();
  }, []);

  const cnGroups = CN_DEPARTMENTS.flatMap(dept => CN_PHASES.flatMap(phase => {
    const entries = dept.phases[phase] ?? [];
    if (!entries.length) return [];
    const seen = new Set<string>();
    return [{
      label: `${cnDepartmentLabel(t, dept.id)} · ${cnPhaseLabel(t, phase)}`,
      modules: entries.filter(entry => {
        if (seen.has(entry.module)) return false;
        seen.add(entry.module);
        return true;
      }).map(entry => ({ id: entry.module as RightTab, label: entry.module })),
    }];
  }));
  const groups = edition === 'cn' ? cnGroups.map(group => ({
      label: group.label,
      modules: group.modules.filter(({ id, label }) => {
        const description = moduleGuideFor(id)?.purpose ?? '';
        return `${group.label} ${label} ${moduleLabel(t, id, label)} ${moduleShortLabel(t, id, label)} ${description}`.toLowerCase().includes(query.trim().toLowerCase());
      }),
    })).filter(group => group.modules.length)
  : [
    ...MODULE_PICKER_GROUPS.map(group => ({
      label: group.label,
      modules: group.label === 'Shoot prep'
        ? [{ id: 'inspector' as const, label: 'Floor plan & Inspector' }, ...group.modules]
        : [...group.modules],
    })),
  ].map(group => ({
    label: group.label,
    modules: group.modules.filter(({ id, label }) => {
      const description = moduleGuideFor(id)?.purpose ?? '';
      return `${group.label} ${groupLabel(t, group.label)} ${label} ${moduleLabel(t, id, label)} ${moduleShortLabel(t, id, label)} ${description}`.toLowerCase().includes(query.trim().toLowerCase());
    }),
  })).filter(group => group.modules.length);

  function close() {
    dialog.current?.close();
    onClose();
  }

  return (
    <dialog ref={dialog} aria-labelledby="production-overview-title"
      onCancel={event => { event.preventDefault(); close(); }}
      onKeyDown={event => {
        if (event.key !== 'Escape' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        event.stopPropagation();
        close();
      }}
      className="studio-overview m-auto rounded-2xl border border-line bg-surface text-ink shadow-2xl backdrop:bg-black/65">
      <header className="studio-masthead flex items-start justify-between gap-4 border-b border-line p-5 sm:p-7">
        <div className="min-w-0">
          <div className="studio-kicker">{t('nav.productionOverview')}</div>
          <h2 id="production-overview-title" className="mt-1 break-words text-2xl font-semibold tracking-tight sm:text-3xl">{project.title || t('overview.untitledProduction')}</h2>
          <p className="mt-2 flex items-center gap-2 text-sm text-ink-muted"><Layers size={15} /> {t('nav.setupsCount', { count: project.setups.length })}</p>
        </div>
        <button onClick={close} aria-label={t('nav.closeProductionOverview')} className="studio-icon-button"><X size={18} /></button>
      </header>
      <div className="border-b border-line px-5 py-3">
        <label className="flex items-center gap-2 rounded-lg border border-line-strong bg-field px-3 focus-within:outline-2 focus-within:outline-accent">
          <Search size={16} aria-hidden="true" />
          <input type="search" value={query} onChange={e => setQuery(e.target.value)}
            onKeyDown={event => {
              if (event.key !== 'Enter' || event.nativeEvent.isComposing || !query.trim()) return;
              event.preventDefault();
              dialog.current?.querySelector<HTMLButtonElement>('.studio-card')?.click();
            }}
            aria-label={t('nav.findWorkspace')} placeholder={t('nav.findWorkspacePlaceholder')}
            className="min-w-0 flex-1 bg-transparent py-2.5 text-sm outline-none" />
        </label>
      </div>
      <div key={query} className="min-h-0 overflow-auto p-5 sm:p-7">
        <p className="mb-4 text-sm text-ink-muted">{t('nav.currentSetup')} <strong className="text-ink">{activeSetup.name}</strong></p>
        {groups.map(group => (
          <section key={group.label} aria-label={groupLabel(t, group.label)} className="mb-5 last:mb-0">
            <h3 className="studio-kicker mb-2">{groupLabel(t, group.label)}</h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {group.modules.map(({ id, label }) => {
                const Icon = workspaceIcons[id];
                return <button key={id} onClick={() => { dialog.current?.close(); onChoose(id); }}
                  className="studio-card group flex items-start gap-3 rounded-xl border border-line p-3 text-left">
                  <span className="studio-icon-tile"><Icon className="shrink-0 size-[18px]" /></span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-sm">{id === 'inspector' ? t('workspace.floorPlanInspector') : moduleLabel(t, id, label)}</strong>
                    <span className="mt-1 block text-xs leading-relaxed text-ink-muted">{lang === 'zh' ? t(`guide.${id}.purpose` as never) : moduleGuideFor(id)?.purpose}</span>
                  </span>
                  <ArrowUpRight size={15} className="shrink-0 text-ink-muted group-hover:text-accent-ink" />
                </button>;
              })}
            </div>
          </section>
        ))}
        {!groups.length && <p role="status" className="py-6 text-center text-sm text-ink-muted">{t('nav.noMatchingWorkspaces')}</p>}
      </div>
    </dialog>
  );
}
