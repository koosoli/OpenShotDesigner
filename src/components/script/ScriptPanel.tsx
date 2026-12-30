import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ViewSwitcher } from '../common/ViewSwitcher';
import { serializeToFdx } from '../../domain/script/fdxExport';
import { cachedScriptBreakdown } from '../../domain/script/breakdownCache';
import {
  ArrowDown,
  BarChart3,
  Clapperboard,
  ClipboardPaste,
  Code2,
  Download,
  FileText,
  GitCompareArrows,
  Layers,
  Lock,
  LockOpen,
  Minus,
  Maximize2,
  Minimize2,
  PanelLeft,
  PenTool,
  Plus,
  Scissors,
  Trash2,
  Tv,
  Upload,
  Video,
  Waves,
  X,
} from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { CnPublicationPanel } from '../workspace/CnWorkflowPanel';
import { ScriptElementType, ScriptFormatMode, ScriptLine, ShotSize } from '../../types';
import {
  formatParenthetical,
  parseAVScriptText,
  parseScreenplay,
  parseScreenplayTitlePage,
  serializeToFountain,
} from './screenplayParser';
import { LinedScriptPage, LANE_WIDTH, PAGE_COLUMNS, layoutMarks } from './LinedScriptPage';
import { CoverageBar } from './CoverageBar';
import { CoverageText, coverageInk } from './CoverageText';
import { SceneNavigator, sceneSelector, useCurrentScene } from './SceneNavigator';
import { coverageSegments, nextCoveringMark, showsHighlights, showsLines } from '../../domain/script/coverage';
import { buildSceneIndex } from '../../domain/script/sceneIndex';
import { setCoverageView, useCoverageView } from '../../utils/coveragePref';
import {
  buildCharacterCatalog,
  parseSceneHeading,
  sceneHeadingLocationQuery,
  suggestCharacters,
  suggestLocations,
} from '../../domain/script/logic';
import {
  avRowNumber,
  breakdownCategoryTint,
  breakdownItemsForLines,
  compareScriptRevisions,
  deriveLineHighlights,
  fdxTagLineIds,
  omittedSceneLabel,
  parseFdxTags,
  reconcileScriptLineIds,
  removeLineOrOmit,
  restoreScene,
  autoContdCueIds,
  caretRow,
  DUAL_RIGHT_COLUMN,
  elementColumns,
  dualDialogueSides,
  screenplayLayoutOptions,
  tagBreakdownItem,
  untagScriptLine,
} from '../../domain/script';
import type { BreakdownSourceRange, HighlightMode, ScriptRevisionComparison } from '../../domain/script';
import { ScriptHighlightBar } from './ScriptHighlightBar';
import { DraftDiffList } from './DraftDiffList';
import { ScreenplayLineField } from './ScreenplayLineField';
import { ScenePlanLink } from './ScenePlanLink';
import { compareDrafts } from '../../domain/script/compareDrafts';
import type { DraftComparison } from '../../domain/script/compareDrafts';
import {
  addScriptRevisionCommand,
  syncSetupsWithScriptCommand,
  setCharacterColorCommand,
  setLocationsCommand,
  setScreenplayLayoutCommand,
  setScriptPageLockCommand,
  setScriptRevisionColorCommand,
  updateBreakdownItemsCommand,
} from '../../domain/commands';
import { lockPages, pageLabels } from '../../domain/script/pageLock';
import { locationForSetName } from '../../domain/locations';
import { parseFdxDocument } from '../../domain/script/fdxDocument';
import { ENTER_EMPTY_CHANGES, ENTER_NEW, SHIFT_TAB_CHANGES, TAB_CHANGES, TAB_NEW, startsSceneHeading } from '../../domain/script/elementFlow';
import { useLanguage } from '../../i18n/LanguageContext';
import { breakdownCategoryDisplay, revisionColorDisplay, sceneRevisionLabelDisplay, shotSizeDisplay } from './displayLabels';
import type { I18nKey } from '../../i18n/dictionary';
import { REVISION_COLORS, currentRevisionColor, markRevisedLines, revisionColorAt } from '../../domain/script/revisionColors';
import { readUiPref, writeUiPref } from '../../utils/uiPrefs';
import { setupForScriptScene } from '../../utils/setupFromScene';
import { SceneHeadingInput } from './SceneHeadingInput';
import { SuggestionList, suggestionKeyAction, type Suggestion } from './SuggestionList';
import {
  CUE_EXTENSIONS,
  PARENTHETICALS,
  SHOT_CALLS,
  TRANSITIONS,
  completeCueExtension,
  cueExtensionQuery,
  customTimesIn,
  matchingPresets,
  splitCue,
  toggleCueExtension,
  withHeadingLocation,
} from '../../domain/script/sceneHeadingParts';
import { AVScriptView, SHOT_SIZES } from './AVScriptView';
import { ScriptReportsPanel } from './ScriptReportsPanel';
import { TitlePageEditor } from './TitlePageEditor';
import { SetLocationLink } from '../locations/SetLocationLink';
import { createId } from '../../domain/ids';
import { BreakdownTagControl } from './BreakdownTagControl';
import { downloadCsv, downloadText, safeFileName } from '../../utils/download';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import { useDialogs } from '../dialog/DialogProvider';
import { editScriptText, sliceScriptLine, uppercaseScriptText } from '../../domain/script/editing';
import { toggleTextStyle } from '../../domain/script/editing';
import { ScriptWritingTools, type WritingSelection } from './ScriptWritingTools';
import './scriptFonts.css';
import { decodeImportedText } from '../../utils/decodeText';

type ScriptWorkspaceView = ScriptFormatMode | 'reports' | 'title_page';


const ELEMENT_STYLES: Record<ScriptElementType, { labelKey: I18nKey; shortcut: string; shortcutKey?: I18nKey; color: string; indentClass: string }> = {
  scene: { labelKey: 'script.sceneHeading', shortcut: 'INT/EXT', shortcutKey: 'scheduleScript.element.sceneBadge', color: 'text-amber-700 dark:text-amber-400 border-amber-500/40 bg-amber-50 dark:bg-amber-950/20', indentClass: 'font-bold uppercase text-slate-900 dark:text-slate-100' },
  action: { labelKey: 'script.action', shortcut: 'Act', shortcutKey: 'scheduleScript.element.actionBadge', color: 'text-slate-700 dark:text-slate-300 border-slate-300 dark:border-slate-600/40 bg-slate-100 dark:bg-slate-800/20', indentClass: 'text-slate-800 dark:text-slate-200' },
  character: { labelKey: 'script.character', shortcut: 'Char', shortcutKey: 'scheduleScript.element.characterBadge', color: 'text-emerald-700 dark:text-emerald-400 border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/20', indentClass: 'font-bold uppercase text-emerald-800 dark:text-emerald-300' },
  parenthetical: { labelKey: 'script.parentheticalTab', shortcut: '(Tab)', color: 'text-sky-700 dark:text-sky-400 border-sky-500/40 bg-sky-50 dark:bg-sky-950/20', indentClass: 'italic text-sky-800 dark:text-sky-300' },
  dialogue: { labelKey: 'script.dialogue', shortcut: 'Dia', shortcutKey: 'scheduleScript.element.dialogueBadge', color: 'text-violet-700 dark:text-violet-300 border-violet-500/40 bg-violet-50 dark:bg-violet-950/20', indentClass: 'text-slate-900 dark:text-slate-100' },
  transition: { labelKey: 'script.transition', shortcut: 'Trans', shortcutKey: 'scheduleScript.element.transitionBadge', color: 'text-rose-700 dark:text-rose-400 border-rose-500/40 bg-rose-50 dark:bg-rose-950/20', indentClass: 'font-bold uppercase text-rose-800 dark:text-rose-300' },
  shot: { labelKey: 'script.shotAngle', shortcut: 'Shot', shortcutKey: 'scheduleScript.element.shotBadge', color: 'text-yellow-700 dark:text-yellow-400 border-yellow-500/40 bg-yellow-50 dark:bg-yellow-950/20', indentClass: 'font-bold uppercase text-yellow-800 dark:text-yellow-200' },
  note: { labelKey: 'top.note', shortcut: '[[ ]]', color: 'text-slate-400 border-slate-300 dark:border-slate-700/40 bg-slate-50 dark:bg-slate-900/40', indentClass: 'italic text-slate-400' },
  'page-break': { labelKey: 'script.pageBreak', shortcut: '===', color: 'text-slate-500 border-slate-300 dark:border-slate-700/40', indentClass: 'text-center opacity-40 text-xs py-2' },
};

/**
 * The suggestion dropdown's contents, tagged by which catalogue produced them.
 * Item types are derived from the suggestion functions so they cannot drift
 * from the catalogues they come out of.
 */
/** What a line's suggestion list offers: each item knows the text it would leave on the line. */
interface LineSuggestions {
  lineId: string;
  label: string;
  tone: 'amber' | 'emerald' | 'sky' | 'slate';
  uppercase: boolean;
  items: Array<Suggestion & { apply: string }>;
}

/** Screenplay files the panel imports, by picker or by drop. */
const SCRIPT_FILE = /\.(pdf|docx|celtx|html?|fdx|fountain|spmd|txt)$/i;

/** Final Draft's element list, offered by Enter on an empty line (1–7 pick one). */
const ELEMENT_MENU: Array<{ type: ScriptElementType; labelKey: I18nKey }> = [
  { type: 'scene', labelKey: 'script.sceneHeading' },
  { type: 'action', labelKey: 'script.action' },
  { type: 'character', labelKey: 'script.character' },
  { type: 'parenthetical', labelKey: 'script.parenthetical' },
  { type: 'dialogue', labelKey: 'script.dialogue' },
  { type: 'transition', labelKey: 'script.transition' },
  { type: 'shot', labelKey: 'search.detail.shot' },
];

/** Preset lists offered on transition, shot and parenthetical lines. */
const LINE_PRESETS: Partial<Record<ScriptElementType, { presets: readonly string[]; labelKey: I18nKey; tone: LineSuggestions['tone'] }>> = {
  transition: { presets: TRANSITIONS, labelKey: 'script.transitions', tone: 'slate' },
  shot: { presets: SHOT_CALLS, labelKey: 'script.shotCalls', tone: 'slate' },
  parenthetical: { presets: PARENTHETICALS, labelKey: 'script.parentheticals', tone: 'sky' },
};

