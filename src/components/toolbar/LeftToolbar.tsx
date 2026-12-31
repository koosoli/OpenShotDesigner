import React, { useEffect, useRef, useState } from 'react';
import { usePaletteCapacity } from './usePaletteCapacity';
import { toggleShortcutSheet } from '../common/ShortcutSheet';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import { ActiveTool, CableType, ShapeType } from '../../types';
import { CABLE_TYPES, CAMERA_MOVEMENT_RIGS, CAMERA_RIGS, LIGHT_FIXTURES, PROP_CATALOG, propSceneGroup } from '../../constants/presets';
import { loadBackgroundImageFile } from '../../utils/image';
import { useBreakpoint } from '../../utils/useMediaQuery';
import { AssemblyLibrary } from '../canvas/AssembliesPanel';
import { CStandIcon, DollyIcon, FresnelLightIcon, MovieCameraIcon } from '../icons/ProductionIcons';
import {
  Cable,
  ChevronRight,
  Flag,
  Hand,
  ImagePlus,
  MousePointer,
  MoveUpRight,
  Pencil,
  PenLine,
  Ruler,
  Search,
  Armchair,
  Type,
  PersonStanding,
  MoreHorizontal,
  Mic2,
  Building2,
  Shapes,
  Circle,
  Keyboard,
  LayoutTemplate,
  Box,
} from 'lucide-react';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { importModelFile, modelFootprintPx, modelImportErrorKey } from '../../utils/modelAssets';
import { useLanguage } from '../../i18n/LanguageContext';
import { catalogName, catalogNameByEnglish } from '../../i18n/catalogDisplay';
import { PROP_KEYWORDS } from './quickAssetKeywords';
import type { I18nKey } from '../../i18n/dictionary';

/** Toolbar sections, separated by a thin rule: how the tools are used, not what they draw. */
type ToolGroup = 'navigate' | 'people' | 'camera' | 'set' | 'markup';

interface ToolItem {
  id: ActiveTool;
  group: ToolGroup;
  label: string;
  shortcut: string;
  icon: React.ReactNode;
  hasSubmenu?: boolean;
  /**
   * Which panel this button opens, when that is not simply `id`.
   *
   * Props, staging, grip and architecture are four buttons that all place a
   * `prop` — they differ only in which slice of the catalogue they show. Giving
   * them one tool and four submenus keeps placement a single code path: adding
   * an `ActiveTool` per category would mean the canvas learning four names for
   * one behaviour.
   */
  submenuKey?: Submenu;
  /** Catalogue categories this button's submenu lists. */
  propCategories?: readonly string[];
  /** Tools this button represents when it groups several (markup). */
  activeIds?: readonly ActiveTool[];
}

type Submenu =
  | 'actor'
  | 'indoor'
  | 'outdoor'
  | 'staging'
  | 'grip'
  | 'light'
  | 'camera'
  | 'movement'
  | 'markup'
  | 'cable'
  | 'templates'
  | 'model'
  | 'overflow';

/**
 * The catalogue's categories, split the way people reach for them.
 *
 * Staging was the change that mattered: it is a third of the catalogue and it
 * used to sit inside "Props", where nobody would look for a speaker array.
 * Grip stays separate from it because a C-stand and a PA stack belong to
 * different departments at different moments.
 */
const STAGING_CATEGORIES = ['Concert & Stage', 'Broadcast & Production'] as const;
const GRIP_CATEGORIES = ['Studio & Stage'] as const;

/** Catalogue category names are data values; only their display is translated. */
const CATEGORY_KEYS: Record<string, I18nKey> = {
  Living: 'category.living',
  'Dining & Office': 'category.diningOffice',
  Bedroom: 'category.bedroom',
  'Weapons & Explosives': 'category.weapons',
  'Documents & Hand Props': 'category.documentsHandProps',
  Vehicles: 'category.vehicles',
  Landscape: 'category.landscape',
  Generic: 'category.generic',
  'Concert & Stage': 'category.concertStage',
  'Broadcast & Production': 'category.broadcastProduction',
  'Studio & Stage': 'category.studioStage',
  Architecture: 'category.architecture',
  Indoor: 'category.indoor',
  Outdoor: 'category.outdoor',
};

const SHAPE_OPTIONS: { value: ShapeType; labelKey: I18nKey }[] = [
  { value: 'rectangle', labelKey: 'shape.rectangle' },
  { value: 'line', labelKey: 'shape.line' },
  { value: 'circle', labelKey: 'shape.circle' },
  { value: 'ellipse', labelKey: 'shape.ellipse' },
  { value: 'triangle', labelKey: 'shape.triangle' },
  { value: 'diamond', labelKey: 'shape.diamond' },
  { value: 'pentagon', labelKey: 'shape.pentagon' },
  { value: 'hexagon', labelKey: 'shape.hexagon' },
  { value: 'star', labelKey: 'shape.star' },
];

/** Tools that stay on the bar when there is no room for the full palette. */
const PRIMARY_TOOL_IDS: ActiveTool[] = ['select', 'pan', 'actor', 'camera', 'light', 'wall'];

