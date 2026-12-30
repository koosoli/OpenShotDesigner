import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import { ChevronDown, GripVertical, LayoutGrid, Pin, PinOff } from 'lucide-react';
import { workspaceIcons, tabShortcuts as shortcuts, RAIL_QUERY } from './workspaceDestinations';
import { useMediaQuery } from '../../utils/useMediaQuery';
import { useLanguage } from '../../i18n/LanguageContext';
import { cnDepartmentLabel, groupLabel, moduleShortLabel } from '../../i18n/workspaceLabels';
import { requestScheduleView } from '../../utils/uiPrefs';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { MODULE_PICKER_GROUPS, cnDepartmentEntries } from '../../domain/workspace';
import type { PickableModule } from '../../domain/workspace/moduleLabels';
import { useWorkspacePins } from './useWorkspacePins';
import { useDismiss } from '../common/useDismiss';
import { usePermissions } from '../../context/PermissionsContext';
import { EditionSelect } from '../common/EditionSelect';
import { useCnDepartmentOrder } from './useCnDepartmentOrder';

export function WorkspaceNavigation({ shotCount, gearCount }: { shotCount: number; gearCount: number }) {
  const { t, edition } = useLanguage();
  const { activeRightTab, setActiveRightTab, activeCnEntry, openCnEntry } = useWorkspaceUI();
  const { departments: cnDepartments, reorder: reorderCnDepartment } = useCnDepartmentOrder();
  const [dragDept, setDragDept] = useState<string | null>(null);
  const [dropDept, setDropDept] = useState<string | null>(null);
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
  ].filter(module => perm.access(module.id === 'inspector' ? 'floorplan' : module.id) !== 'hidden');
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
  const rail = useMediaQuery(RAIL_QUERY);

  // 中国版宽屏：右侧这排只留检查器 (Jamie, 2026-12-30). 工作区下拉
  // 与总览/镜头表/分镜快捷入口和左侧部门栏、部门页签重复，删掉；
  // 窄屏没有左侧栏，工作区菜单是切部门的唯一入口，保留整排。
  // 原版不变。
  if (edition === 'cn' && rail) {
    const InspectorIcon = workspaceIcons.inspector;
    const inspectorVisible = perm.access('floorplan') !== 'hidden';
    return (
      <nav aria-label={t('nav.workspaceModules')} className="flex min-w-0 items-center gap-1 border-b border-line bg-surface px-2 py-1">
        {inspectorVisible && (
          <button type="button" id="tab-inspector" aria-label={t('workspace.inspector')}
            aria-current={activeRightTab === 'inspector' ? 'page' : undefined}
            onClick={() => setActiveRightTab('inspector')}
            className="flex min-h-10 shrink-0 items-center gap-1.5 rounded-md px-2 text-xs font-semibold text-ink-muted hover:bg-surface-hover aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent-ink">
            <InspectorIcon className="shrink-0 size-[15px]" /> {t('workspace.inspector')}
            {selectedElementIds.length > 0 && <span className="size-1.5 rounded-full bg-accent" />}
          </button>
        )}
      </nav>
    );
  }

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
              <EditionSelect className="mb-1" />
              {edition === 'cn' && (
                <section aria-label={t('cn.departments')}>
                  {cnDepartments.map(dept => {
                    const entries = cnDepartmentEntries(dept)
                      .filter(({ entry }) => perm.access(entry.module === 'inspector' ? 'floorplan' : entry.module) !== 'hidden');
                    if (!entries.length) return null;
                    const first = entries[0];
                    const holdsCurrent = activeCnEntry !== null && activeCnEntry.startsWith(`${dept.id}:`);
                    return (
                      <div key={dept.id} data-cn-dept={dept.id} draggable
                        onDragStart={(event) => {
                          setDragDept(dept.id);
                          event.dataTransfer.setData('text/plain', dept.id);
                          event.dataTransfer.effectAllowed = 'move';
                        }}
                        onDragEnd={() => { setDragDept(null); setDropDept(null); }}
                        onDragOver={(event) => {
                          if (!dragDept || dragDept === dept.id) return;
                          event.preventDefault();
                          event.dataTransfer.dropEffect = 'move';
                          setDropDept(dept.id);
                        }}
                        onDragLeave={() => { if (dropDept === dept.id) setDropDept(null); }}
                        onDrop={(event) => {
                          event.preventDefault();
                          const from = event.dataTransfer.getData('text/plain') || dragDept;
                          if (from) reorderCnDepartment(from, dept.id);
                          setDragDept(null); setDropDept(null);
                        }}
                        className={`rounded ${dragDept === dept.id ? 'opacity-40' : ''} ${dropDept === dept.id && dragDept !== dept.id ? 'shadow-[inset_0_2px_0_var(--osd-accent)]' : ''}`}>
                        <button type="button" data-current={holdsCurrent || undefined}
                          aria-label={cnDepartmentLabel(t, dept.id)}
                          title={t('cn.deptDragHint', { name: cnDepartmentLabel(t, dept.id) })}
                          className="flex min-h-10 w-full items-center gap-2 rounded px-2 text-left text-sm text-ink hover:bg-surface-hover data-[current]:bg-accent-soft data-[current]:font-semibold"
                          onClick={() => {
                            if (first.entry.scheduleView) requestScheduleView(first.entry.scheduleView);
                            openCnEntry(first.key, first.entry.module as RightTab);
                            setOpen(false); trigger.current?.focus();
                          }}>
                          <GripVertical className="size-3.5 shrink-0 cursor-grab text-ink-muted" aria-hidden="true" />
                          {cnDepartmentLabel(t, dept.id)}
                        </button>
                      </div>
                    );
                  })}
                </section>
              )}
              {edition === 'intl' && groups.map(group => {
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
