import React, { Suspense, useEffect, useState } from 'react';
import { ShortcutSheet } from './components/common/ShortcutSheet';
import { WorkspaceNavigation } from './components/workspace/WorkspaceNavigation';
import { ProductionNavigator } from './components/workspace/ProductionNavigator';
import { FloorPlanProvider, useFloorPlan } from './context/FloorPlanContext';
import { useScriptSetupSync } from './context/useScriptSetupSync';
import { TopNavbar } from './components/toolbar/TopNavbar';
import { LeftToolbar } from './components/toolbar/LeftToolbar';
import { PlanCanvasWorkspace } from './components/canvas/PlanCanvasWorkspace';
import { TimelineBar } from './components/timeline/TimelineBar';
import { ShotListPanel } from './components/shotlist/ShotListPanel';
import { InspectorPanel } from './components/inspector/InspectorPanel';
import { ensureBundledFixtureSnapshot } from './domain/fixtures';

/**
 * Code-split surfaces (plan §5.3 first-load budget).
 *
 * None of these is on the first-paint path: the export studio and the
 * viewfinder are modals, and every panel here — production, technical, and the
 * heavy script/storyboard surfaces — is behind a tab the user has to choose.
 * Loading them eagerly put the print stack (a dozen report views), the camera
 * stack, the screenplay parser and eleven panels into the entry chunk that
 * everyone downloads before they can see their floor plan.
 *
 * Each is rendered inside <Suspense> with a quiet fallback, and the modals are
 * additionally gated on their open flag so the chunk is not even requested
 * until the user opens them.
 */
// Always mounted but not needed for the first paint: their chunks load in
// parallel with the app instead of inside the entry bundle.
const QuickAssetSearch = lazyWithRetry(() =>
  import('./components/toolbar/QuickAssetSearch').then((m) => ({ default: m.QuickAssetSearch })),
);
const ProjectDashboard = lazyWithRetry(() =>
  import('./components/dashboard/ProjectDashboard').then((m) => ({ default: m.ProjectDashboard })),
);
const ViewfinderModal = lazyWithRetry(() =>
  import('./components/viewfinder/ViewfinderModal').then((m) => ({ default: m.ViewfinderModal })),
);
const PrintableShotPlan = lazyWithRetry(() =>
  import('./components/export/PrintableShotPlan').then((m) => ({ default: m.PrintableShotPlan })),
);
const ProductionWriter = lazyWithRetry(() =>
  import('./components/workspace/ProductionWriting').then((m) => ({ default: m.ProductionWriter })),
);
const EquipmentPanel = lazyWithRetry(() =>
  import('./components/equipment/EquipmentPanel').then((m) => ({ default: m.EquipmentPanel })),
);
const SchedulePanel = lazyWithRetry(() =>
  import('./components/schedule/SchedulePanel').then((m) => ({ default: m.SchedulePanel })),
);
const MoodBoardPanel = lazyWithRetry(() =>
  import('./components/moodboard/MoodBoardPanel').then((m) => ({ default: m.MoodBoardPanel })),
);
const LocationsPanel = lazyWithRetry(() =>
  import('./components/locations/LocationsPanel').then((m) => ({ default: m.LocationsPanel })),
);
const PowerPanel = lazyWithRetry(() =>
  import('./components/power/PowerPanel').then((m) => ({ default: m.PowerPanel })),
);
const ConnectionsPanel = lazyWithRetry(() =>
  import('./components/connections/ConnectionsPanel').then((m) => ({ default: m.ConnectionsPanel })),
);
const LogisticsPanel = lazyWithRetry(() =>
  import('./components/logistics/LogisticsPanel').then((m) => ({ default: m.LogisticsPanel })),
);
const RunOfShowPanel = lazyWithRetry(() =>
  import('./components/runofshow/RunOfShowPanel').then((m) => ({ default: m.RunOfShowPanel })),
);
const ContinuityPanel = lazyWithRetry(() =>
  import('./components/continuity/ContinuityPanel').then((m) => ({ default: m.ContinuityPanel })),
);
const RiggingPanel = lazyWithRetry(() =>
  import('./components/rigging/RiggingPanel').then((m) => ({ default: m.RiggingPanel })),
);
const ContactsPanel = lazyWithRetry(() =>
  import('./components/contacts/ContactsPanel').then((m) => ({ default: m.ContactsPanel })),
);
const BudgetPanel = lazyWithRetry(() =>
  import('./components/budget/BudgetPanel').then((module) => ({ default: module.BudgetPanel })),
);
const TaskBoardPanel = lazyWithRetry(() =>
  import('./components/tasks/TaskBoardPanel').then((m) => ({ default: m.TaskBoardPanel })),
);
const OverviewPanel = lazyWithRetry(() =>
  import('./components/overview/OverviewPanel').then((m) => ({ default: m.OverviewPanel })),
);
const BiblePanel = lazyWithRetry(() =>
  import('./components/bible/BiblePanel').then((m) => ({ default: m.BiblePanel })),
);
const InterviewsPanel = lazyWithRetry(() =>
  import('./components/interviews/InterviewsPanel').then((m) => ({ default: m.InterviewsPanel })),
);
const DeliveryPanel = lazyWithRetry(() =>
  import('./components/delivery/DeliveryPanel').then((m) => ({ default: m.DeliveryPanel })),
);
const StoryPanel = lazyWithRetry(() =>
  import('./components/story/StoryPanel').then((m) => ({ default: m.StoryPanel })),
);
const StoryboardPanel = lazyWithRetry(() =>
  import('./components/storyboard/StoryboardPanel').then((m) => ({ default: m.StoryboardPanel })),
);
const ScriptPanel = lazyWithRetry(() =>
  import('./components/script/ScriptPanel').then((m) => ({ default: m.ScriptPanel })),
);

