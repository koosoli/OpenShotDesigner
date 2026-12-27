import React, { useMemo, useState } from 'react';
import { TechnicalSection, TechnicalWorkspace } from '../common/TechnicalWorkspace';
import { EmptyState } from '../common/EmptyState';
import {
  AlertTriangle,
  Gauge,
  Info,
  Lightbulb,
  Plug,
  Plus,
  Trash2,
  Zap,
} from 'lucide-react';
import { setPowerPlanCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useFixtureCatalog } from '../inspector/useFixtureCatalog';
import { createId } from '../../domain/ids';
import { removePowerCircuit, removePowerSource } from '../../domain';
import type { LightElement } from '../../types';
import {
  calculatePowerLoad,
  circuitHeadroom,
  derivePlanConsumers,
  phaseBalance,
  savablePlanConsumers,
  powerLoadByGroup,
  sourceLoad,
  type PowerCircuit,
  type PowerConsumer,
  type PowerSource,
  type PowerSourceKind,
} from '../../domain/power';
import {
  SOURCE_KIND_ORDER,
  SOURCE_KIND_PRESETS,
  formatAmps,
  formatWatts,
  getPowerPlan,
  type PowerPanelPlan,
  type ScenePowerConsumer,
} from './powerPresets';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import { formatQuantity } from '../../domain/documentFormat';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

/**
 * "12,500 VA" — apparent power. A supply is rated in volt-amps and a load that
 * is not at unity power factor asks for more of them than it consumes watts,
 * so the two units are shown apart rather than one standing in for the other.
 */
const formatVA = (va: number): string => `${formatQuantity(Math.round(va))} VA`;

/** Parse a number input; empty string → undefined (unknown, never 0 — rule 13). */
const parseOptionalNumber = (raw: string): number | undefined => {
  if (raw.trim() === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) ? n : undefined;
};

