/**
 * Rigging planning panel (plan §11 truss builder, §23 rigging loads).
 *
 * Pure planning aid — every calculation comes from `src/domain/rigging`
 * (rule 4); missing data stays explicitly "unknown", never 0 (rule 13);
 * canonical units mm/kg (rule 14). Canvas drawing integration for truss
 * elements is out of scope here (placement fields stay at plan defaults).
 */
import { EmptyState } from '../common/EmptyState';
import React, { useEffect, useMemo, useState } from 'react';
import { TechnicalSection, TechnicalWorkspace } from '../common/TechnicalWorkspace';
import {
  AlertTriangle,
  Anchor,
  Info,
  Plus,
  Ruler,
  Trash2,
  Weight,
} from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useFixtureCatalog } from '../inspector/useFixtureCatalog';
import { createId } from '../../domain/ids';
import { searchFixtureProfiles } from '../../domain/fixtures';
import type { LightElement } from '../../types';
import {
  calculateTrussLoad,
  detachLoadFromProfile,
  evaluateTrussCapacity,
  fixtureProfileLabel,
  planLightIsOnRun,
  planLightLoadLabel,
  resolveSuspendedLoadWeights,
  riggingLoadOptions,
  suspendedLoadFromFixtureProfile,
  suspendedLoadFromPlanLight,
  type RiggingAssumptions,
  type RiggingItem,
  type RiggingItemKind,
  type SuspendedLoad,
  type TrussCapacityVerdict,
  type TrussElement,
  type TrussProfile,
} from '../../domain/rigging';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import {
  removeTrussElementCommand,
  setRiggingItemsCommand,
  setSuspendedLoadsCommand,
  setTrussProfilesCommand,
  upsertTrussElementCommand,
  setRiggingAssumptionsCommand,
} from '../../domain/commands';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey, I18nParams } from '../../i18n/dictionary';

const GEOMETRY_ORDER = ['box', 'triangle', 'ladder', 'other'] as const;
type TrussGeometry = (typeof GEOMETRY_ORDER)[number];
const RIGGING_KIND_ORDER: RiggingItemKind[] = [
  'motor',
  'hang_point',
  'drop',
  'clamp',
  'safety',
  'bridle',
  'note',
];
/**
 * The two sources an operator can claim for a weight they typed. `'profile'`
 * is deliberately absent: it means "read from the fixture catalogue", and the
 * only way to earn it is to add the load from a fixture, not to tick a box
 * beside a hand-typed figure.
 */
const LOAD_SOURCE_ORDER = ['manual', 'unknown'] as const;

/** A long catalogue is filtered, not scrolled; the list says when it is truncated. */
const CATALOGUE_OPTION_LIMIT = 40;

/**
 * The kinds a rated capacity is quoted for. Everything else on a run is
 * hardware that hangs from those points rather than carrying the run, so
 * asking for its capacity would only invite a meaningless number.
 */
const CAPACITY_BEARING_KINDS: ReadonlySet<RiggingItemKind> = new Set(['motor', 'hang_point']);