/** Quiet placeholder while a panel chunk arrives; never a layout jump. */
const PanelFallback: React.FC = () => {
  const { t } = useLanguage();
  return <div className="h-full flex items-center justify-center text-xs opacity-50">{t('common.loading')}</div>;
};
import { ProductionReadiness } from './components/dashboard/ProductionReadiness';
import { ReviewNotes } from './components/dashboard/ReviewNotes';
import { useBreakpoint, useMediaQuery } from './utils/useMediaQuery';
import { readBesidePlanWorkspaces, writeBesidePlanWorkspaces } from './utils/uiPrefs';
import { RAIL_QUERY } from './components/workspace/workspaceDestinations';
import { WorkspacePageBar } from './components/workspace/WorkspacePageBar';
import { CnDepartmentTabs } from './components/workspace/CnDepartmentTabs';
import { useWorkspaceLayout } from './components/workspace/useWorkspaceLayout';
import { offersLayoutChoice } from './domain/workspace';
import { AlertTriangle, Film, ChevronLeft, ChevronUp, X } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LanguageProvider, useLanguage } from './i18n/LanguageContext';
import { deriveSceneEquipment } from './utils/equipmentList';
import { useWorkspaceUI, WorkspaceUIProvider } from './context/WorkspaceUIContext';
import { lazyWithRetry, prefetchLazyChunks } from './utils/lazyChunks';
import { saveNativeProjectFile } from './utils/nativeProjectFile';
import { DialogProvider, useDialogs } from './components/dialog/DialogProvider';
import { PermissionsProvider, usePermissions } from './context/PermissionsContext';
import { IdentityGate } from './components/permissions/PersonPermissions';
import { PanelIntro } from './components/common/PanelIntro';

// Lists and forms read better in a column; boards, tables and the script use the whole page.
const readingWorkspaces: ReadonlySet<string> = new Set(['locations', 'contacts', 'power', 'rigging', 'logistics', 'run_of_show', 'continuity']);

