/**
 * Which panel is open, which theme is on — the state of the workspace itself.
 *
 * This is the boundary rule 38 asks for, and it was the one `FloorPlanContext`
 * did not draw. Everything here describes **this browser tab right now**:
 * nothing in it belongs to a production, nothing in it should ever be sent to
 * another person, and nothing in it survives being handed a different project.
 *
 * Keeping it separate matters for a reason beyond tidiness. When two people
 * open the same production, the project state is what has to converge and this
 * state is what must NOT — a collaborator scrolling to the budget tab cannot
 * be allowed to move anybody else's. Mixed into one object those two kinds of
 * state are told apart only by remembering which is which, and the moment a
 * sync layer exists that memory becomes a bug.
 *
 * It provides a smaller benefit today: switching a tab or the theme no longer
 * changes the identity of the project context's value, so the canvas does not
 * re-render because someone opened the contacts panel.
 *
 * ## Why this provider is the OUTER one
 *
 * `FloorPlanProvider` consumes this context rather than the reverse, because
 * selecting an element on the canvas opens the inspector — project state
 * driving workspace state, which only works in that nesting order. The
 * dependency points one way and it is the way round that has no cycle: nothing
 * here reads a project.
 *
 * ## What deliberately stayed behind
 *
 * Three candidates turned out to be project state wearing a UI costume, and
 * each stayed in `FloorPlanContext` rather than being split across both:
 *
 *  - **The viewfinder.** `openViewfinder()` picks a camera out of
 *    `activeSetup.elements` when it is not given one. The open/closed flag
 *    could move; the action could not, and separating them would be worse
 *    than leaving both.
 *  - **`workspaceProfile` / `isModuleVisible`.** Keyed by project id and
 *    reloaded when the project changes, so moving them would mean handing
 *    this context a project — re-creating the coupling the split removes.
 *  - **`displaySettings`.** Reads as a preference, but is consumed almost
 *    entirely by canvas rendering.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import { detectEdition } from '../i18n/dictionary';

/** The panel showing in the right-hand dock. */
export type RightTab =
  | 'story'
  | 'overview'
  | 'bible'
  | 'interviews'
  | 'delivery'
  | 'shots'
  | 'storyboard'
  | 'script'
  | 'documents'
  | 'equipment'
  | 'connections'
  | 'schedule'
  | 'moodboard'
  | 'locations'
  | 'power'
  | 'logistics'
  | 'run_of_show'
  | 'continuity'
  | 'rigging'
  | 'contacts'
  | 'tasks'
  | 'budget'
  | 'inspector';

/** Which sheet the export & print studio opens on. */
export type ExportSection = import('../domain/printing/productionFolder').BuiltInPrintSection | 'combined';

/** A ready-made folder the studio can open on without touching the saved one. */
export type ExportPreset = 'client-plan';

export type Theme = 'dark' | 'neutral-dark' | 'light';

const nextTheme: Record<Theme, Theme> = {
  light: 'dark',
  dark: 'neutral-dark',
  'neutral-dark': 'light',
};

export interface RecordFocus { kind: 'character' | 'person'; id: string }

export interface WorkspaceUIContextType {
  theme: Theme;
  setTheme: (theme: Theme) => void;
  toggleTheme: () => void;

  activeRightTab: RightTab;
  setActiveRightTab: (tab: RightTab) => void;

  /**
   * The exact 中国版 navigation entry last clicked (`cnEntryKey`:
   * department + phase + module + schedule view), or null when the
   * open panel was reached any other way. Shared modules appear under
   * several departments; only the clicked entry highlights, so the
   * highlight key is the entry, never the module id alone (Jamie,
   * 2026-12-29). Any plain `setActiveRightTab` clears it.
   */
  activeCnEntry: string | null;
  /** Open a panel from a 中国版 department entry, remembering which one. */
  openCnEntry: (entryKey: string, tab: RightTab) => void;

  /**
   * Whether the right panel is expanded. It lives here rather than in `App`
   * because things outside the panel open it — double-clicking bare canvas
   * asks for the scene settings, and switching the tab behind a collapsed
   * panel would be a silent no-op.
   */
  isRightPanelOpen: boolean;
  setRightPanelOpen: (open: boolean) => void;

  quickSearchOpen: boolean;
  setQuickSearchOpen: (open: boolean) => void;

  isDashboardOpen: boolean;
  openDashboard: () => void;
  closeDashboard: () => void;


  /** A record another workspace asked to be shown; the target panel clears it. */
  recordFocus: RecordFocus | null;
  openRecord: (focus: RecordFocus) => void;
  clearRecordFocus: () => void;

  viewfinderFrame: { cameraId: string; shotId: string; slotKey: string } | null;
  setViewfinderFrame: (frame: WorkspaceUIContextType['viewfinderFrame']) => void;

  isExportModalOpen: boolean;
  exportSection: ExportSection;
  exportPreset: ExportPreset | null;
  openExportModal: (section?: ExportSection, preset?: ExportPreset) => void;
  setExportSection: (section: ExportSection) => void;
  closeExportModal: () => void;
}

const WorkspaceUIContext = createContext<WorkspaceUIContextType | undefined>(undefined);