export const PowerPanel: React.FC = () => {
  const { t } = useLanguage();
  const { project, runCommand, activeSetup } = useFloorPlan();
  const { theme, openExportModal } = useWorkspaceUI();
  // Re-render when the fixture catalog changes: the bundled snapshot arrives
  // asynchronously and an online refresh can replace it, and both change the
  // wattage and specs derived below.
  const catalog = useFixtureCatalog();
  const isLight = theme === 'light';

  /**
   * Wattage for a consumer's fixture, out of the live catalogue.
   *
   * This used to be `() => undefined`, which meant the estimation chain in
   * `calculatePowerLoad` could never reach its "authoritative profile" tier: a
   * fixture specified exactly in the inspector still reported an unknown load,
   * and the whole page could only total what had been typed into it by hand.
   */
  const profileWatts = useMemo(() => {
    const byId = new Map(catalog.profiles.map((profile) => [profile.id, profile]));
    return (equipmentProfileId: string): number | undefined =>
      byId.get(equipmentProfileId)?.powerWatts;
  }, [catalog.profiles]);

  const plan = getPowerPlan(project);
  const sources = plan.sources;
  const circuits = plan.circuits;
  // Memoised: a fresh `?? []` each render defeated the load report's memo.
  const savedConsumers: ScenePowerConsumer[] = useMemo(
    () => (plan.consumers ?? []) as ScenePowerConsumer[],
    [plan.consumers],
  );

  const sceneLights = useMemo(
    () => activeSetup.elements.filter((e): e is LightElement => e.type === 'light'),
    [activeSetup.elements],
  );

  /**
   * What the page shows: every light on the plan, plus anything added here by
   * hand. The plan owns which fixtures exist and what they are; this panel
   * persists only the decisions the plan cannot know — circuit, quantity,
   * truss, distro zone, and an explicit wattage where the operator knows
   * better than the catalogue. See `derivePlanConsumers`.
   */
  const consumers: ScenePowerConsumer[] = useMemo(
    () => derivePlanConsumers(sceneLights, savedConsumers),
    [sceneLights, savedConsumers],
  );

  /** Persist the decision-carrying rows only; a bare plan light stays derived. */
  const commitConsumers = (next: ScenePowerConsumer[]) => {
    commit({ ...plan, consumers: savablePlanConsumers(next) });
  };

  // Inline add-form state
  const [newCircuitName, setNewCircuitName] = useState('');
  const [newCircuitSourceId, setNewCircuitSourceId] = useState('');
  const [newCircuitMaxA, setNewCircuitMaxA] = useState('');
  const [newConsumerName, setNewConsumerName] = useState('');
  const [newConsumerQty, setNewConsumerQty] = useState('1');

  /** Every mutation persists immutably through powerPlan. */
  const commit = (next: PowerPanelPlan) => {
    runCommand(setPowerPlanCommand, { plan: next });
  };

  // --- Derived report (pure domain logic; profiles arrive later) ---

  const report = useMemo(() => {
    const load = calculatePowerLoad(consumers, profileWatts);
    const wattsByConsumerId = new Map(
      load.perConsumer.map((p) => [p.consumerId, p.watts])
    );
    const circuitRows = circuits.map((circuit) => {
      const watts = consumers
        .filter((c) => c.circuitId === circuit.id)
        .reduce((sum, c) => sum + (wattsByConsumerId.get(c.id) ?? 0), 0);
      const source = sources.find((s) => s.id === circuit.sourceId);
      const headroom = circuitHeadroom(circuit, watts, { voltageV: source?.voltageV });
      return { circuit, watts, headroom };
    });
    // What each supply is asked for, in the volt-amps its rating is written in:
    // the domain sums W/pf circuit by circuit, so a distro of magnetic ballasts
    // is not reported as comfortable because its watts fit inside its kVA.
    const sourceRows = sources.map((source) => ({
      source,
      load: sourceLoad(
        source,
        circuitRows
          .filter((row) => row.circuit.sourceId === source.id)
          .map(({ circuit, watts }) => ({ circuit, watts })),
      ),
    }));
    // Load per truss run and per distribution zone: the same estimation path
    // as the flat total, only regrouped (domain does the maths, rule 4).
    const trussLoads = powerLoadByGroup(consumers, profileWatts, (c) => c.trussElementId);
    const zoneLoads = powerLoadByGroup(consumers, profileWatts, (c) => c.distroZone?.trim() || undefined);

    // Phase balance is only meaningful on a 3-phase supply, and only for the
    // circuits fed by that supply.
    const phaseRows = sources
      .filter((source) => source.phases === 3)
      .map((source) => ({
        source,
        balance: phaseBalance(
          circuitRows
            .filter((row) => row.circuit.sourceId === source.id)
            .map(({ circuit, watts }) => ({ circuit, watts })),
          { voltageV: source.voltageV },
        ),
      }));

    return { load, circuitRows, sourceRows, trussLoads, zoneLoads, phaseRows };
  }, [consumers, circuits, sources, profileWatts]);

  const trussElements = project.trussElements ?? [];
  const trussLabel = (trussId: string): string => {
    const truss = trussElements.find((element) => element.id === trussId);
    if (!truss) return t('power.trussGone');
    return truss.label?.trim() || t('power.trussNumber', { number: trussElements.indexOf(truss) + 1 });
  };

  // --- Source mutations ---

  const addSource = () => {
    const source: PowerSource = {
      id: createId('psrc'),
      name: t('opsTech.power.defaultSource', { count: sources.length + 1 }),
      kind: 'custom',
    };
    commit({ ...plan, sources: [...sources, source] });
  };

  const updateSource = (sourceId: string, updates: Partial<PowerSource>) => {
    commit({
      ...plan,
      sources: sources.map((s) => (s.id === sourceId ? { ...s, ...updates } : s)),
    });
  };

  const changeSourceKind = (sourceId: string, kind: PowerSourceKind) => {
    const preset = SOURCE_KIND_PRESETS[kind];
    // Mains presets auto-fill their typical service; generator/battery/custom
    // leave the fields editable as-is.
    if (preset.voltageV !== undefined) {
      updateSource(sourceId, {
        kind,
        voltageV: preset.voltageV,
        ampsPerPhaseA: preset.ampsPerPhaseA,
        phases: preset.phases,
      });
    } else {
      updateSource(sourceId, { kind });
    }
  };

  const removeSource = (sourceId: string) => {
    commit(removePowerSource({ powerPlan: plan }, sourceId).powerPlan as PowerPanelPlan);
  };

  // --- Circuit mutations ---

  const addCircuit = () => {
    const sourceId = newCircuitSourceId || sources[0]?.id;
    if (!sourceId) return;
    const circuit: PowerCircuit = {
      id: createId('pcirc'),
      name: newCircuitName.trim() || t('opsTech.power.defaultCircuit', { count: circuits.length + 1 }),
      sourceId,
      maxAmperesA: parseOptionalNumber(newCircuitMaxA),
      consumerIds: [],
    };
    commit({ ...plan, circuits: [...circuits, circuit] });
    setNewCircuitName('');
    setNewCircuitMaxA('');
  };

  const updateCircuit = (circuitId: string, updates: Partial<PowerCircuit>) => {
    commit({
      ...plan,
      circuits: circuits.map((c) => (c.id === circuitId ? { ...c, ...updates } : c)),
    });
  };

  const removeCircuit = (circuitId: string) => {
    commit(removePowerCircuit({ powerPlan: plan }, circuitId).powerPlan as PowerPanelPlan);
  };

  // --- Consumer mutations ---

  const addManualConsumer = () => {
    const consumer: ScenePowerConsumer = {
      id: createId('pcons'),
      name: newConsumerName.trim() || t('opsTech.power.defaultConsumer'),
      quantity: Math.max(1, Math.round(Number(newConsumerQty) || 1)),
    };
    commitConsumers([...consumers, consumer]);
    setNewConsumerName('');
    setNewConsumerQty('1');
  };

  const updateConsumer = (consumerId: string, updates: Partial<PowerConsumer>) => {
    commitConsumers(consumers.map((c) => (c.id === consumerId ? { ...c, ...updates } : c)));
  };

  /**
   * Removing a row that came from the plan only clears what this page decided
   * about it — the fixture itself is on the floor plan and is deleted there.
   * Dropping it from the list here would make it reappear on the next render
   * looking untouched, which is worse than either outcome.
   */
  const removeConsumer = (consumerId: string) => {
    const target = consumers.find((c) => c.id === consumerId);
    if (target?.derivedFromPlan) {
      commitConsumers(
        consumers.map((c) =>
          c.id === consumerId
            ? {
                ...c,
                circuitId: undefined,
                powerWattsOverride: undefined,
                trussElementId: undefined,
                distroZone: undefined,
                quantity: 1,
              }
            : c,
        ),
      );
      return;
    }
    commitConsumers(consumers.filter((c) => c.id !== consumerId));
  };

  // --- Shared styles (SchedulePanel conventions) ---

  const cardClass = isLight
    ? 'bg-white border-slate-200'
    : 'bg-slate-900 border-slate-700';
  const mutedText = 'text-ink-muted';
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

  const { load, circuitRows, sourceRows, trussLoads, zoneLoads, phaseRows } = report;

  return (
    <TechnicalWorkspace title={t('workspace.power')} icon={Zap} subtitle={t('power.subtitle')}
      actions={<PdfExportButton onClick={() => openExportModal('power')} title={t('power.downloadPdfTitle')} />}>
      {/* Assumptions box (plan rules 13–15) */}
      <div
        className={`rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed flex items-start gap-2 ${
          'bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800 text-sky-900 dark:text-sky-200'
        }`}
      >
        <Info className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
        <p>
          {t('opsTech.power.disclaimer')}{t('power.disclaimerSuffix')}
        </p>
      </div>

      {/* Derived report strip */}
      <TechnicalSection title={t('power.estimatedLoad')} icon={Gauge} open>
        <div className="load-total flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          <span className="font-semibold">
            {t('power.totalKnown')}{' '}
            <span className="font-mono">{formatWatts(load.knownWatts)}</span>
          </span>
          {load.unknownConsumerCount > 0 && (
            <span className="text-warn font-medium" role="status">
              {t('power.unknownNotCounted', { count: load.unknownConsumerCount })}
            </span>
          )}
        </div>

        {circuitRows.length > 0 && (
          <ul className="flex flex-col gap-1">
            {circuitRows.map(({ circuit, watts, headroom }) => (
              <li key={circuit.id} className="flex items-center gap-2 text-[11px] flex-wrap">
                <span className="font-medium truncate max-w-[45%]">{circuit.name}</span>
                <span className={`font-mono ${mutedText}`}>{formatWatts(watts)}</span>
                {headroom.usedA !== null && headroom.headroomA !== null ? (
                  <span
                    className={`font-mono ${
                      headroom.overloaded
                        ? 'text-red-500 font-bold'
                        : 'text-ok'
                    }`}
                  >
                    {formatAmps(headroom.usedA)} / {circuit.maxAmperesA} A ·{' '}
                    {headroom.overloaded
                      ? t('power.overload')
                      : t('power.ampsFree', { amps: formatAmps(headroom.headroomA) })}
                    {/* Shown only when it is not 1, so the number is never a
                        mystery: these amps are higher than watts/volts. */}
                    {headroom.powerFactor !== 1 && ` · pf ${headroom.powerFactor}`}
                  </span>
                ) : (
                  <span className={`${mutedText} italic`}>
                    {circuit.maxAmperesA === undefined
                      ? t('power.circuitRatingUnknown')
                      : t('power.sourceVoltageUnknown')}
                  </span>
                )}
                {headroom.overloaded && (
                  <AlertTriangle className="w-3 h-3 text-red-500 flex-shrink-0" />
                )}
              </li>
            ))}
          </ul>
        )}

        {/* Load per truss run: what each rigged position actually draws, so a
            distro can be sized per truss rather than for the whole rig. */}
        {(trussLoads.groups.length > 0 || zoneLoads.groups.length > 0) && (
          <div
            className={`flex flex-col gap-1 pt-1 border-t border-dashed ${
              'border-line'
            }`}
          >
            {trussLoads.groups.length > 0 && (
              <>
                <p className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>{t('power.loadPerTruss')}</p>
                <ul className="flex flex-col gap-1">
                  {trussLoads.groups.map((group) => (
                    <li key={group.key} className="flex items-center gap-2 text-[11px] flex-wrap">
                      <span className="font-medium truncate max-w-[45%]">{trussLabel(group.key)}</span>
                      <span className={`font-mono ${mutedText}`}>{formatWatts(group.knownWatts)}</span>
                      <span className={chipClass}>{t('power.fixturesCount', { count: group.consumerIds.length })}</span>
                      {group.unknownConsumerCount > 0 && (
                        <span className="text-warn font-medium">
                          {t('power.unknownCount', { count: group.unknownConsumerCount })}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {zoneLoads.groups.length > 0 && (
              <>
                <p className={`text-[10px] font-bold uppercase tracking-wider mt-1 ${mutedText}`}>
                  {t('power.loadPerDistroZone')}
                </p>
                <ul className="flex flex-col gap-1">
                  {zoneLoads.groups.map((group) => (
                    <li key={group.key} className="flex items-center gap-2 text-[11px] flex-wrap">
                      <span className="font-medium truncate max-w-[45%]">{group.key}</span>
                      <span className={`font-mono ${mutedText}`}>{formatWatts(group.knownWatts)}</span>
                      <span className={chipClass}>{t('power.itemsCount', { count: group.consumerIds.length })}</span>
                      {group.unknownConsumerCount > 0 && (
                        <span className="text-warn font-medium">
                          {t('power.unknownCount', { count: group.unknownConsumerCount })}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              </>
            )}
            {trussLoads.ungrouped.consumerIds.length > 0 && (
              <p className={`text-[10px] ${mutedText}`}>
                {t(trussLoads.ungrouped.consumerIds.length === 1 ? 'power.consumersNotOnTrussOne' : 'power.consumersNotOnTrussMany', {
                  count: trussLoads.ungrouped.consumerIds.length,
                  watts: formatWatts(trussLoads.ungrouped.knownWatts),
                })}
              </p>
            )}
          </div>
        )}

        {/* Phase balance per 3-phase supply. */}
        {phaseRows.length > 0 && (
          <div
            className={`flex flex-col gap-1 pt-1 border-t border-dashed ${
              'border-line'
            }`}
          >
            <p className={`text-[10px] font-bold uppercase tracking-wider ${mutedText}`}>{t('power.phaseBalance')}</p>
            {phaseRows.map(({ source, balance }) => (
              <div key={source.id} className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-medium truncate max-w-[35%]">{source.name}</span>
                {balance.legs.map((leg) => (
                  <span
                    key={leg.leg}
                    className={`font-mono ${
                      balance.busiestLeg === leg.leg && (balance.imbalanceRatio ?? 0) > 0.2
                        ? 'text-warn font-bold'
                        : mutedText
                    }`}
                  >
                    L{leg.leg} {formatWatts(leg.watts)}
                    {leg.ampsA !== null ? ` · ${formatAmps(leg.ampsA)}` : ''}
                  </span>
                ))}
                {balance.imbalanceRatio === null ? (
                  <span className={`${mutedText} italic`}>{t('power.noLegsAssigned')}</span>
                ) : (
                  <span className={balance.imbalanceRatio > 0.2 ? 'text-warn font-medium' : mutedText}>
                    {t('power.spreadPercent', { percent: Math.round(balance.imbalanceRatio * 100) })}
                  </span>
                )}
                {balance.unassignedWatts > 0 && (
                  <span className={`${mutedText} italic`}>
                    {t('power.unassignedLegWatts', { watts: formatWatts(balance.unassignedWatts) })}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}

        {sourceRows.length > 0 && (
          <ul
            className={`flex flex-col gap-1 pt-1 border-t border-dashed ${
              'border-line'
            }`}
          >
            {sourceRows.map(({ source, load }) => (
              <li key={source.id} className="flex items-center gap-2 text-[11px] flex-wrap">
                <Zap className="w-3 h-3 flex-shrink-0 text-warn" />
                <span className="font-medium truncate max-w-[45%]">{source.name}</span>
                <span className={`font-mono ${mutedText}`}>{formatWatts(load.knownWatts)}</span>
                {/* The volt-amps only appear once a power factor makes them
                    differ from the watts, so a rig of tungsten and PFC LED
                    still reads as one number. */}
                {Math.round(load.apparentVA) !== Math.round(load.knownWatts) && (
                  <span className={`font-mono ${mutedText}`}>{t('power.drawnVA', { va: formatVA(load.apparentVA) })}</span>
                )}
                {load.capacityVA !== null ? (
                  <span
                    className={`font-mono ${load.overCapacity ? 'text-red-500 font-bold' : mutedText}`}
                  >
                    {t('power.ofSupply', { va: formatVA(load.capacityVA) })}
                    {load.overCapacity ? t('power.overCapacity') : ''}
                  </span>
                ) : (
                  <span className={`${mutedText} italic`}>{t('power.supplyCapacityUnknown')}</span>
                )}
                {load.overCapacity && (
                  <AlertTriangle className="w-3 h-3 text-red-500 flex-shrink-0" />
                )}
              </li>
            ))}
          </ul>
        )}

        {sources.length === 0 && circuits.length === 0 && consumers.length === 0 && (
          <EmptyState
            icon={<Plug className="w-5 h-5" />}
            title={t('power.noPlanYet')}
            action={{ label: t('power.addPowerSource'), onClick: addSource, icon: <Plus className="w-3.5 h-3.5" /> }}
          >
            {t('power.noPlanHint')}
          </EmptyState>
        )}
      </TechnicalSection>

      {/* Sources */}
      <TechnicalSection title={t('power.sources')} icon={Plug} count={sources.length}>
        <div className="pt-2 flex justify-end">
          <button onClick={addSource} title={t('power.addSourceTitle')} className={secondaryBtnClass}>
            <Plus className="w-3.5 h-3.5" />
            {t('power.source')}
          </button>
        </div>
        {sources.length === 0 && (
          <p className={`text-[11px] ${mutedText}`}>{t('power.noSourcesYet')}</p>
        )}
        <ul className="flex flex-col gap-1.5">
          {sources.map((source) => {
            const preset = SOURCE_KIND_PRESETS[source.kind];
            const fieldsEditable =
              source.kind === 'generator' ||
              source.kind === 'battery' ||
              source.kind === 'custom' ||
              preset.voltageV === undefined;
            return (
              <li key={source.id} className={`rounded-lg border p-2 flex flex-col gap-1.5 ${cardClass}`}>
                <div className="flex items-center gap-1.5">
                  <input
                    value={source.name}
                    onChange={(e) => updateSource(source.id, { name: e.target.value })}
                    placeholder={t('power.sourceName')}
                    aria-label={t('power.nameFor', { name: source.name })}
                    className={`${inputClass} font-semibold`}
                  />
                  <select
                    value={source.kind}
                    onChange={(e) => changeSourceKind(source.id, e.target.value as PowerSourceKind)}
                    aria-label={t('power.kindFor', { name: source.name })}
                    className={`${inputClass} !w-auto flex-shrink-0`}
                  >
                    {SOURCE_KIND_ORDER.map((kind) => (
                      <option key={kind} value={kind}>
                        {t(`power.sourceKind.${kind}` as I18nKey)}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => removeSource(source.id)}
                    title={t('power.removeSourceTitle')}
                    aria-label={t('power.removeNamed', { name: source.name })}
                    className={`${iconBtnClass} hover:!text-red-500`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  <label className="flex flex-col gap-0.5">
                    <span className={`text-[10px] ${mutedText}`}>{t('power.volts')}</span>
                    <input
                      type="number"
                      min={0}
                      value={source.voltageV ?? ''}
                      onChange={(e) =>
                        updateSource(source.id, { voltageV: parseOptionalNumber(e.target.value) })
                      }
                      placeholder="—"
                      aria-label={t('power.voltageFor', { name: source.name })}
                      className={inputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className={`text-[10px] ${mutedText}`}>{t('power.ampsPerPhase')}</span>
                    <input
                      type="number"
                      min={0}
                      value={source.ampsPerPhaseA ?? ''}
                      onChange={(e) =>
                        updateSource(source.id, { ampsPerPhaseA: parseOptionalNumber(e.target.value) })
                      }
                      placeholder="—"
                      aria-label={t('power.ampsPerPhaseFor', { name: source.name })}
                      className={inputClass}
                    />
                  </label>
                  <label className="flex flex-col gap-0.5">
                    <span className={`text-[10px] ${mutedText}`}>{t('power.phases')}</span>
                    <select
                      value={source.phases ?? ''}
                      onChange={(e) =>
                        updateSource(source.id, {
                          phases: e.target.value === '' ? undefined : ((Number(e.target.value) === 3 ? 3 : 1) as 1 | 3),
                        })
                      }
                      aria-label={t('power.phasesFor', { name: source.name })}
                      className={inputClass}
                    >
                      <option value="">—</option>
                      <option value="1">1φ</option>
                      <option value="3">3φ</option>
                    </select>
                  </label>
                </div>
                {!fieldsEditable && (
                  <p className={`text-[10px] ${mutedText}`}>
                    {t('power.presetNote')}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      </TechnicalSection>

      {/* Circuits */}
      <TechnicalSection title={t('power.circuits')} icon={Zap} count={circuits.length}>
        <div className="pt-2" />
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            value={newCircuitName}
            onChange={(e) => setNewCircuitName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addCircuit();
            }}
            placeholder={t('power.newCircuitName')}
            aria-label={t('power.newCircuitName')}
            className={`${inputClass} flex-1 min-w-[120px]`}
          />
          <select
            value={newCircuitSourceId}
            onChange={(e) => setNewCircuitSourceId(e.target.value)}
            aria-label={t('power.newCircuitSource')}
            className={`${inputClass} !w-auto`}
          >
            {sources.length === 0 && <option value="">{t('power.noSources')}</option>}
            {sources.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0}
            value={newCircuitMaxA}
            onChange={(e) => setNewCircuitMaxA(e.target.value)}
            placeholder={t('power.maxAmps')}
            aria-label={t('power.newCircuitMaxAmps')}
            className={`${inputClass} !w-20`}
          />
          <button
            onClick={addCircuit}
            disabled={sources.length === 0}
            title={sources.length === 0 ? t('power.addSourceFirst') : t('power.addCircuit')}
            className={primaryBtnClass}
          >
            <Plus className="w-3.5 h-3.5" />
            {t('power.circuit')}
          </button>
        </div>
        <ul className="flex flex-col gap-1.5">
          {circuits.map((circuit) => (
            <li key={circuit.id} className={`rounded-lg border p-2 flex items-center gap-1.5 ${cardClass}`}>
              <input
                value={circuit.name}
                onChange={(e) => updateCircuit(circuit.id, { name: e.target.value })}
                placeholder={t('power.circuitName')}
                aria-label={t('power.nameFor', { name: circuit.name })}
                className={`${inputClass} font-semibold flex-1 min-w-[90px]`}
              />
              <select
                value={circuit.sourceId}
                onChange={(e) => updateCircuit(circuit.id, { sourceId: e.target.value })}
                aria-label={t('power.sourceFor', { name: circuit.name })}
                className={`${inputClass} !w-auto max-w-[130px]`}
              >
                {sources.some((s) => s.id === circuit.sourceId) ? (
                  sources.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))
                ) : (
                  <option value={circuit.sourceId}>{t('power.missingSource')}</option>
                )}
              </select>
              <input
                type="number"
                min={0}
                value={circuit.maxAmperesA ?? ''}
                onChange={(e) =>
                  updateCircuit(circuit.id, { maxAmperesA: parseOptionalNumber(e.target.value) })
                }
                placeholder={t('power.maxAmps')}
                aria-label={t('power.maxAmpsFor', { name: circuit.name })}
                className={`${inputClass} !w-20`}
              />
              {/* Power factor. A breaker trips on current, and current is
                  W/(V·pf) — a magnetic HMI or fluorescent ballast at 0.6 pulls
                  two thirds again the amps its wattage suggests. Left unset it
                  is 1, which is the truth for tungsten and PFC LED, so no
                  existing plan's numbers move. */}
              <select
                value={circuit.powerFactor ?? ''}
                onChange={(e) =>
                  updateCircuit(circuit.id, {
                    powerFactor: e.target.value === '' ? undefined : Number(e.target.value),
                  })
                }
                aria-label={t('power.powerFactorFor', { name: circuit.name })}
                title={t('power.powerFactorTitle')}
                className={`${inputClass} !w-24`}
              >
                <option value="">pf 1.0</option>
                <option value="0.95">pf 0.95</option>
                <option value="0.9">pf 0.9</option>
                <option value="0.85">pf 0.85</option>
                <option value="0.8">pf 0.8</option>
                <option value="0.7">pf 0.7</option>
                <option value="0.6">pf 0.6</option>
                <option value="0.5">pf 0.5</option>
              </select>
              {/* Only a 3-phase supply has legs to pick from; leaving it unset
                  keeps the circuit out of the balance report rather than
                  loading it onto L1 by default. */}
              {sources.find((s) => s.id === circuit.sourceId)?.phases === 3 && (
                <select
                  value={circuit.phaseLeg ?? ''}
                  onChange={(e) =>
                    updateCircuit(circuit.id, {
                      phaseLeg: e.target.value === '' ? undefined : (Number(e.target.value) as 1 | 2 | 3),
                    })
                  }
                  aria-label={t('power.phaseLegFor', { name: circuit.name })}
                  title={t('power.phaseLegTitle')}
                  className={`${inputClass} !w-20`}
                >
                  <option value="">L?</option>
                  <option value="1">L1</option>
                  <option value="2">L2</option>
                  <option value="3">L3</option>
                </select>
              )}
              <button
                onClick={() => removeCircuit(circuit.id)}
                title={t('power.deleteCircuitTitle')}
                aria-label={t('power.deleteNamed', { name: circuit.name })}
                className={`${iconBtnClass} hover:!text-red-500`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </li>
          ))}
          {circuits.length === 0 && (
            <li className={`text-[11px] ${mutedText}`}>
              {sources.length === 0 ? t('power.noCircuitsYetSource') : t('power.noCircuitsYet')}
            </li>
          )}
        </ul>
      </TechnicalSection>

      {/* Consumers */}
      <TechnicalSection title={t('power.consumers')} icon={Lightbulb} count={consumers.length}>
        <div className="pt-2 flex items-center justify-end">
          {/* No "add all lights" button any more: every light on the plan is
              already listed. What the gaffer needs to know instead is where
              the list came from, so the count is stated rather than implied. */}
          <span className={`text-[11px] ${mutedText}`}>
            {sceneLights.length === 0
              ? t('power.noLightsOnPlan')
              : `${t('power.fromFloorPlan', { count: sceneLights.length })}${
                  consumers.length > sceneLights.length
                    ? t('power.addedHere', { count: consumers.length - sceneLights.length })
                    : ''
                }`}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            value={newConsumerName}
            onChange={(e) => setNewConsumerName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addManualConsumer();
            }}
            placeholder={t('power.newConsumerNamePlaceholder')}
            aria-label={t('power.newConsumerName')}
            className={`${inputClass} flex-1 min-w-[140px]`}
          />
          <input
            type="number"
            min={1}
            value={newConsumerQty}
            onChange={(e) => setNewConsumerQty(e.target.value)}
            aria-label={t('power.newConsumerQuantity')}
            className={`${inputClass} !w-16`}
          />
          <button onClick={addManualConsumer} title={t('power.addConsumer')} className={primaryBtnClass}>
            <Plus className="w-3.5 h-3.5" />
            {t('power.consumer')}
          </button>
        </div>
        <ul className="flex flex-col gap-1.5">
          {consumers.map((consumer) => {
            const perConsumer = load.perConsumer.find((p) => p.consumerId === consumer.id);
            const watts = perConsumer?.watts ?? null;
            return (
              <li key={consumer.id} className={`rounded-lg border p-2 flex flex-col gap-1.5 ${cardClass}`}>
                <div className="flex items-center gap-1.5">
                  {consumer.derivedFromPlan ? (
                    // The plan owns this fixture's name. Editing it here would
                    // be overwritten on the next render, so it reads instead of
                    // pretending to be a field — and says where it comes from.
                    <span
                      title={t('power.renameOnPlanTitle')}
                      className={`font-semibold flex-1 min-w-[100px] text-xs flex items-center gap-1.5 min-h-[36px] px-2`}
                    >
                      <Lightbulb className={`w-3 h-3 flex-shrink-0 ${mutedText}`} />
                      {consumer.name}
                    </span>
                  ) : (
                    <input
                      value={consumer.name}
                      onChange={(e) => updateConsumer(consumer.id, { name: e.target.value })}
                      placeholder={t('power.consumerName')}
                      aria-label={t('power.nameFor', { name: consumer.name })}
                      className={`${inputClass} font-semibold flex-1 min-w-[100px]`}
                    />
                  )}
                  <input
                    type="number"
                    min={1}
                    value={consumer.quantity}
                    onChange={(e) =>
                      updateConsumer(consumer.id, {
                        quantity: Math.max(1, Math.round(Number(e.target.value) || 1)),
                      })
                    }
                    aria-label={t('power.quantityFor', { name: consumer.name })}
                    title={t('power.quantity')}
                    className={`${inputClass} !w-16`}
                  />
                  <label className="flex items-center gap-1 flex-shrink-0">
                    <span className={`text-[10px] ${mutedText}`}>W</span>
                    <input
                      type="number"
                      min={0}
                      value={consumer.powerWattsOverride ?? ''}
                      onChange={(e) =>
                        updateConsumer(consumer.id, {
                          powerWattsOverride: parseOptionalNumber(e.target.value),
                        })
                      }
                      placeholder="?"
                      aria-label={t('power.wattageOverrideFor', { name: consumer.name })}
                      title={t('power.wattageOverrideTitle')}
                      className={`${inputClass} !w-20`}
                    />
                  </label>
                  <select
                    value={consumer.circuitId ?? ''}
                    onChange={(e) =>
                      updateConsumer(consumer.id, {
                        circuitId: e.target.value === '' ? undefined : e.target.value,
                      })
                    }
                    aria-label={t('power.circuitFor', { name: consumer.name })}
                    className={`${inputClass} !w-auto max-w-[130px]`}
                  >
                    <option value="">{t('power.unassigned')}</option>
                    {circuits.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={() => removeConsumer(consumer.id)}
                    title={t('power.deleteConsumer')}
                    aria-label={t('power.deleteNamed', { name: consumer.name })}
                    className={`${iconBtnClass} hover:!text-red-500`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                {/* Where the number came from. A load report is only worth
                    reading if you can tell a catalogue figure from a typed one
                    from a guess that was never made — so each row says. */}
                <div className={`text-[10px] flex items-center gap-2 flex-wrap ${mutedText}`}>
                  <span>
                    {perConsumer?.source === 'override'
                      ? t('power.wattageEnteredHere')
                      : perConsumer?.source === 'profile'
                      ? t('power.wattageFromCatalogue')
                      : t('power.wattageUnknownHint')}
                  </span>
                  {consumer.orphanedFromPlan && (
                    <span className="text-warn font-semibold">
                      {t('power.noLongerOnPlan')}
                    </span>
                  )}
                </div>
                {/* Where this load physically hangs / is distributed from.
                    Both are optional: a plan with no rig still totals fine. */}
                <div className="flex items-center gap-1.5 flex-wrap">
                  <select
                    value={consumer.trussElementId ?? ''}
                    onChange={(e) =>
                      updateConsumer(consumer.id, {
                        trussElementId: e.target.value === '' ? undefined : e.target.value,
                      })
                    }
                    aria-label={t('power.trussFor', { name: consumer.name })}
                    title={t('power.trussTitle')}
                    className={`${inputClass} !w-auto max-w-[150px]`}
                  >
                    <option value="">{t('power.noTruss')}</option>
                    {trussElements.map((truss, index) => (
                      <option key={truss.id} value={truss.id}>
                        {truss.label?.trim() || t('power.trussNumber', { number: index + 1 })}
                      </option>
                    ))}
                  </select>
                  <input
                    value={consumer.distroZone ?? ''}
                    onChange={(e) =>
                      updateConsumer(consumer.id, {
                        distroZone: e.target.value.trim() === '' ? undefined : e.target.value,
                      })
                    }
                    placeholder={t('power.distroZone')}
                    aria-label={t('power.distroZoneFor', { name: consumer.name })}
                    title={t('power.distroZoneTitle')}
                    className={`${inputClass} !w-auto max-w-[150px]`}
                  />
                </div>
                <p className={`text-[10px] font-mono ${mutedText}`}>
                  {watts !== null
                    ? t('power.wattsCounted', { watts: formatWatts(watts) })
                    : t('power.wattageUnknownExcluded')}
                </p>
              </li>
            );
          })}
          {consumers.length === 0 && (
            <li className={`text-[11px] ${mutedText}`}>
              {t('power.noConsumersYet')}
            </li>
          )}
        </ul>
      </TechnicalSection>
    </TechnicalWorkspace>
  );
};