const MainLayout: React.FC = () => {
  const { project, activeSetup, storageWarning, dismissStorageWarning, keepThisTabsVersion, isViewfinderOpen } = useFloorPlan();
  useScriptSetupSync();
  const { activeRightTab, theme, isExportModalOpen, isRightPanelOpen, setRightPanelOpen, isDashboardOpen } = useWorkspaceUI();
  const { notice } = useDialogs();
  const perm = usePermissions();
  const { setActiveRightTab } = useWorkspaceUI();
  const { t, edition } = useLanguage();


  // Pull the bundled fixture snapshot in after first paint. It is a dynamic
  // import so it stays out of the entry chunk; starting it here means it has
  // normally arrived long before anyone opens the fixture picker, while the
  // app is already interactive.
  useEffect(() => {
    void ensureBundledFixtureSnapshot();
    // Warm the split panel chunks on the same principle, once the browser is
    // idle. Splitting keeps them out of the first paint; prefetching means
    // opening a tab does not then sit and wait for its download.
    prefetchLazyChunks();
  }, []);
  useEffect(() => {
    const saveShortcut = (event: KeyboardEvent) => {
      if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 's') return;
      event.preventDefault();
      void saveNativeProjectFile(project).catch((error) => {
        if ((error as Error)?.name !== 'AbortError') {
          void notice({ title: t('app.projectSaveFailed'), message: t('app.projectSaveFailedDetail', { message: error instanceof Error ? error.message : t('common.unknownError') }) });
        }
      });
    };
    window.addEventListener('keydown', saveShortcut);
    return () => window.removeEventListener('keydown', saveShortcut);
  }, [project, notice, t]);
  // The floor plan's own companion stays beside it; every other workspace is a
  // full page unless the person asked to keep it beside the plan.
  const [besidePlan, setBesidePlan] = useState(readBesidePlanWorkspaces);
  // In tabs layout everything opens beside the plan; a full page is then a choice for this session.
  // 中国版删页签、只保留整页 (Jamie, 2026-12-30): a stored tabs
  // preference is ignored there and only applies to the original edition.
  const workspaceLayout = useWorkspaceLayout();
  const tabsLayout = edition !== 'cn' && workspaceLayout === 'tabs';
  const [fullPageTabs, setFullPageTabs] = useState<string[]>([]);
  // Only shoot-prep workspaces (floor plan / storyboard / shot list) may sit
  // beside the plan; every other module is always a full page, whatever
  // layout preference was picked there (Jamie, 2026-12-29).
  const layoutChoice = edition !== 'cn' && offersLayoutChoice(activeRightTab);
  const isSidebarFullscreen = isRightPanelOpen && activeRightTab !== 'inspector'
    && (!layoutChoice || (tabsLayout ? fullPageTabs.includes(activeRightTab) : !besidePlan.includes(activeRightTab)));
  const toggleFocus = () => {
    if (tabsLayout) {
      setFullPageTabs((current) => current.includes(activeRightTab) ? current.filter((id) => id !== activeRightTab) : [...current, activeRightTab]);
      return;
    }
    const next = isSidebarFullscreen ? [...besidePlan, activeRightTab] : besidePlan.filter((id) => id !== activeRightTab);
    writeBesidePlanWorkspaces(next);
    setBesidePlan(next);
  };
  const railNavigation = useMediaQuery(RAIL_QUERY);
  const moduleAccess = (id: string) => perm.access(id === 'inspector' ? 'floorplan' : id);
  useEffect(() => {
    if (!perm.enabled || !perm.current) return;
    if (moduleAccess(activeRightTab) === 'hidden') setActiveRightTab('overview');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRightTab, perm.enabled, perm.current]);
  /**
   * Default width of the production sidebar, as a share of the viewport.
   *
   * Previously a fixed 860px, chosen so the widest panel (the gear manifest)
   * opened fully readable. The cost was paid by the canvas: on a 1600px screen
   * the sidebar took 54% and the floor plan — the thing the app is for — got
   * less room than the panel beside it, on first run, before the user has
   * touched anything.
   *
   * So the default now favours the plan and the panels stay one drag away.
   * Anyone who works mostly in the gear manifest widens it once and that
   * preference is kept; the reverse was not true before, because the restore
   * below overrode narrow saved widths.
   */
  const calculateDefaultSidebarWidth = (): number => {
    if (typeof window === 'undefined') return 620;
    const vw = window.innerWidth;
    // From 1180px the left navigator is on screen too, and what sits beside
    // the plan is mostly the Inspector: the plan gets the room back.
    if (vw >= 1920) return 480;
    if (vw >= 1600) return 420;
    if (vw >= 1180) return 368;
    return 400;
  };

  const [sidebarWidth, setSidebarWidth] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('openshotdesigner_sidebar_width');
      if (saved) {
        const parsed = Number(saved);
        // A saved width is the user's decision and is restored as-is. The
        // previous version snapped anything at or below 800px back up to 860,
        // so dragging the sidebar narrower survived until the next reload and
        // then silently undid itself — the setting looked broken rather than
        // opinionated.
        if (!isNaN(parsed) && parsed >= 320 && parsed <= 1400) return parsed;
      }
    } catch {}
    return calculateDefaultSidebarWidth();
  });

  const [isResizing, setIsResizing] = useState(false);
  const { isCompact: isMobile } = useBreakpoint();
  const [planFocus, setPlanFocus] = useState(false);
  useEffect(() => {
    setPlanFocus(false);
  }, [activeRightTab, isRightPanelOpen, isMobile, project.id, isSidebarFullscreen]);
  // Bottom-sheet height on phones: peek (tabs only), half, or nearly full screen.
  const [sheetSize, setSheetSize] = useState<'peek' | 'half' | 'full'>('half');
  const isLight = theme === 'light';
  const sheetHeight = sheetSize === 'peek' ? '6rem' : sheetSize === 'full' ? '88vh' : 'min(52vh, 520px)';
  const sceneEquipCount = React.useMemo(
    () => deriveSceneEquipment(activeSetup).reduce((sum, item) => sum + item.quantity, 0),
    [activeSetup]
  );

  // Sidebar drag to resize
  const handleResizePointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    setIsResizing(true);
    const startX = e.clientX;
    const startWidth = sidebarWidth;

    const handlePointerMove = (moveEvent: PointerEvent) => {
      const delta = startX - moveEvent.clientX;
      const maxAllowed = typeof window !== 'undefined' ? Math.min(window.innerWidth - 220, 1600) : 1400;
      const newWidth = Math.min(maxAllowed, Math.max(320, startWidth + delta));
      setSidebarWidth(newWidth);
      try {
        localStorage.setItem('openshotdesigner_sidebar_width', String(newWidth));
      } catch {}
    };

    const handlePointerUp = () => {
      setIsResizing(false);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
  };

  const toggleSidebarWidth = () => {
    setSidebarWidth((prev) => {
      const vw = typeof window !== 'undefined' ? window.innerWidth : 1920;
      let nextWidth: number;
      // Cycle: Optimal Full-Read (780px) -> Compact (520px) -> Wide (980px)
      if (prev < 650) {
        nextWidth = 780;
      } else if (prev < 880) {
        nextWidth = Math.min(vw - 260, 980);
      } else {
        nextWidth = 520;
      }
      try {
        localStorage.setItem('openshotdesigner_sidebar_width', String(nextWidth));
      } catch {}
      return nextWidth;
    });
  };

  // 中国版 desktop: the title bar and the department tabs are one fixed
  // header above the content row, so picking 场景平面图 (摄影组/美术组)
  // never moves the top menu — only the fullscreen button appears at its
  // right end (Jamie, 2026-12-30). Phones keep the sheet layout, and the
  // original edition keeps its page bar inside the sidebar.
  const cnFixedHeader = edition === 'cn' && !isMobile;
  const workspacePageBar = (
    <WorkspacePageBar
      fullPage={isSidebarFullscreen}
      onToggleFullPage={toggleFocus}
      onClose={() => setRightPanelOpen(false)}
      sheet={isMobile ? { shrink: () => setSheetSize((prev) => (prev === 'full' ? 'half' : 'peek')), enlarge: () => setSheetSize((prev) => (prev === 'peek' ? 'half' : 'full')) } : undefined}
      width={isMobile ? undefined : { value: sidebarWidth, cycle: toggleSidebarWidth }}
    />
  );

  return (
    <div id="app-root" className={`flex flex-col w-screen h-screen overflow-hidden font-sans select-none transition-colors ${
      'bg-surface-sunken text-ink'
    } ${isResizing ? 'cursor-col-resize' : ''}`}>
      {/*
        Keyboard escape hatch out of the chrome.
        The toolbars ahead of the plan are roughly forty tab stops, and a
        keyboard user opening the app currently walks all of them before
        reaching the thing they came for. Visually hidden until focused, which
        is the one moment it is useful.
      */}
      <a
        href={isSidebarFullscreen ? "#right-sidebar" : "#floor-plan-region"}
        className="sr-only focus:not-sr-only focus:absolute focus:z-[200] focus:top-2 focus:left-2 focus:px-3 focus:py-2 focus:rounded-lg focus:bg-sky-600 focus:text-white focus:text-xs focus:font-bold"
      >
        {isSidebarFullscreen ? t('app.skipWorkspace') : t('app.skipFloorPlan')}
      </a>

      {/*
        The document's h1. Everything behind it is one production, and without
        it the heading outline started at h2 inside whichever panel happened to
        be open — a screen-reader user had no way to tell which project they
        were in from the structure alone. Visually hidden because the title is
        already shown in the navbar; this is the same information for a
        different reader, not a second one.

        Suppressed while the dashboard is open. The dashboard is a full-screen
        overlay with its own h1 ("Your productions"), and on a first run both
        rendered at once — two top-level headings, which makes the outline
        ambiguous and leaves a screen-reader user unable to tell what the page
        currently IS. Whichever surface the user is actually looking at owns
        the h1; only one of them is ever on screen.
      */}
      {!isDashboardOpen && (
        <h1 className="sr-only">{project.title?.trim() || 'Untitled production'}</h1>
      )}

      {/* 1. Top Navbar */}
      <div className="contents" inert={isDashboardOpen}><TopNavbar /></div>

      {/* 2. Main Workspace */}
      <div className={railNavigation ? 'studio-frame studio-frame-rail' : 'studio-frame'}
        inert={isDashboardOpen}
        data-plan-focus={planFocus && !isMobile && !isSidebarFullscreen || undefined}>
        <ProductionNavigator />
      <div className="flex-1 min-h-0 min-w-0 flex flex-col overflow-hidden relative">
        {cnFixedHeader && isRightPanelOpen && (
          <div className="cn-fixed-header shrink-0">
            {workspacePageBar}
            <CnDepartmentTabs placement="header" />
          </div>
        )}
      <div className="flex-1 min-h-0 min-w-0 flex overflow-hidden relative"
        style={isMobile && isRightPanelOpen && !isSidebarFullscreen && sheetSize !== 'full'
          ? { '--plan-inset': sheetHeight } as React.CSSProperties : undefined}>
        {/* Left Vertical Tool Palette */}
        <div className={isSidebarFullscreen ? 'contents invisible' : 'contents'} inert={isSidebarFullscreen || moduleAccess('floorplan') !== 'edit'}><LeftToolbar /></div>

        {/* Center Canvas Area with Timeline at Bottom */}
        <main
          inert={isSidebarFullscreen}
          // On a phone the panel is a sheet over the plan: give the plan the
          // room above it, so fitting and the canvas controls stay in view.
          style={{ paddingBottom: 'var(--plan-inset, 0px)' }}
          id="floor-plan-region"
          aria-label={t('workspace.floorPlan')}
          tabIndex={-1}
          className={`flex-1 flex flex-col h-full overflow-hidden relative outline-none ${isSidebarFullscreen ? 'invisible' : ''}`}
        >
          {/* Workspace actions float inside the canvas column so they can never
              cover the production sidebar; a full page shows them in its bar. */}
          {!isSidebarFullscreen && <div className="studio-review-actions">
            <ProductionReadiness /><ReviewNotes />
          </div>}
          {!cnFixedHeader && <CnDepartmentTabs placement="plan" />}
          <PlanCanvasWorkspace focused={planFocus} onToggleFocus={() => setPlanFocus(value => !value)} />

          {/* Director's Blocking Playback Timeline */}
          <TimelineBar />
        </main>

        {/* Storage Warning Banner (large embedded storyboards exceed localStorage quota) */}
        {storageWarning && (
          <div
            className={`absolute top-3 left-1/2 -translate-x-1/2 z-[60] max-w-xl w-[92%] flex items-start gap-2.5 px-3.5 py-2.5 rounded-xl border shadow-2xl animate-in fade-in slide-in-from-top-1 ${
              isLight ? 'bg-amber-50 border-amber-300 text-amber-900' : 'bg-amber-950/95 border-amber-700 text-amber-200'
            }`}
          >
            <AlertTriangle className="w-4 h-4 mt-0.5 text-amber-500 flex-shrink-0" />
            <p className="text-[11px] leading-relaxed flex-1">{storageWarning}</p>
            {storageWarning.includes('another browser tab') && (
              <>
                <button
                  onClick={() => window.location.reload()}
                  title={t('app.reloadNewer')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-bold flex-shrink-0 ${
                    isLight ? 'bg-amber-600 text-white hover:bg-amber-500' : 'bg-amber-500 text-black hover:bg-amber-400'
                  }`}
                >
                  {t('conflict.reload')}
                </button>
                <button
                  onClick={keepThisTabsVersion}
                  title={t('app.keepThisTab')}
                  className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex-shrink-0 border ${
                    isLight ? 'border-amber-400 text-amber-900 hover:bg-amber-100' : 'border-amber-600 text-amber-200 hover:bg-amber-900/60'
                  }`}
                >
                  {t('app.keepThisTabButton')}
                </button>
              </>
            )}
            <button
              onClick={dismissStorageWarning}
              title={t('common.dismiss')}
              className={`p-1 rounded transition-colors flex-shrink-0 ${
                isLight ? 'text-amber-700 hover:bg-amber-200/60' : 'text-amber-300 hover:bg-amber-900/60'
              }`}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Right Sidebar: Synchronized Shot List & Contextual Inspector */}
        {isRightPanelOpen ? (
          <div
            role={isSidebarFullscreen ? 'main' : 'complementary'}
            tabIndex={-1}
            id="right-sidebar"
            aria-label={t('app.workspacePanels')}
            style={
              ({
                    '--sidebar-width': `${sidebarWidth}px`,
                    '--sheet-height': sheetHeight,
                    // Inline height wins over the h-full utility class on phones
                    ...(isMobile && !isSidebarFullscreen ? { height: sheetHeight } : null),
                  } as React.CSSProperties)
            }
            className={`${isSidebarFullscreen ? 'is-fullscreen absolute inset-0 z-20 w-full' : 'h-full relative z-20 flex-shrink-0'} flex flex-col border-l shadow-2xl transition-colors bg-surface border-line`}
          >
            {/* A full page stays below the top bar (z-30) so its menus open over the page. */}
            {/* Resizing left edge bar */}
            {(
              <div
                onPointerDown={handleResizePointerDown}
                onDoubleClick={toggleSidebarWidth}
                title={t('app.resizePanel')}
                hidden={isSidebarFullscreen}
                className={`workspace-resize-edge absolute -left-1.5 top-0 bottom-0 w-3 cursor-col-resize z-30 group flex items-center justify-center`}
              >
                <div className={`w-1 h-12 rounded-full transition-all ${
                  isResizing ? 'bg-sky-500 w-1.5' : 'bg-transparent group-hover:bg-sky-400/80'
                }`} />
              </div>
            )}

            {(!railNavigation || (tabsLayout && layoutChoice)) && <WorkspaceNavigation shotCount={activeSetup.shots.length} gearCount={sceneEquipCount} />}
            {!cnFixedHeader && workspacePageBar}
            {!cnFixedHeader && <CnDepartmentTabs />}

            {/* Tab Content. One Suspense boundary around the whole switch: only
                one panel is mounted at a time, and a per-panel boundary would
                just repeat the same fallback. */}
            {/* One insertion point covers all sixteen panels: only one is
                mounted at a time, and threading an intro through each panel
                would be sixteen edits that could each drift. */}
            <PanelIntro key={activeRightTab} moduleId={activeRightTab} isLight={isLight} />
            <div className="studio-page @container/workspace flex-1 overflow-hidden" data-workspace={activeRightTab}
              data-measure={readingWorkspaces.has(activeRightTab) ? 'reading' : 'wide'}>
{moduleAccess(activeRightTab) === 'read' && (
                <div data-perm-readonly className="border-b border-amber-300 bg-amber-50 px-3 py-1.5 text-[11px] text-amber-900">{t('perm.readOnlyBanner')}</div>
              )}
              <fieldset disabled={moduleAccess(activeRightTab) !== 'edit'} className="contents">
              <Suspense fallback={<PanelFallback />}>
              {activeRightTab === 'shots' ? (
                <ShotListPanel />
              ) : activeRightTab === 'overview' ? (
                <OverviewPanel />
              ) : activeRightTab === 'bible' ? (
                <BiblePanel />
              ) : activeRightTab === 'interviews' ? (
                <InterviewsPanel />
              ) : activeRightTab === 'delivery' ? (
                <DeliveryPanel />
              ) : activeRightTab === 'story' ? (
                <StoryPanel />
              ) : activeRightTab === 'storyboard' ? (
                <StoryboardPanel />
              ) : activeRightTab === 'script' ? (
                <ScriptPanel />
              ) : activeRightTab === 'documents' ? (
                <ProductionWriter key={project.id} />
              ) : activeRightTab === 'equipment' ? (
                <EquipmentPanel />
              ) : activeRightTab === 'schedule' ? (
                <SchedulePanel />
              ) : activeRightTab === 'moodboard' ? (
                <MoodBoardPanel />
              ) : activeRightTab === 'locations' ? (
                <LocationsPanel />
              ) : activeRightTab === 'connections' ? (
                <ConnectionsPanel />
              ) : activeRightTab === 'power' ? (
                <PowerPanel />
              ) : activeRightTab === 'logistics' ? (
                <LogisticsPanel />
              ) : activeRightTab === 'run_of_show' ? (
                <RunOfShowPanel />
              ) : activeRightTab === 'continuity' ? (
                <ContinuityPanel />
              ) : activeRightTab === 'rigging' ? (
                <RiggingPanel />
              ) : activeRightTab === 'contacts' ? (
                <ContactsPanel />
              ) : activeRightTab === 'tasks' ? (
                <TaskBoardPanel />
              ) : activeRightTab === 'budget' ? (
                <BudgetPanel />
              ) : (
                <InspectorPanel />
              )}
              </Suspense>
              </fieldset>
            </div>
          </div>
        ) : (
          /* Collapsed Reopen Button */
          <button
            onClick={() => {
              setRightPanelOpen(true);
              if (isMobile) setSheetSize('half');
            }}
            title={t('app.openWorkspacePanels')}
            data-reopen-panel
            className={
              isMobile
                ? `absolute bottom-3 left-1/2 -translate-x-1/2 z-30 px-4 py-2.5 rounded-full shadow-2xl border flex items-center gap-2 text-xs font-semibold ${
                    'bg-surface border-line-strong text-ink-soft'
                  }`
                : `absolute right-0 top-16 z-30 p-2 border-l border-t border-b rounded-l-xl shadow-xl flex items-center gap-1.5 transition-colors ${
                    isLight ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100' : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                  }`
            }
          >
            {isMobile ? <ChevronUp className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
            <Film className="w-3.5 h-3.5 text-sky-500" />
            {isMobile && <span>{t('workspace.workspaces')}</span>}
          </button>
        )}
      </div>
      </div>

      {/* 3. Modals — gated so their chunks load on first open, not on boot. */}
      </div>
      <ShortcutSheet />
      {isViewfinderOpen && (
        <Suspense fallback={null}>
          <ViewfinderModal />
        </Suspense>
      )}
      {isExportModalOpen && (
        <Suspense fallback={null}>
          <PrintableShotPlan />
        </Suspense>
      )}
      <Suspense fallback={null}>
        <QuickAssetSearch />
        <ProjectDashboard />
      </Suspense>
      {perm.needsSignIn && !isDashboardOpen && <IdentityGate />}
    </div>
  );
};



export default function App() {
  return (
    <ErrorBoundary>
      <LanguageProvider>
      {/* Outside FloorPlanProvider: selecting an element opens the inspector,
          so the project context drives workspace state and not the reverse. */}
      {/* Every launch lands on the project library first; picking a project
          there is what may then ask for name + password (IdentityGate). */}
      <WorkspaceUIProvider startOnDashboard initialTheme="dark">
        <FloorPlanProvider>
          <DialogProvider>
            <PermissionsProvider>
              <MainLayout />
            </PermissionsProvider>
          </DialogProvider>
        </FloorPlanProvider>
      </WorkspaceUIProvider>
      </LanguageProvider>
    </ErrorBoundary>
  );
}