export interface WorkspaceUIProviderProps {
  children: ReactNode;
  /**
   * Read once, to decide whether the app opens on the dashboard.
   *
   * Passed in rather than read here so this context never imports the project
   * library: a first run wants the dashboard so the first thing anyone does is
   * name their production, but that is the caller's fact to know, not this
   * one's.
   */
  startOnDashboard?: boolean;
  /** Storage key for the persisted theme. */
  themeStorageKey?: string;
  /** Theme to use when nothing is stored. */
  initialTheme?: Theme;
}

export const WorkspaceUIProvider = ({
  children,
  startOnDashboard = false,
  themeStorageKey = 'cineplan_theme',
  initialTheme = 'light',
}: WorkspaceUIProviderProps) => {
  const [theme, setThemeState] = useState<Theme>(() => {
    try {
      const saved = localStorage.getItem(themeStorageKey);
      if (saved === 'light' || saved === 'dark' || saved === 'neutral-dark') return saved;
    } catch {
      // Private browsing and blocked storage both throw here. A theme is not
      // worth failing a mount over.
    }
    return initialTheme;
  });

  const setTheme = useCallback(
    (next: Theme) => {
      setThemeState(next);
      try {
        localStorage.setItem(themeStorageKey, next);
      } catch {}
    },
    [themeStorageKey],
  );

  const toggleTheme = useCallback(
    () => setTheme(nextTheme[theme]),
    [setTheme, theme],
  );

  // Tailwind's dark variants key off this class, so the document element is
  // the actual consumer of the theme — the value in context only tells
  // components which way round they are.
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme !== 'light');
    document.documentElement.classList.toggle('neutral-dark', theme === 'neutral-dark');
  }, [theme]);

  // Inspector is the landing tab: every project opens on the plan, and it
  // hide, so it is the single choice that is valid for every project — a
  // Blank Floor Plan has no shot list to open onto.
  // 中国版 lands on 今日总览 (today's call sheet / scenes / attendance /
  // day report); 原版 keeps opening on the floor plan.
  const [activeRightTab, setActiveRightTabState] = useState<RightTab>(
    () => (detectEdition() === 'cn' ? 'overview' : 'inspector'),
  );
  const [activeCnEntry, setActiveCnEntry] = useState<string | null>(null);
  const setActiveRightTab = useCallback((tab: RightTab) => {
    setActiveCnEntry(null);
    setActiveRightTabState(tab);
  }, []);
  const openCnEntry = useCallback((entryKey: string, tab: RightTab) => {
    setActiveCnEntry(entryKey);
    setActiveRightTabState(tab);
  }, []);
  const [isRightPanelOpen, setRightPanelOpen] = useState(true);
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [isDashboardOpen, setIsDashboardOpen] = useState(startOnDashboard);
  const [viewfinderFrame, setViewfinderFrame] = useState<WorkspaceUIContextType['viewfinderFrame']>(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [exportSection, setExportSection] = useState<ExportSection>('combined');

  const [exportPreset, setExportPreset] = useState<ExportPreset | null>(null);

  const [recordFocus, setRecordFocus] = useState<RecordFocus | null>(null);
  const openRecord = useCallback((focus: RecordFocus) => {
    setRecordFocus(focus);
    setActiveRightTab(focus.kind === 'character' ? 'bible' : 'contacts');
    setRightPanelOpen(true);
  }, [setActiveRightTab]);
  const clearRecordFocus = useCallback(() => setRecordFocus(null), []);

  const openDashboard = useCallback(() => setIsDashboardOpen(true), []);
  const closeDashboard = useCallback(() => setIsDashboardOpen(false), []);
  const closeExportModal = useCallback(() => setIsExportModalOpen(false), []);

  const openExportModal = useCallback((section?: ExportSection, preset?: ExportPreset) => {
    if (section) setExportSection(section);
    setExportPreset(preset ?? null);
    setIsExportModalOpen(true);
  }, []);

  // Small enough for an honest dependency list — unlike the project context,
  // which needs a shallow compare because no list over two hundred fields
  // stays correct.
  const value = useMemo<WorkspaceUIContextType>(
    () => ({
      theme,
      setTheme,
      toggleTheme,
      activeRightTab,
      setActiveRightTab,
      activeCnEntry,
      openCnEntry,
      isRightPanelOpen,
      setRightPanelOpen,
      recordFocus,
      openRecord,
      clearRecordFocus,
      quickSearchOpen,
      setQuickSearchOpen,
      isDashboardOpen,
      openDashboard,
      closeDashboard,
      viewfinderFrame,
      setViewfinderFrame,
      isExportModalOpen,
      exportSection,
      exportPreset,
      openExportModal,
      setExportSection,
      closeExportModal,
    }),
    [
      theme,
      setTheme,
      toggleTheme,
      activeRightTab,
      setActiveRightTab,
      activeCnEntry,
      openCnEntry,
      isRightPanelOpen,
      recordFocus,
      openRecord,
      clearRecordFocus,
      quickSearchOpen,
      isDashboardOpen,
      openDashboard,
      closeDashboard,
      viewfinderFrame,
      isExportModalOpen,
      exportSection,
      exportPreset,
      openExportModal,
      closeExportModal,
    ],
  );

  return <WorkspaceUIContext.Provider value={value}>{children}</WorkspaceUIContext.Provider>;
};

export const useWorkspaceUI = (): WorkspaceUIContextType => {
  const context = useContext(WorkspaceUIContext);
  if (!context) {
    throw new Error('useWorkspaceUI must be used within a WorkspaceUIProvider');
  }
  return context;
};
