import { COVERAGE_VIEWS } from '../../domain/script/coverage';
import { setCoverageView, useCoverageView } from '../../utils/coveragePref';
import { CALENDAR_PRINT_VIEWS, togglePrintView, type BlueprintPortion, type FolderPrintOptions } from '../../domain/printing/productionFolder';
import { moveScenePrintOrder, orderPrintScenes } from '../../domain/printing/productionFolder';
import { Scene3DPrintOptions } from './Scene3DPrint';
import { BlueprintFormatFields } from './PrintFormatFields';
import { SHOT_LIST_BOARD_SIZES, type ShotListBoardSize } from '../../domain/printing/shotListPresentation';
import type { SceneRenderView } from '../../domain/printing/sceneRenderView';
import type { SceneViewSettings } from '../../utils/sceneViewSession';
import { useLanguage } from '../../i18n/LanguageContext';

export type PrintSettings = Required<FolderPrintOptions>;

const viewLabelKeys = { list: 'export.viewList', timeline: 'export.viewTimeline', month: 'export.viewMonth' } as const;
const floorViews = ['blueprint', 'scene3d'] as const;
function SceneMoveButtons({ name, first, last, onMove }: { name: string; first: boolean; last: boolean; onMove: (delta: -1 | 1) => void }) {
  const { t } = useLanguage();
  return <span className="flex shrink-0 gap-0.5">
    <button type="button" disabled={first} aria-label={t('export.moveSceneUp', { name: name || t('export.untitledScene') })} title={t('export.printEarlier')}
      className="rounded border border-line px-1.5 leading-5 disabled:opacity-30" onClick={() => onMove(-1)}>↑</button>
    <button type="button" disabled={last} aria-label={t('export.moveSceneDown', { name: name || t('export.untitledScene') })} title={t('export.printLater')}
      className="rounded border border-line px-1.5 leading-5 disabled:opacity-30" onClick={() => onMove(1)}>↓</button>
  </span>;
}

const fieldClass = 'rounded-md border border-line bg-field px-2 py-1';

