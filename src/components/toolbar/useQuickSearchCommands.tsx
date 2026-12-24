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
  const templates = useAssemblyLibrary();
  const insertTemplate = useInsertAssembly();
  const openModule = useCallback((tab: RightTab) => {
    setActiveRightTab(tab);
    setRightPanelOpen(true);
  }, [setActiveRightTab, setRightPanelOpen]);

  return useMemo((): QuickSearchCommand[] => {
    const commands: QuickSearchCommand[] = [
      { kind: 'command', key: 'command-shortcuts', label: 'Keyboard shortcuts', detail: 'Command · ?', keywords: 'keyboard shortcuts keys hotkeys help cheat sheet', icon: <Command className="w-4 h-4" />, run: toggleShortcutSheet },
      { kind: 'command', key: 'command-projects', label: 'Open projects', detail: 'Command', keywords: 'project library dashboard open switch', icon: <Command className="w-4 h-4" />, run: openDashboard },
      { kind: 'command', key: 'command-export', label: 'Open print & export studio', detail: 'Command', keywords: 'print export pdf report download', icon: <FileOutput className="w-4 h-4" />, run: () => openExportModal() },
      { kind: 'command', key: 'command-mvr', label: 'Export current setup as MVR', detail: 'Command · Technical', keywords: 'export current setup mvr gdtf dmx lighting console previs truss', icon: <Zap className="w-4 h-4" />, run: async () => {
        const result = await exportProjectMvr(project, { setupIds: [activeSetup.id] });
        downloadBlob(result.blob, `${safeFileName(`${project.title}-${activeSetup.name}`, 'production').toLowerCase()}.mvr`);
        if (result.warnings.length) await notice({ title: 'MVR exported with warnings', message: `MVR exported with ${result.warnings.length} warning(s):\n\n${result.warnings.join('\n')}` });
      } },
      { kind: 'command', key: 'command-mvr-all', label: 'Export all setups as MVR layers', detail: 'Command · Technical · Advanced', keywords: 'export all setups layers mvr gdtf dmx lighting console previs truss', icon: <Zap className="w-4 h-4" />, run: async () => {
        const result = await exportProjectMvr(project);
        downloadBlob(result.blob, `${safeFileName(project.title, 'production').toLowerCase()}-all-setups.mvr`);
        if (result.warnings.length) await notice({ title: 'MVR exported with warnings', message: `MVR exported with ${result.warnings.length} warning(s):\n\n${result.warnings.join('\n')}` });
      } },
      { kind: 'command', key: 'command-import-mvr', label: 'Import MVR scene', detail: 'Command · Technical', keywords: 'import open mvr gdtf dmx lighting console previs truss', icon: <FileInput className="w-4 h-4" />, run: () => {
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
            void notice({ title: 'MVR imported', message: `Imported ${result.fixtureCount} fixtures, ${result.trussCount} trusses and ${result.importedResourceCount} embedded resources.${result.warnings.length ? `\n\nWarnings:\n${result.warnings.join('\n')}` : ''}` });
          }).catch((error: unknown) => {
            void notice({ title: 'MVR import failed', message: error instanceof Error ? error.message : 'The MVR file could not be imported.' });
          });
        };
        picker.click();
      } },
      { kind: 'command', key: 'command-camera', label: 'Add camera', detail: 'Command · Floor plan', keywords: 'add create camera floor plan', icon: cameraIcon, run: () => quickAddElement({ type: 'camera', rigType: 'Tripod' }) },

    ];
    const pages: QuickSearchCommand[] = [
      { id: 'inspector' as const, label: 'Floor plan' },
      ...PICKABLE_MODULES,
    ].map(({ id, label }) => {
      const Icon = workspaceIcons[id];
      return {
        kind: 'command', key: `page-${id}`, label: `Open ${label}`, detail: 'Workspace page',
        keywords: `${id} ${aliases[id] ?? ''} page workspace`,
        icon: <Icon className="w-4 h-4" />, run: () => openModule(id),
      };
    });
    pages.push(...scheduleDestinations.map(({ view, label, icon: Icon }): QuickSearchCommand => ({
      kind: 'command', key: `page-schedule-${view}`, label: `Open ${label}`, detail: 'Workspace page',
      keywords: `schedule ${view} ${label} page workspace`, icon: <Icon className="w-4 h-4" />,
      run: () => { requestScheduleView(view); openModule('schedule'); },
    })));
    const entities: QuickSearchCommand[] = [];
    allShots.forEach((shot) => entities.push({
      kind: 'command', key: `shot-${shot.id}`, label: `${shot.shotNumber} — ${shot.name || 'Untitled shot'}`, detail: 'Shot', keywords: `shot ${shot.shotNumber} ${shot.name ?? ''}`, icon: cameraIcon,
      run: () => { selectShot(shot.id); openModule('shots'); },
    }));
    (project.setups ?? []).forEach((setup) => entities.push({
      kind: 'command', key: `setup-${setup.id}`, label: `${setup.sceneNumber || '—'} — ${setup.name}`, detail: 'Scene / setup', keywords: `scene setup ${setup.sceneNumber} ${setup.name} ${setup.location}`, icon: <Clapperboard className="w-4 h-4" />,
      run: () => setActiveSetupId(setup.id),
    }));
    (project.people ?? []).forEach((person) => entities.push({
      kind: 'command', key: `person-${person.id}`, label: person.displayName, detail: person.kind === 'crew' ? `Crew · ${person.role || person.department || ''}` : `Cast · ${person.role || ''}`, keywords: `${person.displayName} ${person.role ?? ''} ${person.department ?? ''} ${person.kind}`, icon: <Users className="w-4 h-4" />,
      run: () => openModule('contacts'),
    }));
    (project.locations ?? []).forEach((location) => entities.push({
      kind: 'command', key: `location-${location.id}`, label: location.name, detail: 'Location', keywords: `location ${location.name} ${location.address ?? ''}`, icon: <MapPinned className="w-4 h-4" />,
      run: () => openModule('locations'),
    }));
    (project.productionDays ?? []).forEach((day) => entities.push({
      kind: 'command', key: `day-${day.id}`, label: day.name, detail: `Shooting day${day.date ? ` · ${day.date}` : ''}`, keywords: `shooting day schedule ${day.name} ${day.date ?? ''}`, icon: <CalendarDays className="w-4 h-4" />,
      run: () => openModule('schedule'),
    }));
    (project.tasks ?? []).forEach((task) => entities.push({
      kind: 'command', key: `task-${task.id}`, label: task.title, detail: 'Task', keywords: `task ${task.title} ${task.description ?? ''}`, icon: <ListChecks className="w-4 h-4" />,
      run: () => openModule('tasks'),
    }));
    const assemblies = templates.map((template): QuickSearchCommand => ({
      kind: 'command', key: template.id, label: `Insert ${template.name}`, detail: 'Floor plan template',
      keywords: `template vorlage assembly ${template.keywords ?? ''}`, icon: <LayoutTemplate className="size-4" />,
      run: () => insertTemplate(template), action: 'place',
    }));
    return [...assemblies, ...pages, ...commands, ...entities];
  }, [cameraIcon, activeSetup, allShots, commitProject, notice, openDashboard, openExportModal, openModule, project, quickAddElement, selectShot, setActiveSetupId, templates, insertTemplate]);

}
