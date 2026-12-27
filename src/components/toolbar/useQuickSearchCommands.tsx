import { useCallback, useMemo, type ReactNode } from 'react';
import { CalendarDays, Clapperboard, Command, FileOutput, FileInput, LayoutTemplate, ListChecks, MapPinned, Users, Zap } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI, type RightTab } from '../../context/WorkspaceUIContext';
import { useDialogs } from '../dialog/DialogProvider';
import { toggleShortcutSheet } from '../common/ShortcutSheet';
import { exportProjectMvr, importProjectMvr } from '../../domain/technical/mvrExport';
import { downloadBlob, safeFileName } from '../../utils/download';
import { PICKABLE_MODULES } from '../../domain/workspace/moduleLabels';
import { scheduleDestinations, workspaceIcons } from '../workspace/workspaceDestinations';
import { requestScheduleView } from '../../utils/uiPrefs';
import { useAssemblyLibrary, useInsertAssembly } from '../canvas/useAssemblyLibrary';
import { useLanguage } from '../../i18n/LanguageContext';
import { moduleLabel, scheduleViewLabel } from '../../i18n/workspaceLabels';

export interface QuickSearchCommand {
  kind: 'command';
  key: string;
  label: string;
  detail: string;
  keywords: string;
  icon: ReactNode;
  run: () => void;
  action?: 'place';
}

const aliases: Partial<Record<RightTab, string>> = {
  inspector: 'floorplan blueprint set plan inspector scene settings',
  script: 'screenplay writing screenplay editor script',
  storyboard: 'story board frames',
  shots: 'shotlist shots coverage',
  moodboard: 'mood board references',
  equipment: 'equipment manifest gear dmx fixtures',
  contacts: 'people crew cast contacts',
  tasks: 'production tasks todo',
  continuity: 'continuity takes log',
  schedule: 'schedule shooting day stripboard',
};