export const ScriptPanel: React.FC = () => {
  const { t } = useLanguage();
  const { activeSetup, scriptLines, scriptTitle, allScriptMarks, allShots, setupIdForMark, setActiveSetupId, selectedShotId, selectShot, createShotFromScriptRange, linkShotToScriptRange, scriptLinkShotId, cancelScriptLinking, updateScriptMark, setLiningDescription, deleteScriptMark, setScriptLines, setSceneNumbersLocked, avScriptRows, setAVScriptRows, scriptFormatMode, setScriptFormatMode, displaySettings, project, runCommand } = useFloorPlan();
  const { openExportModal, theme } = useWorkspaceUI();
  const { confirm, notice } = useDialogs();

  /**
   * Every write to the script goes through here so breakdown elements cannot
   * outlive the lines they were tagged from.
   *
   * Wrapping the context action rather than pruning at each of the dozen call
   * sites (delete a line, omit a scene, re-import, paste over the lot) is what
   * makes this hold for the next one somebody adds. Lines parked inside an
   * omitted scene's `omittedBody` count as alive: the scene can be restored,
   * and losing its props on the way out and back would be a silent edit.
   */

  const isLight = theme === 'light';
  const lines = scriptLines;
  const sceneNumbersLocked = project.sceneNumbersLocked === true;
  const marks = allScriptMarks;

  const fileRef = useRef<HTMLInputElement>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const lineRefs = useRef<Map<string, HTMLElement>>(new Map());
  const anchorRef = useRef<string | null>(null);
  const focusRef = useRef<string | null>(null);

  const [activeTab, setActiveTab] = useState<ScriptWorkspaceView>(scriptFormatMode || 'lined_coverage');
  const [fountainViewMode, setFountainViewMode] = useState<'page' | 'raw'>('page');
  const [rawFountainText, setRawFountainText] = useState('');
  const [activeEditingLineId, setActiveEditingLineId] = useState<string | null>(null);
  const [writingToolsOpen, setWritingToolsOpen] = useState(false);
  const [writingSelection, setWritingSelection] = useState<WritingSelection | null>(null);

  const [focusMode, setFocusMode] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [autoFontSize, setAutoFontSize] = useState(12);
  const [anchorId, setAnchorId] = useState<string | null>(null);
  const [focusId, setFocusId] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [description, setDescription] = useState('');
  const [shotSize, setShotSize] = useState<ShotSize>('MS');
  const [textSelection, setTextSelection] = useState<{
    startLineId: string;
    startOffset: number;
    endLineId: string;
    endOffset: number;
    text: string;
  } | null>(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [isFileDragOver, setIsFileDragOver] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const [pendingRevision, setPendingRevision] = useState<{
    raw: string;
    name: string;
    comparison: ScriptRevisionComparison;
    lineDiff: DraftComparison;
  } | null>(null);

  const fontSize = autoFontSize * zoom;
  const indexById = useMemo(() => {
    const map = new Map<string, number>();
    lines.forEach((line, index) => map.set(line.id, index));
    return map;
  }, [lines]);

  const selectedMark = useMemo(
    () => marks.find((mark) => mark.shotId === selectedShotId) || null,
    [marks, selectedShotId]
  );
  const selectedShot = useMemo(
    () => allShots.find((shot) => shot.id === selectedShotId) || null,
    [allShots, selectedShotId]
  );

  // Script intelligence: character/location autocomplete (plan §12)
  const locationCatalog = useMemo(() => {
    const seen = new Map<string, { name: string; aliases?: string[] }>();
    (project.locations || []).forEach((location) => {
      seen.set(location.name.toLowerCase(), { name: location.name, aliases: location.aliases });
    });
    lines.forEach((line) => {
      if (line.type !== 'scene') return;
      const parsed = parseSceneHeading(line.text || '');
      if (!parsed.location) return;
      const key = parsed.location.toLowerCase();
      if (!seen.has(key)) seen.set(key, { name: parsed.location });
    });
    return Array.from(seen.values());
  }, [lines, project.locations]);
  /** Every location and set name the heading picker offers, project locations first. */
  const locationNames = useMemo(() => locationCatalog.map((location) => location.name), [locationCatalog]);
  /** Times of day this screenplay already uses beyond the presets ("LATE AFTERNOON"). */
  const scriptTimesOfDay = useMemo(
    () => customTimesIn(lines.filter((line) => line.type === 'scene').map((line) => line.text || '')),
    [lines],
  );
  const [suggest, setSuggest] = useState<{ lineId: string; kind: 'character' | 'location' | 'preset' } | null>(null);
  const [suggestIndex, setSuggestIndex] = useState(0);
  /** Open (or refresh) the suggestions for a line after a typed change. */
  const openSuggest = (lineId: string, kind: 'character' | 'location' | 'preset') => {
    setSuggest({ lineId, kind });
    setSuggestIndex(0);
  };
  // The list belongs to the line being edited. Without this it kept pointing
  // at the line it was opened on: pressing Enter to start an action line left
  // the location suggestions hanging under the scene heading above, with no
  // way to dismiss them short of Escape on a field no longer focused.
  const lineSuggestions = useMemo((): LineSuggestions | null => {
    if (!suggest || suggest.lineId !== activeEditingLineId) return null;
    const line = lines.find((l) => l.id === suggest.lineId);
    if (!line) return null;
    const text = line.text || '';
    let list: LineSuggestions;
    if (suggest.kind === 'character') {
      const extensionQuery = cueExtensionQuery(text);
      list = extensionQuery !== null
        ? {
            lineId: line.id, label: t('script.cueExtensions'), tone: 'emerald', uppercase: true,
            items: matchingPresets(CUE_EXTENSIONS, extensionQuery).map((extension) => ({
              key: extension, label: `(${extension})`, apply: completeCueExtension(text, extension),
            })),
          }
        : {
            lineId: line.id, label: t('script.characters'), tone: 'emerald', uppercase: true,
            items: suggestCharacters(buildCharacterCatalog(lines.filter(({ id }) => id !== line.id)), text)
              .filter((c) => c.canonicalName !== text.trim().toUpperCase())
              .map((c) => ({
                key: c.id, label: c.canonicalName, apply: c.canonicalName,
                ...((c.aliases?.length ?? 0) > 0 ? { hint: t('script.akaAlias', { alias: c.aliases?.[0] }) } : {}),
              })),
          };
    } else if (suggest.kind === 'location') {
      const query = sceneHeadingLocationQuery(text);
      list = {
        lineId: line.id, label: t('workspace.short.locations'), tone: 'amber', uppercase: true,
        items: suggestLocations(locationCatalog, query)
          .filter((l) => l.name.toLowerCase() !== query.trim().toLowerCase())
          .map((l) => ({ key: l.name, label: l.name, apply: withHeadingLocation(text, l.name) })),
      };
    } else {
      const presets = LINE_PRESETS[line.type || 'action'];
      if (!presets) return null;
      list = {
        lineId: line.id, label: t(presets.labelKey), tone: presets.tone, uppercase: line.type !== 'parenthetical',
        items: matchingPresets(presets.presets, text).map((preset) => ({ key: preset, label: preset, apply: preset })),
      };
    }
    return list.items.length > 0 ? list : null;
  }, [suggest, activeEditingLineId, lines, locationCatalog, t]);

  /*
   * Enter on an empty line opens the element list, as in Final Draft: ↑ ↓ or
   * 1–7 choose, Enter or Tab apply, Esc closes, and typing closes it too. The
   * highlighted row starts on the element plain Enter would choose.
   */
  const [elementMenu, setElementMenu] = useState<{ lineId: string; index: number } | null>(null);
  useEffect(() => {
    setElementMenu((menu) => (menu && menu.lineId !== activeEditingLineId ? null : menu));
  }, [activeEditingLineId]);
  const handleElementMenuKeys = (event: React.KeyboardEvent, line: ScriptLine): boolean => {
    if (!elementMenu || elementMenu.lineId !== line.id) return false;
    const count = ELEMENT_MENU.length;
    const digit = /^[1-7]$/.test(event.key) ? Number(event.key) - 1 : -1;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setElementMenu({ lineId: line.id, index: (elementMenu.index + step + count) % count });
      return true;
    }
    if (event.key === 'Enter' || event.key === 'Tab' || digit >= 0) {
      event.preventDefault();
      setElementMenu(null);
      changeLineType(line.id, ELEMENT_MENU[digit >= 0 ? digit : elementMenu.index].type);
      return true;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      setElementMenu(null);
      return true;
    }
    // Typing closes the list and types as usual.
    setElementMenu(null);
    return false;
  };

  /** ↑ ↓ / Enter / Tab / Esc on a line whose suggestion list is open. True when the key was used. */
  const handleSuggestionKeys = (event: React.KeyboardEvent, line: ScriptLine): boolean => {
    if (handleElementMenuKeys(event, line)) return true;
    if (!lineSuggestions || lineSuggestions.lineId !== line.id) return false;
    const count = lineSuggestions.items.length;
    const action = suggestionKeyAction(event, count);
    if (!action) return false;
    event.preventDefault();
    if (action === 'next') setSuggestIndex((index) => (index + 1) % count);
    else if (action === 'previous') setSuggestIndex((index) => (index - 1 + count) % count);
    else if (action === 'pick') {
      const chosen = lineSuggestions.items[Math.min(suggestIndex, count - 1)].apply;
      const index = lines.findIndex((l) => l.id === line.id);
      if (line.type === 'character' && event.key === 'Enter' && index !== -1) {
        // Taking a name with Enter also moves on to its dialogue, as in Final Draft.
        const dialogueId = createId('sl');
        setScriptLines([
          ...lines.slice(0, index),
          { ...line, text: chosen.toUpperCase() },
          { id: dialogueId, lineNumber: index + 2, text: '', type: 'dialogue', sceneNumber: line.sceneNumber },
          ...lines.slice(index + 1),
        ]);
        setActiveEditingLineId(dialogueId);
      } else {
        updateLine(line.id, chosen);
      }
      setSuggest(null);
    } else setSuggest(null);
    return true;
  };

  const renderSuggestions = (line: ScriptLine) =>
    elementMenu && elementMenu.lineId === line.id ? (
      <SuggestionList
        label={t('script.element17')}
        tone="slate"
        uppercase={false}
        items={ELEMENT_MENU.map((entry, index) => ({ key: entry.type, label: `${index + 1}  ${t(entry.labelKey)}` }))}
        highlight={elementMenu.index}
        onPick={(item) => {
          setElementMenu(null);
          changeLineType(line.id, item.key as ScriptElementType);
        }}
      />
    ) : lineSuggestions && lineSuggestions.lineId === line.id ? (
      <SuggestionList
        label={lineSuggestions.label}
        tone={lineSuggestions.tone}
        uppercase={lineSuggestions.uppercase}
        items={lineSuggestions.items}
        highlight={Math.min(suggestIndex, lineSuggestions.items.length - 1)}
        onPick={(item) => {
          const chosen = lineSuggestions.items.find((candidate) => candidate.key === item.key);
          if (chosen) updateLine(line.id, chosen.apply);
          setSuggest(null);
        }}
      />
    ) : null;

  /**
   * Move the caret to another line from the keyboard. Every line's input
   * stays mounted, so focus has to be moved by hand (autoFocus only fires on
   * mount); `column` keeps the caret roughly where it was.
   */
  const focusLine = (lineId: string, column: number | 'end') => {
    setActiveEditingLineId(lineId);
    requestAnimationFrame(() => {
      const input = document.querySelector<HTMLInputElement>(`[data-line-input="${CSS.escape(lineId)}"]`);
      if (!input) return;
      input.focus();
      const position = column === 'end' ? input.value.length : Math.min(column, input.value.length);
      input.setSelectionRange(position, position);
    });
  };

  useEffect(() => {
    if (activeTab !== 'reports' && activeTab !== 'title_page' && scriptFormatMode && scriptFormatMode !== activeTab) {
      setActiveTab(scriptFormatMode);
    }
    // Deliberately keyed on scriptFormatMode alone. This is a one-way sync:
    // changing the stored format switches the tab. Depending on activeTab too
    // would re-run whenever the user picked a different tab and yank them back.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scriptFormatMode]);

  const handleTabSwitch = (mode: ScriptFormatMode) => {
    setActiveTab(mode);
    setScriptFormatMode(mode);
  };

  useEffect(() => {
    if (lines.length > 0 && fountainViewMode === 'raw') {
      setRawFountainText(serializeToFountain(lines, scriptTitle, project.titlePage));
    }
    // Snapshot the script as Fountain at the MOMENT the raw view opens.
    // Depending on `lines` would re-serialise on every edit and discard
    // whatever the user has typed into the raw textarea.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fountainViewMode]);

  const importRaw = (raw: string, name: string, markRevision?: number) => {
    // Re-importing a revised draft keeps linings and scheduled scenes attached
    // to the lines that survived (ids are reconciled, not minted afresh).
    const reconciled = reconcileScriptLineIds(parseScreenplay(raw, name), lines);
    // A revised draft stars the lines it changed, in its revision colour.
    const parsed = markRevision === undefined
      ? reconciled
      : markRevisedLines(reconciled, new Map(lines.map((line) => [line.id, line.text] as const)), markRevision);
    // A script that arrives with a cover keeps it — title, credit, author and
    // draft used to be stripped at the door and thrown away.
    // Final Draft keeps its cover, page setup and revision sets around the body.
    const fdx = parseFdxDocument(raw);
    const cover = parseScreenplayTitlePage(raw) ?? fdx.titlePage ?? null;
    const firstScript = lines.length === 0;
    // An imported script's scenes do not each get a setup (see above).
    importingScriptRef.current = true;
    setScriptLines(parsed, {
      scriptTitle: cover?.title?.trim() || name,
      scriptText: raw,
      ...(cover ? { titlePage: cover } : {}),
    });
    // A first script brings its paper and (CONT'D) setting, and the colour its
    // revision marks are in, unless the project already chose them.
    if (firstScript && fdx.layout && !project.screenplayLayout && (fdx.layout.paper || fdx.layout.autoContd === false || fdx.layout.format || fdx.layout.sceneContinued)) {
      runCommand(setScreenplayLayoutCommand, { layout: fdx.layout }, { domain: 'script' });
    }
    if (firstScript && markRevision === undefined && fdx.activeRevision !== undefined && project.scriptRevisionColor === undefined) {
      runCommand(setScriptRevisionColorCommand, { index: fdx.activeRevision }, { domain: 'script' });
    }
    // A Final Draft file tagged in its Tagger brings its breakdown along.
    const tagged = parseFdxTags(raw);
    if (tagged.length > 0) {
      const lineIds = fdxTagLineIds(tagged, parsed);
      runCommand(updateBreakdownItemsCommand, {
        update: (items) => tagged.reduce((next, element, index) => tagBreakdownItem(next, {
          category: element.category,
          name: element.name,
          scriptLineIds: lineIds[index],
          ...(element.sourceCategory ? { notes: `Final Draft category: ${element.sourceCategory}` } : {}),
        }), items),
        description: `Import ${tagged.length} breakdown element${tagged.length === 1 ? '' : 's'} from Final Draft`,
      }, { domain: 'script' });
    }
    clearSelection();
  };

  /**
   * A first script goes straight in. Anything arriving on top of an existing
   * one — imported or pasted — is a new draft: compared first, then applied
   * with its changes marked and the old draft kept in revision history.
   */
  const stageImport = (raw: string, name: string) => {
    if (lines.length === 0) {
      importRaw(raw, name);
      return;
    }
    const incoming = parseScreenplay(raw, name);
    setPendingRevision({
      raw,
      name,
      comparison: compareScriptRevisions(lines, incoming),
      lineDiff: compareDrafts(lines, incoming),
    });
  };

  const loadScript = (file: File) => {
    // PDF, Word, Celtx and HTML scripts are converted first (loaded on demand).
    if (/\.(pdf|docx|celtx|html?)$/i.test(file.name)) {
      void import('../../utils/screenplayImport')
        .then(({ convertScreenplayFile }) => convertScreenplayFile(file))
        .then((converted) => {
          if (converted) {
            stageImport(converted.raw, converted.name);
            const damaged = converted.damagedPages ?? [];
            if (damaged.length > 0) {
              void notice({
                title: t('script.somePagesCouldNotBeReadIn'),
                message: t('script.thePDFIsDamagedOnPagesPages', { pages: damaged.join(', ') }),
              });
            }
          }
          else void notice({ title: t('script.noScreenplayFound'), message: t('script.nameHasNoScreenplayTextThisApp', { name: file.name }) });
        })
        .catch(() => notice({ title: t('script.couldNotReadTheFile'), message: t('script.nameCouldNotBeOpenedAsA', { name: file.name }) }));
      return;
    }
    void file.arrayBuffer()
      .then((buffer) => stageImport(decodeImportedText(new Uint8Array(buffer)), file.name))
      .catch(() => notice({ title: t('script.couldNotReadTheFile'), message: t('script.nameCouldNotBeOpenedAsA', { name: file.name }) }));
  };

  const applyPendingRevision = () => {
    if (!pendingRevision) return;
    const { comparison, name, raw } = pendingRevision;
    runCommand(addScriptRevisionCommand, {
      revision: {
          id: createId('script-revision'),
          createdAt: new Date().toISOString(),
          sourceFileName: name,
          scriptTitle: scriptTitle || 'Screenplay',
          scriptText:
            serializeToFountain(lines, scriptTitle || 'Screenplay', project.titlePage),
          summary: {
            added: comparison.added,
            removed: comparison.removed,
            changed: comparison.changed,
            unchanged: comparison.unchanged,
          },
      },
    }, { domain: 'script' });
    // The new draft goes out on the next colour in the sequence.
    const nextColor = currentRevisionColor(project).index + 1;
    if (project.scriptRevisionColor !== undefined) {
      runCommand(setScriptRevisionColorCommand, { index: nextColor }, { domain: 'script' });
    }
    importRaw(raw, name, nextColor);
    setPendingRevision(null);
  };

  const exportFdxFile = () => {
    const xml = serializeToFdx(lines, {
      title: scriptTitle,
      titlePage: project.titlePage,
      layout: project.screenplayLayout,
      revisionIndex: currentRevisionColor(project).index,
    });
    downloadText(xml, `${safeFileName(scriptTitle, 'screenplay').toLowerCase()}.fdx`, { type: 'application/xml;charset=utf-8' });
  };

  const exportFountainFile = () => {
    const content = serializeToFountain(lines, scriptTitle || 'Untitled Screenplay', project.titlePage);
    // Was a detached anchor (nothing downloads in Firefox) with a sanitiser
    // that replaced whitespace and nothing else, so a title with a colon or a
    // slash in it produced a filename the filesystem refuses.
    downloadText(content, `${safeFileName(scriptTitle, 'screenplay').toLowerCase()}.fountain`, {
      type: 'text/plain;charset=utf-8',
    });
  };

  const exportAVScriptCSV = () => {
    const rows = avScriptRows || [];
    let csv = 'Shot Number,Shot Name,Shot Size,Video / Visuals,Audio / VO / Dialogue,Est. Seconds\n';
    rows.forEach((r) => {
      const v = `"${(r.video || '').replace(/"/g, '""')}"`;
      const a = `"${(r.audio || '').replace(/"/g, '""')}"`;
      csv += `${avRowNumber(r, allShots)},"${r.shotName || ''}",${r.shotSize || ''},${v},${a},${r.durationSec || ''}\n`;
    });
    // Named after the production rather than a timestamp: three exports in a
    // row used to produce three files nobody could tell apart.
    downloadCsv(csv, `${safeFileName(project.title, 'production')}_AV_Script.csv`, {
      excelBom: true,
    });
  };

  const handleClearScreenplay = () => {
    void confirm({
      title: t('script.clearScreenplay'),
      message: t('script.areYouSureYouWantToClear'),
      confirmLabel: t('script.clear2'),
      danger: true,
    }).then((confirmed) => {
      if (!confirmed) return;
      setScriptLines([], { scriptTitle: '', scriptText: '' });
      clearSelection();
      setRawFountainText('');
      setActiveEditingLineId(null);
    });
  };

  const handleClearAVScript = () => {
    void confirm({
      title: t('script.clearAVScript'),
      message: t('script.areYouSureYouWantToClear2'),
      confirmLabel: t('script.clear2'),
      danger: true,
    }).then((confirmed) => {
      if (!confirmed) return;
      setAVScriptRows([]);
    });
  };

  /*
   * A scene written here also gets a floor-plan setup — named after its
   * heading, with one example camera — so the plan and shot list keep up with
   * the script. Only scenes written in this editor: importing a whole
   * screenplay must not fill the plan with dozens of setups (Reports →
   * Scenes has "Create setups" for that). The setup is made once the heading
   * names a location and the writer has moved on from it, so a half-typed
   * heading never creates one, and never when the scene number already has a
   * setup.
   */
  /*
   * A set typed into a heading that no project location answers to becomes a
   * location of its own once the writer moves on from the heading — so it is
   * in the Locations tab, ready for an address, and the heading is linked.
   * Only headings edited here: an imported script does not fill the tab.
   */
  const editedHeadingIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const edited = editedHeadingIdsRef.current;
    if (edited.size === 0) return;
    const names: string[] = [];
    for (const id of [...edited]) {
      if (id === activeEditingLineId) continue; // still being written
      edited.delete(id);
      const line = lines.find((candidate) => candidate.id === id);
      if (!line || line.type !== 'scene' || line.omitted) continue;
      const location = parseSceneHeading(line.text || '').location?.trim();
      if (!location || /^LOCATION$/i.test(location)) continue;
      if (locationForSetName(project.locations ?? [], location)) continue;
      if (!names.some((name) => name.toLowerCase() === location.toLowerCase())) names.push(location);
    }
    if (names.length === 0) return;
    runCommand(setLocationsCommand, {
      update: (current) => [
        ...current,
        ...names
          .filter((name) => !locationForSetName(current, name))
          .map((name) => ({ id: createId('loc'), name, type: 'location' as const, referenceAssetIds: [] })),
      ],
      description: names.length === 1 ? `Add location ${names[0]}` : `Add ${names.length} locations`,
    }, { domain: 'script' });
    // runCommand is stable in effect; the inputs that decide are listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEditingLineId, lines, project.locations]);

  const knownHeadingIdsRef = useRef<Set<string> | null>(null);
  const pendingSetupHeadingsRef = useRef<Set<string>>(new Set());
  const importingScriptRef = useRef(false);
  useEffect(() => {
    const ids = new Set(lines.filter((line) => line.type === 'scene').map((line) => line.id));
    if (knownHeadingIdsRef.current && !importingScriptRef.current) {
      for (const id of ids) if (!knownHeadingIdsRef.current.has(id)) pendingSetupHeadingsRef.current.add(id);
    }
    importingScriptRef.current = false;
    knownHeadingIdsRef.current = ids;
  }, [lines]);
  // A scene written here gets an empty plan in the canvas's scene list at
  // once — not when its heading is left, which never happens when the next
  // thing you do is look at the canvas. The plan is linked to the heading, so
  // it follows the scene and takes its slugline as it is typed
  // (useScriptSetupSync). A plan already there for that scene number (drawn on
  // the canvas first) is linked instead of doubled.
  useEffect(() => {
    const pending = pendingSetupHeadingsRef.current;
    if (pending.size === 0) return;
    const createFor: string[] = [];
    for (const id of [...pending]) {
      const line = lines.find((candidate) => candidate.id === id);
      if (!line || line.type !== 'scene' || line.omitted) {
        pending.delete(id);
        continue;
      }
      if (!(project.scriptScenes ?? []).some((candidate) => candidate.id === id)) continue;
      pending.delete(id);
      createFor.push(id);
    }
    if (createFor.length > 0) {
      runCommand(syncSetupsWithScriptCommand, { createFor, makeSetup: (scene) => setupForScriptScene(scene) }, { domain: 'script' });
    }
    // runCommand is stable in effect; the inputs that decide are listed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, project.scriptScenes, project.setups]);

  const handleStartBlankScreenplay = () => {
    const blankId = createId('sl');
    const initialLine: ScriptLine = {
      id: blankId,
      lineNumber: 1,
      text: 'INT. LOCATION - DAY',
      type: 'scene',
      isSceneHeading: true,
      sceneNumber: '1',
    };
    setScriptLines([initialLine], { scriptTitle: 'Untitled Screenplay', scriptText: 'INT. LOCATION - DAY\n' });
    setActiveEditingLineId(blankId);
    handleTabSwitch('screenplay');
    clearSelection();
  };

  useEffect(() => {
    const element = scrollRef.current;
    if (!element) return;
    const measure = () => {
      const available = element.clientWidth - 48;
      if (available <= 0) return;
      const laneMargin = Math.max((marks.length ? 3 : 1), 2) * LANE_WIDTH + 40;
      const targetTextWidth = Math.max(180, available - laneMargin);
      const calculated = targetTextWidth / (PAGE_COLUMNS * 0.60);
      setAutoFontSize(Math.max(11, Math.min(24, Math.round(calculated * 10) / 10)));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [marks.length, activeTab]);

  const selection = useMemo(() => {
    if (!anchorId || !focusId) return null;
    const a = indexById.get(anchorId);
    const b = indexById.get(focusId);
    if (a === undefined || b === undefined) return null;
    return { from: Math.min(a, b), to: Math.max(a, b) };
  }, [anchorId, focusId, indexById]);

  const effectiveRange = useMemo(() => {
    if (textSelection) {
      const a = indexById.get(textSelection.startLineId);
      const b = indexById.get(textSelection.endLineId);
      if (a === undefined || b === undefined) return null;
      const flipped = a > b;
      return {
        from: Math.min(a, b),
        to: Math.max(a, b),
        startOffset: flipped ? textSelection.endOffset : textSelection.startOffset,
        endOffset: flipped ? textSelection.startOffset : textSelection.endOffset,
        text: textSelection.text,
        partial: true,
      };
    }
    if (!selection) return null;
    return { ...selection, startOffset: undefined, endOffset: undefined, text: undefined, partial: false };
  }, [textSelection, selection, indexById]);

  /** Every script line the selection touches — what a tagged element points at. */
  const selectedLineIds = useMemo(() => {
    if (!effectiveRange) return [];
    return lines.slice(effectiveRange.from, effectiveRange.to + 1).map((line) => line.id);
  }, [effectiveRange, lines]);

  /**
   * The selection as one range per line, which is what a breakdown tag stores.
   *
   * Only the first and last line of a multi-line selection are partial; the
   * ones between are covered end to end, so they carry no offsets and read as
   * "the whole line". A whole-line selection (dragging down the gutter rather
   * than through the text) yields no offsets at all, which is honest — the
   * user picked lines, not words.
   */
  const selectedRanges = useMemo<BreakdownSourceRange[]>(() => {
    if (!effectiveRange) return [];
    return lines.slice(effectiveRange.from, effectiveRange.to + 1).map((line, offsetIndex) => {
      const index = effectiveRange.from + offsetIndex;
      if (!effectiveRange.partial) return { lineId: line.id };
      const start = index === effectiveRange.from ? effectiveRange.startOffset ?? 0 : 0;
      const end = index === effectiveRange.to ? effectiveRange.endOffset ?? line.text.length : line.text.length;
      return start <= 0 && end >= line.text.length
        ? { lineId: line.id }
        : { lineId: line.id, startOffset: start, endOffset: end };
    });
  }, [effectiveRange, lines]);

  const breakdownItems = useMemo(() => project.breakdownItems ?? [], [project.breakdownItems]);

  /** Elements already tagged anywhere in the selection — the untag list. */
  const taggedInSelection = useMemo(
    () => breakdownItemsForLines(breakdownItems, selectedLineIds),
    [breakdownItems, selectedLineIds],
  );

  const [highlightedBreakdownItemId, setHighlightedBreakdownItemId] = useState<string | null>(null);

  // Script highlighter (colour coding by department, character or location).
  const [highlightMode, setHighlightModeState] = useState<HighlightMode>(() =>
    readUiPref<HighlightMode>('script_highlight', ['off', 'breakdown', 'characters', 'locations'], 'off'),
  );
  const [highlightFocus, setHighlightFocus] = useState<string | null>(null);
  const setHighlightMode = (mode: HighlightMode) => {
    setHighlightModeState(mode);
    writeUiPref('script_highlight', mode);
  };
  const scriptBreakdown = useMemo(
    () => cachedScriptBreakdown(lines, project.characters, project.locations, project.screenplayLayout),
    [lines, project.characters, project.locations, project.screenplayLayout],
  );
  // Page numbers (locked or fresh) for the page markers and the page count.
  const pageLayout = useMemo(() => screenplayLayoutOptions(project.screenplayLayout), [project.screenplayLayout]);
  const pageInfo = useMemo(() => pageLabels(lines, project.scriptPageLock, pageLayout), [lines, project.scriptPageLock, pageLayout]);
  const pageStartMap = useMemo(() => new Map(pageInfo.starts.map((start) => [start.lineId, start.label] as const)), [pageInfo]);
  // What the printed page adds to cues: (CONT'D) and dual-dialogue columns.
  const autoContdIds = useMemo(
    () => (pageLayout.autoContd ? autoContdCueIds(lines) : new Set<string>()),
    [lines, pageLayout.autoContd],
  );
  const dualSides = useMemo(() => dualDialogueSides(lines), [lines]);
  const scenePageEighths = useMemo(
    () => new Map(scriptBreakdown.scenes.flatMap((scene) =>
      scene.pageLengthEighths === undefined ? [] : [[scene.id, scene.pageLengthEighths] as const])),
    [scriptBreakdown],
  );
  const highlights = useMemo(() => {
    const sceneLocation = new Map<string, { key: string; label: string }>();
    for (const location of scriptBreakdown.locations) {
      for (const scene of location.scenes) sceneLocation.set(scene.id, { key: location.key, label: location.name });
    }
    return deriveLineHighlights(lines, {
      mode: highlightMode,
      characters: scriptBreakdown.characters,
      sceneLocation,
      focusKey: highlightFocus,
    });
  }, [lines, highlightMode, highlightFocus, scriptBreakdown]);
  const setCharacterHighlightColor = (characterId: string, color: string) => {
    runCommand(setCharacterColorCommand, { characterId, color, fallbackCharacters: scriptBreakdown.characters }, { domain: 'script' });
  };

  /**
   * Untag every line of the selection at once. Untagging one line of a phrase
   * that spans two would leave half a mark on the page, which reads as a bug
   * rather than a partial edit.
   */
  const untagFromSelection = (itemId: string) => {
    runCommand(updateBreakdownItemsCommand, {
      update: (current) => selectedLineIds.reduce((next, lineId) => untagScriptLine(next, itemId, lineId), current),
      description: 'Untag the selection',
    }, { domain: 'script' });
  };

  const selectedSceneNumber = useMemo(() => {
    if (!effectiveRange) return undefined;
    for (let i = effectiveRange.from; i >= 0; i -= 1) {
      if (lines[i]?.sceneNumber) return lines[i].sceneNumber;
    }
    return undefined;
  }, [effectiveRange, lines]);

  const clearSelection = () => {
    setTextSelection(null);
    window.getSelection()?.removeAllRanges();
    anchorRef.current = null;
    focusRef.current = null;
    setAnchorId(null);
    setFocusId(null);
    setDescription('');
  };

  const handleLinePointerDown = (event: React.PointerEvent, lineId: string) => {
    if (activeTab === 'screenplay') {
      setActiveEditingLineId(lineId);
      return;
    }
    const anchor = anchorRef.current;
    const extend = event.shiftKey || (event.pointerType !== 'mouse' && !!anchor);
    if (extend && anchor) {
      focusRef.current = lineId;
      setFocusId(lineId);
      setTextSelection(null);
      return;
    }
    if (anchor === lineId && focusRef.current === lineId && !textSelection) {
      clearSelection();
      return;
    }
    anchorRef.current = lineId;
    focusRef.current = lineId;
    setAnchorId(lineId);
    setFocusId(lineId);
    setTextSelection(null);
    if (event.pointerType === 'mouse') setIsDragging(true);
  };

  // Drag-to-select across multiple script lines
  useEffect(() => {
    if (!isDragging) return;
    const onPointerMove = (e: PointerEvent) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const lineEl = el?.closest('[data-line-id]') as HTMLElement | null;
      const hoveredId = lineEl?.getAttribute('data-line-id');
      if (hoveredId && hoveredId !== focusRef.current) {
        focusRef.current = hoveredId;
        setFocusId(hoveredId);
      }
    };
    const onPointerUp = () => {
      setIsDragging(false);
    };
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [isDragging]);

  // Capture native text selection persistently into React state
  useEffect(() => {
    const handleMouseUp = () => {
      const sel = window.getSelection();
      if (!sel || sel.isCollapsed || !sel.rangeCount) return;
      const range = sel.getRangeAt(0);
      const container = scrollRef.current;
      if (!container || !container.contains(range.commonAncestorContainer)) return;

      const startNode = range.startContainer;
      const endNode = range.endContainer;
      const startEl = (startNode.nodeType === Node.ELEMENT_NODE ? (startNode as HTMLElement) : startNode.parentElement)?.closest('[data-line-id]');
      const endEl = (endNode.nodeType === Node.ELEMENT_NODE ? (endNode as HTMLElement) : endNode.parentElement)?.closest('[data-line-id]');

      const startLineId = startEl?.getAttribute('data-line-id');
      const endLineId = endEl?.getAttribute('data-line-id');

      if (startLineId && endLineId) {
        const selectedText = sel.toString();
        if (selectedText.trim()) {
          setTextSelection({
            startLineId,
            startOffset: range.startOffset,
            endLineId,
            endOffset: range.endOffset,
            text: selectedText,
          });
          anchorRef.current = startLineId;
          focusRef.current = endLineId;
          setAnchorId(startLineId);
          setFocusId(endLineId);
        }
      }
    };

    // Listen on the document, not on `scrollRef.current`. The ref is bound to
    // two different conditionally-rendered containers, so a tab switch
    // remounts the node and a listener attached to the old one goes with it —
    // lining a speech silently stopped working until the panel was reopened.
    // `handleMouseUp` reads `scrollRef.current` at event time and ignores
    // selections outside it, so document-level is safe. `pointerup` also
    // covers touch and pen, which `mouseup` did not; the frame of delay lets
    // the browser settle the selection first (touch selection handles land
    // after the pointer is up).
    let frame = 0;
    const handlePointerUp = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(handleMouseUp);
    };
    document.addEventListener('pointerup', handlePointerUp);
    document.addEventListener('keyup', handlePointerUp);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('keyup', handlePointerUp);
    };
  }, []);

  const stripParentheses = (text: string): string => {
    return text.replace(/^\s*\(+/, '').replace(/\)+\s*$/, '').trim();
  };

  const updateLine = (id: string, newText: string, newType?: ScriptElementType) => {
    const updated = lines.map((l) => {
      if (l.id !== id) return l;
      const targetType = newType ?? l.type ?? 'action';
      if (targetType === 'scene') editedHeadingIdsRef.current.add(id);
      let text = newText;
      if (targetType === 'parenthetical') {
        text = formatParenthetical(text);
      } else {
        if (l.type === 'parenthetical' || newType !== undefined) {
          text = stripParentheses(text);
        }
      }
      const edited = editScriptText(l, text);
      return {
        ...(['scene', 'character', 'transition', 'shot'].includes(targetType) ? uppercaseScriptText(edited) : edited),
        type: targetType,
        isSceneHeading: targetType === 'scene',
      };
    });
    setScriptLines(updated);
  };

  const changeLineType = (id: string, type: ScriptElementType) => {
    const target = lines.find((l) => l.id === id);
    if (!target) return;
    let text = target.text;
    if (type === 'parenthetical') {
      text = formatParenthetical(text);
    } else {
      text = stripParentheses(text);
    }
    updateLine(id, text, type);
  };

  /**
   * Dual dialogue: this cue's speech is set beside the speech before it. Only
   * a cue that directly follows another speech can be dual.
   */
  const toggleDualDialogue = (id: string) => {
    const index = lines.findIndex((l) => l.id === id);
    const target = lines[index];
    if (!target || target.type !== 'character') return;
    if (!target.dual && !canBeDual(index)) return;
    setScriptLines(lines.map((l) => {
      if (l.id !== id) return l;
      const next = { ...l };
      if (target.dual) delete next.dual;
      else next.dual = true;
      return next;
    }));
  };

  /** A cue can sit beside the speech directly above it (a cue, then its lines). */
  const canBeDual = (index: number): boolean => {
    let k = index - 1;
    while (k >= 0 && (lines[k].type === 'dialogue' || lines[k].type === 'parenthetical')) k -= 1;
    return k >= 0 && k < index - 1 && lines[k].type === 'character' && !lines[k].dual;
  };

  const toggleParentheticalOnLine = (id: string) => {
    const target = lines.find((l) => l.id === id);
    if (!target) return;
    if (target.type === 'parenthetical') {
      const inner = stripParentheses(target.text);
      updateLine(id, inner, 'dialogue');
    } else {
      updateLine(id, target.text || 'delivery instructions', 'parenthetical');
    }
  };

  const handleLineKeyDown = (e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>, line: ScriptLine, index: number) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && ['b', 'i', 'u'].includes(e.key.toLowerCase())) {
      e.preventDefault();
      const flag = ({ b: 'bold', i: 'italic', u: 'underline' } as const)[e.key.toLowerCase() as 'b' | 'i' | 'u'];
      const offset = Number(e.currentTarget.dataset.lineOffset ?? 0);
      try {
        const next = toggleTextStyle(line, offset + (e.currentTarget.selectionStart ?? 0), offset + (e.currentTarget.selectionEnd ?? 0), flag);
        if (next !== line) setScriptLines(lines.map((l) => l.id === line.id ? next : l));
      } catch (error) { void notice({ title: t('script.formattingLimit'), message: error instanceof Error ? error.message : t('script.formattingCouldNotBeApplied') }); }
      return;
    }
    // ↑ ↓ move between lines, keeping the caret's column; omitted headings
    // have no field and are stepped over.
    if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.altKey && !e.shiftKey && !e.ctrlKey && !e.metaKey) {
      // In a line that wraps, ↑ ↓ first move between its own rows.
      if (e.currentTarget instanceof HTMLTextAreaElement) {
        const { row, rows } = caretRow(line.text, elementColumns(line.type, dualSides.get(line.id)).width, e.currentTarget.selectionStart ?? 0);
        if ((e.key === 'ArrowUp' && row > 0) || (e.key === 'ArrowDown' && row < rows - 1)) return;
      }
      const step = e.key === 'ArrowDown' ? 1 : -1;
      for (let i = index + step; i >= 0 && i < lines.length; i += step) {
        const target = lines[i];
        if (target.type === 'scene' && target.omitted) continue;
        e.preventDefault();
        setSuggest(null);
        focusLine(target.id, e.currentTarget.selectionStart ?? 0);
        return;
      }
      return;
    }

    // Ctrl/⌘+D: dual dialogue on a cue (Final Draft's shortcut).
    if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'd' && line.type === 'character') {
      e.preventDefault();
      toggleDualDialogue(line.id);
      return;
    }

    // Final Draft's element flow (docs/typing-parity in ScriptCraft): Enter
    // and Tab at the end of a line start the next element, in an empty line
    // they change it, in the middle Enter splits and Tab changes it.
    const type = (line.type || 'action') as ScriptElementType;
    const input = e.currentTarget;
    const caret = input.selectionStart ?? line.text.length;
    const caretEnd = input.selectionEnd ?? caret;
    const trimmed = line.text.trim();
    const empty = !trimmed || trimmed === '()' || trimmed === '(delivery instructions)';
    // Scene headings are composed from pickers and never split; a caret just
    // before a parenthetical's closing ")" counts as its end.
    const atEnd =
      type === 'scene' ||
      caret >= line.text.trimEnd().length ||
      (type === 'parenthetical' && caret >= line.text.trimEnd().length - 1);

    const insertAfter = (nextType: ScriptElementType, text = '') => {
      const newLineId = createId('sl');
      const newLine: ScriptLine = {
        id: newLineId,
        lineNumber: index + 2,
        text: nextType === 'parenthetical' && !text ? '()' : text,
        type: nextType,
        // A new heading arrives unnumbered: the numbering regime gives it 3A
        // when locked, or its position when not (domain/script/numbering.ts).
        sceneNumber: nextType === 'scene' ? undefined : line.sceneNumber,
        isSceneHeading: nextType === 'scene',
      };
      setScriptLines([...lines.slice(0, index + 1), newLine, ...lines.slice(index + 1)]);
      if (nextType === 'parenthetical' && !text) focusLine(newLineId, 1);
      else if (text) focusLine(newLineId, 0);
      else setActiveEditingLineId(newLineId);
    };

    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        changeLineType(line.id, SHIFT_TAB_CHANGES[type] ?? 'action');
        return;
      }
      if (!empty && atEnd) insertAfter(TAB_NEW[type] ?? 'character');
      else changeLineType(line.id, TAB_CHANGES[type] ?? 'character');
      return;
    }

    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (empty) {
        const target = ENTER_EMPTY_CHANGES[type] ?? 'action';
        setSuggest(null);
        setElementMenu({ lineId: line.id, index: Math.max(0, ELEMENT_MENU.findIndex((entry) => entry.type === target)) });
        return;
      }
      if (atEnd) {
        insertAfter(ENTER_NEW[type] ?? 'action');
        return;
      }
      if (caret === 0 && caretEnd === 0) {
        // At the start: an empty line of the same kind above.
        const newLine: ScriptLine = { id: createId('sl'), lineNumber: index + 1, text: '', type, sceneNumber: line.sceneNumber };
        setScriptLines([...lines.slice(0, index), newLine, ...lines.slice(index)]);
        focusLine(line.id, 0);
        return;
      }
      // In the middle: split; the tail keeps the element.
      const head = line.text.slice(0, caret).trimEnd();
      const tail = line.text.slice(caretEnd).trimStart();
      const newLineId = createId('sl');
      const tailStart = caretEnd + line.text.slice(caretEnd).length - tail.length;
      const tailLine: ScriptLine = { ...sliceScriptLine(line, tailStart, line.text.length), id: newLineId, lineNumber: index + 2, type, sceneNumber: line.sceneNumber, bookmark: undefined, structure: undefined, alternates: undefined };
      const headLine = sliceScriptLine(line, 0, head.length);
      setScriptLines([
        ...lines.slice(0, index),
        type === 'parenthetical' ? editScriptText(headLine, formatParenthetical(head)) : headLine,
        type === 'parenthetical' ? editScriptText(tailLine, formatParenthetical(tail)) : tailLine,
        ...lines.slice(index + 1),
      ]);
      focusLine(newLineId, type === 'parenthetical' ? 1 : 0);
      return;
    }

    if (e.key === 'Backspace' && (!line.text || (type === 'parenthetical' && line.text.trim() === '()' && caret <= 1))) {
      if (lines.length <= 1) return;
      e.preventDefault();
      const prevLine = lines[index - 1];
      const filtered = removeLineOrOmit(lines, line.id);
      setScriptLines(filtered);
      if (prevLine) focusLine(prevLine.id, 'end');
      return;
    }
  };

  /**
   * Insert a new line directly after `afterLineId`.
   *
   * Enter inside a line's input does this for every editable line, but an
   * OMITTED scene heading has no input — it is a struck-through label with a
   * Restore button — so there was no way to start a scene directly after one.
   * With the omitted scene last in the script, "Add Scene" at the foot was the
   * only route; with one mid-script there was none at all.
   */
  const insertLineAfter = (afterLineId: string, type: ScriptElementType = 'scene') => {
    const index = lines.findIndex((line) => line.id === afterLineId);
    if (index === -1) return;
    const newLineId = createId('sl');
    const newLine: ScriptLine = {
      id: newLineId,
      lineNumber: index + 2,
      text: type === 'scene' ? 'INT. LOCATION - DAY' : '',
      type,
      // Headings arrive unnumbered so the regime numbers them; other lines
      // inherit the scene they now sit in.
      sceneNumber: type === 'scene' ? undefined : lines[index]?.sceneNumber,
      isSceneHeading: type === 'scene',
    };
    setScriptLines([...lines.slice(0, index + 1), newLine, ...lines.slice(index + 1)]);
    setActiveEditingLineId(newLineId);
  };

  /**
   * Where the AV script and the shot list disagree. Every shot should be
   * scripted; a row that is titles, graphics or stock is not a shot and says
   * so, so it is never counted as a gap (domain/script/avScript.ts).
   */

  const addBlankLineAtBottom = (type: ScriptElementType = 'scene') => {
    const newLineId = createId('sl');
    const last = lines[lines.length - 1];
    const defaultText = type === 'scene' ? 'INT. LOCATION - DAY' : type === 'character' ? 'CHARACTER' : '';
    const newLine: ScriptLine = {
      id: newLineId,
      lineNumber: lines.length + 1,
      text: defaultText,
      type,
      sceneNumber: type === 'scene' ? undefined : last?.sceneNumber,
      isSceneHeading: type === 'scene',
    };
    setScriptLines([...lines, newLine]);
    setActiveEditingLineId(newLineId);
  };

  const pendingLinkShot = useMemo(
    () => allShots.find((shot) => shot.id === scriptLinkShotId) || null,
    [allShots, scriptLinkShotId]
  );

  const unlinedShots = useMemo(() => {
    const lined = new Set(marks.map((mark) => mark.shotId));
    return allShots.filter((shot) => !lined.has(shot.id));
  }, [allShots, marks]);

  const linkExistingShot = (shotId: string) => {
    if (!effectiveRange || !shotId) return;
    linkShotToScriptRange(shotId, {
      startLineId: lines[effectiveRange.from].id,
      endLineId: lines[effectiveRange.to].id,
      startOffset: effectiveRange.startOffset,
      endOffset: effectiveRange.endOffset,
    });
    clearSelection();
  };

  const createShotFromSelection = () => {
    if (!effectiveRange) return;
    createShotFromScriptRange({
      startLineId: lines[effectiveRange.from].id,
      endLineId: lines[effectiveRange.to].id,
      startOffset: effectiveRange.startOffset,
      endOffset: effectiveRange.endOffset,
      sceneNumber: selectedSceneNumber,
      description: description.trim() || undefined,
      shotSize,
      text: effectiveRange.text,
    });
    clearSelection();
  };

  const setSquiggleFromSelection = () => {
    if (!selectedMark || !effectiveRange) return;
    updateScriptMark(selectedMark.id, {
      wavyStartLineId: lines[effectiveRange.from].id,
      wavyEndLineId: lines[effectiveRange.to].id,
      wavyStartOffset: effectiveRange.startOffset,
      wavyEndOffset: effectiveRange.endOffset,
    });
    clearSelection();
  };

  const extendSelectedMarkToSelection = () => {
    if (!selectedMark || !effectiveRange) return;
    const currentStart = indexById.get(selectedMark.startLineId) ?? 0;
    const currentEnd = indexById.get(selectedMark.endLineId) ?? lines.length - 1;
    const from = Math.min(currentStart, effectiveRange.from);
    const to = Math.max(currentEnd, effectiveRange.to);
    updateScriptMark(selectedMark.id, {
      startLineId: lines[from].id,
      endLineId: lines[to].id,
    });
    clearSelection();
  };

  const handleExtendMark = (markId: string, edge: 'start' | 'end', lineId: string) => {
    if (edge === 'start') {
      updateScriptMark(markId, { startLineId: lineId, startOffset: undefined });
    } else {
      updateScriptMark(markId, { endLineId: lineId, endOffset: undefined });
    }
  };

  const makeShotFromLine = () => {
    if (effectiveRange) {
      createShotFromSelection();
      return;
    }
    const index = activeEditingLineId ? indexById.get(activeEditingLineId) : undefined;
    if (index === undefined) return;
    const line = lines[index];
    let sceneNumber: string | undefined;
    for (let i = index; i >= 0 && !sceneNumber; i -= 1) sceneNumber = lines[i].sceneNumber;
    createShotFromScriptRange({ startLineId: line.id, endLineId: line.id, sceneNumber, shotSize, text: line.text });
  };
  // Held in a ref so the listener is bound once and never acts on a stale selection.
  const shortcutRef = useRef<() => void>(() => undefined);
  shortcutRef.current = makeShotFromLine;
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.shiftKey && !event.altKey && event.key.toLowerCase() === 's') {
        event.preventDefault();
        event.stopPropagation();
        shortcutRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  useEffect(() => {
    if (!focusMode) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented) setFocusMode(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [focusMode]);

  const coverage = useCoverageView();
  const coverageOrder = useMemo(() => layoutMarks(marks, indexById), [marks, indexById]);
  const orderedMarks = useMemo(() => coverageOrder.map((entry) => entry.mark), [coverageOrder]);
  const editorSegments = useMemo(
    () => (showsHighlights(coverage) ? coverageSegments(lines, marks) : null),
    [coverage, lines, marks],
  );
  /** Line id → the linings running through it, with their lane. */
  const editorLanes = useMemo(() => {
    const map = new Map<string, typeof coverageOrder>();
    if (coverage === 'none') return map;
    for (const entry of coverageOrder) {
      for (let i = entry.from; i <= entry.to; i += 1) {
        const list = map.get(lines[i].id) ?? [];
        list.push(entry);
        map.set(lines[i].id, list);
      }
    }
    return map;
  }, [coverage, coverageOrder, lines]);

  const selectMark = (mark: (typeof marks)[number]) => {
    const owner = setupIdForMark(mark.id);
    if (owner && owner !== activeSetup.id) setActiveSetupId(owner);
    selectShot(mark.shotId);
  };
  /** A click in a highlighted passage of an editor field selects its shot. */
  const selectAtCaret = (field: HTMLInputElement | HTMLTextAreaElement, lineId: string) => {
    const caret = field.selectionStart;
    if (caret === null || caret !== field.selectionEnd) return;
    const segment = editorSegments?.get(lineId)?.find((item) => caret >= item.start && caret < item.end);
    const mark = segment && nextCoveringMark(segment.marks, selectedShotId);
    if (mark) selectMark(mark);
  };
  const jumpToMark = (mark: (typeof marks)[number]) => {
    selectMark(mark);
    scrollRef.current?.querySelector(sceneSelector(mark.startLineId))?.scrollIntoView({ block: 'center' });
  };
  const inkFor = (line: ScriptLine) => {
    const segments = editorSegments?.get(line.id);
    return segments ? <CoverageText text={line.text} segments={segments} selectedShotId={selectedShotId} /> : undefined;
  };

  const scenes = useMemo(() => buildSceneIndex(lines, marks, pageInfo.byLine), [lines, marks, pageInfo]);
  const scriptView = activeTab === 'screenplay' || activeTab === 'lined_coverage';
  const panelRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel) return;
    const observer = new ResizeObserver(() => setNarrow(panel.clientWidth < 640));
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);
  // The docked list remembers whether it was closed; the drawer always starts closed.
  const [navDocked, setNavDocked] = useState(() => readUiPref<'open' | 'closed'>('script_scene_nav', ['open', 'closed'], 'open') === 'open');
  const [navDrawer, setNavDrawer] = useState(false);
  const [navFocus, setNavFocus] = useState(0);
  const navOpen = narrow ? navDrawer : navDocked;
  const setNavOpen = (open: boolean) => {
    if (narrow) setNavDrawer(open);
    else {
      setNavDocked(open);
      writeUiPref('script_scene_nav', open ? 'open' : 'closed');
    }
  };
  const showNav = scriptView && navOpen && scenes.length > 0;
  const currentSceneId = useCurrentScene(scrollRef, scenes, `${activeTab}:${fountainViewMode}:${showNav}`);
  // Ctrl/⌘+G, as in Final Draft's Go To: open the scene list and type.
  const openNavRef = useRef<() => boolean>(() => false);
  openNavRef.current = () => {
    if (!scriptView || !scenes.length) return false;
    setNavOpen(true);
    setNavFocus((count) => count + 1);
    return true;
  };
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && !event.altKey && event.key.toLowerCase() === 'g' && openNavRef.current()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, []);

  const jumpToScene = (lineId: string) => {
    const screenplay = activeTab === 'screenplay';
    if (screenplay) {
      setFountainViewMode('page');
      focusLine(lineId, 0);
    }
    requestAnimationFrame(() => {
      scrollRef.current?.querySelector(sceneSelector(lineId))?.scrollIntoView({ block: 'start' });
    });
  };

  const headerButton = `px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-colors ${
    'border-line-strong bg-surface hover:bg-surface-hover text-ink-soft'
  }`;

  const barButton = `px-2 py-1 rounded border text-[10px] font-semibold flex items-center gap-1 transition-colors ${
    'border-line-strong bg-surface hover:bg-surface-hover text-ink-soft'
  }`;

  return (
    <div
      ref={panelRef}
      className={`${focusMode ? 'fixed inset-0 z-[60]' : 'relative h-full'} flex flex-col bg-surface text-ink`}
      onFocusCapture={(event) => {
        const target = event.target;
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
          const id = target.dataset.lineInput;
          if (id) setActiveEditingLineId(id);
        }
      }}
      onSelectCapture={(event) => {
        const target = event.target;
        if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) {
          const id = target.dataset.lineInput;
          const offset = Number(target.dataset.lineOffset ?? 0);
          if (id) setWritingSelection({ lineId: id, start: offset + (target.selectionStart ?? 0), end: offset + (target.selectionEnd ?? 0) });
        }
      }}
      // A screenplay file dropped on the panel is imported. Without this the
      // browser opened the dropped PDF in place of the app.
      onDragOver={(event) => {
        if (!Array.from(event.dataTransfer.types).includes('Files')) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = 'copy';
        if (!isFileDragOver) setIsFileDragOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsFileDragOver(false);
      }}
      onDrop={(event) => {
        const file = Array.from(event.dataTransfer.files).find((candidate) => SCRIPT_FILE.test(candidate.name));
        setIsFileDragOver(false);
        if (!event.dataTransfer.files.length) return;
        event.preventDefault();
        if (file) loadScript(file);
        else void notice({ title: t('script.notAScreenplayFile'), message: t('script.dropAPDFFinalDraftFountainWord') });
      }}
    >
      {isFileDragOver && (
        <div className="pointer-events-none absolute inset-2 z-50 flex items-center justify-center rounded-2xl border-2 border-dashed border-accent bg-surface/85 text-sm font-semibold text-ink">
          {t('script.dropToImportTheScreenplay')}
        </div>
      )}
      <CnPublicationPanel kind="script" />
      <div className={`p-2 sm:p-2.5 border-b flex flex-col gap-2 border-line bg-slate-50/80 dark:bg-slate-950/60`}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <ViewSwitcher
            className="basis-full"
            label={t('script.scriptView')}
            value={activeTab}
            onChange={(tab) => (tab === 'title_page' || tab === 'reports' ? setActiveTab(tab) : handleTabSwitch(tab))}
            items={[
              { id: 'lined_coverage', icon: Layers, label: t('script.linedScript') },
              { id: 'screenplay', icon: PenTool, label: t('script.screenplay') },
              { id: 'av_script', icon: Tv, label: t('script.aVScript') },
              { id: 'title_page', icon: FileText, label: t('script.titlePage') },
              { id: 'reports', icon: BarChart3, label: t('script.reports') },
            ]}
          />

          <div className="flex items-center gap-1.5 flex-wrap">
            {scriptView && scenes.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setNavOpen(!navOpen);
                  if (!navOpen) setNavFocus((count) => count + 1);
                }}
                aria-expanded={navOpen}
                title={t('script.sceneListJumpAndFilterCtrlG')}
                className={headerButton}
              >
                <PanelLeft className="w-3.5 h-3.5" /> {t('script.scenesCount', { count: scenes.length })}
              </button>
            )}
            <button
              type="button"
              onClick={() => setFocusMode((current) => !current)}
              aria-pressed={focusMode}
              title={focusMode ? t('script.leaveFocusModeEsc') : t('script.focusModeTheScriptFillsTheWindow')}
              className={headerButton}
            >
              {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />} {t('script.focus')}
            </button>
            {activeTab === 'screenplay' && <button className={headerButton} aria-expanded={writingToolsOpen} onClick={() => setWritingToolsOpen((open) => !open)}>{t('script.writingTools')}</button>}
            <input
              ref={fileRef}
              className="hidden"
              type="file"
              accept=".txt,.fountain,.fdx,.spmd,.pdf,.docx,.celtx,.html,.htm,text/plain,text/xml,application/xml,application/pdf"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) loadScript(file);
                event.target.value = '';
              }}
            />

            {activeTab === 'screenplay' && (
              <div className={`flex items-center rounded-lg border mr-1 border-line-strong`}>
                <button
                  onClick={() => setFountainViewMode('page')}
                  aria-pressed={fountainViewMode === 'page'}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-l-md ${
                    fountainViewMode === 'page' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                  }`}
                  title={t('script.hollywoodStandard12ptCourierPageView')}
                >
                  {t('script.pageView')}
                </button>
                <button
                  onClick={() => setFountainViewMode('raw')}
                  aria-pressed={fountainViewMode === 'raw'}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-r-md flex items-center gap-1 ${
                    fountainViewMode === 'raw' ? 'bg-accent text-white' : 'text-ink-muted hover:text-ink'
                  }`}
                  title={t('script.rawFountainSyntaxMarkdownCode')}
                >
                  <Code2 className="w-3 h-3" /> {t('script.fountainCode')}
                </button>
              </div>
            )}

            <button
              onClick={() => fileRef.current?.click()}
              className="px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-semibold flex items-center gap-1 shadow-sm"
              title={t('script.importAScreenplayPDFFinalDraftFdx')}
            >
              <Upload className="w-3.5 h-3.5" /> {t('script.import')}
            </button>

            {activeTab === 'screenplay' && (
              <button onClick={exportFountainFile} className={headerButton} title={t('script.downloadFountainFile')}>
                <Download className="w-3.5 h-3.5" /> Fountain
              </button>
            )}
            {activeTab === 'screenplay' && lines.length > 0 && (
              <button onClick={exportFdxFile} className={headerButton} title={t('script.downloadAFinalDraftFdxFile')}>
                <Download className="w-3.5 h-3.5" /> Final Draft
              </button>
            )}

            {/* Screenplay PDF sits directly beside Fountain: the two ways out of the script. */}
            {activeTab === 'screenplay' && lines.length > 0 && (
              <PdfExportButton
                onClick={() => openExportModal('linedscript')}
                title={t('script.skriptAlsPDFExportieren')}
              />
            )}

            {activeTab === 'av_script' && (
              <button onClick={exportAVScriptCSV} className={headerButton} title={t('script.exportAVScriptToCSV')}>
                <Download className="w-3.5 h-3.5" /> {t('script.exportCSV')}
              </button>
            )}

            {activeTab === 'lined_coverage' && lines.length > 0 && (
              <button
                onClick={() => handleTabSwitch('screenplay')}
                className={headerButton}
                title={t('script.switchToTheScreenplayViewToWrite')}
              >
                <PenTool className="w-3.5 h-3.5 text-violet-400" /> {t('script.editScreenplay')}
              </button>
            )}

            {activeTab === 'screenplay' && lines.length > 0 && (
              <button
                onClick={() => handleTabSwitch('lined_coverage')}
                className={headerButton}
                title={t('script.switchToLinedCoverageToDrawCamera')}
              >
                <Layers className="w-3.5 h-3.5 text-violet-400" /> {t('script.lineCoverage')}
              </button>
            )}

            <button onClick={() => setPasteOpen((open) => !open)} className={headerButton} title={t('script.pasteScreenplayOrAVScriptText')} aria-expanded={pasteOpen}>
              <ClipboardPaste className="w-3.5 h-3.5" /> {t('script.paste')}
            </button>

            {activeTab === 'reports' && lines.length > 0 && (
              <PdfExportButton onClick={() => openExportModal('scriptreports')} title={t('script.downloadTheScriptReportsAsAPDF')} />
            )}

            {activeTab !== 'reports' && activeTab !== 'title_page' && activeTab !== 'screenplay' && lines.length > 0 && (
              <PdfExportButton
                onClick={() => openExportModal(activeTab === 'av_script' ? 'avscript' : 'linedscript')}
                title={activeTab === 'av_script' ? t('script.downloadTheAVScriptAsAPDF') : t('script.downloadTheScriptAsAPDF')}
              />
            )}

            {activeTab === 'screenplay' && lines.length > 0 && (
              <button
                onClick={() => openExportModal('sides')}
                className={headerButton}
                title={t('script.generateScriptSidesPickScenesOrA')}
              >
                <Scissors className="w-3.5 h-3.5" /> {t('script.sides')}
              </button>
            )}

            {activeTab !== 'reports' && activeTab !== 'title_page' && ((activeTab === 'av_script' ? (avScriptRows || []).length > 0 : lines.length > 0)) && (
              <button
                onClick={activeTab === 'av_script' ? handleClearAVScript : handleClearScreenplay}
                className="px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1 transition-colors border-transparent text-ink-muted hover:text-danger hover:bg-danger-soft"
                title={activeTab === 'av_script' ? t('script.clearAVScript2') : t('script.clearScreenplay2')}
              >
                <Trash2 className="w-3.5 h-3.5" /> {t('script.clear2')}
              </button>
            )}

            {/* The numbering regime (domain/script/numbering.ts). Locking is the
                moment a script's numbers become the ones every department
                refers to; unlocking renumbers, so it asks first. */}
            {activeTab === 'screenplay' && lines.length > 0 && (
              <button
                onClick={() => {
                  if (!sceneNumbersLocked) {
                    setSceneNumbersLocked(true);
                    return;
                  }
                  void confirm({
                    title: t('script.unlockSceneNumbers'),
                    message: t('script.unlockSceneNumbersEverySceneIsRenumbered'),
                    confirmLabel: t('script.unlock'),
                    danger: true,
                  }).then((confirmed) => {
                    if (confirmed) setSceneNumbersLocked(false);
                  });
                }}
                title={sceneNumbersLocked
                  ? t('script.sceneNumbersAreLOCKEDProductionNumbersA')
                  : t('script.sceneNumbersFollowPositionAndShiftWhen')}
                className={`h-7 px-2 rounded-lg border text-[10px] font-semibold flex items-center gap-1 ${
                  sceneNumbersLocked
                    ? 'border-amber-400 dark:border-amber-600/60 bg-warn-soft text-warn'
                    : 'border-line-strong bg-surface text-ink-soft'
                }`}
              >
                {sceneNumbersLocked ? <Lock className="w-3 h-3" /> : <LockOpen className="w-3 h-3" />}
                {sceneNumbersLocked ? t('script.numbersLocked') : t('script.lockSceneNumbers')}
              </button>
            )}

            {activeTab !== 'reports' && activeTab !== 'title_page' && <div className={`flex items-center rounded-lg border border-line-strong`}>
              <button onClick={() => setZoom((z) => Math.max(0.6, +(z - 0.1).toFixed(2)))} className="px-1.5 py-1.5" title={t('script.smallerFont')} aria-label={t('script.smallerFont')}>
                <Minus className="w-3 h-3" />
              </button>
              <button
                onClick={() => setZoom(1)}
                title={t('script.clickToResetZoomToFitWindow')}
                className="text-[10px] font-mono px-1 text-center hover:text-violet-400 opacity-80"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button onClick={() => setZoom((z) => Math.min(2.0, +(z + 0.1).toFixed(2)))} className="px-1.5 py-1.5" title={t('script.largerFont')} aria-label={t('script.largerFont')}>
                <Plus className="w-3 h-3" />
              </button>
            </div>}
          </div>
        </div>

        {activeTab === 'screenplay' && fountainViewMode === 'page' && (
          <div className="flex items-center gap-1 overflow-x-auto py-1 border-t border-slate-700/30 text-[11px]">
            <span className="text-[10px] font-mono opacity-50 uppercase mr-1 flex-shrink-0">{t('script.formatTab')}</span>
            {(['scene', 'action', 'character', 'parenthetical', 'dialogue', 'transition'] as ScriptElementType[]).map((type) => {
              const info = ELEMENT_STYLES[type];
              const isCurrent = activeEditingLineId && lines.find((l) => l.id === activeEditingLineId)?.type === type;
              return (
                <button
                  key={type}
                  onClick={() => {
                    if (activeEditingLineId) {
                      changeLineType(activeEditingLineId, type);
                    } else {
                      addBlankLineAtBottom(type);
                    }
                  }}
                  className={`px-2 py-0.8 rounded border text-[10px] font-semibold whitespace-nowrap transition-all flex items-center gap-1 ${
                    isCurrent
                      ? 'bg-accent text-white border-violet-400 shadow-sm'
                      : info.color
                  }`}
                >
                  <span>{t(info.labelKey)}</span>
                  {type === 'parenthetical' && <span className="opacity-70 text-[10px]">[Tab]</span>}
                </button>
              );
            })}
            <button
              onClick={() => addBlankLineAtBottom('scene')}
              className="ml-auto px-2 py-0.8 rounded bg-emerald-600/80 hover:bg-emerald-500 text-white font-semibold text-[10px] flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> {t('script.addScene')}
            </button>
          </div>
        )}

        {pasteOpen && (
          <div className="mt-1 space-y-1.5">
            <textarea
              value={pasteText}
              onChange={(event) => setPasteText(event.target.value)}
              rows={5}
              placeholder={
                activeTab === 'av_script'
                  ? 'SHOT 1\tEXT. SUNRISE - DRONE SHOT\tMUSIC: Upbeat electronic intro.\nSHOT 2\tMS - Marcus walks into lobby.\tMARCUS (V.O.): We are ready.'
                  : 'INT. LOFT - NIGHT\n\nJenna steps closer to the window.\n\nJENNA\n(whispering)\nStop it, Reggie!\n\nREGGIE\nI can\'t.'
              }
              className={`w-full rounded-lg border p-2 text-[11px] font-mono ${
                'bg-field border-line-strong'
              }`}
            />
            <div className="flex gap-1.5">
              <button
                onClick={() => {
                  if (!pasteText.trim()) return;
                  if (activeTab === 'av_script') {
                    const parsedAV = parseAVScriptText(pasteText);
                    setAVScriptRows(parsedAV);
                  } else {
                    stageImport(pasteText, 'Pasted Screenplay');
                  }
                  setPasteText('');
                  setPasteOpen(false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-semibold"
              >
                {t('script.applyScript')}
              </button>
              <button onClick={() => setPasteOpen(false)} className={headerButton}>
                {t('common.cancel')}
              </button>
            </div>
          </div>
        )}
      </div>

      <div className="relative flex-1 min-h-0 flex">
      {showNav && (
        <SceneNavigator
          scenes={scenes}
          currentId={currentSceneId}
          drawer={narrow}
          focusRequest={navFocus}
          onJump={jumpToScene}
          onClose={() => setNavOpen(false)}
        />
      )}
      <div className="flex-1 min-w-0 min-h-0 flex flex-col">
      {scriptView && lines.length > 0 && !(activeTab === 'screenplay' && fountainViewMode === 'raw') && (
        <CoverageBar
          view={coverage}
          onViewChange={setCoverageView}
          marks={orderedMarks}
          shots={allShots}
          selectedShotId={selectedShotId}
          onSelectMark={jumpToMark}
        />
      )}
      {activeTab === 'screenplay' && writingToolsOpen && <ScriptWritingTools
        lines={lines}
        activeLineId={activeEditingLineId}
        selection={writingSelection}
        pagesLocked={!!project.scriptPageLock && Object.keys(project.scriptPageLock).length > 0}
        onChange={setScriptLines}
        onGoTo={(hit) => {
          setFountainViewMode('page');
          setWritingSelection({ lineId: hit.lineId, start: hit.start, end: hit.end });
          focusLine(hit.lineId, hit.start);
          requestAnimationFrame(() => {
            const input = document.querySelector<HTMLInputElement | HTMLTextAreaElement>(`[data-line-input="${CSS.escape(hit.lineId)}"]`);
            const offset = Number(input?.dataset.lineOffset ?? 0);
            input?.setSelectionRange(Math.max(0, hit.start - offset), Math.max(0, hit.end - offset));
            input?.scrollIntoView({ block: 'nearest' });
          });
        }}
      />}
      {activeTab === 'reports' && <ScriptReportsPanel lines={lines} isLight={isLight} />}
      {activeTab === 'title_page' && (
        <div className={`flex-1 overflow-auto custom-scrollbar bg-surface-sunken`}>
          <TitlePageEditor isLight={isLight} />
        </div>
      )}

      {activeTab === 'screenplay' && (
        <div ref={scrollRef} className={`flex-1 overflow-auto custom-scrollbar p-3 sm:p-6 bg-surface-sunken`}>
          {fountainViewMode === 'raw' ? (
            <div className="max-w-3xl mx-auto space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="font-mono text-[11px]">{t('script.fountainSyntaxEditorPlainTextMarkdown')}</span>
                <span className="text-[10px]">{t('script.autoFormatsSceneHeadingsINTEXTCharacter')}</span>
              </div>
              <textarea
                value={rawFountainText}
                onChange={(e) => {
                  const val = e.target.value;
                  setRawFountainText(val);
                  const parsed = reconcileScriptLineIds(parseScreenplay(val, scriptTitle || 'Screenplay'), lines);
                  setScriptLines(parsed, { scriptText: val });
                }}
                rows={24}
                className={`w-full rounded-xl border p-4 text-xs font-mono leading-relaxed outline-none shadow-sm ${
                  'bg-surface border-line-strong text-ink focus:border-violet-500'
                }`}
                placeholder="INT. COFFEE SHOP - DAY..."
              />
            </div>
          ) : (
            <div
              className="max-w-4xl mx-auto shadow-2xl rounded-xl border border-slate-300 dark:border-slate-700/40 p-6 sm:p-12 min-h-[850px] bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100"
              // The printed face: every column is one character wide, as on paper.
              style={{ fontFamily: '"Courier Badi", "Courier Prime", "Courier New", Courier, monospace', containerType: 'inline-size' }}
            >
              <div className="border-b border-slate-200 dark:border-slate-800 pb-4 mb-6 flex items-center justify-between text-xs opacity-60">
                <span className="uppercase tracking-wider font-bold">{scriptTitle || t('scheduleScript.script.untitledUpper')}</span>
                <span>{t('script.hollywoodSTANDARDCOURIER12PT')}</span>
              </div>

              {lines.length === 0 ? (
                <div className="text-center py-16 space-y-4">
                  <Clapperboard className="w-10 h-10 mx-auto text-slate-500" />
                  <div>
                    <p className="text-sm font-bold text-slate-800 dark:text-slate-200">{t('script.screenplayIsEmpty')}</p>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto mt-1">
                      {t('script.writeYourScenesWithStandardHollywood12pt')}
                    </p>
                  </div>
                  <div className="flex items-center justify-center gap-2 flex-wrap pt-2">
                    <button
                      onClick={handleStartBlankScreenplay}
                      className="px-3.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-semibold shadow-sm"
                    >
                      {t('script.writeFirstSceneHeading')}
                    </button>
                    <button
                      onClick={() => fileRef.current?.click()}
                      className={headerButton}
                    >
                      <Upload className="w-3.5 h-3.5" /> {t('script.importFile')}
                    </button>
                    <button
                      onClick={() => setPasteOpen(true)}
                      className={headerButton}
                    >
                      <ClipboardPaste className="w-3.5 h-3.5" /> {t('script.pasteText')}
                    </button>
                  </div>
                </div>
              ) : (
                // Type sized so the whole 60-column page (plus the row's controls,
                // about 7rem) fits the panel: a column is 0.6em of Courier.
                <div className="space-y-1" style={{ fontSize: 'clamp(9px, calc((100cqw - 7rem) / 36.4), 16px)' }}>
                  {(() => {
                    /** One line of the editor, on its printed columns (in one column of a dual block when `dualSide` is set). */
                    const renderRow = (line: ScriptLine, idx: number, dualSide?: 'left' | 'right') => {
                      const style = ELEMENT_STYLES[line.type || 'action'];
                      const isSelected = activeEditingLineId === line.id;
                      const columns = elementColumns(line.type, dualSide);
                      // The right column is drawn from where it starts on the page.
                      const offset = dualSide === 'right' ? DUAL_RIGHT_COLUMN : 0;
                      const lanes = editorLanes.get(line.id);
                      return (
                      <div
                        {...(line.type === 'scene' ? { 'data-scene-row': line.id } : {})}
                        onClick={() => setActiveEditingLineId(line.id)}
                        onFocus={() => setActiveEditingLineId(line.id)}
                        {...(dualSide ? { title: t(dualSide === 'left' ? 'script.dualDialogueLeftColumn' : 'script.dualDialogueRightColumn') } : {})}
                        className={`group relative flex items-center gap-2 rounded py-0.5 transition-colors ${
                          isSelected ? 'bg-violet-100 dark:bg-violet-950/40 ring-1 ring-violet-500/40' : 'hover:bg-slate-100 dark:hover:bg-slate-800/30'
                        } ${dualSide === 'left' ? 'pl-2 pr-0' : dualSide === 'right' ? 'pl-0 pr-2' : 'px-2'}`}
                      >
                        {lanes?.map((entry) => {
                          const starts = lines[entry.from]?.id === line.id;
                          const ends = lines[entry.to]?.id === line.id;
                          return (
                            <React.Fragment key={entry.mark.id}>
                              {showsLines(coverage) && (
                                <span
                                  aria-hidden
                                  data-coverage-line
                                  className="absolute w-[3px] pointer-events-none"
                                  style={{
                                    right: -(8 + entry.lane * 6),
                                    top: starts ? 2 : -4,
                                    bottom: ends ? 2 : 0,
                                    backgroundColor: entry.mark.color,
                                    opacity: selectedShotId === entry.mark.shotId ? 1 : 0.7,
                                  }}
                                />
                              )}
                            </React.Fragment>
                          );
                        })}
                        {lanes?.some((entry) => lines[entry.from]?.id === line.id) && (
                          <span className="absolute right-0 -top-1.5 z-10 flex gap-0.5 font-sans">
                            {lanes.filter((entry) => lines[entry.from]?.id === line.id).map(({ mark }) => {
                              const label = allShots.find((shot) => shot.id === mark.shotId)?.shotNumber || mark.label;
                              return (
                                <button
                                  key={mark.id}
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    selectMark(mark);
                                  }}
                                  aria-pressed={selectedShotId === mark.shotId}
                                  aria-label={t('script.selectShotLabel', { label })}
                                  className={`px-1 rounded-full border bg-white dark:bg-slate-900 text-[9px] font-bold leading-tight ${selectedShotId === mark.shotId ? 'ring-2 ring-accent' : ''}`}
                                  style={{ borderColor: mark.color, color: mark.color }}
                                >
                                  {label}
                                </button>
                              );
                            })}
                          </span>
                        )}

                        {/* The right column of a dual block starts mid-page: no gutter. */}
                        {dualSide !== 'right' && (
                        <div className="w-16 flex-shrink-0 opacity-0 group-hover:opacity-80 transition-opacity">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              toggleParentheticalOnLine(line.id);
                            }}
                            title={t('script.clickOrPressTabToToggleParenthetical')}
                            className="text-[10px] px-1 py-0.5 rounded border border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:text-sky-800 dark:hover:text-sky-300"
                          >
                            {line.type === 'parenthetical' ? t('script.delivery') : style.shortcutKey ? t(style.shortcutKey) : style.shortcut}
                          </button>
                        </div>
                        )}

                        {/* The element's printed column (10 columns an inch from
                            the 1.5" margin), so lines wrap where the page does. */}
                        <div
                          className={`min-w-0 ${style.indentClass}`}
                          style={
                            // A heading's pickers are controls, not printed text:
                            // it takes the row. Every other element sits on its column.
                            line.type === 'scene'
                              ? { flex: '1 1 0%' }
                              : {
                                  paddingLeft: `${columns.col - offset}ch`,
                                  width: `${columns.col - offset + columns.width}ch`,
                                  flex: '0 0 auto',
                                }
                          }
                        >
                          {line.type === 'scene' && line.omitted ? (
                            <div className="flex items-center justify-between gap-2 font-bold text-slate-500">
                              <span className="uppercase tracking-widest line-through decoration-rose-500/70 decoration-2">
                                {omittedSceneLabel(line.sceneNumber)}
                              </span>
                              <span className="text-[10px] font-normal normal-case tracking-normal text-slate-500 truncate" title={line.text}>
                                {t('script.was')} {line.text}{line.omittedBody?.length ? t('script.countLinesParked', { count: line.omittedBody.length }) : ''}
                              </span>
                              <span className="flex items-center gap-1 flex-shrink-0">
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setScriptLines(restoreScene(lines, line.id));
                                  }}
                                  className="text-[10px] px-1.5 py-0.5 rounded border border-emerald-600/50 text-emerald-800 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-900/40 normal-case tracking-normal"
                                  title={t('script.restoreThisSceneWithItsCountParked', { count: line.omittedBody?.length ?? 0 })}
                                >
                                  {t('common.restore')}
                                </button>
                                {/* An omitted heading has no input to press Enter
                                    in, so it carries its own way to start the
                                    next scene. */}
                                <button
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    insertLineAfter(line.id, 'scene');
                                  }}
                                  className="text-[10px] px-1.5 py-0.5 rounded border border-amber-600/50 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-900/40 normal-case tracking-normal"
                                  title={t('script.addANewSceneDirectlyAfterThis')}
                                >
                                  {t('script.scene2')}
                                </button>
                              </span>
                            </div>
                          ) : line.type === 'scene' ? (
                            <div
                              className="flex flex-wrap items-center justify-between gap-y-0.5 rounded font-bold text-amber-800 dark:text-amber-300"
                              style={editorSegments?.has(line.id) ? coverageInk([...new Set(editorSegments.get(line.id)!.flatMap((segment) => segment.marks))], selectedShotId) : undefined}
                              onClick={(e) => {
                                if (e.target instanceof HTMLInputElement) selectAtCaret(e.target, line.id);
                              }}
                            >
                              {/* Both margins, like a production draft. The left
                                  one mirrors the right, which is the one you
                                  edit when the numbers are locked. */}
                              {line.sceneNumber && (
                                <span aria-hidden className="mr-2 shrink-0 font-mono text-[10px] text-warn opacity-70">
                                  {line.sceneNumber}
                                </span>
                              )}
                              <SceneHeadingInput
                                lineId={line.id}
                                text={line.text || ''}
                                autoFocus={isSelected}
                                extraTimes={scriptTimesOfDay}
                                locations={locationNames}
                                onChange={(text) => updateLine(line.id, text)}
                                onTyped={() => openSuggest(line.id, 'location')}
                                onKeyDown={(e) => {
                                  if (handleSuggestionKeys(e, line)) return;
                                  handleLineKeyDown(e, line, idx);
                                }}
                                // The suggestion buttons keep focus with
                                // preventDefault on mousedown, so closing on
                                // blur never eats the click that picks one.
                                onBlur={() => setSuggest(null)}
                              >
                                {renderSuggestions(line)}
                              </SceneHeadingInput>
                              {/* The set this heading names, linked to the project
                                  location that holds its address — the link the call
                                  sheet needs, offered where the set is written. */}
                              {parseSceneHeading(line.text || '').location && (
                                <span className="ml-2 shrink-0 font-normal normal-case tracking-normal">
                                  <SetLocationLink setName={parseSceneHeading(line.text || '').location as string} isLight={isLight} compact />
                                </span>
                              )}
                              <ScenePlanLink sceneId={line.id} />
                              {sceneNumbersLocked ? (
                                <input
                                  value={line.sceneNumber ?? ''}
                                  onChange={(e) => setScriptLines(lines.map((l) => (l.id === line.id ? { ...l, sceneNumber: e.target.value.toUpperCase() } : l)))}
                                  aria-label={t('script.productionSceneNumber')}
                                  title={t('script.productionSceneNumberLockedSoItNever')}
                                  className={`w-12 ml-2 text-[10px] text-center font-mono rounded border outline-none border-amber-300 dark:border-amber-700/60 bg-warn-soft text-warn`}
                                />
                              ) : line.sceneNumber ? (
                                <span className="text-[10px] text-warn font-mono ml-2 opacity-70" title={t('script.numberedByPositionLockTheNumbersBefore')}>
                                  #{line.sceneNumber}#
                                </span>
                              ) : null}
                            </div>
                          ) : line.type === 'parenthetical' ? (
                            <div className="relative text-sky-800 dark:text-sky-300 italic">
                              <ScreenplayLineField
                                lineId={line.id}
                                styles={line.styles}
                                autoFocus={isSelected}
                                ariaLabel={t('script.parenthetical')}
                                underlay={inkFor(line)}
                                onClick={(e) => selectAtCaret(e.currentTarget, line.id)}
                                value={line.text}
                                width={columns.width}
                                onChange={(value) => {
                                  updateLine(line.id, value);
                                  openSuggest(line.id, 'preset');
                                }}
                                onKeyDown={(e) => {
                                  if (handleSuggestionKeys(e, line)) return;
                                  handleLineKeyDown(e, line, idx);
                                }}
                                className="italic text-sky-800 dark:text-sky-300 focus:bg-sky-50 dark:focus:bg-sky-950/20"
                                placeholder="(whispering / beat)"
                              />
                              {renderSuggestions(line)}
                            </div>
                          ) : line.type === 'character' ? (
                            <div className="relative flex items-center gap-1">
                              <span className="relative isolate flex flex-none max-w-full">
                              {editorSegments?.has(line.id) && (
                                <span aria-hidden className="absolute inset-0 -z-10 px-1 overflow-hidden whitespace-pre uppercase font-bold text-transparent pointer-events-none">
                                  {inkFor(line)}
                                </span>
                              )}
                              <input
                                autoFocus={isSelected}
                                data-line-input={line.id}
                                aria-label={t('script.characterCue')}
                                value={line.text}
                                onChange={(e) => {
                                  updateLine(line.id, e.target.value);
                                  openSuggest(line.id, 'character');
                                }}
                                onKeyDown={(e) => {
                                  if (handleSuggestionKeys(e, line)) return;
                                  handleLineKeyDown(e, line, idx);
                                }}
                                onBlur={() => setSuggest(null)}
                                onClick={(e) => selectAtCaret(e.currentTarget, line.id)}
                                // As wide as the name, so it never collapses in a
                                // dual column and the cue's controls follow it.
                                style={{ width: `calc(${Math.max((line.text || '').length, 'CHARACTER NAME'.length * (line.text ? 0 : 1), 3) + 1}ch + 0.5rem)`, ...(editorSegments?.has(line.id) ? { background: 'transparent', position: 'relative' } : {}) }}
                                className="max-w-full bg-transparent outline-none uppercase font-bold text-emerald-800 dark:text-emerald-300 focus:bg-emerald-50 dark:focus:bg-emerald-950/20 px-1 rounded"
                                placeholder="CHARACTER NAME"
                              />
                              </span>
                              <select
                                aria-label={t('script.addOrRemoveACueExtension')}
                                title="V.O., O.S., CONT'D…"
                                value=""
                                onChange={(e) => {
                                  if (e.target.value) updateLine(line.id, toggleCueExtension(line.text || '', e.target.value));
                                }}
                                className="w-[3.5ch] shrink-0 appearance-none text-center bg-transparent text-[10px] font-bold text-emerald-800/70 dark:text-emerald-300/70 hover:text-emerald-800 dark:hover:text-emerald-300 outline-none rounded px-0.5 hover:bg-emerald-50 dark:hover:bg-emerald-950/30 cursor-pointer"
                              >
                                <option value="" className="bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300">( )</option>
                                {CUE_EXTENSIONS.map((extension) => (
                                  <option key={extension} value={extension} className="bg-white dark:bg-slate-900 text-emerald-800 dark:text-emerald-300">
                                    {splitCue(line.text || '').extensions.includes(extension) ? `✓ (${extension})` : `(${extension})`}
                                  </option>
                                ))}
                              </select>
                              {autoContdIds.has(line.id) && (
                                <span
                                  className="shrink-0 text-[10px] font-bold text-emerald-800/50 dark:text-emerald-300/50"
                                  title={t('script.printedAutomaticallyTheSameCharacterSpokeLast')}
                                >
                                  (CONT'D)
                                </span>
                              )}
                              {(line.dual || canBeDual(idx)) && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    toggleDualDialogue(line.id);
                                  }}
                                  aria-pressed={!!line.dual}
                                  aria-label={t('script.dualDialogue')}
                                  title={t('script.dualDialoguePrintThisSpeechBesideThe')}
                                  className={`shrink-0 text-[10px] font-bold px-1 rounded border ${
                                    line.dual
                                      ? 'border-emerald-600/70 dark:border-emerald-400/70 bg-emerald-100 dark:bg-emerald-900/50 text-emerald-900 dark:text-emerald-200'
                                      : 'border-transparent text-emerald-800/40 dark:text-emerald-300/40 opacity-0 group-hover:opacity-100 focus:opacity-100 hover:border-emerald-500/40'
                                  }`}
                                >
                                  {t('script.dual')}
                                </button>
                              )}
                              {renderSuggestions(line)}
                            </div>
                          ) : (
                            <div className="relative">
                            <ScreenplayLineField
                              lineId={line.id}
                              styles={line.styles}
                              autoFocus={isSelected}
                              underlay={inkFor(line)}
                              onClick={(e) => selectAtCaret(e.currentTarget, line.id)}
                              ariaLabel={line.type === 'dialogue' ? t('script.dialogue') : line.type === 'transition' ? t('script.transition') : line.type === 'shot' ? t('search.detail.shot') : t('script.action')}
                              value={line.text}
                              width={columns.width}
                              right={columns.right}
                              onChange={(value) => {
                                // "int. " at the start of an action line makes it a heading.
                                if ((line.type || 'action') === 'action' && startsSceneHeading(value)) {
                                  updateLine(line.id, value, 'scene');
                                  return;
                                }
                                updateLine(line.id, value);
                                if (LINE_PRESETS[line.type || 'action']) openSuggest(line.id, 'preset');
                              }}
                              onKeyDown={(e) => {
                                if (handleSuggestionKeys(e, line)) return;
                                handleLineKeyDown(e, line, idx);
                              }}
                              className={`focus:bg-slate-50 dark:focus:bg-slate-800/40 ${line.type === 'dialogue' ? 'text-slate-900 dark:text-slate-100' : 'text-slate-700 dark:text-slate-300'}`}
                              placeholder={line.type === 'dialogue' ? t('script.spokenDialogue') : line.type === 'transition' ? 'CUT TO:' : line.type === 'shot' ? 'ANGLE ON…' : t('script.actionDescription')}
                            />
                            {renderSuggestions(line)}
                            </div>
                          )}
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setScriptLines(removeLineOrOmit(lines, line.id));
                          }}
                          className={`opacity-0 group-hover:opacity-60 hover:!opacity-100 p-1 text-slate-500 hover:text-rose-700 dark:hover:text-rose-400 ${dualSide === 'left' ? 'absolute left-full top-0 z-10' : ''}`}
                          title={
                            line.type === 'scene'
                              ? line.omitted
                                ? t('script.deleteTheOmittedScenePermanently')
                                : t('script.omitSceneKeepsTheNumberAsOMITTED')
                              : t('script.deleteLine')
                          }
                          aria-label={
                            line.type === 'scene'
                              ? line.omitted
                                ? t('script.deleteTheOmittedScenePermanently')
                                : t('script.omitSceneKeepsTheNumberAsOMITTED')
                              : t('script.deleteLine')
                          }
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                      );
                    };
                    return lines.map((line, idx) => {
                    const side = dualSides.get(line.id);
                    // Dual dialogue prints side by side, and is written side by
                    // side: the block's first line draws both columns.
                    const startsDual = side === 'left' && dualSides.get(lines[idx - 1]?.id ?? '') !== 'left';
                    if (side && !startsDual) return null;
                    const pageLabel = idx > 0 ? pageStartMap.get(line.id) : undefined;
                    let dualBlock: { left: number[]; right: number[] } | null = null;
                    if (startsDual) {
                      dualBlock = { left: [], right: [] };
                      let k = idx;
                      while (k < lines.length && dualSides.get(lines[k].id) === 'left') dualBlock.left.push(k++);
                      while (k < lines.length && dualSides.get(lines[k].id) === 'right') dualBlock.right.push(k++);
                    }
                    return (
                      <React.Fragment key={line.id}>
                      {/* Where the printed page turns: the same pages as the PDF,
                          locked labels (12A) included. */}
                      {pageLabel && (
                        <div
                          role="separator"
                          aria-label={t('script.pagePage', { page: pageLabel })}
                          className="flex items-center gap-2 py-1 text-[10px] font-sans font-semibold text-slate-500 select-none"
                        >
                          <span className="flex-1 border-t border-dashed border-slate-300 dark:border-slate-700" />
                          <span>{pageLabel}.</span>
                        </div>
                      )}
                      {dualBlock ? (
                        <div className="flex items-start" data-dual-block>
                          <div className="flex-none space-y-1">{dualBlock.left.map((k) => <React.Fragment key={lines[k].id}>{renderRow(lines[k], k, 'left')}</React.Fragment>)}</div>
                          <div className="min-w-0 flex-1 space-y-1">{dualBlock.right.map((k) => <React.Fragment key={lines[k].id}>{renderRow(lines[k], k, 'right')}</React.Fragment>)}</div>
                        </div>
                      ) : (
                        renderRow(line, idx)
                      )}
                      </React.Fragment>
                    );
                  });
                  })()}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {activeTab === 'av_script' && <AVScriptView isLight={isLight} />}

      {activeTab === 'lined_coverage' && (
        <>
          {lines.length > 0 && (() => {
            const revision = currentRevisionColor(project);
            const changed = lines.filter((line) => line.revisedIn !== undefined && line.revisedIn === revision.index).length;
            const locked = !!project.scriptPageLock;
            return (
              <div className="px-2.5 py-1 border-b border-line flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px]">
                <span className="w-3.5 h-3.5 rounded-sm border border-line-strong" style={{ background: revision.hex }} aria-hidden />
                <label className="flex items-center gap-1 font-semibold">
                  {t('script.revision')}
                  <select
                    value={revision.index}
                    onChange={(event) => runCommand(setScriptRevisionColorCommand, { index: Number(event.target.value) }, { domain: 'script' })}
                    aria-label={t('script.scriptRevisionColour')}
                    title={t('script.theColourThisDraftGoesOutOn')}
                    className="rounded border border-line-strong bg-field text-ink px-1 py-0.5 text-[11px]"
                  >
                    {Array.from({ length: Math.max(REVISION_COLORS.length, revision.index + 2) }, (_, index) => revisionColorAt(index)).map((color) => (
                      <option key={color.index} value={color.index}>{revisionColorDisplay(t, color)}</option>
                    ))}
                  </select>
                </label>
                {revision.index > 0 && <span className="text-ink-muted">{t('script.countLinesMarkedInThisRevision', { count: changed })}</span>}
                <label className="ml-auto flex items-center gap-1 font-semibold" title={t('script.thePaperTheScreenplayIsSetOn')}>
                  {t('script.paper')}
                  <select
                    value={pageLayout.paper}
                    onChange={(event) => runCommand(setScreenplayLayoutCommand, { layout: { paper: event.target.value === 'a4' ? 'a4' : undefined } }, { domain: 'script' })}
                    aria-label={t('script.screenplayPaper')}
                    className="rounded border border-line-strong bg-field text-ink px-1 py-0.5 text-[11px]"
                  >
                    <option value="letter">{t('scheduleScript.script.usLetter')}</option>
                    <option value="a4">A4</option>
                  </select>
                </label>
                <label className="flex items-center gap-1" title={t('script.printCONTDOnACueWhen')}>
                  <input
                    type="checkbox"
                    checked={pageLayout.autoContd}
                    onChange={(event) => runCommand(setScreenplayLayoutCommand, { layout: { autoContd: event.target.checked ? undefined : false } }, { domain: 'script' })}
                  />
                  {t('script.autoCONTD')}
                </label>
                <label className="flex items-center gap-1" title={t('script.printCONTINUEDAtTheFootOfA')}>
                  <input
                    type="checkbox"
                    checked={pageLayout.sceneContinued}
                    onChange={(event) => runCommand(setScreenplayLayoutCommand, { layout: { sceneContinued: event.target.checked || undefined } }, { domain: 'script' })}
                  />
                  CONTINUED
                </label>
                <label className="flex items-center gap-1 font-semibold" title={t('script.multiCameraSitcomFormatDialogueDoubleSpaced')}>
                  {t('script.format')}
                  <select
                    value={pageLayout.multicam ? 'multicam' : 'feature'}
                    onChange={(event) => runCommand(setScreenplayLayoutCommand, { layout: { format: event.target.value === 'multicam' ? 'multicam' : undefined } }, { domain: 'script' })}
                    aria-label={t('script.screenplayFormat')}
                    className="rounded border border-line-strong bg-field text-ink px-1 py-0.5 text-[11px]"
                  >
                    <option value="feature">{t('script.featureSingleCam')}</option>
                    <option value="multicam">{t('script.multiCamera')}</option>
                  </select>
                </label>
                <span className="text-ink-muted">
                  {locked
                    ? t('script.pagesLockedAddedOmitted', { added: pageInfo.addedPages ? t('script.countAPages', { count: pageInfo.addedPages }) : '', omitted: pageInfo.omitted.length ? t('script.pPagesOmitted', { pages: pageInfo.omitted.join(', ') }) : '' })
                    : t('script.countPages', { count: pageInfo.starts.length })}
                </span>
                <button
                  type="button"
                  onClick={() => runCommand(setScriptPageLockCommand, { lock: locked ? undefined : lockPages(lines, pageLayout) }, { domain: 'script' })}
                  title={locked ? t('script.unlockPagesNumberPagesFreshlyAgain') : t('script.lockPagesKeepEveryPageNumberFrom')}
                  aria-pressed={locked}
                  className={`px-2 py-0.5 rounded border text-[11px] font-semibold ${locked ? 'bg-accent text-white border-transparent' : 'border-line-strong hover:bg-surface-hover'}`}
                >
                  {locked ? t('script.pagesLocked') : t('script.lockPages')}
                </button>
              </div>
            );
          })()}
          {lines.length > 0 && (
            <ScriptHighlightBar
              mode={highlightMode}
              onModeChange={setHighlightMode}
              legend={highlights.legend}
              focusKey={highlightFocus}
              onFocusChange={setHighlightFocus}
              onColorChange={highlightMode === 'characters' ? setCharacterHighlightColor : undefined}
              isLight={isLight}
            />
          )}
          {pendingLinkShot && (
            <div
              className={`px-2.5 py-2 border-b flex items-center justify-between gap-2 ${
                'bg-violet-50 dark:bg-violet-950/60 border-violet-200 dark:border-violet-800 text-violet-900 dark:text-violet-100'
              }`}
            >
              <p className="text-[11px] leading-snug">
                <span className="font-bold">{t('script.shotShotHighlightThePartOfThe', { shot: pendingLinkShot.shotNumber })}</span>{effectiveRange ? t('script.thenPressLineHere') : '.'}
              </p>
              <div className="flex items-center gap-1.5 flex-shrink-0">
                {effectiveRange && (
                  <button
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => linkExistingShot(pendingLinkShot.id)}
                    className="px-2.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-semibold"
                  >
                    {t('script.lineHere')}
                  </button>
                )}
                <button
                  onClick={cancelScriptLinking}
                  title={t('common.cancel')}
                  aria-label={t('common.cancel')}
                  className="p-1 rounded opacity-70 hover:opacity-100"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          <div ref={scrollRef} className={`flex-1 overflow-auto custom-scrollbar bg-surface-sunken`}>
            {lines.length === 0 ? (
              <div className={`m-4 p-8 text-center border border-dashed rounded-xl border-line-strong bg-white dark:bg-slate-900/60`}>
                <FileText className="w-10 h-10 mx-auto mb-3 text-slate-500" />
                <p className="text-sm font-bold text-slate-200">{t('script.noScreenplayLoaded')}</p>
                <p className="text-xs text-slate-400 max-w-md mx-auto mt-1 mb-4">
                  {t('script.importAnExistingScreenplayPDFFinalDraft')}
                </p>
                <div className="flex items-center justify-center gap-2 flex-wrap">
                  <button
                    onClick={handleStartBlankScreenplay}
                    className="px-3.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                    <span>{t('script.writeBlankScreenplay')}</span>
                  </button>
                  <button
                    onClick={() => fileRef.current?.click()}
                    className={headerButton}
                  >
                    <Upload className="w-3.5 h-3.5" /> {t('script.importFile')}
                  </button>
                  <button
                    onClick={() => setPasteOpen(true)}
                    className={headerButton}
                  >
                    <ClipboardPaste className="w-3.5 h-3.5" /> {t('script.pasteText')}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-3 sm:p-5 flex justify-center w-full min-h-full">
                <div className="w-full max-w-5xl">
                  <LinedScriptPage
                  lines={lines}
                  marks={marks}
                  shots={allShots}
                  fontSize={fontSize}
                  isLight={isLight}
                  showShotSize={displaySettings.showShotSizeInScript !== false}
                  selection={effectiveRange}
                  selectedShotId={selectedShotId}
                  coverage={coverage}
                  onSelectHighlight={(mark) => {
                    clearSelection();
                    selectMark(mark);
                  }}
                  breakdownItems={highlightMode === 'breakdown' ? breakdownItems : undefined}
                  highlightedBreakdownItemId={highlightedBreakdownItemId}
                  onSelectBreakdownItem={setHighlightedBreakdownItemId}
                  lineHighlights={highlights.lines}
                  nameMentions={highlights.mentions}
                  revisionIndex={currentRevisionColor(project).index}
                  pageStarts={pageStartMap}
                  scenePageEighths={scenePageEighths}
                  contdLineIds={autoContdIds}
                  onLinePointerDown={handleLinePointerDown}
                  onSelectMark={selectMark}
                  onExtendMark={handleExtendMark}
                  onDeleteMark={(markId) => deleteScriptMark(markId, { deleteShot: true })}
                  registerLineRefs={(refs) => {
                    lineRefs.current = refs;
                  }}
                />
                </div>
              </div>
            )}
          </div>

          {selectedMark && (
            <div className={`border-t p-2 space-y-2 border-line bg-surface-sunken`}>
              <div className="flex items-center gap-2 flex-wrap">
                <span
                  className="px-1.5 py-0.5 rounded-full border text-[10px] font-bold"
                  style={{ borderColor: selectedMark.color, color: selectedMark.color }}
                >
                  {selectedShot?.shotNumber || selectedMark.label}
                </span>
                <input
                  value={selectedShot?.framingDescription ?? selectedMark.description ?? ''}
                  onChange={(event) => setLiningDescription(selectedMark.id, event.target.value)}
                  placeholder={t('script.descriptionShownOnTheLiningEG')}
                  className={`flex-1 min-w-[10rem] rounded-lg border px-2 py-1.5 text-[11px] ${
                    'bg-surface border-line-strong'
                  }`}
                />
                <button
                  onClick={() => deleteScriptMark(selectedMark.id, { deleteShot: false })}
                  title={t('script.removeTheLiningButKeepTheShot')}
                  className={barButton}
                >
                  <Trash2 className="w-3 h-3" /> {t('script.unline')}
                </button>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  onClick={() => updateScriptMark(selectedMark.id, { continuesNext: !selectedMark.continuesNext })}
                  title={t('script.arrowheadTheShotCarriesOnPastThe')}
                  className={`${barButton} ${selectedMark.continuesNext ? 'bg-accent text-white border-sky-500' : ''}`}
                >
                  <ArrowDown className="w-3 h-3" /> {t('script.continuesNextPage')}
                </button>
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={setSquiggleFromSelection}
                  disabled={!effectiveRange}
                  title={t('script.drawTheHighlightedStretchAsASquiggle')}
                  className={`${barButton} ${effectiveRange ? '' : 'opacity-40 cursor-not-allowed'}`}
                >
                  <Waves className="w-3 h-3" /> {t('script.squiggleSelection')}
                </button>
                {(selectedMark.wavyStartLineId || selectedMark.wavyEndLineId) && (
                  <button
                    onClick={() =>
                      updateScriptMark(selectedMark.id, {
                        wavyStartLineId: undefined,
                        wavyEndLineId: undefined,
                        wavyStartOffset: undefined,
                        wavyEndOffset: undefined,
                      })
                    }
                    className={barButton}
                    title={t('script.removeTheSquiggle')}
                  >
                    <X className="w-3 h-3" /> {t('script.clearSquiggle')}
                  </button>
                )}
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={extendSelectedMarkToSelection}
                  disabled={!effectiveRange}
                  title={t('script.extendThisLiningSoItAlsoCovers')}
                  className={`${barButton} ${effectiveRange ? '' : 'opacity-40 cursor-not-allowed'}`}
                >
                  <Scissors className="w-3 h-3" /> {t('script.extendToSelection')}
                </button>
                <span className="text-[10px] opacity-55">{t('script.orDragTheRoundHandlesOnThe')}</span>
              </div>
            </div>
          )}

          {effectiveRange && (
            <div className={`border-t p-2 space-y-2 border-line bg-surface-sunken`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold flex items-center gap-1.5 min-w-0">
                  <Scissors className="w-3.5 h-3.5 text-warn flex-shrink-0" />
                  <span className="truncate">
                    {effectiveRange.text
                      ? `“${effectiveRange.text.replace(/\s+/g, ' ').trim().slice(0, 42)}${
                          effectiveRange.text.trim().length > 42 ? '…' : ''
                        }”`
                      : t('script.countLinesSelected', { count: effectiveRange.to - effectiveRange.from + 1 })}
                  </span>
                  {selectedSceneNumber && (
                    <span className="px-1.5 py-0.5 rounded bg-violet-500/15 text-violet-500 text-[10px] font-mono">
                      {t('script.scene')} {selectedSceneNumber}
                    </span>
                  )}
                </p>
                <button onClick={clearSelection} className="p-1 rounded opacity-60 hover:opacity-100" title={t('script.clearSelection')} aria-label={t('script.clearSelection')}>
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <input
                  value={description}
                  onChange={(event) => setDescription(event.target.value)}
                  placeholder={t('script.descriptionEGCUJenna')}
                  className={`flex-1 min-w-[9rem] rounded-lg border px-2 py-1.5 text-[11px] ${
                    'bg-surface border-line-strong'
                  }`}
                />
                <select
                  value={shotSize}
                  onChange={(event) => setShotSize(event.target.value as ShotSize)}
                  className={`rounded-lg border px-2 py-1.5 text-[11px] ${
                    'bg-surface border-line-strong'
                  }`}
                >
                  {SHOT_SIZES.map((size) => (
                    <option key={size} value={size}>
                      {shotSizeDisplay(t, size)}
                    </option>
                  ))}
                </select>
                <button
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={createShotFromSelection}
                  title={t('script.createANewShotWithItsOwn')}
                  className="px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-semibold flex items-center gap-1"
                >
                  <Video className="w-3.5 h-3.5" /> {t('script.makeShot')}
                </button>
                {unlinedShots.length > 0 && (
                  <select
                    value=""
                    onMouseDown={(event) => event.stopPropagation()}
                    onChange={(event) => linkExistingShot(event.target.value)}
                    aria-label={t('script.lineAShotThatAlreadyExistsIn')} title={t('script.lineAShotThatAlreadyExistsIn')}
                    className={`rounded-lg border px-2 py-1.5 text-[11px] font-semibold ${
                      'bg-surface border-line-strong text-ink-soft'
                    }`}
                  >
                    <option value="">{t('script.lineExistingShot')}</option>
                    {unlinedShots.map((shot) => (
                      <option key={shot.id} value={shot.id}>
                        {shot.shotNumber} — {(shot.name || '').slice(0, 40)}
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <BreakdownTagControl
                  lineIds={selectedLineIds}
                  ranges={selectedRanges}
                  selectedText={effectiveRange.text}
                  isLight={isLight}
                />
              </div>

              {/* What is already tagged here, and the way back out. Without
                  this the only place to see a tag was the elements list, which
                  does not say which words carry it. */}
              {taggedInSelection.length > 0 && (
                <div className="flex flex-wrap items-center gap-1">
                  <span className={`text-[10px] uppercase tracking-wider font-semibold text-ink-muted`}>
                    {t('script.taggedHere')}
                  </span>
                  {taggedInSelection.map((item) => (
                    <span
                      key={item.id}
                      title={t('script.categoryClickTheCrossToUntagThese', { category: breakdownCategoryDisplay(t, item.category) })}
                      onMouseEnter={() => setHighlightedBreakdownItemId(item.id)}
                      onMouseLeave={() => setHighlightedBreakdownItemId(null)}
                      className={`inline-flex items-center gap-1 pl-1.5 pr-1 py-0.5 rounded-full border text-[10px] font-semibold ${
                        'bg-surface'
                      }`}
                      style={{ borderColor: breakdownCategoryTint(item.category), color: breakdownCategoryTint(item.category) }}
                    >
                      {item.name}
                      <button
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => untagFromSelection(item.id)}
                        title={t('script.untagNameFromTheHighlightedLinesThe', { name: item.name })}
                        aria-label={t('script.untagName', { name: item.name })}
                        className="p-0.5 rounded-full opacity-70 hover:opacity-100 hover:bg-rose-500/20"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {lines.length > 0 && (
            <div className={`px-2.5 py-1.5 border-t flex items-center justify-between text-[10px] ${
              'border-line text-ink-muted'
            }`}>
              <span>
                {t('script.linesLinesShotsLinedShots', { lines: lines.length, shots: marks.length })}
              </span>
              {marks.length > 0 && (
                <button
                  onClick={() => {
                    const last = marks[marks.length - 1];
                    selectShot(last.shotId);
                    lineRefs.current.get(last.startLineId)?.scrollIntoView({ block: 'center', behavior: 'smooth' });
                  }}
                  className="hover:underline"
                >
                  {t('script.jumpToLastLining')}
                </button>
              )}
            </div>
          )}
        </>
      )}

      </div>
      </div>

      {pendingRevision && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/65" onClick={() => setPendingRevision(null)} />
          <div className={`relative w-full max-w-2xl max-h-[80vh] overflow-hidden rounded-2xl border shadow-2xl bg-surface border-line-strong text-ink`} role="dialog" aria-modal="true" aria-labelledby="script-revision-title">
            <div className="p-4 border-b border-inherit flex items-start justify-between gap-3">
              <div>
                <h2 id="script-revision-title" className="text-sm font-black flex items-center gap-2"><GitCompareArrows className="w-4 h-4 text-violet-500" /> {t('script.reviewRevisedScreenplay')}</h2>
                <p className="mt-1 text-[11px] opacity-60">{t('script.nameWillReplaceTheWorkingDraftThe', { name: pendingRevision.name })}</p>
              </div>
              <button onClick={() => setPendingRevision(null)} aria-label={t('script.cancelScreenplayImport')} className="p-1.5"><X className="w-4 h-4" /></button>
            </div>
            <div className="p-4 overflow-y-auto max-h-[58vh]">
              <div className="grid grid-cols-4 gap-2">
                {([
                  ['script.addedLabel', pendingRevision.comparison.added, 'text-ok'],
                  ['script.removedLabel', pendingRevision.comparison.removed, 'text-rose-500'],
                  ['script.changedLabel', pendingRevision.comparison.changed, 'text-warn'],
                  ['script.unchanged', pendingRevision.comparison.unchanged, 'text-slate-500'],
                ] as Array<[I18nKey, number, string]>).map(([label, count, tone]) => (
                  <div key={String(label)} className={`rounded-xl border p-3 border-line bg-surface-sunken`}>
                    <div className="text-[10px] font-bold uppercase opacity-60">{t(label)}</div>
                    <div className={`text-xl font-mono font-black ${tone}`}>{count}</div>
                  </div>
                ))}
              </div>
              <ul className="mt-4 space-y-1.5">
                {pendingRevision.comparison.scenes
                  .filter((scene) => scene.kind !== 'unchanged')
                  .map((scene) => (
                    <li key={scene.key} className={`rounded-lg border px-3 py-2 text-[11px] flex items-center gap-2 border-line`}>
                      <span className={`w-16 font-black uppercase text-[10px] ${scene.kind === 'added' ? 'text-ok' : scene.kind === 'removed' ? 'text-rose-500' : 'text-warn'}`}>{t(scene.kind === 'added' ? 'script.diffAdded' : scene.kind === 'removed' ? 'script.diffRemoved' : 'script.diffChanged')}</span>
                      <span className="truncate">{sceneRevisionLabelDisplay(t, scene.label)}</span>
                    </li>
                  ))}
              </ul>
              <h3 className="mt-4 mb-1.5 text-[11px] font-black uppercase tracking-wider opacity-70">{t('script.lineByLine')}</h3>
              <DraftDiffList comparison={pendingRevision.lineDiff} />
            </div>
            <div className="p-4 border-t border-inherit flex justify-end gap-2">
              <button onClick={() => setPendingRevision(null)} className={headerButton}>{t('common.cancel')}</button>
              <button onClick={applyPendingRevision} className="px-3 py-2 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-bold">{t('script.importRevisedDraft')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
