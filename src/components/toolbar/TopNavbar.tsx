import React, { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react';
import { GettingStarted } from './GettingStarted';
import { CollaborationMenu } from './CollaborationMenu';
import { useDismiss } from '../common/useDismiss';
import { LANGUAGE_SWITCHING_ENABLED } from '../../config/features';
import { updateProductionDetailsCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useBreakpoint, useMediaQuery } from '../../utils/useMediaQuery';
import { ON_SET_MODE_EVENT } from '../../utils/uiPrefs';
import { RAIL_QUERY } from '../workspace/workspaceDestinations';
import { ViewingOptionsMenu } from './ViewingOptionsMenu';
import brandIcon from '../../assets/brand-icon.png';
import { BRANDING } from '../../config/branding';
import { APP_VERSION, SPONSOR_LINKS } from '../../config/version';
import { subscribeSaveState, type LibrarySaveState } from '../../utils/projectLibrary';
import { useDialogs } from '../dialog/DialogProvider';
import {
  applyAssetRemap,
  getBoundProjectFileName,
  getLastNativeSaveAt,
  parseProjectFileBytes,
} from '../../utils/nativeProjectFile';
import {
  ChevronDown,
  Clapperboard,
  Coffee,
  Download,
  Eye,
  FolderOpen,
  Heart,
  History,
  Magnet,
  LayoutGrid,
  MoreHorizontal,
  Moon,
  Plus,
  FileDown,
  Redo2,
  Save,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
} from 'lucide-react';
import { downloadBlob, downloadText, safeFileName } from '../../utils/download';
import { exportProjectPackageV2 } from '../../utils/projectPackageV2';
import { recordBackup } from '../../utils/cloud/backupHistory';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { useLanguage } from '../../i18n/LanguageContext';
import { SUPPORTED_LANGUAGES } from '../../i18n/dictionary';

/** On-set mode is a full-screen tool opened on the day; it loads on demand. */
const OnSetModeOverlay = lazy(() => import('../onset/OnSetModeOverlay').then((m) => ({ default: m.OnSetModeOverlay })));


export const TopNavbar: React.FC = () => {
  const { project, activeSetup, historyIndex, historyLength, undo, redo, setActiveSetupId, addSetup, duplicateCurrentSetup, deleteSetup, runCommand, saveRevision, loadTemplateScene, loadExampleProductionData, loadProjectFromJson, setGridSettings, openViewfinder } = useFloorPlan();
  const { theme, toggleTheme, openExportModal, openDashboard } = useWorkspaceUI();
  const { confirm, notice, prompt } = useDialogs();
  const { lang, setLang, t } = useLanguage();

  /** Transient confirmation after filling empty modules with examples. */
  const [exampleFillMessage, setExampleFillMessage] = useState<string | null>(null);
  const [isSetupsOpen, setIsSetupsOpen] = useState(false);
  const [isOverflowOpen, setIsOverflowOpen] = useState(false);
  // Every dropdown closes on Escape or a click outside it (and arrows move inside).
  const setupsMenuRef = useRef<HTMLDivElement>(null);
  const overflowMenuRef = useRef<HTMLDivElement>(null);
  useDismiss(isSetupsOpen, useCallback(() => setIsSetupsOpen(false), []), setupsMenuRef);
  useDismiss(isOverflowOpen, useCallback(() => setIsOverflowOpen(false), []), overflowMenuRef);
  /** Save menu (.osd pre-selected, JSON one switch away) and its format. */
  const [isSaveMenuOpen, setIsSaveMenuOpen] = useState(false);
  const [saveFormat, setSaveFormat] = useState<'osd' | 'json'>('osd');
  /** On-set / show-day mode overlay (plan §35) — local UI state, not persisted. */
  const [isOnSetMode, setIsOnSetMode] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { isCompact } = useBreakpoint();
  const railNavigation = useMediaQuery(RAIL_QUERY);
  useEffect(() => {
    const open = () => setIsOnSetMode(true);
    window.addEventListener(ON_SET_MODE_EVENT, open);
    return () => window.removeEventListener(ON_SET_MODE_EVENT, open);
  }, []);

  const gridSettings = activeSetup?.gridSettings || { size: 30, snap: true, showGrid: false, unit: 'm', pixelsPerUnit: 30 };

  // Handle Export JSON Project file.
  // Uses a Blob download so projects with many embedded (base64 data-URL)
  // storyboard images export reliably regardless of size.
  const handleExportJson = () => {
    // The sanitiser here replaced whitespace only, so a project called
    // `Ocean's 11: Director/Draft "2"` produced a download name containing a
    // slash, a colon and quotes — illegal on Windows, and a path separator.
    downloadText(
      JSON.stringify(project, null, 2),
      `${safeFileName(project.title, 'project').toLowerCase()}_openshotdesigner.json`,
      { type: 'application/json' },
    );
    recordBackup();
  };

  /** Instant .osd download: project + all images, the backup to take. */
  const handleExportOsd = () => {
    void (async () => {
      try {
        const blob = await exportProjectPackageV2(project);
        downloadBlob(blob, `${safeFileName(project.title, 'project').toLowerCase()}.osd`);
        recordBackup();
      } catch (err) {
        await notice({
          title: 'Project save failed',
          message: err instanceof Error ? err.message : 'unknown error',
        });
      }
    })();
  };

  const runSaveMenu = () => {
    setIsSaveMenuOpen(false);
    if (saveFormat === 'json') handleExportJson();
    else handleExportOsd();
  };

  // Handle Import JSON Project file
  const handleImportJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    // Bytes, not text: .osd v2 packages are ZIP archives. Unversioned JSON
    // backups keep working through the same path.
    void (async () => {
      try {
        const parsed = await parseProjectFileBytes(await file.arrayBuffer());
        const remapped = await parsed.importAssets();
        const result = loadProjectFromJson(applyAssetRemap(parsed.project, remapped));
        if (!result.ok) {
          await notice({ title: 'Import failed', message: result.message });
        }
      } catch (err) {
        await notice({
          title: 'Import failed',
          message: err instanceof Error ? err.message : `Invalid ${BRANDING.productName} project file.`,
        });
      }
    })();
    e.target.value = '';
  };

  const isLight = theme === 'light';

  // Local-first autosave status (plan §5.5): reflects the project library's
  // persistence queue — distinct from shared/collaborative sync state.
  const [saveState, setSaveState] = useState<LibrarySaveState>('idle');
  useEffect(() => subscribeSaveState(setSaveState), []);
  const overflowItemClass = 'w-full px-2.5 py-2 rounded-lg text-xs flex items-center justify-between transition-colors hover:bg-surface-hover';
  const overflowTemplateClass = 'w-full px-2.5 py-1.5 rounded-lg text-xs text-left transition-colors hover:bg-surface-hover';
  const overflowHeadingClass = 'flex items-center gap-1.5 px-2.5 pt-2.5 pb-1 mt-1 border-t border-line text-[10px] font-bold uppercase tracking-wider text-ink-muted';

  return (
    <header
      id="top-navbar"
      aria-label="Project and workspace actions"
      className={`${isCompact ? 'h-12 px-2 gap-1' : 'h-14 px-4 gap-3'} border-b flex items-center justify-between select-none z-30 transition-colors ${
        'bg-surface border-line text-ink'
      }`}
    >
      {/* 1. App Logo & Project Title */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 overflow-hidden">
        <button
          onClick={openDashboard}
          title={t('nav.dashboard')}
          aria-label={t('nav.dashboard')}
          className="shrink-0 rounded-xl transition-opacity hover:opacity-80"
        >
          <img src={brandIcon} alt="" className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl object-cover ring-1 ring-sky-500/30" />
        </button>

        {/* Project Title Input */}
        <input
          type="text"
          value={project.title}
          onChange={(e) => runCommand(updateProductionDetailsCommand, { updates: { title: e.target.value } })}
          className={`text-xs font-semibold min-w-0 px-2 py-1 rounded-lg border border-transparent focus:border-sky-500 focus:outline-none transition-colors hidden sm:block max-w-[180px] sm:max-w-xs truncate ${
            'text-ink-soft hover:bg-surface-hover focus:bg-field'
          }`}
          title={t('nav.rename')}
          aria-label="Project title"
        />

        {saveState === 'saving' && (
          <span className={`hidden md:inline whitespace-nowrap text-[10px] font-medium px-1.5 py-0.5 rounded text-warn bg-warn-soft`}>
            {t('save.saving')}
          </span>
        )}
        {saveState === 'saved' && (
          <span
            title={getBoundProjectFileName(project.id) ? 'Saved in this browser' : 'Saved in this browser only — press Ctrl+S to also save a .osd file'}
            className={`hidden md:inline whitespace-nowrap text-[10px] font-medium px-1.5 py-0.5 rounded text-ok bg-ok-soft`}>
            {t('save.saved')}
          </span>
        )}
        {saveState === 'error' && (
          <span className={`hidden md:inline whitespace-nowrap text-[10px] font-medium px-1.5 py-0.5 rounded text-red-600 dark:text-red-300 bg-red-50 dark:bg-red-900/30`}>
            {t('save.error')}
          </span>
        )}
        {(() => {
          // Bound native file state (plan §2.5): which file Ctrl+S writes to,
          // and whether the browser holds newer changes than that file.
          const boundFileName = getBoundProjectFileName(project.id);
          // No file yet: the save chip's tooltip says so; a second chip only crowded the bar.
          if (!boundFileName) return null;
          const lastSave = getLastNativeSaveAt(project.id);
          const dirty = !lastSave || (project.updatedAt ?? '') > lastSave;
          return (
            <span title={dirty ? `${boundFileName} — unsaved changes in browser` : `${boundFileName} — all changes saved`} className={`hidden lg:inline whitespace-nowrap max-w-[10rem] truncate text-[10px] font-medium px-1.5 py-0.5 rounded ${dirty ? ('text-warn bg-warn-soft') : ('text-ok bg-ok-soft')}`}>
              {dirty ? '● ' : ''}{boundFileName}
            </span>
          );
        })()}
        {LANGUAGE_SWITCHING_ENABLED && <select
          value={lang}
          onChange={(e) => setLang(e.target.value as typeof lang)}
          title={t('nav.language')}
          aria-label={t('nav.language')}
          className={`hidden md:inline text-[10px] font-bold px-1.5 py-0.5 rounded border bg-transparent cursor-pointer ${
            'border-line-strong text-ink-soft'
          }`}
        >
          {SUPPORTED_LANGUAGES.map((code) => (
            <option key={code} value={code}>
              {code.toUpperCase()}
            </option>
          ))}
        </select>}
      </div>

      {/* 2. Scene / Setup Switcher Dropdown */}
      <div className="flex items-center gap-2">
        <div className="relative" ref={setupsMenuRef}>
          <button
            onClick={() => setIsSetupsOpen(!isSetupsOpen)}
            aria-expanded={isSetupsOpen}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              'bg-surface-sunken hover:bg-surface-hover border-line text-ink'
            }`}
          >
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span className="font-mono text-accent-ink font-semibold whitespace-nowrap">Sc {activeSetup.sceneNumber}</span>
            <span className="hidden sm:inline max-w-[140px] truncate">{activeSetup.name}</span>
            <ChevronDown className="w-3.5 h-3.5 opacity-60" />
          </button>

          {/* Setup Menu Dropdown */}
          {isSetupsOpen && (
            <div className={`absolute top-full left-0 mt-1.5 w-64 border rounded-xl shadow-2xl p-2 z-50 animate-in fade-in slide-in-from-top-1 ${
              'bg-surface border-line text-ink'
            }`}>
              <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1">
                Scene Setups ({project.setups.length})
              </div>
              <div className="max-h-56 overflow-y-auto space-y-1">
                {project.setups.map((setup) => (
                  <div
                    key={setup.id}
                    className={`w-full px-2 py-1.5 rounded-lg text-xs flex items-center justify-between group transition-colors ${
                      setup.id === activeSetup.id
                        ? 'bg-accent text-white font-semibold'
                        : 'text-ink-soft hover:bg-surface-hover'
                    }`}
                  >
                    <button
                      onClick={() => {
                        setActiveSetupId(setup.id);
                        setIsSetupsOpen(false);
                      }}
                      className="flex-1 text-left truncate flex items-center gap-1.5"
                    >
                      <span
                        className={`font-mono text-[10px] flex-shrink-0 ${
                          setup.id === activeSetup.id ? 'text-white/80' : 'text-accent-ink'
                        }`}
                      >
                        S{setup.sceneNumber || project.setups.indexOf(setup) + 1}
                      </span>
                      <span className="truncate">{setup.name}</span>
                    </button>
                    <div className="flex items-center gap-1.5 flex-shrink-0">
                      <span className="text-[10px] opacity-90 font-mono">
                        {setup.shots.length} shots
                      </span>
                      {project.setups.length > 1 && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            void confirm({
                              title: 'Delete scene?',
                              message: `Delete scene "${setup.name}"? Undo (Ctrl+Z) brings it back.`,
                              confirmLabel: 'Delete',
                              danger: true,
                            }).then((confirmed) => {
                              if (confirmed) deleteSetup(setup.id);
                            });
                          }}
                          title="Delete this scene setup"
                          aria-label="Delete this scene setup"
                          className="p-1 rounded opacity-60 hover:opacity-100 hover:bg-red-500/20 text-red-400 transition-opacity"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>

              <div className={`pt-2 mt-2 border-t flex flex-col gap-1 border-line`}>
                <button
                  onClick={() => {
                    addSetup();
                    setIsSetupsOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1 text-xs text-accent-ink hover:bg-sky-50 dark:hover:bg-slate-800 rounded flex items-center gap-1.5 font-medium"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>+ New Scene Setup</span>
                </button>
                <button
                  onClick={() => {
                    duplicateCurrentSetup();
                    setIsSetupsOpen(false);
                  }}
                  className={`w-full text-left px-2.5 py-1 text-xs rounded text-ink-soft hover:bg-surface-hover`}
                >
                  Duplicate Current Setup
                </button>
                {project.setups.length > 1 && (
                  <button
                  onClick={() => {
                    void confirm({
                      title: 'Delete scene?',
                      message: `Delete current scene "${activeSetup.name}"?`,
                      confirmLabel: 'Delete',
                      danger: true,
                    }).then((confirmed) => {
                      if (!confirmed) return;
                      deleteSetup(activeSetup.id);
                      setIsSetupsOpen(false);
                    });
                  }}
                    className="w-full text-left px-2.5 py-1 text-xs text-red-500 hover:bg-red-500/10 rounded flex items-center gap-1.5 font-medium"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Delete Current Scene</span>
                  </button>
                )}
              </div>
            </div>
          )}
        </div>

      </div>

      {/* 3. History, view, sharing and the way out: save, export, more */}
      <div className={`flex items-center ${isCompact ? 'gap-1' : 'gap-2'}`}>
        <GettingStarted />

        {/* Undo / Redo */}
        <div className="flex items-center">
          <button
            onClick={undo}
            disabled={historyIndex <= 0}
            title="Undo (Ctrl+Z)"
            aria-label="Undo (Ctrl+Z)"
            className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={historyIndex >= historyLength - 1}
            title="Redo (Ctrl+Y)"
            aria-label="Redo (Ctrl+Y)"
            className="p-2 rounded-lg text-ink-muted hover:text-ink hover:bg-surface-hover disabled:opacity-30 disabled:hover:bg-transparent transition-colors"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {!isCompact && <ViewingOptionsMenu />}
        <CollaborationMenu />

        {!isCompact && (
          <>
            {/* Save Project File Button with format menu (.osd first). */}
            <div className="relative">
              <button
                onClick={() => {
                  setSaveFormat('osd');
                  setIsSaveMenuOpen((open) => !open);
                }}
                aria-expanded={isSaveMenuOpen}
                title="Save project file (.osd recommended)"
                aria-label="Save project file"
                className="p-2 rounded-lg border border-transparent transition-colors text-ink-muted hover:text-ink hover:bg-surface-hover"
              >
                <Save className="w-3.5 h-3.5" />
              </button>

              {isSaveMenuOpen && (
                <>
                  <div className="fixed inset-0 z-40" onClick={() => setIsSaveMenuOpen(false)} />
                  <div
                    role="dialog"
                    aria-label="Save project file format"
                    className={`absolute right-0 top-full mt-1.5 w-60 border rounded-xl shadow-2xl p-2.5 z-50 space-y-1 text-left ${
                      'bg-surface border-line text-slate-800 dark:text-slate-100'
                    }`}
                  >
                    <label className={`flex items-start gap-2 p-2 rounded-lg cursor-pointer text-xs hover:bg-surface-hover`}>
                      <input
                        type="radio"
                        name="topbar-save-format"
                        checked={saveFormat === 'osd'}
                        onChange={() => setSaveFormat('osd')}
                        className="accent-sky-600 mt-0.5"
                      />
                      <span>
                        <strong>.osd package</strong>
                        <span className={`block text-[10px] text-ink-muted`}>
                          Project + all images. The backup to take.
                        </span>
                      </span>
                    </label>
                    <label className={`flex items-start gap-2 p-2 rounded-lg cursor-pointer text-xs hover:bg-surface-hover`}>
                      <input
                        type="radio"
                        name="topbar-save-format"
                        checked={saveFormat === 'json'}
                        onChange={() => setSaveFormat('json')}
                        className="accent-sky-600 mt-0.5"
                      />
                      <span>
                        <strong>JSON</strong>
                        <span className={`block text-[10px] text-ink-muted`}>
                          Project only, no media. For experts.
                        </span>
                      </span>
                    </label>
                    <div className="flex gap-1.5 pt-1">
                      <button
                        onClick={runSaveMenu}
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => setIsSaveMenuOpen(false)}
                        className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold border-line-strong hover:bg-surface-hover`}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

          </>
        )}

        {/* Hidden Import File Input (shared by both layouts) */}
        <input
          ref={fileInputRef}
          type="file"
          accept=".json,.osd"
          onChange={handleImportJson}
          className="hidden"
        />

        {/* Live shot tracker: in the left navigator when that is showing, in
            the More menu on phones, and here in between, so the one button
            that must be findable mid-shoot is always one click away. */}
        {!isCompact && !railNavigation && (
          <button
            onClick={() => setIsOnSetMode(true)}
            title="Live shot tracker — on-set mode (plan §35)"
            aria-label="Open live shot tracker"
            className={`p-2 rounded-lg border transition-colors ${
              'border-transparent text-ink-muted hover:text-ink hover:bg-surface-hover'
            }`}
          >
            <Clapperboard className="w-4 h-4" />
          </button>
        )}

        {/* Export / Call Sheet Print Button - always reachable */}
        <button
          id="btn-open-export"
          onClick={() => openExportModal()}
          title="Export & Print Studio"
          aria-label="Open the export and print studio"
          className="h-8 px-2.5 inline-flex items-center justify-center gap-1.5 bg-accent hover:bg-accent-hover text-white text-xs font-semibold rounded-md transition-colors shadow-sm"
        >
          <FileDown className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">Export</span>
        </button>


        {/* Everything that is not needed every minute lives here, at every width. */}
        <div className="relative" ref={overflowMenuRef}>
          <button
            onClick={() => setIsOverflowOpen((open) => !open)}
            title="More: files, templates, theme and settings"
            aria-expanded={isOverflowOpen}
            aria-label="More controls"
            className="p-2 rounded-lg border border-transparent transition-colors text-ink-muted hover:text-ink hover:bg-surface-hover"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {isOverflowOpen && (
            <div className="absolute right-0 top-full mt-1.5 w-64 max-h-[calc(100dvh-4.5rem)] overflow-y-auto border rounded-xl shadow-2xl p-1.5 z-50 space-y-0.5 bg-surface border-line text-ink">
              {isCompact && (
                <button
                  onClick={() => {
                    openDashboard();
                    setIsOverflowOpen(false);
                  }}
                  className={overflowItemClass}
                >
                  <span className="flex items-center gap-2"><LayoutGrid className="w-3.5 h-3.5" /> All projects</span>
                </button>
              )}
              <button
                onClick={() => {
                  fileInputRef.current?.click();
                  setIsOverflowOpen(false);
                }}
                className={overflowItemClass}
              >
                <span className="flex items-center gap-2"><FolderOpen className="w-3.5 h-3.5" /> Open project file</span>
              </button>
              <button
                onClick={() => {
                  // Two sequential prompts: the note stays optional, so
                  // cancelling it still saves the revision.
                  void (async () => {
                    const name = await prompt({
                      title: 'Name this revision',
                      label: 'Revision name',
                      defaultValue: `Revision ${(project.revisions?.length || 0) + 1}`,
                      requireValue: true,
                    });
                    if (name === null) return;
                    const note = await prompt({
                      title: 'Add a note',
                      message: 'Optional — leave empty or cancel to skip.',
                      label: 'Note',
                      confirmLabel: 'Save revision',
                    });
                    saveRevision(name, note ?? undefined);
                    setIsOverflowOpen(false);
                  })();
                }}
                className={overflowItemClass}
              >
                <span className="flex items-center gap-2"><History className="w-3.5 h-3.5" /> Save revision…</span>
              </button>
              {isCompact && (
                <>
                  <button
                    onClick={() => {
                      handleExportOsd();
                      setIsOverflowOpen(false);
                    }}
                    className={overflowItemClass}
                  >
                    <span className="flex items-center gap-2"><Save className="w-3.5 h-3.5" /> Save .osd package</span>
                  </button>
                  <button
                    onClick={() => {
                      handleExportJson();
                      setIsOverflowOpen(false);
                    }}
                    className={overflowItemClass}
                  >
                    <span className="flex items-center gap-2"><Download className="w-3.5 h-3.5" /> Save JSON (experts)</span>
                  </button>
                </>
              )}

              <div className={overflowHeadingClass}><Sparkles className="w-3 h-3" /> Templates &amp; examples</div>
              <button
                onClick={() => {
                  loadTemplateScene(0);
                  setIsOverflowOpen(false);
                }}
                className={overflowTemplateClass}
              >
                <span className="font-semibold">Classic 2-Person Dialogue</span>
                <span className="block text-[11px] text-ink-muted">Shot-reverse-shot with a master wide and key/fill lighting.</span>
              </button>
              <button
                onClick={() => {
                  loadTemplateScene(1);
                  setIsOverflowOpen(false);
                }}
                className={overflowTemplateClass}
              >
                <span className="font-semibold">Film Noir Interrogation</span>
                <span className="block text-[11px] text-ink-muted">Single top light, hard rim, low and Dutch angle coverage.</span>
              </button>
              <button
                onClick={() => {
                  const filled = loadExampleProductionData();
                  setExampleFillMessage(
                    filled.length === 0
                      ? 'Every module already has data — nothing was changed.'
                      : `Added example ${filled.join(', ')}.`,
                  );
                  setIsOverflowOpen(false);
                }}
                className={overflowTemplateClass}
              >
                <span className="font-semibold">Fill empty modules with examples</span>
                <span className="block text-[11px] text-ink-muted">Crew, schedule, locations, tasks and more — only where this project is still empty.</span>
              </button>

              <div className={overflowHeadingClass}>Settings</div>
              {isCompact && (
                <button
                  onClick={() => {
                    setGridSettings({ snap: !gridSettings.snap });
                    setIsOverflowOpen(false);
                  }}
                  className={overflowItemClass}
                >
                  <span className="flex items-center gap-2"><Magnet className="w-3.5 h-3.5" /> Snap to grid</span>
                  <span className="text-[10px] font-mono opacity-70">{gridSettings.snap ? 'ON' : 'OFF'}</span>
                </button>
              )}
              <button
                onClick={() => {
                  setGridSettings({
                    unit: gridSettings.unit === 'm' ? 'ft' : 'm',
                    pixelsPerUnit: gridSettings.unit === 'm' ? 25 : 30,
                  });
                  setIsOverflowOpen(false);
                }}
                className={overflowItemClass}
              >
                <span>Grid units</span>
                <span className="text-[10px] font-mono opacity-70">{gridSettings.unit.toUpperCase()}</span>
              </button>
              <button
                id="btn-toggle-theme"
                onClick={() => {
                  toggleTheme();
                  setIsOverflowOpen(false);
                }}
                className={overflowItemClass}
              >
                <span className="flex items-center gap-2">
                  {isLight ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />} Theme
                </span>
                <span className="text-[10px] opacity-70">{isLight ? 'Light' : 'Dark'}</span>
              </button>
              {isCompact && (
                <>
                  <button
                    onClick={() => {
                      setIsOnSetMode(true);
                      setIsOverflowOpen(false);
                    }}
                    className={overflowItemClass}
                  >
                    <span className="flex items-center gap-2"><Clapperboard className="w-3.5 h-3.5 text-ok" /> Live shot tracker</span>
                  </button>
                  <button
                    onClick={() => {
                      openViewfinder();
                      setIsOverflowOpen(false);
                    }}
                    className={overflowItemClass}
                  >
                    <span className="flex items-center gap-2"><Eye className="w-3.5 h-3.5 text-ink-muted" /> Viewfinder</span>
                  </button>
                </>
              )}

              <div className={overflowHeadingClass}>Support the project</div>
              <a
                href={SPONSOR_LINKS.github}
                target="_blank"
                rel="noreferrer noopener"
                onClick={() => setIsOverflowOpen(false)}
                className={overflowItemClass}
              >
                <span className="flex items-center gap-2"><Heart className="w-3.5 h-3.5 text-pink-500" /> Sponsor on GitHub</span>
              </a>
              <a
                href={SPONSOR_LINKS.coffee}
                target="_blank"
                rel="noreferrer noopener"
                onClick={() => setIsOverflowOpen(false)}
                className={overflowItemClass}
              >
                <span className="flex items-center gap-2"><Coffee className="w-3.5 h-3.5 text-warn" /> Buy me a coffee</span>
              </a>
              <p className="px-2.5 pt-1.5 pb-1 text-[10px] font-mono text-ink-subtle">{BRANDING.productName} v{APP_VERSION}</p>
            </div>
          )}

          {/* Confirmation of what the fill actually added; dismissed by click. */}
          {exampleFillMessage && (
            <button
              onClick={() => setExampleFillMessage(null)}
              className="absolute top-full right-0 mt-1.5 w-72 text-left border rounded-xl shadow-2xl p-2.5 z-50 text-[11px] bg-emerald-50 dark:bg-emerald-950 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-100"
            >
              {exampleFillMessage}
              <span className="block mt-1 opacity-60">Click to dismiss · Ctrl+Z undoes it.</span>
            </button>
          )}
        </div>
      </div>

      {isOnSetMode && <Suspense fallback={null}><OnSetModeOverlay onClose={() => setIsOnSetMode(false)} /></Suspense>}
    </header>
  );
};