export function useQuickSearchCommands(cameraIcon: ReactNode): QuickSearchCommand[] {
  const { project, activeSetup, allShots, quickAddElement, setActiveSetupId, selectShot, commitProject } = useFloorPlan();
  const { setActiveRightTab, setRightPanelOpen, openDashboard, openExportModal } = useWorkspaceUI();
  const { notice } = useDialogs();
  const { t } = useLanguage();
  const templates = useAssemblyLibrary();
  const insertTemplate = useInsertAssembly();
  const openModule = useCallback((tab: RightTab) => {
    setActiveRightTab(tab);
    setRightPanelOpen(true);
  }, [setActiveRightTab, setRightPanelOpen]);

  return useMemo((): QuickSearchCommand[] => {
    const commands: QuickSearchCommand[] = [
      { kind: 'command', key: 'command-shortcuts', label: t('search.cmd.shortcuts'), detail: `${t('search.detail.command')} · ?`, keywords: 'keyboard shortcuts keys hotkeys help cheat sheet', icon: <Command className="w-4 h-4" />, run: toggleShortcutSheet },
      { kind: 'command', key: 'command-projects', label: t('search.cmd.openProjects'), detail: t('search.detail.command'), keywords: 'project library dashboard open switch', icon: <Command className="w-4 h-4" />, run: openDashboard },
      { kind: 'command', key: 'command-export', label: t('search.cmd.openExport'), detail: t('search.detail.command'), keywords: 'print export pdf report download', icon: <FileOutput className="w-4 h-4" />, run: () => openExportModal() },
      { kind: 'command', key: 'command-mvr', label: t('search.cmd.exportMvr'), detail: t('search.detail.commandTech'), keywords: 'export current setup mvr gdtf dmx lighting console previs truss', icon: <Zap className="w-4 h-4" />, run: async () => {
        const result = await exportProjectMvr(project, { setupIds: [activeSetup.id] });
        downloadBlob(result.blob, `${safeFileName(`${project.title}-${activeSetup.name}`, 'production').toLowerCase()}.mvr`);
        if (result.warnings.length) await notice({ title: t('search.mvrWarnings'), message: `${t('search.mvrWarningsMessage', { count: result.warnings.length })}\n\n${result.warnings.join('\n')}` });
      } },
      { kind: 'command', key: 'command-mvr-all', label: t('search.cmd.exportMvrAll'), detail: t('search.detail.commandTechAdvanced'), keywords: 'export all setups layers mvr gdtf dmx lighting console previs truss', icon: <Zap className="w-4 h-4" />, run: async () => {
        const result = await exportProjectMvr(project);
        downloadBlob(result.blob, `${safeFileName(project.title, 'production').toLowerCase()}-all-setups.mvr`);
        if (result.warnings.length) await notice({ title: t('search.mvrWarnings'), message: `${t('search.mvrWarningsMessage', { count: result.warnings.length })}\n\n${result.warnings.join('\n')}` });
      } },
      { kind: 'command', key: 'command-import-mvr', label: t('search.cmd.importMvr'), detail: t('search.detail.commandTech'), keywords: 'import open mvr gdtf dmx lighting console previs truss', icon: <FileInput className="w-4 h-4" />, run: () => {
        const picker = document.createElement('input');
        picker.type = 'file';
        picker.accept = '.mvr,application/zip';
        picker.onchange = () => {
          const file = picker.files?.[0];
          if (!file) return;
          void importProjectMvr(file).then((result) => {
            commitProject((previous) => ({
              setups: [...previous.setups, ...result.setups],
              activeSetupId: result.setups[0]?.id ?? previous.activeSetupId,
              trussProfiles: [...(previous.trussProfiles ?? []), ...result.trussProfiles],
              trussElements: [...(previous.trussElements ?? []), ...result.trussElements],
            }), { label: `Import MVR (${file.name})`, domain: 'technical' });
            void notice({ title: t('search.mvrImported'), message: `${t('search.mvrImportedMessage', { fixtures: result.fixtureCount, trusses: result.trussCount, resources: result.importedResourceCount })}${result.warnings.length ? `\n\n${t('search.warnings')}\n${result.warnings.join('\n')}` : ''}` });
          }).catch((error: unknown) => {
            void notice({ title: t('search.mvrImportFailed'), message: error instanceof Error ? error.message : t('search.mvrImportFailedMessage') });
          });
        };
        picker.click();
      } },
      { kind: 'command', key: 'command-camera', label: t('search.cmd.addCamera'), detail: t('search.detail.commandFloorPlan'), keywords: 'add create camera floor plan', icon: cameraIcon, run: () => quickAddElement({ type: 'camera', rigType: 'Tripod' }) },

    ];
    const pages: QuickSearchCommand[] = [
      { id: 'inspector' as const, label: t('workspace.floorPlan') },
      ...PICKABLE_MODULES,
    ].map(({ id, label }) => {
      const Icon = workspaceIcons[id];
      return {
        kind: 'command', key: `page-${id}`, label: t('search.openNamed', { name: id === 'inspector' ? label : moduleLabel(t, id, label) }), detail: t('search.detail.workspacePage'),
        keywords: `${id} ${label} ${moduleLabel(t, id, label)} ${aliases[id] ?? ''} page workspace`,
        icon: <Icon className="w-4 h-4" />, run: () => openModule(id),
      };
    });
    pages.push(...scheduleDestinations.map(({ view, label, icon: Icon }): QuickSearchCommand => ({
      kind: 'command', key: `page-schedule-${view}`, label: t('search.openNamed', { name: scheduleViewLabel(t, view, label) }), detail: t('search.detail.workspacePage'),
      keywords: `schedule ${view} ${label} ${scheduleViewLabel(t, view, label)} page workspace`, icon: <Icon className="w-4 h-4" />,
      run: () => { requestScheduleView(view); openModule('schedule'); },
    })));
    const entities: QuickSearchCommand[] = [];
    allShots.forEach((shot) => entities.push({
      kind: 'command', key: `shot-${shot.id}`, label: `${shot.shotNumber} — ${shot.name || t('search.untitledShot')}`, detail: t('search.detail.shot'), keywords: `shot ${shot.shotNumber} ${shot.name ?? ''}`, icon: cameraIcon,
      run: () => { selectShot(shot.id); openModule('shots'); },
    }));
    (project.setups ?? []).forEach((setup) => entities.push({
      kind: 'command', key: `setup-${setup.id}`, label: `${setup.sceneNumber || '—'} — ${setup.name}`, detail: t('search.detail.sceneSetup'), keywords: `scene setup ${setup.sceneNumber} ${setup.name} ${setup.location}`, icon: <Clapperboard className="w-4 h-4" />,
      run: () => setActiveSetupId(setup.id),
    }));
    (project.people ?? []).forEach((person) => entities.push({
      kind: 'command', key: `person-${person.id}`, label: person.displayName, detail: person.kind === 'crew' ? t('search.detail.crew', { role: person.role || person.department || '' }) : t('search.detail.cast', { role: person.role || '' }), keywords: `${person.displayName} ${person.role ?? ''} ${person.department ?? ''} ${person.kind}`, icon: <Users className="w-4 h-4" />,
      run: () => openModule('contacts'),
    }));
    (project.locations ?? []).forEach((location) => entities.push({
      kind: 'command', key: `location-${location.id}`, label: location.name, detail: t('search.detail.location'), keywords: `location ${location.name} ${location.address ?? ''}`, icon: <MapPinned className="w-4 h-4" />,
      run: () => openModule('locations'),
    }));
    (project.productionDays ?? []).forEach((day) => entities.push({
      kind: 'command', key: `day-${day.id}`, label: day.name, detail: day.date ? t('search.detail.shootingDayDate', { date: day.date }) : t('search.detail.shootingDay'), keywords: `shooting day schedule ${day.name} ${day.date ?? ''}`, icon: <CalendarDays className="w-4 h-4" />,
      run: () => openModule('schedule'),
    }));
    (project.tasks ?? []).forEach((task) => entities.push({
      kind: 'command', key: `task-${task.id}`, label: task.title, detail: t('search.detail.task'), keywords: `task ${task.title} ${task.description ?? ''}`, icon: <ListChecks className="w-4 h-4" />,
      run: () => openModule('tasks'),
    }));
    const assemblies = templates.map((template): QuickSearchCommand => ({
      kind: 'command', key: template.id, label: t('search.insertNamed', { name: template.name }), detail: t('search.detail.template'),
      keywords: `template vorlage assembly ${template.keywords ?? ''}`, icon: <LayoutTemplate className="size-4" />,
      run: () => insertTemplate(template), action: 'place',
    }));
    return [...assemblies, ...pages, ...commands, ...entities];
  }, [cameraIcon, activeSetup, allShots, commitProject, notice, openDashboard, openExportModal, openModule, project, quickAddElement, selectShot, setActiveSetupId, templates, insertTemplate, t]);

}