export const LeftToolbar: React.FC = () => {
  const { activeTool, setTool, activePropSubtype, setPropSubtype, activeLightFixture, setLightFixture, activeCameraRig, setCameraRig, activeActorRole, setActorRole, activeShapeType, setShapeType, activeCableType, setCableType, addBackgroundImage, quickAddElement, activeSetup } = useFloorPlan();
  const { notice } = useDialogs();
  const { setQuickSearchOpen, theme } = useWorkspaceUI();
  const { t, lang } = useLanguage();
  const [openSubmenu, setOpenSubmenu] = useState<Submenu | null>(null);
  const [shapesOpen, setShapesOpen] = useState(false);

  // The shapes flyout lives inside the markup menu; closing that menu
  // collapses it too so it never reopens already expanded.
  useEffect(() => {
    if (openSubmenu !== 'markup') setShapesOpen(false);
  }, [openSubmenu]);
  const floorplanInputRef = useRef<HTMLInputElement>(null);
  const modelInputRef = useRef<HTMLInputElement>(null);
  const [modelImporting, setModelImporting] = useState(false);
  const asideRef = useRef<HTMLElement>(null);
  const { isCompact, isTiny } = useBreakpoint();
  const fitCount = usePaletteCapacity(asideRef);

  useEffect(() => {
    if (!openSubmenu) return;
    const dismissOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !asideRef.current?.contains(event.target)) setOpenSubmenu(null);
    };
    const dismissOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.isComposing || event.defaultPrevented) return;
      event.preventDefault();
      event.stopPropagation();
      setOpenSubmenu(null);
      const trigger = asideRef.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]');
      trigger?.focus();
    };
    document.addEventListener('pointerdown', dismissOutside, true);
    document.addEventListener('keydown', dismissOnEscape, true);
    return () => {
      document.removeEventListener('pointerdown', dismissOutside, true);
      document.removeEventListener('keydown', dismissOnEscape, true);
    };
  }, [openSubmenu]);

  // Buttons shrink on tablets; on phones the palette keeps only the primary
  // tools and moves the rest into an overflow flyout.
  const buttonSize = isTiny ? 'w-9 h-9' : isCompact ? 'w-9 h-9' : 'w-10 h-10';
  const iconScale = isCompact ? 'scale-95' : '';

  const handleFloorplanUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    loadBackgroundImageFile(file)
      .then((bg) => addBackgroundImage(bg))
      .catch(() => { void notice({ title: t('left.imageUnreadable'), message: t('left.imageLoadFailed') }); });
    if (floorplanInputRef.current) floorplanInputRef.current.value = '';
  };

  const handleModelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setModelImporting(true);
    try {
      const imported = await importModelFile(file);
      const boundsM = {
        x: imported.mesh.bounds.max[0] - imported.mesh.bounds.min[0],
        y: imported.mesh.bounds.max[1] - imported.mesh.bounds.min[1],
        z: imported.mesh.bounds.max[2] - imported.mesh.bounds.min[2],
      };
      const footprint = modelFootprintPx(boundsM, 1, undefined, activeSetup.gridSettings);
      quickAddElement({
        type: 'prop',
        propType: 'imported_model',
        name: imported.name.replace(/\.[^.]+$/, ''),
        label: imported.name,
        width: footprint.width,
        height: footprint.height,
        color: '#94a3b8',
        modelAssetId: imported.assetId,
        modelName: imported.name,
        modelFormat: imported.format,
        modelBoundsM: boundsM,
        scale3d: 1,
        materialTextureAssetId: imported.textureAssetId,
      });
      setOpenSubmenu(null);
    } catch (error) {
      void notice({ title: t('model.importTitle'), message: t(modelImportErrorKey(error)) });
    } finally {
      setModelImporting(false);
    }
  };

  const isLight = theme === 'light';

  const toggleSubmenu = (tool: ToolItem) => {
    const key = tool.submenuKey ?? (tool.id as Submenu);
    if (tool.hasSubmenu) {
      setOpenSubmenu((prev) => (prev === key ? null : key));
    } else {
      setTool(tool.id);
      setOpenSubmenu(null);
    }
  };

  const tools: ToolItem[] = [
    {
      id: 'select',
      group: 'navigate',
      label: t('tool.select'),
      shortcut: 'V',
      icon: <MousePointer className="w-4 h-4" />,
    },
    {
      id: 'pan',
      group: 'navigate',
      label: t('tool.pan'),
      shortcut: 'H',
      icon: <Hand className="w-4 h-4" />,
    },
    {
      id: 'actor',
      group: 'people',
      label: t('tool.actorExtra'),
      shortcut: 'A',
      icon: <PersonStanding className="w-4 h-4" />,
      hasSubmenu: true,
      submenuKey: 'actor',
    },
    {
      id: 'camera',
      group: 'camera',
      label: t('tool.camera'),
      shortcut: 'C',
      icon: <MovieCameraIcon className="w-4 h-4" />,
      hasSubmenu: true,
    },
    {
      id: 'track',
      group: 'camera',
      label: t('tool.track'),
      shortcut: 'T',
      icon: <DollyIcon className="w-4 h-4" />,
      hasSubmenu: true,
      submenuKey: 'movement',
    },
    {
      id: 'light',
      group: 'camera',
      label: t('tool.light'),
      shortcut: 'L',
      icon: <FresnelLightIcon className="w-4 h-4" />,
      hasSubmenu: true,
    },
    {
      id: 'prop',
      group: 'set',
      label: t('tool.indoor'),
      shortcut: 'P',
      icon: <Armchair className="w-4 h-4" />,
      hasSubmenu: true,
      submenuKey: 'indoor',
    },
    {
      id: 'prop',
      group: 'set',
      label: t('tool.outdoor'),
      shortcut: 'F',
      icon: <Building2 className="w-4 h-4" />,
      hasSubmenu: true,
      submenuKey: 'outdoor',
    },
    {
      id: 'prop',
      group: 'set',
      label: t('tool.staging'),
      shortcut: 'E',
      icon: <Mic2 className="w-4 h-4" />,
      hasSubmenu: true,
      submenuKey: 'staging',
      propCategories: STAGING_CATEGORIES,
    },
    {
      id: 'prop',
      group: 'set',
      label: t('tool.grip'),
      shortcut: 'U',
      icon: <CStandIcon className="w-4 h-4" />,
      hasSubmenu: true,
      submenuKey: 'grip',
      propCategories: GRIP_CATEGORIES,
    },
    {
      id: 'cable',
      group: 'markup',
      label: t('tool.cable'),
      shortcut: 'K',
      icon: <Cable className="w-4 h-4" />,
      hasSubmenu: true,
    },
    {
      // Arrow, tape measure, text, pen and shapes are all markup on the
      // plan, so they share one button instead of five on the bar.
      id: 'stroke',
      group: 'markup',
      label: t('tool.markup'),
      shortcut: 'B',
      icon: <PenLine className="w-4 h-4" />,
      hasSubmenu: true,
      submenuKey: 'markup',
      activeIds: ['arrow', 'measure', 'text', 'stroke', 'shape'],
    },
  ];

  // On a phone the palette keeps the primary tools, and on any short screen it
  // keeps as many as fit; the rest move into the overflow flyout.
  const capacity = Math.min(fitCount, isTiny ? PRIMARY_TOOL_IDS.length : tools.length);
  const ordered = isTiny
    ? [...tools].sort((a, b) => {
        const rank = (id: ActiveTool) => (PRIMARY_TOOL_IDS.includes(id) ? 0 : 1);
        return rank(a.id) - rank(b.id);
      })
    : tools;
  let visibleTools = ordered.slice(0, capacity);
  const overflowTools = ordered.slice(capacity);
  // Temporarily bring an opened picker out of overflow without placing an item.
  const promoted = overflowTools.find((tool) => openSubmenu && (tool.submenuKey ?? tool.id) === openSubmenu)
    ?? overflowTools.find((tool) => tool.id === activeTool && !visibleTools.some((shown) => shown.id === activeTool));
  if (promoted) {
    const displaced = visibleTools[visibleTools.length - 1];
    visibleTools = [...visibleTools.slice(0, -1), promoted];
    overflowTools.splice(overflowTools.indexOf(promoted), 1, displaced);
  }

  const [propSearch, setPropSearch] = useState('');
  const [lightSearch, setLightSearch] = useState('');

  const leftOffset = isCompact ? 'left-12' : 'left-14';
  const flyoutBase = `fixed ${leftOffset} top-14 ml-2 border rounded-xl shadow-2xl p-2.5 z-50 animate-in fade-in slide-in-from-left-1 max-h-[calc(100vh-80px)] overflow-y-auto custom-scrollbar overscroll-contain ${
    'bg-surface border-line text-ink'
  }`;

  const listButtonClass = (active: boolean) =>
    `w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors ${
      active
        ? 'bg-accent text-white font-semibold'
        : isLight
        ? 'text-slate-700 hover:bg-slate-100'
        : 'text-slate-300 hover:bg-slate-800'
    }`;

  const normalizeQuery = (text: string) => text.toLowerCase().replace(/[-_/\\+()#.,"'`]/g, ' ').trim();

  const filteredProps = PROP_CATALOG.filter((p) => {
    if (!propSearch) return true;
    const qTokens = normalizeQuery(propSearch).split(' ').filter(Boolean);
    const textToMatch = normalizeQuery(`${p.name} ${p.category} ${p.type} ${PROP_KEYWORDS[p.type] ?? ''} ${catalogName(t, lang, 'prop', p.type, p.name)}`);
    return qTokens.every((tok) => textToMatch.includes(tok));
  });

  /** The search-filtered catalogue, narrowed to one toolbar button's slice. */
  const propsForTool = (tool: ToolItem) =>
    tool.submenuKey === 'indoor' || tool.submenuKey === 'outdoor'
      ? filteredProps.filter((prop) => propSceneGroup(prop) === tool.submenuKey)
      : tool.propCategories
        ? filteredProps.filter((prop) => tool.propCategories!.includes(prop.category))
        : filteredProps;

  const filteredLights = LIGHT_FIXTURES.filter((f) => {
    if (!lightSearch) return true;
    const qTokens = normalizeQuery(lightSearch).split(' ').filter(Boolean);
    const textToMatch = normalizeQuery(`${f.name} ${f.type} ${f.isFlag ? 'flag cstand grip' : 'light lamp'}`);
    return qTokens.every((tok) => textToMatch.includes(tok));
  });

  return (
    <aside
      id="left-toolbar"
      aria-label={t('left.drawingTools')}
      ref={asideRef}
      className={`relative ${isCompact ? 'w-12 py-1.5 gap-1' : 'w-14 py-3 gap-1.5'} border-r flex flex-col items-center select-none z-20 transition-colors ${
        'bg-surface border-line'
      }`}
    >
      {/* Quick Asset Search (Shift+Space) */}
      <div className="relative group mb-1">
        <button
          id="tool-btn-quick-search"
          onClick={() => setQuickSearchOpen(true)}
          title={t('left.quickSearchTitle')}
          aria-label={t('left.quickSearch')}
          className={`${buttonSize} rounded-xl flex items-center justify-center transition-all ring-1 ring-inset ${
            isLight
              ? 'text-slate-500 hover:text-sky-600 hover:bg-sky-50 ring-slate-200'
              : 'text-slate-400 hover:text-sky-300 hover:bg-slate-800 ring-slate-700/70'
          }`}
        >
          <Search className="w-4 h-4" />
        </button>
        <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-2.5 py-1 bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 flex items-center gap-1.5">
          <span className="font-medium">{t('left.quickSearchLabel')}</span>
          <kbd className="px-1.5 py-0.2 text-[10px] font-mono bg-slate-800 text-slate-400 rounded border border-slate-700">
            Shift Space
          </kbd>
        </div>
      </div>

      <button type="button" aria-label={t('common.templates')} title={t('left.templatesTitle')}
        aria-expanded={openSubmenu === 'templates'} aria-controls={openSubmenu === 'templates' ? 'drawing-templates' : undefined}
        onClick={() => setOpenSubmenu((current) => current === 'templates' ? null : 'templates')}
        className={`${buttonSize} flex shrink-0 items-center justify-center rounded-xl text-ink-muted hover:bg-surface-hover aria-expanded:bg-accent-soft aria-expanded:text-accent-ink`}>
        <LayoutTemplate size={17} aria-hidden="true" />
      </button>
      {openSubmenu === 'templates' && <section id="drawing-templates" aria-label={t('left.floorPlanTemplates')} className={`${flyoutBase} w-72`}>
        <h2 className="px-3 py-2 text-sm font-semibold">{t('common.templates')}</h2>
        <AssemblyLibrary onInsert={() => setOpenSubmenu(null)} />
      </section>}

      <div className={`w-8 border-t my-0.5 border-line`} />

      {visibleTools.map((tool, index) => {
        const isActive = tool.activeIds ? tool.activeIds.includes(activeTool) : activeTool === tool.id;
        const startsGroup = index > 0 && visibleTools[index - 1].group !== tool.group;

        return (
          <React.Fragment key={tool.submenuKey ?? tool.id}>
          {startsGroup && <div aria-hidden className="w-6 border-t border-line my-0.5" />}
          <div className="relative group">
            <button
              id={`tool-btn-${tool.submenuKey ?? tool.id}`}
              onClick={() => toggleSubmenu(tool)}
              title={`${tool.label} (${tool.shortcut})`}
              aria-label={`${tool.label} (${tool.shortcut})`}
              aria-pressed={isActive}
              aria-expanded={tool.hasSubmenu ? openSubmenu === (tool.submenuKey ?? tool.id) : undefined}
              className={`${buttonSize} ${iconScale} rounded-xl flex items-center justify-center transition-all ${
                isActive
                  ? 'bg-accent text-white shadow-md shadow-sky-600/30 scale-105'
                  : isLight
                  ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
              }`}
            >
              {tool.icon}
              {/* A tool with a picker shows a corner tick, like most design apps. */}
              {tool.hasSubmenu && (
                <span aria-hidden className={`absolute bottom-1 right-1 w-0 h-0 border-l-[4px] border-l-transparent border-b-[4px] ${isActive ? 'border-b-white/80' : 'border-b-current opacity-50'}`} />
              )}
            </button>

            {/* Hover Tooltip */}
            <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-2.5 py-1 bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 flex items-center gap-1.5">
              <span className="font-medium">{tool.label}</span>
              <kbd className="px-1.5 py-0.2 text-[10px] font-mono bg-slate-800 text-slate-400 rounded border border-slate-700">
                {tool.shortcut}
              </kbd>
            </div>

            {/* ---- PROPS FLYOUT ---- */}
            {tool.id === 'prop' && openSubmenu === (tool.submenuKey ?? 'prop') && (
              <div className={`${flyoutBase} w-68 pb-6`}>
                <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1 mb-1 tracking-wider border-b border-slate-700/50 pb-1.5 flex items-center justify-between">
                  <span>{tool.label}</span>
                  <span className="font-mono text-[10px] text-sky-400">
                    {propsForTool(tool).length} items
                  </span>
                </div>

                {(tool.submenuKey === 'indoor' || tool.submenuKey === 'outdoor') && (
                  <div className="px-1 py-1 mb-1 space-y-0.5">
                    <div className="text-[10px] font-semibold text-slate-400 px-2 py-0.5 uppercase tracking-wider">{t('tool.structure')}</div>
                    {(tool.submenuKey === 'indoor'
                      ? [{ id: 'wall' as ActiveTool, label: t('tool.wall') }, { id: 'door' as ActiveTool, label: t('tool.door') }, { id: 'window' as ActiveTool, label: t('tool.window') }]
                      : [{ id: 'road' as ActiveTool, label: t('tool.road') }, { id: 'wall' as ActiveTool, label: t('tool.wall') }]
                    ).map((item) => (
                      <button key={item.id} onClick={() => { setTool(item.id); setOpenSubmenu(null); }} className={listButtonClass(activeTool === item.id)}>
                        <span>{item.label}</span>
                      </button>
                    ))}
                    <div className="text-[10px] font-semibold text-slate-400 px-2 py-0.5 uppercase tracking-wider">{t('tool.sceneElements')}</div>
                  </div>
                )}
                {/* Filter input */}
                <div className="px-1 py-1 mb-1">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={propSearch}
                      onChange={(e) => setPropSearch(e.target.value)}
                      placeholder={t('left.filterProps')}
                      className={`w-full pl-8 pr-2.5 py-1 text-xs rounded-lg border placeholder:text-slate-500 focus:outline-none focus:border-sky-500 ${
                        'bg-surface-muted border-line-strong text-ink'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-3 py-1">
                  {Object.entries(
                    propsForTool(tool).reduce<Record<string, typeof filteredProps>>((acc, prop) => {
                      (acc[prop.category] = acc[prop.category] || []).push(prop);
                      return acc;
                    }, {})
                  ).map(([category, items]) => (
                    <div key={category} className="space-y-1">
                      <div className="text-[10px] font-semibold text-slate-400 px-2 py-0.5 flex items-center gap-1.5 uppercase tracking-wider">
                        <span className="w-1.5 h-1.5 rounded-full bg-sky-500/70" />
                        <span>{CATEGORY_KEYS[category] ? t(CATEGORY_KEYS[category]) : category}</span>
                      </div>
                      <div className="space-y-0.5">
                        {items.map((prop) => (
                          <button
                            key={prop.type}
                            onClick={() => {
                              setPropSubtype(prop.type);
                              setTool('prop');
                              setOpenSubmenu(null);
                              setPropSearch('');
                            }}
                            className={listButtonClass(
                              activePropSubtype === prop.type && activeTool === 'prop'
                            )}
                          >
                            <span className="truncate">{catalogName(t, lang, 'prop', prop.type, prop.name)}</span>
                            {prop.category === 'Weapons & Explosives' ? (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-rose-950/60 text-rose-400 border border-rose-800/40 font-mono">
                                {prop.type === 'bomb' ? t('left.explosive') : t('left.weapon')}
                              </span>
                            ) : prop.category === 'Documents & Hand Props' ? (
                              <span className="text-[10px] px-1.5 py-0.2 rounded bg-amber-950/60 text-amber-400 border border-amber-800/40 font-mono">
                                {t('left.document')}
                              </span>
                            ) : (
                              <span className="text-[10px] opacity-50 font-mono">{prop.category.split(' ')[0]}</span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                  {filteredProps.length === 0 && (
                    <div className="text-center py-4 text-xs text-slate-500">
                      No props match "{propSearch}"
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ---- ACTOR / EXTRA FLYOUT ---- */}
            {tool.id === 'actor' && openSubmenu === 'actor' && (
              <div className={`${flyoutBase} w-52`}>
                <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1 mb-1">{t('tool.actorExtra')}</div>
                <div className="space-y-1">
                  {(['actor', 'extra'] as const).map((role) => (
                    <button key={role} onClick={() => { setActorRole(role); setTool('actor'); setOpenSubmenu(null); }} className={listButtonClass(activeActorRole === role && activeTool === 'actor')}>
                      <span>{t(role === 'actor' ? 'actor.role.actor' : 'actor.role.extra')}</span>
                      <PersonStanding className="w-3 h-3 opacity-40 flex-shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ---- CAMERA MOVEMENT FLYOUT ---- */}
            {tool.id === 'track' && openSubmenu === 'movement' && (
              <div className={`${flyoutBase} w-64`}>
                <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1 mb-1">{t('tool.track')}</div>
                <div className="space-y-1">
                  <button onClick={() => { setTool('track'); setOpenSubmenu(null); }} className={listButtonClass(activeTool === 'track')}>
                    <span>{t('tool.track')} — {catalogNameByEnglish(t, lang, 'Dolly Track')}</span>
                    <DollyIcon className="w-3 h-3 opacity-40 flex-shrink-0" />
                  </button>
                  {CAMERA_RIGS.filter((rig) => CAMERA_MOVEMENT_RIGS.includes(rig.value)).map((rig) => (
                    <button key={rig.value} onClick={() => { setCameraRig(rig.value); setTool('camera'); setOpenSubmenu(null); }} className={listButtonClass(activeCameraRig === rig.value && activeTool === 'camera')}>
                      <span>{catalogNameByEnglish(t, lang, rig.label)}</span>
                      <MovieCameraIcon className="w-3 h-3 opacity-40 flex-shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ---- LIGHT FIXTURE FLYOUT ---- */}
            {tool.id === 'light' && openSubmenu === 'light' && (
              <div className={`${flyoutBase} w-72 pb-6`}>
                <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1 mb-1 tracking-wider border-b border-slate-700/50 pb-1.5 flex items-center justify-between">
                  <span>{t('left.lightingGrip')}</span>
                  <span className="font-mono text-[10px] text-amber-400">{filteredLights.length} items</span>
                </div>

                {(tool.submenuKey === 'indoor' || tool.submenuKey === 'outdoor') && (
                  <div className="px-1 py-1 mb-1 space-y-0.5">
                    <div className="text-[10px] font-semibold text-slate-400 px-2 py-0.5 uppercase tracking-wider">{t('tool.structure')}</div>
                    {(tool.submenuKey === 'indoor'
                      ? [{ id: 'wall' as ActiveTool, label: t('tool.wall') }, { id: 'door' as ActiveTool, label: t('tool.door') }, { id: 'window' as ActiveTool, label: t('tool.window') }]
                      : [{ id: 'road' as ActiveTool, label: t('tool.road') }, { id: 'wall' as ActiveTool, label: t('tool.wall') }]
                    ).map((item) => (
                      <button key={item.id} onClick={() => { setTool(item.id); setOpenSubmenu(null); }} className={listButtonClass(activeTool === item.id)}>
                        <span>{item.label}</span>
                      </button>
                    ))}
                    <div className="text-[10px] font-semibold text-slate-400 px-2 py-0.5 uppercase tracking-wider">{t('tool.sceneElements')}</div>
                  </div>
                )}
                {/* Filter input */}
                <div className="px-1 py-1 mb-1">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="text"
                      value={lightSearch}
                      onChange={(e) => setLightSearch(e.target.value)}
                      placeholder={t('left.filterLights')}
                      className={`w-full pl-8 pr-2.5 py-1 text-xs rounded-lg border placeholder:text-slate-500 focus:outline-none focus:border-amber-500 ${
                        'bg-surface-muted border-line-strong text-ink'
                      }`}
                    />
                  </div>
                </div>

                <div className="space-y-1 py-1">
                  {filteredLights.map((f) => (
                    <button
                      key={f.type}
                      onClick={() => {
                        setLightFixture(f.type);
                        setTool('light');
                        setOpenSubmenu(null);
                        setLightSearch('');
                      }}
                      className={listButtonClass(
                        activeLightFixture === f.type && activeTool === 'light'
                      )}
                    >
                      <span className="flex items-center gap-2 truncate">
                        {f.isFlag ? (
                          <Flag className="w-3.5 h-3.5 text-slate-400 flex-shrink-0" />
                        ) : (
                          <FresnelLightIcon className="w-3.5 h-3.5 text-warn flex-shrink-0" />
                        )}
                        <span className="truncate">{catalogName(t, lang, 'fixture', f.type, f.name)}</span>
                      </span>
                      <span className="text-[10px] font-mono flex-shrink-0 ml-1.5">
                        {f.type === 'softbox' ? (
                          <span className="px-1.5 py-0.2 rounded bg-amber-950/60 text-amber-300 border border-amber-800/40">
                            {t('left.softbox')}
                          </span>
                        ) : f.type === 'tube_light' ? (
                          <span className="px-1.5 py-0.2 rounded bg-sky-950/60 text-sky-300 border border-sky-800/40">
                            {t('left.tube')}
                          </span>
                        ) : f.isFlag ? (
                          <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-400 border border-slate-700">
                            {t('left.flag')}
                          </span>
                        ) : (
                          <span className="opacity-50">{t('left.light')}</span>
                        )}
                      </span>
                    </button>
                  ))}
                  {filteredLights.length === 0 && (
                    <div className="text-center py-4 text-xs text-slate-500">
                      No fixtures match "{lightSearch}"
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ---- MARKUP FLYOUT: arrow / measure / text / pen / shapes ---- */}
            {tool.submenuKey === 'markup' && openSubmenu === 'markup' && (
              <div className={`${flyoutBase} w-56`} style={{ overflow: 'visible' }}>
                <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1 mb-1">{t('tool.markup')}</div>
                <div className="space-y-1">
                  {([
                    { id: 'arrow' as ActiveTool, label: t('tool.arrow'), shortcut: 'G', icon: <MoveUpRight className="w-3.5 h-3.5" /> },
                    { id: 'measure' as ActiveTool, label: t('tool.measure'), shortcut: 'M', icon: <Ruler className="w-3.5 h-3.5" /> },
                    { id: 'text' as ActiveTool, label: t('tool.text'), shortcut: 'X', icon: <Type className="w-3.5 h-3.5" /> },
                    { id: 'stroke' as ActiveTool, label: t('tool.stroke'), shortcut: 'B', icon: <Pencil className="w-3.5 h-3.5" /> },
                  ]).map((item) => (
                    <button key={item.id} onClick={() => { setTool(item.id); setOpenSubmenu(null); }} className={listButtonClass(activeTool === item.id)}>
                      <span className="flex items-center gap-2">{item.icon}<span>{item.label}</span></span>
                      <span className="text-[10px] opacity-60 font-mono">{item.shortcut}</span>
                    </button>
                  ))}
                </div>
                {/* Shapes nest one level deeper: a single entry that opens
                    its own flyout on hover or click. */}
                <div
                  className="relative mt-1"
                  onMouseEnter={() => setShapesOpen(true)}
                  onMouseLeave={() => setShapesOpen(false)}
                >
                  <button
                    aria-haspopup="menu"
                    aria-expanded={shapesOpen}
                    onClick={() => setShapesOpen((open) => !open)}
                    className={listButtonClass(activeTool === 'shape')}
                  >
                    <span className="flex items-center gap-2">
                      <Shapes className="w-3.5 h-3.5" />
                      <span>{t('left.shapes')}</span>
                    </span>
                    <ChevronRight className="w-3.5 h-3.5 opacity-60 flex-shrink-0" />
                  </button>
                  {shapesOpen && (
                    <div className="absolute left-full top-0 pl-1.5 z-50">
                      <div className="w-44 border rounded-xl shadow-2xl p-2.5 bg-surface border-line text-ink animate-in fade-in slide-in-from-left-1">
                        <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1 mb-1 flex items-center gap-1.5">
                          <Shapes className="w-3 h-3" />{t('left.shapes')}
                        </div>
                        <div className="space-y-1">
                          {SHAPE_OPTIONS.map((option) => (
                            <button
                              key={option.value}
                              onClick={() => {
                                setShapeType(option.value);
                                setTool('shape');
                                setShapesOpen(false);
                                setOpenSubmenu(null);
                              }}
                              className={listButtonClass(activeShapeType === option.value && activeTool === 'shape')}
                            >
                              <span>{t(option.labelKey)}</span>
                              <Circle className="w-3 h-3 opacity-40 flex-shrink-0" />
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* ---- CAMERA RIG FLYOUT ---- */}
            {tool.id === 'camera' && openSubmenu === 'camera' && (
              <div className={`${flyoutBase} w-64`}>
                <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1 mb-1">
                  Camera Rig / Mount
                </div>
                <div className="space-y-1">
                  {CAMERA_RIGS.filter((rig) => !CAMERA_MOVEMENT_RIGS.includes(rig.value)).map((rig) => (
                    <button
                      key={rig.value}
                      onClick={() => {
                        setCameraRig(rig.value);
                        setTool('camera');
                        setOpenSubmenu(null);
                      }}
                      className={listButtonClass(
                        activeCameraRig === rig.value && activeTool === 'camera'
                      )}
                    >
                      <span>{catalogNameByEnglish(t, lang, rig.label)}</span>
                      <MovieCameraIcon className="w-3 h-3 opacity-40 flex-shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* ---- CABLE TYPE FLYOUT ---- */}
            {tool.id === 'cable' && openSubmenu === 'cable' && (
              <div className={`${flyoutBase} w-72`}>
                <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1 mb-1 flex items-center justify-between">
                  <span>{t('left.signalPowerCables')}</span>
                  <span className="font-mono text-[10px] text-cyan-400">
                    {activeCableType}
                  </span>
                </div>
                <div className="space-y-1">
                  {CABLE_TYPES.map((ct) => (
                    <button
                      key={ct.type}
                      onClick={() => {
                        setCableType(ct.type as CableType);
                        setTool('cable');
                        setOpenSubmenu(null);
                      }}
                      className={listButtonClass(
                        activeCableType === ct.type && activeTool === 'cable'
                      )}
                    >
                      <span className="flex items-center gap-2 truncate">
                        <span
                          className="w-3 h-3 rounded-sm flex-shrink-0 border border-slate-700/50"
                          style={{ backgroundColor: ct.color }}
                        />
                        <span className="truncate">{catalogName(t, lang, 'cable', ct.type, ct.name)}</span>
                      </span>
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded font-mono flex-shrink-0 ml-1.5 ${
                          ct.isPower
                            ? 'bg-rose-950/60 text-rose-300 border border-rose-800/40'
                            : 'bg-slate-800 text-slate-400 border border-slate-700'
                        }`}
                      >
                        {ct.shortLabel}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          </React.Fragment>
        );
      })}

      {/* Import a 3D model (OBJ/GLB) — below the markup tools. */}
      <div className="relative group">
        <input
          ref={modelInputRef}
          type="file"
          aria-label={t('model.chooseFile')}
          accept=".obj,.glb,.gltf"
          onChange={(e) => void handleModelImport(e)}
          className="hidden"
        />
        <button
          id="tool-btn-import-model"
          type="button"
          onClick={() => setOpenSubmenu((prev) => (prev === 'model' ? null : 'model'))}
          aria-expanded={openSubmenu === 'model'}
          title={t('tool.importModel')}
          aria-label={t('tool.importModel')}
          className={`${buttonSize} ${iconScale} rounded-xl flex items-center justify-center transition-all ${
            openSubmenu === 'model'
              ? 'bg-accent text-white shadow-md shadow-sky-600/30 scale-105'
              : isLight
              ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
          }`}
        >
          <Box className="w-4 h-4" />
        </button>
        <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-2.5 py-1 bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 flex items-center gap-1.5">
          <span className="font-medium">{t('tool.importModel')}</span>
        </div>
        {openSubmenu === 'model' && (
          <div className={`${flyoutBase} w-64`}>
            <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1 mb-1">{t('model.importTitle')}</div>
            <p className="px-2 pb-2 text-xs opacity-70">{t('model.importHint')}</p>
            <button
              type="button"
              disabled={modelImporting}
              onClick={() => modelInputRef.current?.click()}
              className={listButtonClass(false)}
            >
              <span>{modelImporting ? t('model.importing') : t('model.chooseFile')}</span>
              <Box className="w-3.5 h-3.5 opacity-40 flex-shrink-0" />
            </button>
          </div>
        )}
      </div>

      {/* Overflow: the tools that don't fit on a phone-sized palette */}
      {overflowTools.length > 0 && (
        <div className="relative group">
          <button
            id="tool-btn-more"
            onClick={() => setOpenSubmenu((prev) => (prev === 'overflow' ? null : 'overflow'))}
            aria-expanded={openSubmenu === 'overflow'}
            title={t('left.moreTools')}
            aria-label={t('left.moreTools')}
            className={`${buttonSize} rounded-xl flex items-center justify-center transition-all ${
              overflowTools.some((tool) => tool.activeIds ? tool.activeIds.includes(activeTool) : tool.id === activeTool)
                ? 'bg-accent text-white shadow-md shadow-sky-600/30'
                : isLight
                ? 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
            }`}
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>

          {openSubmenu === 'overflow' && (
            <div className={`${flyoutBase} w-52`}>
              <div className="text-[10px] font-bold opacity-60 uppercase px-2 py-1 mb-1">{t('left.moreTools')}</div>
              <div className="space-y-1">
                {overflowTools.map((tool) => (
                  <button
                    key={tool.submenuKey ?? tool.id}
                    onClick={() => toggleSubmenu(tool)}
                    className={listButtonClass(tool.activeIds ? tool.activeIds.includes(activeTool) : activeTool === tool.id)}
                  >
                    <span className="flex items-center gap-2">
                      {tool.icon}
                      <span>{tool.label}</span>
                    </span>
                    <span className="text-[10px] opacity-60 font-mono">{tool.shortcut}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Upload Floorplan / Reference Screenshot */}
      <div className="relative group">
        <input
          ref={floorplanInputRef}
          type="file"
          aria-label={t('left.chooseFloorPlanImage')}
          accept="image/*"
          onChange={handleFloorplanUpload}
          className="hidden"
        />
        <button
          id="tool-btn-upload-floorplan"
          onClick={() => floorplanInputRef.current?.click()}
          title={t('left.uploadFloorplan')}
          aria-label={t('left.uploadFloorplan')}
          className={`${buttonSize} rounded-xl flex items-center justify-center transition-all border-t pt-2.5 mt-1 ${
            'text-ink-muted hover:text-ink hover:bg-surface-hover border-line'
          }`}
        >
          <ImagePlus className="w-4 h-4" />
        </button>

        {/* Hover Tooltip */}
        <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-2.5 py-1 bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 flex items-center gap-1.5">
          <span className="font-medium">{t('left.uploadFloorplan')}</span>
        </div>
      </div>

      {/* Keyboard shortcuts — also on ? anywhere outside a text field */}
      <div className="relative group mt-auto">
        <button
          type="button"
          onClick={toggleShortcutSheet}
          title={t('left.shortcutsTitle')}
          aria-label={t('left.shortcuts')}
          className={`${buttonSize} rounded-xl flex items-center justify-center transition-all text-ink-muted hover:text-ink hover:bg-surface-hover`}
        >
          <Keyboard className="w-4 h-4" />
        </button>
        <div className="absolute left-full top-1/2 -translate-y-1/2 ml-2 px-2.5 py-1 bg-slate-950 border border-slate-700 text-slate-200 text-xs rounded-lg shadow-xl whitespace-nowrap opacity-0 group-hover:opacity-100 pointer-events-none transition-opacity z-50 flex items-center gap-1.5">
          <span className="font-medium">{t('left.shortcuts')}</span>
          <kbd className="px-1.5 py-0.2 text-[10px] font-mono bg-slate-800 text-slate-400 rounded border border-slate-700">?</kbd>
        </div>
      </div>
    </aside>
  );
};