export function PrintSectionSettings({ section, options, onChange, calendarMonth, folderMode, liveSceneView, onThumbnailSize, connectionDiagrams, scenes, activeSceneId, liveBlueprintView, onShowBlueprintView, onSceneOrder, shotScript, onShotScript }: {
  section: string;
  options: PrintSettings;
  onChange: (patch: FolderPrintOptions) => void;
  calendarMonth: string;
  folderMode?: boolean;
  liveSceneView: SceneViewSettings;
  onThumbnailSize: (size: ShotListBoardSize) => void;
  connectionDiagrams?: ReadonlyArray<{ id: string; name: string }>;
  scenes?: ReadonlyArray<{ id: string; name: string; sceneNumber?: string }>;
  activeSceneId?: string;
  /** The studio's current blueprint zoom and pan. */
  liveBlueprintView?: { z: number; panX: number; panY: number };
  onShowBlueprintView?: (view: { z: number; panX: number; panY: number }) => void;
  /** Save a new scene print order. */
  onSceneOrder?: (order: string[]) => void;
  /** Shot list: add the Script column (PDF and CSV). */
  shotScript?: boolean;
  onShotScript?: (include: boolean) => void;
}) {
  const { t } = useLanguage();
  const coverage = useCoverageView();
  let content;
  switch (section) {
    case 'calendar': {
      const { calendar } = options;
      content = <>
        <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
          <legend className="mb-1 font-medium">{t('export.calendarViews')}</legend>
          {CALENDAR_PRINT_VIEWS.map((view) => <label key={view} className="flex items-center gap-1.5">
            <input type="checkbox" checked={calendar.views.includes(view)}
              disabled={calendar.views.length === 1 && calendar.views.includes(view)}
              onChange={() => onChange({ calendar: { ...calendar, views: togglePrintView(calendar.views, view, CALENDAR_PRINT_VIEWS) } })} />
            {t(viewLabelKeys[view])}
          </label>)}
        </fieldset>
        {calendar.views.includes('month') && <label className="flex flex-wrap items-center gap-2">{t('export.calendarMonth')}
          <input type="month" className={fieldClass} value={calendarMonth}
            onChange={(event) => onChange({ calendar: { ...calendar, month: event.target.value || undefined } })} />
        </label>}
      </>;
      break;
    }
    case 'floorplan': {
      const { floorplan } = options;
      const { includeInPrint: _liveInPrint, ...liveFraming } = liveSceneView;
      const framing = floorplan.sceneView ?? liveFraming;
      const changeFraming = (patch: Partial<SceneRenderView>) =>
        onChange({ floorplan: { ...floorplan, sceneView: { ...framing, ...patch } } });
      content = <>
        <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
          <legend className="mb-1 font-medium">{t('export.planPages')}</legend>
          {floorViews.map((view) => <label key={view} className="flex items-center gap-1.5">
            <input type="checkbox" checked={floorplan[view]}
              disabled={floorplan[view] && !(floorplan.blueprint && floorplan.scene3d)}
              onChange={() => onChange({ floorplan: { ...floorplan, [view]: !floorplan[view],
                ...(view === 'scene3d' && !floorplan.scene3d ? { sceneView: framing } : {}) } })} />
            {view === 'blueprint' ? t('export.blueprint2d') : t('export.view3d')}
          </label>)}
        </fieldset>
        {scenes && scenes.length > 1 && (() => {
          const ticked = floorplan.sceneIds ?? (activeSceneId ? [activeSceneId] : []);
          const setScenes = (ids: string[]) => onChange({ floorplan: { ...floorplan, sceneIds: ids } });
          return <fieldset className="grid gap-1 rounded-md border border-line p-2">
            <legend className="px-1 font-medium">{t('export.scenesToPrint', { count: ticked.length, total: scenes.length })}</legend>
            <div className="flex gap-2">
              <button type="button" className="rounded border border-line px-2 py-0.5"
                onClick={() => setScenes(scenes.map((scene) => scene.id))}>{t('export.allScenes')}</button>
              <button type="button" className="rounded border border-line px-2 py-0.5"
                onClick={() => setScenes(activeSceneId ? [activeSceneId] : [])}>{t('export.onlyThisScene')}</button>
            </div>
            <ul className="grid max-h-40 gap-0.5 overflow-auto">
              {orderPrintScenes(scenes, options.sceneOrder).map((scene, position, all) => <li key={scene.id} className="flex items-center gap-1">
                <label className="flex min-w-0 flex-1 items-center gap-1.5">
                  <input type="checkbox" checked={ticked.includes(scene.id)}
                    disabled={ticked.length === 1 && ticked.includes(scene.id)}
                    onChange={() => setScenes(ticked.includes(scene.id) ? ticked.filter((id) => id !== scene.id) : [...ticked, scene.id])} />
                  <span className="truncate">{scene.sceneNumber ? `${scene.sceneNumber} · ` : ''}{scene.name || t('export.untitledScene')}</span>
                </label>
                <SceneMoveButtons name={scene.name} first={position === 0} last={position === all.length - 1}
                  onMove={(delta) => onSceneOrder?.(moveScenePrintOrder(scenes, options.sceneOrder, scene.id, delta))} />
              </li>)}
            </ul>
          </fieldset>;
        })()}
        {floorplan.blueprint && liveBlueprintView && (() => {
          const views = floorplan.views ?? [];
          const setViews = (next: BlueprintPortion[]) => onChange({ floorplan: { ...floorplan, views: next.length ? next : undefined } });
          return <fieldset className="grid gap-1 rounded-md border border-line p-2">
            <legend className="px-1 font-medium">{t('export.blueprintPages', { count: views.length || 1 })}</legend>
            <p className="text-ink-muted">{t('export.blueprintPortionHint')}</p>
            <button type="button" className="justify-self-start rounded border border-line px-2 py-0.5"
              onClick={() => setViews([...views, { id: `view-${Date.now().toString(36)}-${views.length}`, name: t('shell.export.portionNumbered', { number: views.length + 1 }),
                z: liveBlueprintView.z, panX: liveBlueprintView.panX, panY: liveBlueprintView.panY }])}>
              {t('export.saveViewPage')}
            </button>
            <ul className="grid gap-1">
              {views.map((view, index) => <li key={view.id} className="flex items-center gap-1">
                <input aria-label={t('export.blueprintPageName', { index: index + 1 })} className={`${fieldClass} min-w-0 flex-1`} maxLength={120}
                  defaultValue={view.name ?? ''} onBlur={(event) => {
                    const name = event.target.value.trim() || undefined;
                    if (name !== view.name) setViews(views.map((item) => item.id === view.id ? { ...item, name } : item));
                  }} />
                <button type="button" className="rounded border border-line px-1.5 py-0.5" title={t('export.showPortion')}
                  onClick={() => onShowBlueprintView?.({ z: view.z, panX: view.panX, panY: view.panY })}>{t('export.show')}</button>
                <button type="button" className="rounded border border-line px-1.5 py-0.5" title={t('export.replaceCurrentView')}
                  onClick={() => setViews(views.map((item) => item.id === view.id ? { ...item, z: liveBlueprintView.z, panX: liveBlueprintView.panX, panY: liveBlueprintView.panY } : item))}>{t('export.update')}</button>
                <button type="button" aria-label={t('export.removeBlueprintPage', { index: index + 1 })} className="rounded border border-line px-1.5 py-0.5"
                  onClick={() => setViews(views.filter((item) => item.id !== view.id))}>{t('export.remove')}</button>
              </li>)}
            </ul>
          </fieldset>;
        })()}
        {floorplan.scene3d && <Scene3DPrintOptions view={framing} onChange={changeFraming} />}
        <BlueprintFormatFields format={floorplan.format} folderMode={folderMode}
          onChange={(patch) => onChange({ floorplan: { ...floorplan, format: { ...floorplan.format, ...patch } } })} />
      </>;
      break;
    }
    case 'linedscript': {
      const { linedscript } = options;
      content = <>
        <label className="flex flex-wrap items-center gap-2">{t('export.screenplayScope')}
          <select className={fieldClass} value={linedscript.scope}
            onChange={(event) => onChange({ linedscript: { ...linedscript, scope: event.target.value === 'full' ? 'full' : 'lined' } })}>
            <option value="lined">{t('export.linedPortions')}</option><option value="full">{t('export.fullScreenplay')}</option>
          </select>
        </label>
        <label className="flex flex-wrap items-center gap-2">{t('export.shotLinings')}
          <select className={fieldClass} value={linedscript.linings ?? 'lined'} aria-label={t('export.shotLinings')}
            onChange={(event) => onChange({ linedscript: { ...linedscript, linings: event.target.value === 'plain' ? 'plain' : event.target.value === 'both' ? 'both' : 'lined' } })}>
            <option value="lined">{t('export.linedWithLines')}</option><option value="plain">{t('export.unlinedClean')}</option>
            <option value="both">{t('export.bothLinedUnlined')}</option>
          </select>
        </label>
        {linedscript.linings !== 'plain' && <label className="flex flex-wrap items-center gap-2">{t('export.coverage')}
          <select className={fieldClass} value={coverage} aria-label={t('export.shotCoverage')}
            title={t('export.coverageTitle')}
            onChange={(event) => setCoverageView(COVERAGE_VIEWS.find((view) => view === event.target.value) ?? 'both')}>
            <option value="both">{t('export.highlightsLines')}</option><option value="highlights">{t('export.highlightsOnly')}</option>
            <option value="lines">{t('export.linesOnly')}</option><option value="none">{t('export.neither')}</option>
          </select>
        </label>}
        {([['titlePage', 'export.titlePage'], ['bold', 'export.boldCharacters'], ['sceneNumbers', 'export.sceneNumbers']] as const).map(([field, labelKey]) =>
          <label key={field} className="flex items-center gap-1.5">
            <input type="checkbox" checked={linedscript[field]}
              onChange={(event) => onChange({ linedscript: { ...linedscript, [field]: event.target.checked } })} />
            {t(labelKey)}
          </label>)}
      </>;
      break;
    }
    case 'equipment': {
      const { equipment } = options;
      content = <>
        <label className="flex flex-wrap items-center gap-2">{t('export.scope')}
          <select className={fieldClass} value={equipment.scope}
            onChange={(event) => onChange({ equipment: { ...equipment, scope: event.target.value === 'all' ? 'all' : 'current' } })}>
            <option value="current">{t('export.currentScene')}</option><option value="all">{t('export.allScenes')}</option>
          </select>
        </label>
        <label className="flex flex-wrap items-center gap-2">{t('export.manifestContents')}
          <select className={fieldClass} value={equipment.contents}
            onChange={(event) => onChange({ equipment: { ...equipment, contents: event.target.value as typeof equipment.contents } })}>
            <option value="all">{t('export.gearProps')}</option><option value="gear">{t('export.gearOnly')}</option><option value="props">{t('export.propsOnly')}</option>
          </select>
        </label>
      </>;
      break;
    }
    case 'connections': {
      const connections = options.connections;
      const diagrams = connectionDiagrams ?? [];
      const picked = connections.diagramIds ?? [];
      const toggleDiagram = (id: string) => {
        const base = picked.length ? picked : diagrams.map((diagram) => diagram.id);
        const next = base.includes(id) ? base.filter((value) => value !== id) : [...base, id];
        if (next.length === 0) return;
        onChange({ connections: { ...connections, diagramIds: next.length === diagrams.length ? undefined : next } });
      };
      content = <>
        <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
          <legend className="mb-1 font-medium">{t('export.pages')}</legend>
          {([['diagrams', 'export.signalFlowDiagram'], ['patchLists', 'conn.patchList']] as const).map(([field, labelKey]) =>
            <label key={field} className="flex items-center gap-1.5">
              <input type="checkbox" checked={connections[field]}
                disabled={connections[field] && !(connections.diagrams && connections.patchLists)}
                onChange={(event) => onChange({ connections: { ...connections, [field]: event.target.checked } })} />
              {t(labelKey)}
            </label>)}
        </fieldset>
        {diagrams.length > 1 && <fieldset className="flex flex-wrap gap-x-4 gap-y-1">
          <legend className="mb-1 font-medium">{t('export.diagramsToPrint')}</legend>
          {diagrams.map((diagram) => <label key={diagram.id} className="flex items-center gap-1.5">
            <input type="checkbox" checked={!picked.length || picked.includes(diagram.id)} onChange={() => toggleDiagram(diagram.id)} />
            {diagram.name}
          </label>)}
        </fieldset>}
        {diagrams.length === 0 && <p className="text-ink-muted">{t('export.noDiagramsHint')}</p>}
      </>;
      break;
    }
    case 'storyboard':
      content = <label className="flex items-center gap-1.5">
        <input type="checkbox" checked={options.storyboard.omitBlank}
          onChange={(event) => onChange({ storyboard: { omitBlank: event.target.checked } })} />
        {t('export.hideEmptyWaypoints')}
      </label>;
      break;
    case 'shotlist':
      content = <>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={options.shotlist.thumbnails}
            onChange={(event) => onChange({ shotlist: { ...options.shotlist, thumbnails: event.target.checked } })} />
          {t('export.includeThumbnails')}
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={options.shotlist.allScenes === true}
            onChange={(event) => onChange({ shotlist: { ...options.shotlist, allScenes: event.target.checked } })} />
          {t('export.includeAllScenesShots')}
        </label>
        {onShotScript && <label className="flex items-center gap-1.5">
          <input type="checkbox" checked={shotScript === true} onChange={(event) => onShotScript(event.target.checked)} />
          {t('export.includeScriptColumn')}
        </label>}
        {options.shotlist.allScenes && scenes && scenes.length > 1 && <fieldset className="grid gap-1 rounded-md border border-line p-2">
          <legend className="px-1 font-medium">{t('export.sceneOrder')}</legend>
          <ol className="grid max-h-40 gap-0.5 overflow-auto">
            {orderPrintScenes(scenes, options.sceneOrder).map((scene, position, all) => <li key={scene.id} className="flex items-center gap-1">
              <span className="min-w-0 flex-1 truncate">{scene.sceneNumber ? `${scene.sceneNumber} · ` : ''}{scene.name || t('export.untitledScene')}</span>
              <SceneMoveButtons name={scene.name} first={position === 0} last={position === all.length - 1}
                onMove={(delta) => onSceneOrder?.(moveScenePrintOrder(scenes, options.sceneOrder, scene.id, delta))} />
            </li>)}
          </ol>
        </fieldset>}
        {options.shotlist.thumbnails && <label className="flex items-center gap-2">{t('export.thumbnailSize')}
          <select aria-label={t('export.thumbnailSize')} className={fieldClass} value={options.shotlist.thumbnailSize}
            onChange={(event) => onThumbnailSize(event.target.value as ShotListBoardSize)}>
            {SHOT_LIST_BOARD_SIZES.map((size) => <option key={size}>{size}</option>)}
          </select>
        </label>}
      </>;
      break;
    default:
      return null;
  }
  return <section aria-label={t('export.sectionSettings')} className="grid gap-2 rounded-lg border border-line bg-surface-muted p-3 text-xs">
    <h4 className="text-sm font-semibold">{t('export.sectionSettings')}</h4>
    {content}
  </section>;
}
