import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, LayoutGrid, Pin, PinOff } from 'lucide-react';
import { workspaceIcons, tabShortcuts as shortcuts } from './workspaceDestinations';
import { useLanguage } from '../../i18n/LanguageContext';
import { groupLabel, moduleShortLabel } from '../../i18n/workspaceLabels';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { MODULE_PICKER_GROUPS } from '../../domain/workspace';
import type { PickableModule } from '../../domain/workspace/moduleLabels';
import { useWorkspacePins } from './useWorkspacePins';
import { useDismiss } from '../common/useDismiss';
import { usePermissions } from '../../context/PermissionsContext';

export function WorkspaceNavigation({ shotCount, gearCount }: { shotCount: number; gearCount: number }) {
  const { t } = useLanguage();
  const { activeRightTab, setActiveRightTab } = useWorkspaceUI();
  const { selectedElementIds, project } = useFloorPlan();
  const perm = usePermissions();
  const [open, setOpen] = useState(false);
  const { pins, togglePin } = useWorkspacePins();
  const menu = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const activeTab = strip.current?.querySelector<HTMLElement>('[aria-current="page"]');
    if (activeTab && strip.current && strip.current.scrollWidth > strip.current.clientWidth) {
      activeTab.scrollIntoView?.({ inline: 'nearest', block: 'nearest' });
    }
  }, [activeRightTab, pins]);
  useDismiss(open, useCallback(() => setOpen(false), []), menu);

  const groups: ReadonlyArray<{ label: string; modules: readonly PickableModule[] }> = MODULE_PICKER_GROUPS;
  const destinations = [
    { id: 'inspector' as const, label: t('workspace.inspector') },
    ...groups.flatMap(group => group.modules),
    ...(perm.canSeePermissionsPage ? [{ id: 'permissions' as const, label: t('workspace.permissions') }] : []),
  ].filter(module => module.id === 'permissions' || perm.access(module.id === 'inspector' ? 'floorplan' : module.id) !== 'hidden');
  const visibleShortcuts = [...shortcuts, ...pins.filter(pin => !shortcuts.some(id => id === pin))]
    .flatMap(id => destinations.filter(module => module.id === id));
  const hasMenu = destinations.some(module => !shortcuts.includes(module.id));
  const active = destinations.find(module => module.id === activeRightTab);
  const menuLabel = active && !visibleShortcuts.some(module => module.id === active.id)
    ? moduleShortLabel(t, active.id, active.label)
    : t('workspace.workspaces');
  const counts: Partial<Record<RightTab, number>> = {
    shots: shotCount, equipment: gearCount, contacts: project.people?.length || undefined,
    tasks: project.tasks?.length || undefined,
  };

  return (
    <nav aria-label={t('nav.workspaceModules')} className="flex min-w-0 items-center gap-1 border-b border-line bg-surface px-2 py-1">
      {hasMenu && (
        <div ref={menu} className="relative shrink-0" onKeyDown={event => {
          if (event.key === 'Escape' && open) trigger.current?.focus();
        }}>
          <button ref={trigger} type="button" aria-label={t('nav.productionModules', { name: menuLabel })}
            aria-expanded={open} aria-controls={open ? 'workspace-destinations' : undefined}
            onClick={() => setOpen(!open)}
            className="flex min-h-10 items-center gap-1 rounded-md bg-surface-muted px-2 text-xs font-semibold text-ink">
            <LayoutGrid size={15} /> {menuLabel} <ChevronDown size={13} />
          </button>
          {open && (
            <div id="workspace-destinations" className="absolute left-0 top-full z-50 mt-1 max-h-[65dvh] w-64 overflow-y-auto rounded-lg border border-line bg-surface p-2 shadow-xl max-sm:fixed max-sm:inset-x-2 max-sm:bottom-2 max-sm:top-auto max-sm:w-auto">
              {groups.map(group => {
                const modules = group.modules.filter(module => !shortcuts.includes(module.id));
                if (!modules.length) return null;
                return <section key={group.label} aria-label={groupLabel(t, group.label)}>
                  <h2 className="px-2 pb-1 pt-2 text-xs font-semibold text-ink-muted">{groupLabel(t, group.label)}</h2>
                  {modules.map(({ id, label }) => {
                    const Icon = workspaceIcons[id];
                    const pinned = pins.includes(id);
                    const name = moduleShortLabel(t, id, label);
                    return <div key={id} className="flex gap-1">
                      <button type="button" aria-current={id === activeRightTab ? 'page' : undefined}
                        className="flex min-h-10 flex-1 items-center gap-2 rounded px-2 text-left text-sm text-ink hover:bg-surface-hover aria-[current=page]:bg-accent-soft"
                        onClick={() => { setActiveRightTab(id); setOpen(false); trigger.current?.focus(); }}>
                        <Icon className="shrink-0 size-[16px]" /> {name}
                      </button>
                      <button type="button" aria-label={pinned ? t('common.unpinFrom', { name }) : t('common.pinTo', { name })}
                        aria-pressed={pinned} onClick={() => togglePin(id)}
                        className="grid w-10 place-items-center rounded text-ink-muted hover:bg-surface-hover">
                        {pinned ? <PinOff size={14} /> : <Pin size={14} />}
                      </button>
                    </div>;
                  })}
                </section>;
              })}
            </div>
          )}
        </div>
      )}
      <div ref={strip} className="workspace-shortcuts flex min-w-0 gap-1 overflow-x-auto">
        {visibleShortcuts.map(({ id, label }) => {
          const Icon = workspaceIcons[id];
          const name = moduleShortLabel(t, id, label);
          return <button key={id} type="button" id={`tab-${id}`} aria-label={name}
            aria-current={id === activeRightTab ? 'page' : undefined} onClick={() => setActiveRightTab(id)}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-ink-muted hover:bg-surface-hover aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-ink">
            <Icon className="shrink-0 size-[15px]" /> {name}
            {counts[id] !== undefined && <span className="text-[10px] tabular-nums">{counts[id]}</span>}
            {id === 'inspector' && selectedElementIds.length > 0 && <span className="size-1.5 rounded-full bg-accent" />}
          </button>;
        })}
      </div>
    </nav>
  );
}