/** Parse a number input; empty string → undefined (unknown, never 0 — rule 13). */
const parseOptionalNumber = (raw: string): number | undefined => {
  if (raw.trim() === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
};

const formatKg = (kg: number): string => `${Number(kg.toFixed(2))} kg`;

/** Why there is no verdict matters as much as the verdict, so it is spelled out. */
const capacityText = (
  t: (key: I18nKey, params?: I18nParams) => string,
  capacity: TrussCapacityVerdict,
): string => {
  const percent =
    capacity.utilization === null ? '—' : `${Math.round(capacity.utilization * 100)}%`;
  const rated = capacity.capacityKg === null ? '—' : formatKg(capacity.capacityKg);
  if (capacity.verdict === 'over') {
    return t('rigging.capacityOver', { percent, rated });
  }
  if (capacity.verdict === 'within') {
    return t('rigging.capacityWithin', { percent, rated });
  }
  if (capacity.pointCount === 0) return t('rigging.capacityNoPoints');
  if (capacity.unknownCapacityPointCount > 0) {
    return t('rigging.capacityUnrated', {
      unrated: capacity.unknownCapacityPointCount,
      total: capacity.pointCount,
    });
  }
  if (capacity.verdict === 'unknown') return t('rigging.capacityUnknownWeights');
  return t('rigging.capacityUnknownLoad');
};

/** Two built-in starter profiles, clearly labeled generic (plan §11.3). */
const makeStarterProfiles = (): TrussProfile[] => [
  {
    id: createId('trussprof'),
    manufacturer: 'Generic',
    model: 'Generic box 500mm ~1.5kg',
    geometry: 'box',
    lengthMm: 500,
    selfWeightKg: 1.5,
  },
  {
    id: createId('trussprof'),
    manufacturer: 'Generic',
    model: 'Generic tri 500mm ~1.2kg',
    geometry: 'triangle',
    lengthMm: 500,
    selfWeightKg: 1.2,
  },
];

export const RiggingPanel: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand, activeSetup } = useFloorPlan();
  const { theme, openExportModal } = useWorkspaceUI();
  // The bundled fixture snapshot arrives asynchronously and an online refresh
  // can replace it; both change the weights resolved below, so the panel has
  // to re-render when the catalogue does.
  const catalog = useFixtureCatalog();
  const isLight = theme === 'light';

  const profiles = useMemo(() => project.trussProfiles ?? [], [project.trussProfiles]);
  const elements = useMemo(() => project.trussElements ?? [], [project.trussElements]);
  const items = useMemo(() => project.riggingItems ?? [], [project.riggingItems]);

  /** Catalogue weight for a fixture profile — the whole point of a `'profile'` load. */
  const fixtureLookup = useMemo(() => {
    const byId = new Map(catalog.profiles.map((profile) => [profile.id, profile]));
    return (profileId: string) => byId.get(profileId);
  }, [catalog.profiles]);

  const storedLoads = useMemo(() => project.suspendedLoads ?? [], [project.suspendedLoads]);
  /**
   * What the panel calculates on: the stored loads with every catalogue-linked
   * weight filled in from the live catalogue. The figure is never written back
   * — the project stores the link, the catalogue stores the kilograms, and a
   * corrected profile reaches this page without anyone re-typing it.
   */
  const loads = useMemo(
    () => resolveSuspendedLoadWeights(storedLoads, fixtureLookup),
    [storedLoads, fixtureLookup],
  );

  /** Lights standing on the plan for the scene being planned — candidates to hang. */
  const sceneLights = useMemo(
    () => activeSetup.elements.filter((e): e is LightElement => e.type === 'light'),
    [activeSetup.elements],
  );

  // Seed the two generic starter profiles exactly once — only while the
  // collection has never existed. An explicitly emptied list is respected.
  useEffect(() => {
    if (project.trussProfiles === undefined) {
      // Seeding is not an edit: kept out of undo history.
      runCommand(setTrussProfilesCommand, { update: () => makeStarterProfiles(), description: t('opsTech.rigging.cmdAddStarterProfiles') }, { record: false });
    }
  }, [project.trussProfiles, runCommand, t]);

  /**
   * Hardware weight assumptions, stored on the project.
   *
   * They used to be `useState`, which meant they vanished on reload and the
   * printed sheet had to disown them in a footnote. They are assumptions, but
   * they are this production's assumptions, so they are saved and they count
   * towards every total on screen and on paper.
   */
  const loadOptions = useMemo(
    () => riggingLoadOptions(project.riggingAssumptions),
    [project.riggingAssumptions],
  );

  /**
   * Write one assumption, materialising the defaults for the others on the
   * first edit — so a project that inherits 0.5 kg a clamp keeps inheriting it
   * after the operator changes only the cable allowance.
   */
  const setAssumption = (field: keyof RiggingAssumptions, raw: string) => {
    runCommand(setRiggingAssumptionsCommand, { assumptions: { ...loadOptions, [field]: parseOptionalNumber(raw) } });
  };

  // New-element form state
  const [newElementProfileId, setNewElementProfileId] = useState('');
  const [newElementLabel, setNewElementLabel] = useState('');
  const [newElementLength, setNewElementLength] = useState('');
  // Catalogue filter per truss run: each run hangs different gear, so one
  // shared search box would fight itself as the operator works down the rig.
  const [catalogueQuery, setCatalogueQuery] = useState<Record<string, string>>({});

  // --- Mutations (all immutable via updateProjectMeta) ---

  /**
   * Every rigging write goes through a command.
   *
   * The updater still receives `prev`, which is the point: `runCommand` runs
   * the command inside the state updater, so two edits in one tick compose
   * instead of the second overwriting the first.
   *
   * The `description` is the visible gain here. These used to be
   * `updateProjectMeta`, which logged "Update project metadata" for all
   * fifteen call sites — a rigger undoing three steps had no way to tell what
   * they were undoing.
   */
  const mutateProfiles = (fn: (prev: TrussProfile[]) => TrussProfile[], description: string) =>
    runCommand(setTrussProfilesCommand, { update: fn, description }, { domain: 'technical' });
  const mutateLoads = (fn: (prev: SuspendedLoad[]) => SuspendedLoad[], description: string) =>
    runCommand(setSuspendedLoadsCommand, { update: fn, description }, { domain: 'technical' });
  const mutateItems = (fn: (prev: RiggingItem[]) => RiggingItem[], description: string) =>
    runCommand(setRiggingItemsCommand, { update: fn, description }, { domain: 'technical' });

  const addProfile = () => {
    mutateProfiles(
      (prev) => [...prev, { id: createId('trussprof'), geometry: 'box' }],
      t('opsTech.rigging.cmdAddProfile'),
    );
  };

  const seedStarterProfiles = () => {
    mutateProfiles(() => makeStarterProfiles(), t('opsTech.rigging.cmdLoadStarterProfiles'));
  };

  const updateProfile = (profileId: string, updates: Partial<TrussProfile>) => {
    mutateProfiles(
      (prev) => prev.map((p) => (p.id === profileId ? { ...p, ...updates } : p)),
      t('opsTech.rigging.cmdEditProfile'),
    );
  };

  const removeProfile = (profileId: string) => {
    mutateProfiles((prev) => prev.filter((p) => p.id !== profileId), t('opsTech.rigging.cmdRemoveProfile'));
  };

  const addElement = () => {
    const profileId = newElementProfileId || profiles[0]?.id;
    if (!profileId) return;
    const element: TrussElement = {
      id: createId('trussel'),
      profileId,
      label: newElementLabel.trim() || undefined,
      x: 0,
      y: 0,
      rotation: 0,
      setupId: activeSetup.id,
      lengthOverrideMm: parseOptionalNumber(newElementLength),
    };
    runCommand(upsertTrussElementCommand, { element }, { domain: 'technical' });
    setNewElementLabel('');
    setNewElementLength('');
  };

  const updateElement = (elementId: string, updates: Partial<TrussElement>) => {
    const current = (project.trussElements ?? []).find((e) => e.id === elementId);
    if (!current) return;
    runCommand(
      upsertTrussElementCommand,
      { element: { ...current, ...updates } },
      { domain: 'technical' },
    );
  };

  const removeElement = (elementId: string) => {
    // Referential integrity in one shot (domain/integrity.ts): the run, its
    // loads, its rigging hardware, and the truss reference on any power
    // consumer that was hanging on it.
    runCommand(removeTrussElementCommand, { trussElementId: elementId }, { domain: 'technical' });
  };

  const addLoad = (trussElementId: string) => {
    mutateLoads((prev) => [
      ...prev,
      {
        id: createId('load'),
        trussElementId,
        label: '',
        quantity: 1,
        source: 'manual',
      },
    ], t('opsTech.rigging.cmdAddLoad'));
  };

  /** Hang a light that is already standing on the plan (see `suspendedLoadFromPlanLight`). */
  const addLoadFromPlanLight = (trussElementId: string, light: LightElement) => {
    mutateLoads((prev) => [
      ...prev,
      suspendedLoadFromPlanLight(light, trussElementId, createId('load')),
    ], t('opsTech.rigging.cmdHangPlanLight'));
  };

  /** Hang a catalogue fixture that nobody has drawn on the plan yet. */
  const addLoadFromCatalogue = (trussElementId: string, profileId: string) => {
    const profile = fixtureLookup(profileId);
    if (!profile) return;
    mutateLoads((prev) => [
      ...prev,
      suspendedLoadFromFixtureProfile(profile, trussElementId, createId('load')),
    ], t('opsTech.rigging.cmdHangCatalogueFixture'));
  };

  const updateLoad = (loadId: string, updates: Partial<SuspendedLoad>) => {
    mutateLoads((prev) =>
      prev.map((l) => (l.id === loadId ? { ...l, ...updates } : l))
    , t('opsTech.rigging.cmdEditLoad'));
  };

  /**
   * Take a load off the catalogue and let the operator type the weight — the
   * yoke, the frame and the bag of sand the catalogue never heard about.
   */
  const overrideLoadWeight = (loadId: string) => {
    mutateLoads((prev) =>
      prev.map((l) => (l.id === loadId ? detachLoadFromProfile(l, fixtureLookup) : l))
    , t('opsTech.rigging.cmdOverrideLoadWeight'));
  };

  const removeLoad = (loadId: string) => {
    mutateLoads((prev) => prev.filter((l) => l.id !== loadId), t('opsTech.rigging.cmdRemoveLoad'));
  };

  const addItem = (trussElementId: string) => {
    mutateItems((prev) => [
      ...prev,
      {
        id: createId('rigitem'),
        trussElementId,
        kind: 'clamp',
      },
    ], t('opsTech.rigging.cmdAddHardware'));
  };

  const updateItem = (itemId: string, updates: Partial<RiggingItem>) => {
    mutateItems((prev) =>
      prev.map((i) => (i.id === itemId ? { ...i, ...updates } : i))
    , t('opsTech.rigging.cmdEditHardware'));
  };

  const removeItem = (itemId: string) => {
    mutateItems((prev) => prev.filter((i) => i.id !== itemId), t('opsTech.rigging.cmdRemoveHardware'));
  };

  // --- Shared styles (PowerPanel/SchedulePanel conventions) ---

  const cardClass = isLight
    ? 'bg-white border-slate-200'
    : 'bg-slate-900 border-slate-700';
  const subCardClass = isLight
    ? 'bg-slate-50 border-slate-200'
    : 'bg-slate-950/60 border-slate-800';
  const mutedText = 'text-ink-muted';
  const headingText = 'text-ink-soft';
  const inputClass = `min-h-[36px] px-2 py-1 rounded-lg border text-xs w-full transition-colors ${
    isLight
      ? 'bg-white border-slate-300 text-slate-800 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500'
      : 'bg-slate-950 border-slate-700 text-slate-100 focus:ring-2 focus:ring-sky-500/40 focus:border-sky-500'
  }`;
  const iconBtnClass = `flex items-center justify-center min-w-[36px] min-h-[36px] rounded-lg transition-colors flex-shrink-0 ${
    'text-ink-muted hover:text-ink hover:bg-surface-hover'
  }`;
  const primaryBtnClass = `flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-semibold transition-colors flex-shrink-0 disabled:opacity-40 ${
    'bg-accent text-white hover:bg-accent-hover'
  }`;
  const secondaryBtnClass = `flex items-center gap-1.5 px-3 min-h-[36px] rounded-lg text-xs font-semibold border transition-colors flex-shrink-0 disabled:opacity-40 ${
    isLight
      ? 'border-slate-300 text-slate-700 hover:bg-slate-200/70'
      : 'border-slate-700 text-slate-300 hover:bg-slate-800'
  }`;
  const chipClass = `px-1.5 py-0.5 rounded-full text-[10px] font-mono ${
    'bg-surface-muted text-ink-soft'
  }`;
  const disclaimerClass = `text-[10px] italic leading-relaxed ${
    'text-slate-500'
  }`;

  // Stored manufacturer/model stay verbatim in the edit inputs; only the
  // read-only label maps the built-in generic/sample wording.
  const displayManufacturer = (manufacturer: string | undefined): string | undefined =>
    manufacturer === 'Generic' ? t('opsTech.genericManufacturer') : manufacturer;
  const displayModel = (model: string | undefined): string | undefined =>
    model === '300 mm box truss, 3 m bay'
      ? t('opsTech.rigging.modelSampleBoxTruss')
      : model === 'Generic box 500mm ~1.5kg'
        ? t('opsTech.rigging.modelGenericBox')
        : model === 'Generic tri 500mm ~1.2kg'
          ? t('opsTech.rigging.modelGenericTri')
          : model;
  const profileLabel = (profile: TrussProfile | undefined): string => {
    if (!profile) return t('rigging.unknownProfile');
    const bits = [displayManufacturer(profile.manufacturer), displayModel(profile.model)].filter(Boolean);
    return bits.length > 0 ? bits.join(' ') : t('rigging.unnamedProfile');
  };

  return (
    <TechnicalWorkspace title={t('workspace.rigging')} icon={Anchor} subtitle={t('rigging.subtitle')}
      actions={<PdfExportButton onClick={() => openExportModal('rigging')} title={t('rigging.downloadPdfTitle')} />}>
      {/* Global safety disclaimer (rule 15) — rendered once here and under every load card */}
      <div
        className={`rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed flex items-start gap-2 ${
          'bg-warn-soft border-amber-200 dark:border-amber-800 text-warn'
        }`}
      >
        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
        <p>{t('opsTech.rigging.disclaimer')}</p>
      </div>

      {/* Hardware weight assumptions (rule 13: blank stays unknown, never 0) */}
      <TechnicalSection title={t('rigging.weightAssumptions')} icon={Info} open>
        <div className="grid @xl/workspace:grid-cols-3 gap-3">
          <label className="flex flex-col gap-0.5">
            <span className={`text-[10px] ${mutedText}`}>{t('rigging.clampKgAssumption')}</span>
            <input
              type="number"
              min={0}
              step="0.05"
              value={loadOptions.clampWeightKg ?? ''}
              onChange={(e) => setAssumption('clampWeightKg', e.target.value)}
              placeholder="—"
              aria-label={t('rigging.assumedClampWeight')}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-0.5">
            <span className={`text-[10px] ${mutedText}`}>{t('rigging.safetyKgAssumption')}</span>
            <input
              type="number"
              min={0}
              step="0.05"
              value={loadOptions.safetyWeightKg ?? ''}
              onChange={(e) => setAssumption('safetyWeightKg', e.target.value)}
              placeholder="—"
              aria-label={t('rigging.assumedSafetyWeight')}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-0.5">
            <span className={`text-[10px] ${mutedText}`}>{t('rigging.cableAllowanceKg')}</span>
            <input
              type="number"
              min={0}
              step="0.5"
              value={loadOptions.cableAllowanceKg ?? ''}
              onChange={(e) => setAssumption('cableAllowanceKg', e.target.value)}
              placeholder="—"
              aria-label={t('rigging.cableAllowanceAria')}
              className={inputClass}
            />
          </label>
        </div>
        <p className={`text-[10px] ${mutedText}`}>
          {t('rigging.assumptionsNote')}
        </p>
      </TechnicalSection>

      {/* Truss profiles */}
      <TechnicalSection title={t('rigging.trussProfiles')} icon={Ruler} count={profiles.length}>
          <div className="pt-2 flex items-center justify-end gap-1.5">
            {profiles.length === 0 && (
              <button onClick={seedStarterProfiles} title={t('rigging.addStarterTitle')} className={secondaryBtnClass}>
                <Plus className="w-3.5 h-3.5" />
                {t('rigging.starterProfiles')}
              </button>
            )}
            <button onClick={addProfile} title={t('rigging.addProfileTitle')} className={secondaryBtnClass}>
              <Plus className="w-3.5 h-3.5" />
              {t('rigging.profile')}
            </button>
          </div>
        {profiles.length === 0 && (
          <EmptyState
            icon={<Ruler className="w-5 h-5" />}
            title={t('rigging.noProfilesYet')}
            action={{ label: t('rigging.addStarterProfiles'), onClick: seedStarterProfiles, icon: <Plus className="w-3.5 h-3.5" /> }}
          >
            {t('rigging.noProfilesHint')}
          </EmptyState>
        )}
        <ul className="flex flex-col gap-1.5">
          {profiles.map((profile) => (
            <li key={profile.id} className={`rounded-lg border p-2 flex flex-col gap-1.5 ${cardClass}`}>
              <div className="flex items-center gap-1.5">
                <input
                  value={profile.model ?? ''}
                  onChange={(e) => updateProfile(profile.id, { model: e.target.value })}
                  placeholder={t('rigging.modelPlaceholder')}
                  aria-label={t('rigging.modelForProfile', { name: displayModel(profile.model) || profile.id })}
                  className={`${inputClass} font-semibold flex-1 min-w-[100px]`}
                />
                <input
                  value={profile.manufacturer ?? ''}
                  onChange={(e) => updateProfile(profile.id, { manufacturer: e.target.value })}
                  placeholder={t('rigging.manufacturer')}
                  aria-label={t('rigging.manufacturerForProfile', { name: displayModel(profile.model) || profile.id })}
                  className={`${inputClass} !w-28 flex-shrink-0`}
                />
                <button
                  onClick={() => removeProfile(profile.id)}
                  title={t('rigging.removeProfileTitle')}
                  aria-label={t('rigging.removeProfileNamed', { name: displayModel(profile.model) || profile.id })}
                  className={`${iconBtnClass} hover:!text-red-500`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <label className="flex flex-col gap-0.5">
                  <span className={`text-[10px] ${mutedText}`}>{t('rigging.geometryLabel')}</span>
                  <select
                    value={profile.geometry}
                    onChange={(e) =>
                      updateProfile(profile.id, { geometry: e.target.value as TrussGeometry })
                    }
                    aria-label={t('rigging.geometryForProfile', { name: displayModel(profile.model) || profile.id })}
                    className={inputClass}
                  >
                    {GEOMETRY_ORDER.map((g) => (
                      <option key={g} value={g}>
                        {t(`rigging.geometry.${g}` as I18nKey)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className={`text-[10px] ${mutedText}`}>{t('rigging.lengthMm')}</span>
                  <input
                    type="number"
                    min={0}
                    value={profile.lengthMm ?? ''}
                    onChange={(e) =>
                      updateProfile(profile.id, { lengthMm: parseOptionalNumber(e.target.value) })
                    }
                    placeholder="—"
                    aria-label={t('rigging.lengthForProfile', { name: displayModel(profile.model) || profile.id })}
                    className={inputClass}
                  />
                </label>
                <label className="flex flex-col gap-0.5">
                  <span className={`text-[10px] ${mutedText}`}>{t('rigging.selfWeightKg')}</span>
                  <input
                    type="number"
                    min={0}
                    step="0.05"
                    value={profile.selfWeightKg ?? ''}
                    onChange={(e) =>
                      updateProfile(profile.id, { selfWeightKg: parseOptionalNumber(e.target.value) })
                    }
                    placeholder={t('rigging.unknownPlaceholder')}
                    aria-label={t('rigging.selfWeightForProfile', { name: displayModel(profile.model) || profile.id })}
                    className={inputClass}
                  />
                </label>
              </div>
              {profile.selfWeightKg === undefined && (
                <p className={`text-[10px] text-warn`}>
                  {t('rigging.selfWeightUnknownNote')}
                </p>
              )}
            </li>
          ))}
        </ul>
      </TechnicalSection>

      {/* Truss elements */}
      <TechnicalSection title={t('rigging.trussElements')} icon={Anchor} count={elements.length}>
        <div className="pt-2" />
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            value={newElementLabel}
            onChange={(e) => setNewElementLabel(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addElement();
            }}
            placeholder={t('rigging.newElementLabelPlaceholder')}
            aria-label={t('rigging.newElementLabel')}
            className={`${inputClass} flex-1 min-w-[140px]`}
          />
          <select
            value={newElementProfileId}
            onChange={(e) => setNewElementProfileId(e.target.value)}
            aria-label={t('rigging.newElementProfile')}
            className={`${inputClass} !w-auto max-w-[180px]`}
          >
            {profiles.length === 0 && <option value="">{t('rigging.noProfiles')}</option>}
            {profiles.map((p) => (
              <option key={p.id} value={p.id}>
                {profileLabel(p)}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            value={newElementLength}
            onChange={(e) => setNewElementLength(e.target.value)}
            placeholder={t('rigging.lengthOverridePlaceholder')}
            aria-label={t('rigging.newElementLengthOverride')}
            className={`${inputClass} !w-32`}
          />
          <button
            onClick={addElement}
            disabled={profiles.length === 0}
            title={profiles.length === 0 ? t('rigging.addProfileFirst') : t('rigging.addElementTitle')}
            className={primaryBtnClass}
          >
            <Plus className="w-3.5 h-3.5" />
            {t('rigging.element')}
          </button>
        </div>
        <p className={`text-[10px] ${mutedText}`}>
          {t('rigging.elementsNote')}
        </p>
        {elements.length === 0 && (
          <p className={`text-[11px] ${mutedText}`}>{t('rigging.noElementsYet')}</p>
        )}
        <ul className="flex flex-col gap-2">
          {elements.map((element) => {
            const profile = profiles.find((p) => p.id === element.profileId);
            const elementLoads = loads.filter((l) => l.trussElementId === element.id);
            const elementItems = items.filter((i) => i.trussElementId === element.id);
            const breakdown = calculateTrussLoad(
              element,
              profile,
              loads,
              items,
              loadOptions
            );
            const capacity = evaluateTrussCapacity(breakdown, items);
            const displayName =
              element.label?.trim() ||
              (profile ? profileLabel(profile) : t('rigging.trussSection'));
            const availableLights = sceneLights.filter(
              (light) => !planLightIsOnRun(loads, light.id, element.id),
            );
            const catalogueHits = searchFixtureProfiles(
              catalog.profiles,
              catalogueQuery[element.id] ?? '',
            );
            const catalogueTotal = catalogueHits.length;
            const catalogueMatches = catalogueHits.slice(0, CATALOGUE_OPTION_LIMIT);
            return (
              <li key={element.id} className={`rounded-lg border p-2 flex flex-col gap-2 ${cardClass}`}>
                {/* Element header */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <input
                    value={element.label ?? ''}
                    onChange={(e) => updateElement(element.id, { label: e.target.value })}
                    placeholder={t('rigging.elementLabel')}
                    aria-label={t('rigging.labelForElement', { name: displayName })}
                    className={`${inputClass} font-semibold flex-1 min-w-[120px]`}
                  />
                  <select
                    value={element.profileId ?? ''}
                    onChange={(e) => updateElement(element.id, { profileId: e.target.value || undefined })}
                    aria-label={t('rigging.profileForElement', { name: displayName })}
                    className={`${inputClass} !w-auto max-w-[170px]`}
                  >
                    {!profile && <option value="">{t('rigging.unknownProfile')}</option>}
                    {profiles.map((p) => (
                      <option key={p.id} value={p.id}>
                        {profileLabel(p)}
                      </option>
                    ))}
                  </select>
                  <input
                    type="number"
                    min={0}
                    value={element.lengthOverrideMm ?? ''}
                    onChange={(e) =>
                      updateElement(element.id, { lengthOverrideMm: parseOptionalNumber(e.target.value) })
                    }
                    placeholder={t('rigging.lengthMm')}
                    aria-label={t('rigging.lengthOverrideForElement', { name: displayName })}
                    className={`${inputClass} !w-28`}
                  />
                  <button
                    onClick={() => removeElement(element.id)}
                    title={t('rigging.deleteElementTitle')}
                    aria-label={t('rigging.deleteElementNamed', { name: displayName })}
                    className={`${iconBtnClass} hover:!text-red-500`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Suspended loads */}
                <div className={`rounded-lg border p-2 flex flex-col gap-1.5 ${subCardClass}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className={`text-[11px] font-bold ${headingText}`}>
                      {t('rigging.suspendedLoads')}
                      <span className={`${chipClass} ml-1.5`}>{elementLoads.length}</span>
                    </h4>
                    <button
                      onClick={() => addLoad(element.id)}
                      title={t('rigging.addLoadTitle')}
                      aria-label={t('rigging.addLoadTo', { name: displayName })}
                      className={secondaryBtnClass}
                    >
                      <Plus className="w-3 h-3" />
                      {t('rigging.load')}
                    </button>
                  </div>
                  {/*
                    Adding a load from a fixture the app already knows: the
                    weight then comes from the catalogue instead of being
                    re-typed from the same spec sheet the catalogue was built
                    from. A light already hanging on this run is left out of
                    the list rather than silently duplicated.
                  */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <select
                      value=""
                      onChange={(e) => {
                        const light = sceneLights.find((l) => l.id === e.target.value);
                        if (light) addLoadFromPlanLight(element.id, light);
                      }}
                      disabled={availableLights.length === 0}
                      aria-label={t('rigging.addPlanLightAria', { name: displayName })}
                      className={`${inputClass} !w-auto flex-1 min-w-[150px]`}
                    >
                      <option value="">
                        {sceneLights.length === 0
                          ? t('rigging.noLightsOnPlan')
                          : availableLights.length === 0
                            ? t('rigging.allLightsOnRun')
                            : t('rigging.addLightFromPlan', { count: availableLights.length })}
                      </option>
                      {availableLights.map((light) => (
                        <option key={light.id} value={light.id}>
                          {planLightLoadLabel(light)}
                          {light.fixtureProfileId ? '' : t('rigging.noCatalogueFixture')}
                        </option>
                      ))}
                    </select>
                    <input
                      value={catalogueQuery[element.id] ?? ''}
                      onChange={(e) =>
                        setCatalogueQuery((prev) => ({ ...prev, [element.id]: e.target.value }))
                      }
                      placeholder={t('rigging.filterCatalogue')}
                      aria-label={t('rigging.filterCatalogueFor', { name: displayName })}
                      className={`${inputClass} !w-32 flex-shrink-0`}
                    />
                    <select
                      value=""
                      onChange={(e) => {
                        if (e.target.value) addLoadFromCatalogue(element.id, e.target.value);
                      }}
                      disabled={catalogueMatches.length === 0}
                      aria-label={t('rigging.addCatalogueFixtureAria', { name: displayName })}
                      className={`${inputClass} !w-auto flex-1 min-w-[150px]`}
                    >
                      <option value="">
                        {catalogueMatches.length === 0
                          ? t('rigging.noCatalogueMatch')
                          : t('rigging.addFromCatalogue', { count: catalogueTotal })}
                      </option>
                      {catalogueMatches.map((profile) => (
                        <option key={profile.id} value={profile.id}>
                          {fixtureProfileLabel(profile)}
                          {profile.weightKg === undefined
                            ? t('rigging.noWeightSuffix')
                            : ` — ${profile.weightKg} kg`}
                        </option>
                      ))}
                    </select>
                  </div>
                  {catalogueTotal > catalogueMatches.length && (
                    <p className={`text-[10px] ${mutedText}`}>
                      {t('rigging.catalogueTruncated', {
                        shown: catalogueMatches.length,
                        total: catalogueTotal,
                      })}
                    </p>
                  )}
                  {elementLoads.length === 0 && (
                    <p className={`text-[10px] ${mutedText}`}>
                      {t('rigging.noLoadsAttached')}
                    </p>
                  )}
                  <ul className="flex flex-col gap-1.5">
                    {elementLoads.map((load) => {
                      const fromCatalogue = load.source === 'profile' && !!load.fixtureProfileId;
                      const catalogueProfile = load.fixtureProfileId
                        ? fixtureLookup(load.fixtureProfileId)
                        : undefined;
                      return (
                      <li key={load.id} className="flex flex-col gap-1">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <input
                            value={load.label}
                            onChange={(e) => updateLoad(load.id, { label: e.target.value })}
                            placeholder={t('rigging.fixtureNamePlaceholder')}
                            aria-label={t('rigging.labelForLoad', { name: displayName })}
                            className={`${inputClass} flex-1 min-w-[120px]`}
                          />
                          <input
                            type="number"
                            min={1}
                            value={load.quantity}
                            onChange={(e) =>
                              updateLoad(load.id, {
                                quantity: Math.max(1, Math.round(Number(e.target.value) || 1)),
                              })
                            }
                            placeholder={t('rigging.qty')}
                            aria-label={t('rigging.quantityForLoad', { name: displayName })}
                            className={`${inputClass} !w-16`}
                          />
                          {fromCatalogue ? (
                            /*
                              The catalogue owns this figure, so it is shown
                              rather than offered for editing — overriding it is
                              a deliberate act on the button below, which is
                              what keeps "Catalogue" on the sheet truthful.
                            */
                            <span
                              className={`min-h-[36px] px-2 py-1 !w-36 flex items-center justify-end font-mono text-xs ${
                                load.weightKg === undefined ? 'text-warn' : ''
                              }`}
                              aria-label={t('rigging.catalogueWeightForLoad', { name: displayName })}
                            >
                              {load.weightKg === undefined ? t('rigging.noCatalogueKg') : formatKg(load.weightKg)}
                            </span>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={load.weightKg ?? ''}
                              onChange={(e) =>
                                updateLoad(load.id, { weightKg: parseOptionalNumber(e.target.value) })
                              }
                              placeholder={t('rigging.kgBlankUnknown')}
                              aria-label={t('rigging.weightForLoad', { name: displayName })}
                              className={`${inputClass} !w-36`}
                            />
                          )}
                          <button
                            onClick={() => removeLoad(load.id)}
                            title={t('rigging.removeLoad')}
                            aria-label={t('rigging.removeLoadFrom', { name: displayName })}
                            className={`${iconBtnClass} hover:!text-red-500`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        {fromCatalogue ? (
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className={chipClass}>
                              {catalogueProfile
                                ? t('rigging.catalogueChip', {
                                    name: fixtureProfileLabel(catalogueProfile),
                                  })
                                : t('rigging.catalogueGone')}
                            </span>
                            {load.sourceElementId && (
                              <span className={chipClass}>{t('rigging.fromThePlan')}</span>
                            )}
                            <button
                              onClick={() => overrideLoadWeight(load.id)}
                              title={t('rigging.enterByHandTitle')}
                              aria-label={t('rigging.enterByHandFor', { name: displayName })}
                              className={`${secondaryBtnClass} !min-h-[28px] !text-[10px] !px-2`}
                            >
                              {t('rigging.enterByHand')}
                            </button>
                          </div>
                        ) : (
                          <div
                            className="flex items-center gap-1 flex-wrap"
                            role="radiogroup"
                            aria-label={t('rigging.weightSourceFor', { name: displayName })}
                          >
                            {LOAD_SOURCE_ORDER.map((source) => (
                              <label
                                key={source}
                                className={`flex items-center gap-1 min-h-[36px] px-1.5 rounded text-[10px] capitalize cursor-pointer ${
                                  'hover:bg-surface-hover'
                                }`}
                              >
                                <input
                                  type="radio"
                                  name={`load-source-${load.id}`}
                                  checked={(load.source ?? 'manual') === source}
                                  onChange={() => updateLoad(load.id, { source })}
                                  className="accent-sky-500"
                                />
                                {t(`rigging.loadSource.${source}` as I18nKey)}
                              </label>
                            ))}
                          </div>
                        )}
                      </li>
                      );
                    })}
                  </ul>
                </div>

                {/* Rigging items */}
                <div className={`rounded-lg border p-2 flex flex-col gap-1.5 ${subCardClass}`}>
                  <div className="flex items-center justify-between gap-2">
                    <h4 className={`text-[11px] font-bold ${headingText}`}>
                      {t('rigging.riggingItems')}
                      <span className={`${chipClass} ml-1.5`}>{elementItems.length}</span>
                    </h4>
                    <button
                      onClick={() => addItem(element.id)}
                      title={t('rigging.addItemTitle')}
                      aria-label={t('rigging.addItemTo', { name: displayName })}
                      className={secondaryBtnClass}
                    >
                      <Plus className="w-3 h-3" />
                      {t('rigging.item')}
                    </button>
                  </div>
                  {elementItems.length === 0 && (
                    <p className={`text-[10px] ${mutedText}`}>
                      {t('rigging.noItems')}
                    </p>
                  )}
                  <ul className="flex flex-col gap-1.5">
                    {elementItems.map((item) => (
                      <li key={item.id} className="flex items-center gap-1.5 flex-wrap">
                        <select
                          value={item.kind}
                          onChange={(e) =>
                            updateItem(item.id, { kind: e.target.value as RiggingItemKind })
                          }
                          aria-label={t('rigging.kindForItem', { name: displayName })}
                          className={`${inputClass} !w-auto flex-1 min-w-[110px]`}
                        >
                          {RIGGING_KIND_ORDER.map((kind) => (
                            <option key={kind} value={kind}>
                              {t(`rigging.kind.${kind}` as I18nKey)}
                            </option>
                          ))}
                        </select>
                        <input
                          value={item.label ?? ''}
                          onChange={(e) => updateItem(item.id, { label: e.target.value })}
                          placeholder={t('rigging.itemLabelPlaceholder')}
                          aria-label={t('rigging.labelForItem', { name: displayName })}
                          className={`${inputClass} flex-1 min-w-[100px]`}
                        />
                        <input
                          type="number"
                          min={0}
                          value={item.positionMm ?? ''}
                          onChange={(e) =>
                            updateItem(item.id, { positionMm: parseOptionalNumber(e.target.value) })
                          }
                          placeholder={t('rigging.posMm')}
                          aria-label={t('rigging.positionForItem', { name: displayName })}
                          className={`${inputClass} !w-24`}
                        />
                        {CAPACITY_BEARING_KINDS.has(item.kind) && (
                          <input
                            type="number"
                            min={0}
                            step="1"
                            value={item.capacityKg ?? ''}
                            onChange={(e) =>
                              updateItem(item.id, { capacityKg: parseOptionalNumber(e.target.value) })
                            }
                            placeholder={t('rigging.ratedKg')}
                            aria-label={t('rigging.capacityForItem', { name: displayName })}
                            className={`${inputClass} !w-28`}
                          />
                        )}
                        <button
                          onClick={() => removeItem(item.id)}
                          title={t('rigging.removeItem')}
                          aria-label={t('rigging.removeItemFrom', { name: displayName })}
                          className={`${iconBtnClass} hover:!text-red-500`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Per-truss load breakdown (pure domain logic, plan §23) */}
                <div className={`rounded-lg border p-2 flex flex-col gap-1 ${subCardClass}`}>
                  <h4 className={`text-[11px] font-bold flex items-center gap-1.5 ${headingText}`}>
                    <Weight className="w-3.5 h-3.5" />
                    {t('rigging.plannedLoad')}
                  </h4>
                  <dl className="text-[11px] flex flex-col gap-0.5">
                    <div className="flex justify-between gap-2">
                      <dt className={mutedText}>{t('rigging.trussSelfWeight')}</dt>
                      <dd className="font-mono">
                        {breakdown.trussSelfWeightKg !== null
                          ? formatKg(breakdown.trussSelfWeightKg)
                          : <span className="text-warn italic">{t('rigging.unknown')}</span>}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className={mutedText}>{t('rigging.knownLoads')}</dt>
                      <dd className="font-mono">{formatKg(breakdown.loadsKg)}</dd>
                    </div>
                    {breakdown.unknownLoadCount > 0 && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-warn">{t('rigging.unknownLoads')}</dt>
                        <dd className="font-mono text-warn">
                          {t('rigging.notCountedCount', { count: breakdown.unknownLoadCount })}
                        </dd>
                      </div>
                    )}
                    {breakdown.unknownHardwareWeightCount > 0 && (
                      <div className="flex justify-between gap-2">
                        <dt className="text-warn">{t('rigging.unknownHardwareWeights')}</dt>
                        <dd className="font-mono text-warn">{t('rigging.notCountedCount', { count: breakdown.unknownHardwareWeightCount })}</dd>
                      </div>
                    )}
                    <div className="flex justify-between gap-2">
                      <dt className={mutedText}>
                        {t('rigging.clampsSafeties', {
                          clamps: breakdown.clampCount,
                          safeties: breakdown.safetyCount,
                        })}
                      </dt>
                      <dd className="font-mono">{formatKg(breakdown.clampsKg)}</dd>
                    </div>
                    <div className="flex justify-between gap-2">
                      <dt className={mutedText}>{t('rigging.cableAllowance')}</dt>
                      <dd className="font-mono">
                        {loadOptions.cableAllowanceKg !== undefined
                          ? formatKg(loadOptions.cableAllowanceKg)
                          : <span className={mutedText}>—</span>}
                      </dd>
                    </div>
                    <div
                      className={`flex justify-between gap-2 mt-1 pt-1 border-t border-dashed ${
                        'border-line'
                      }`}
                    >
                      <dt className="font-bold">{t('rigging.totalInclHardware')}</dt>
                      <dd className="font-mono font-bold">
                        {breakdown.totalKg !== null
                          ? formatKg(breakdown.totalKg)
                          : <span className="text-warn">{t('rigging.unknownMissingData')}</span>}
                      </dd>
                    </div>
                  </dl>
                  {/* Planned load against what the motors and hang points are rated for. */}
                  <div
                    className={`text-[10px] font-semibold rounded px-2 py-1 ${
                      capacity.verdict === 'over'
                        ? 'bg-red-100 dark:bg-red-950/60 text-red-800 dark:text-red-300'
                        : capacity.verdict === 'within'
                          ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300'
                          : 'bg-warn-soft text-warn'
                    }`}
                  >
                    {capacityText(t, capacity)}
                  </div>
                  <p className={disclaimerClass}>{t('opsTech.rigging.disclaimer')}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </TechnicalSection>
    </TechnicalWorkspace>
  );
};
