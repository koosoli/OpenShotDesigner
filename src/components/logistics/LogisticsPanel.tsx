/**
 * Logistics / transport planning panel (plan §24).
 *
 * Pure planning aid — all calculations come from `src/domain/logistics`
 * (rule 4); missing data stays explicitly "unknown", never 0 (rule 13);
 * canonical units kg / liters (rule 14). "Pack equipment" fills the list from
 * the derived equipment manifest rather than asking anyone to type the gear a
 * second time; the weights come from the fixture catalogue where it has them.
 */
import { EmptyState } from '../common/EmptyState';
import React, { useMemo, useState } from 'react';
import { TechnicalSection, TechnicalWorkspace } from '../common/TechnicalWorkspace';
import { fleetScope, fleetSummary } from '../../domain/logistics/fleet';
import { AlertTriangle, Box, Package, Plus, Trash2, Truck, Wand2 } from 'lucide-react';
import { setLogisticsDayFilterCommand, updateLogisticsCommand } from '../../domain/commands';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { createId } from '../../domain/ids';
import {
  calculateContainerLoad,
  catalogueUnitWeightKg,
  listContainerContents,
  packEquipmentIntoContainer,
  resolveContainerAssignments,
  type LogisticsContainer,
  type LogisticsContainerKind,
  type LogisticsJourneyStage,
  type PackableEquipment,
  type PackedItem,
} from '../../domain/logistics';
import { deriveAllScenesEquipment, deriveSceneEquipment } from '../../utils/equipmentList';
import { useFixtureCatalog } from '../inspector/useFixtureCatalog';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import { useLanguage } from '../../i18n/LanguageContext';
import type { I18nKey } from '../../i18n/dictionary';

const CONTAINER_KINDS: LogisticsContainerKind[] = ['case', 'rack', 'cart', 'pallet', 'van', 'truck'];
const JOURNEY_STAGES: LogisticsJourneyStage[] = ['packed', 'loaded', 'delivered', 'returned'];
/**
 * Virtual "Unassigned" pool sentinel for `PackedItem.containerId` — items not
 * (yet) packed into a real container, incl. items whose container was deleted.
 */
export const UNASSIGNED_CONTAINER_ID = 'unassigned';

/** Parse a number input; empty string → undefined (unknown, never 0 — rule 13). */
const parseOptionalNumber = (raw: string): number | undefined => {
  if (raw.trim() === '') return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
};

const formatKg = (kg: number): string => `${Number(kg.toFixed(2))} kg`;
const formatLiters = (l: number): string => `${Number(l.toFixed(1))} L`;
const formatPercent = (fraction: number): string => `${Math.round(fraction * 100)}%`;

interface ItemDraft {
  label: string;
  quantity: string;
  unitWeightRaw: string;
  volumeRaw: string;
  volumeIsEstimate: boolean;
}

const EMPTY_ITEM_DRAFT: ItemDraft = {
  label: '',
  quantity: '1',
  unitWeightRaw: '',
  volumeRaw: '',
  volumeIsEstimate: false,
};

/** Scope the "pack equipment" action works over. */
type PackScope = 'scene' | 'production';

export const LogisticsPanel: React.FC = () => {
  const { t } = useLanguage();
  const { project, activeSetup, runCommand } = useFloorPlan();
  const { theme, openExportModal } = useWorkspaceUI();
  const isLight = theme === 'light';
  const catalog = useFixtureCatalog();

  const containers = useMemo(
    () => project.logisticsContainers ?? [],
    [project.logisticsContainers]
  );
  const items = useMemo(() => project.packedItems ?? [], [project.packedItems]);
  const productionDays = useMemo(() => project.productionDays ?? [], [project.productionDays]);
  const locations = useMemo(() => project.locations ?? [], [project.locations]);

  /** Day / destination per container, inherited from parents (domain — rule 4). */
  const assignments = useMemo(() => resolveContainerAssignments(containers), [containers]);

  // The day scope lives on the project so the printed sheet can be built from
  // the project alone; a filter pointing at a deleted day means "everything".
  const dayFilterId =
    project.logisticsDayFilterId && productionDays.some((d) => d.id === project.logisticsDayFilterId)
      ? project.logisticsDayFilterId
      : undefined;

  const dayLabel = (id: string | undefined): string | undefined => {
    const day = id ? productionDays.find((candidate) => candidate.id === id) : undefined;
    if (!day) return undefined;
    return day.date ? `${day.name} · ${day.date}` : day.name;
  };
  const locationLabel = (id: string | undefined): string | undefined =>
    id ? locations.find((candidate) => candidate.id === id)?.name : undefined;

  // --- Mutations (commands over the committed lists) ---

  const mutateContainers = (fn: (prev: LogisticsContainer[]) => LogisticsContainer[], description = t('opsTech.logistics.cmdEditCases')) =>
    runCommand(updateLogisticsCommand, { containers: fn, description });
  const mutateItems = (fn: (prev: PackedItem[]) => PackedItem[], description = t('opsTech.logistics.cmdEditPackedItems')) =>
    runCommand(updateLogisticsCommand, { packedItems: fn, description });

  const addContainer = (kind: LogisticsContainerKind, name: string, parentContainerId?: string) => {
    const container: LogisticsContainer = {
      id: createId('container'),
      kind,
      name: name.trim() || t(`logistics.kind.${kind}` as I18nKey),
      parentContainerId: parentContainerId || undefined,
    };
    mutateContainers((prev) => [...prev, container]);
  };

  const updateContainer = (id: string, updates: Partial<LogisticsContainer>) => {
    mutateContainers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, ...updates } : c))
    );
  };

  /**
   * Delete a container: child containers keep existing but are re-parented to
   * top level (parentId cleared); its packed items move to the Unassigned
   * virtual pool — nothing is silently dropped.
   */
  const removeContainer = (id: string) => {
    mutateContainers((prev) =>
      prev
        .filter((c) => c.id !== id)
        .map((c) =>
          c.parentContainerId === id ? { ...c, parentContainerId: undefined } : c
        )
    );
    mutateItems((prev) =>
      prev.map((i) => (i.containerId === id ? { ...i, containerId: UNASSIGNED_CONTAINER_ID } : i))
    );
  };

  const addItem = (containerId: string, draft: ItemDraft) => {
    const item: PackedItem = {
      id: createId('packed'),
      containerId,
      label: draft.label.trim() || t('opsTech.logistics.untitledItem'),
      quantity: Math.max(1, Math.round(Number(draft.quantity) || 1)),
      unitWeightKg: parseOptionalNumber(draft.unitWeightRaw),
      packedVolumeLiters: parseOptionalNumber(draft.volumeRaw),
      volumeIsEstimate: draft.volumeIsEstimate || undefined,
    };
    mutateItems((prev) => [...prev, item]);
  };

  const updateItem = (itemId: string, updates: Partial<PackedItem>) => {
    mutateItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, ...updates } : i)));
  };

  const removeItem = (itemId: string) => {
    mutateItems((prev) => prev.filter((i) => i.id !== itemId));
  };

  // --- Derived data (pure domain logic only — rule 4) ---

  /** containerId → load result, computed once per render pass. */
  const loadByContainer = useMemo(() => {
    const map = new Map<string, ReturnType<typeof calculateContainerLoad>>();
    for (const c of containers) map.set(c.id, calculateContainerLoad(c, items, containers));
    return map;
  }, [containers, items]);

  const scope = useMemo(() => fleetScope(containers, items, assignments, dayFilterId), [containers, items, assignments, dayFilterId]);
  const fleet = useMemo(() => fleetSummary(scope.containers, scope.items, loadByContainer), [scope, loadByContainer]);

  const unassignedItems = useMemo(
    () => items.filter((i) => !containers.some((c) => c.id === i.containerId)),
    [items, containers]
  );

  // Per-container add-item drafts (session-only UI state — rule 38).
  const [itemDrafts, setItemDrafts] = useState<Record<string, ItemDraft>>({});
  const draftFor = (containerId: string): ItemDraft =>
    itemDrafts[containerId] ?? EMPTY_ITEM_DRAFT;
  const patchDraft = (containerId: string, patch: Partial<ItemDraft>) =>
    setItemDrafts((prev) => ({
      ...prev,
      [containerId]: { ...(prev[containerId] ?? EMPTY_ITEM_DRAFT), ...patch },
    }));

  // New-container form state.
  const [newKind, setNewKind] = useState<LogisticsContainerKind>('case');
  const [newName, setNewName] = useState('');
  const [newParentId, setNewParentId] = useState('');

  // --- Pack equipment (manifest → load list) ---

  const [packScope, setPackScope] = useState<PackScope>('scene');
  const [packTargetId, setPackTargetId] = useState('');
  /** What the last run did, so the user can see the unknown weights it left. */
  const [packReport, setPackReport] = useState<string | null>(null);

  /**
   * The manifest rows for the chosen scope. A whole production is packed at
   * its PEAK concurrent quantity: three scenes each needing one SkyPanel need
   * one SkyPanel on the truck, not three.
   */
  const packSource = useMemo((): PackableEquipment[] => {
    if (packScope === 'scene') return deriveSceneEquipment(activeSetup);
    return deriveAllScenesEquipment(project.setups).map((item) => ({
      category: item.category,
      name: item.name,
      brand: item.brand,
      model: item.model,
      // Carried through: the weight lookup matches by catalogue id first, and
      // dropping it here would silently send it back to string matching.
      fixtureProfileId: item.fixtureProfileId,
      quantity: item.maxConcurrentQuantity,
    }));
  }, [packScope, activeSetup, project.setups]);

  const packEquipment = () => {
    const target = packTargetId || UNASSIGNED_CONTAINER_ID;
    const result = packEquipmentIntoContainer({
      equipment: packSource,
      containerId: target,
      existingItems: items,
      unitWeightKg: (item) => catalogueUnitWeightKg(catalog.profiles, item),
      newId: () => createId('packed'),
    });
    mutateItems(() => result.items, t('opsTech.logistics.cmdPackEquipment'));
    setPackReport(
      t('logistics.packReport', {
        added: result.added,
        updated: result.updated,
        unknown: result.unknownWeightCount,
      }),
    );
  };

  // --- Shared styles (PowerPanel/RiggingPanel conventions) ---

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
  const estimateChipClass = `px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${
    'bg-warn-soft text-warn'
  }`;
  const unknownText = 'text-warn italic';

  const containerLabel = (c: LogisticsContainer): string =>
    `${t(`logistics.kind.${c.kind}` as I18nKey)} · ${c.name}`;

  /** Items directly inside a container (full records for inline editing). */
  const directItems = (containerId: string): PackedItem[] =>
    items.filter((i) => i.containerId === containerId);

  /** Render a packed-item row with inline edit + move + delete. */
  const renderItemRow = (item: PackedItem, ownerLabel: string) => (
    <li key={item.id} className="flex flex-col gap-1">
      <div className="flex items-center gap-1.5 flex-wrap">
        <input
          value={item.label}
          onChange={(e) => updateItem(item.id, { label: e.target.value })}
          placeholder={t('logistics.itemLabel')}
          aria-label={t('logistics.labelForItemIn', { owner: ownerLabel })}
          className={`${inputClass} flex-1 min-w-[110px]`}
        />
        <input
          type="number"
          min={1}
          value={item.quantity}
          onChange={(e) =>
            updateItem(item.id, {
              quantity: Math.max(1, Math.round(Number(e.target.value) || 1)),
            })
          }
          aria-label={t('logistics.quantityForItemIn', { name: item.label, owner: ownerLabel })}
          className={`${inputClass} !w-14`}
        />
        <input
          type="number"
          min={0}
          step="0.1"
          value={item.unitWeightKg ?? ''}
          onChange={(e) =>
            updateItem(item.id, { unitWeightKg: parseOptionalNumber(e.target.value) })
          }
          placeholder={t('logistics.kgEach')}
          aria-label={t('logistics.unitWeightFor', { name: item.label })}
          className={`${inputClass} !w-24`}
        />
        <input
          type="number"
          min={0}
          step="0.5"
          value={item.packedVolumeLiters ?? ''}
          onChange={(e) =>
            updateItem(item.id, { packedVolumeLiters: parseOptionalNumber(e.target.value) })
          }
          placeholder={t('logistics.litersEach')}
          aria-label={t('logistics.volumeFor', { name: item.label })}
          className={`${inputClass} !w-20`}
        />
        <select
          value={item.containerId}
          onChange={(e) => updateItem(item.id, { containerId: e.target.value })}
          aria-label={t('logistics.moveItem', { name: item.label })}
          className={`${inputClass} !w-auto max-w-[150px]`}
        >
          <option value={UNASSIGNED_CONTAINER_ID}>{t('logistics.unassigned')}</option>
          {containers.map((c) => (
            <option key={c.id} value={c.id}>
              {containerLabel(c)}
            </option>
          ))}
        </select>
        <button
          onClick={() => removeItem(item.id)}
          title={t('logistics.removeItem')}
          aria-label={t('logistics.removeItemFrom', { name: item.label, owner: ownerLabel })}
          className={`${iconBtnClass} hover:!text-red-500`}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
      <label
        className={`flex items-center gap-1.5 min-h-[36px] px-1 text-[10px] cursor-pointer ${
          'hover:bg-surface-hover'
        } rounded`}
      >
        <input
          type="checkbox"
          checked={item.volumeIsEstimate ?? false}
          onChange={(e) =>
            updateItem(item.id, { volumeIsEstimate: e.target.checked || undefined })
          }
          className="accent-sky-500"
        />
        {t('logistics.volumeEstimate')}
      </label>
    </li>
  );

  /** Add-item form for a container / the unassigned pool. */
  const renderAddItemForm = (containerId: string, ownerLabel: string) => {
    const draft = draftFor(containerId);
    return (
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center gap-1.5 flex-wrap">
          <input
            value={draft.label}
            onChange={(e) => patchDraft(containerId, { label: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') addItem(containerId, draft);
            }}
            placeholder={t('logistics.newItemLabel')}
            aria-label={t('logistics.newItemLabelFor', { owner: ownerLabel })}
            className={`${inputClass} flex-1 min-w-[120px]`}
          />
          <input
            type="number"
            min={1}
            value={draft.quantity}
            onChange={(e) => patchDraft(containerId, { quantity: e.target.value })}
            placeholder={t('logistics.qty')}
            aria-label={t('logistics.quantityForNewItem', { owner: ownerLabel })}
            className={`${inputClass} !w-14`}
          />
          <input
            type="number"
            min={0}
            step="0.1"
            value={draft.unitWeightRaw}
            onChange={(e) => patchDraft(containerId, { unitWeightRaw: e.target.value })}
            placeholder={t('logistics.kgEach')}
            aria-label={t('logistics.unitWeightForNewItem', { owner: ownerLabel })}
            className={`${inputClass} !w-24`}
          />
          <input
            type="number"
            min={0}
            step="0.5"
            value={draft.volumeRaw}
            onChange={(e) => patchDraft(containerId, { volumeRaw: e.target.value })}
            placeholder={t('logistics.litersEach')}
            aria-label={t('logistics.volumeForNewItem', { owner: ownerLabel })}
            className={`${inputClass} !w-20`}
          />
          <button
            onClick={() => addItem(containerId, draft)}
            title={t('logistics.addItemTo', { owner: ownerLabel })}
            aria-label={t('logistics.addItemTo', { owner: ownerLabel })}
            className={secondaryBtnClass}
          >
            <Plus className="w-3 h-3" />
            {t('logistics.item')}
          </button>
        </div>
        <label
          className={`flex items-center gap-1.5 min-h-[36px] px-1 text-[10px] cursor-pointer ${
            'hover:bg-surface-hover'
          } rounded w-fit`}
        >
          <input
            type="checkbox"
            checked={draft.volumeIsEstimate}
            onChange={(e) => patchDraft(containerId, { volumeIsEstimate: e.target.checked })}
            className="accent-sky-500"
          />
          {t('logistics.volumeEstimate')}
        </label>
      </div>
    );
  };

  /** Load card for one container via calculateContainerLoad. */
  const renderLoadCard = (container: LogisticsContainer) => {
    const load = loadByContainer.get(container.id);
    if (!load) return null;
    return (
      <div className={`rounded-lg border p-2 flex flex-col gap-1 ${subCardClass}`}>
        <h4 className={`text-[11px] font-bold flex items-center gap-1.5 ${headingText}`}>
          <Truck className="w-3.5 h-3.5" />
          {t('logistics.load')}
          {load.volumeIsEstimate && (
            <span className={estimateChipClass} title={t('logistics.estimatedTitle')}>
              {t('logistics.estimatedChip')}
            </span>
          )}
        </h4>
        <dl className="text-[11px] flex flex-col gap-0.5">
          <div className="flex justify-between gap-2">
            <dt className={mutedText}>{t('logistics.totalWeight')}</dt>
            <dd className="font-mono">
              {load.totalWeightKg !== null ? (
                <>
                  {formatKg(load.totalWeightKg)}
                  {load.tareUnknown && (
                    <span className={`${mutedText}`}>{t('logistics.tareUnknownSuffix')}</span>
                  )}
                </>
              ) : (
                <span className={unknownText}>
                  {t(
                    load.unknownItemCount === 1
                      ? 'logistics.unknownItemsNoWeightOne'
                      : 'logistics.unknownItemsNoWeightMany',
                    { count: load.unknownItemCount },
                  )}
                </span>
              )}
            </dd>
          </div>
          {/* Only meaningful once something is nested inside — otherwise it
              repeats the line above. */}
          {load.nestedContainerCount > 0 && (
            <div className="flex justify-between gap-2">
              <dt className={mutedText}>
                {t(
                  load.nestedContainerCount === 1
                    ? 'logistics.inclNestedOne'
                    : 'logistics.inclNestedMany',
                  { count: load.nestedContainerCount },
                )}
              </dt>
              <dd className="font-mono">
                {load.rolledUpWeightKg !== null ? (
                  <>
                    {formatKg(load.rolledUpWeightKg)}
                    {load.rolledUpTareUnknown && <span className={mutedText}>{t('logistics.aTareUnknownSuffix')}</span>}
                  </>
                ) : (
                  <span className={unknownText}>
                    {t(
                      load.rolledUpUnknownItemCount === 1
                        ? 'logistics.unknownItemsInHereOne'
                        : 'logistics.unknownItemsInHereMany',
                      { count: load.rolledUpUnknownItemCount },
                    )}
                  </span>
                )}
              </dd>
            </div>
          )}
          <div className="flex justify-between gap-2">
            <dt className={mutedText}>{t('logistics.usedVolume')}</dt>
            <dd className="font-mono flex items-center gap-1">
              {load.usedVolumeLiters !== null ? (
                formatLiters(load.usedVolumeLiters)
              ) : (
                <span className={unknownText}>{t('logistics.unknown')}</span>
              )}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            {/* Judged on the rolled-up weight: a truck goes over its payload
                because of what is in the cases. */}
            <dt className={mutedText}>
              {t('logistics.payloadUtilization')}
              {load.nestedContainerCount > 0 ? t('logistics.inclNestedSuffix') : ''}
            </dt>
            <dd className="font-mono">
              {load.rolledUpPayloadUtilization !== null ? (
                formatPercent(load.rolledUpPayloadUtilization)
              ) : (
                <span className={unknownText}>
                  {container.maxPayloadKg !== undefined && load.rolledUpWeightKg === null
                    ? t('logistics.totalWeightUnknown')
                    : t('logistics.payloadLimitUnknown')}
                </span>
              )}
            </dd>
          </div>
          <div className="flex justify-between gap-2">
            <dt className={mutedText}>{t('logistics.volumeUtilization')}</dt>
            <dd className="font-mono flex items-center gap-1">
              {load.volumeUtilization !== null ? (
                formatPercent(load.volumeUtilization)
              ) : (
                <span className={unknownText}>
                  {container.usableVolumeLiters !== undefined && load.usedVolumeLiters === null
                    ? t('logistics.itemVolumesUnknown')
                    : t('logistics.usableVolumeUnknown')}
                </span>
              )}
            </dd>
          </div>
        </dl>
      </div>
    );
  };

  /**
   * One container card: inline-editable header/specs, contents, load card.
   * Child containers nest below (via listContainerContents), guarded against
   * reference cycles by `visited`.
   */
  const renderContainerCard = (container: LogisticsContainer, depth: number, visited: Set<string>) => {
    const { childContainers } = listContainerContents(container.id, items, containers);
    const ownItems = directItems(container.id);
    const ownerLabel = containerLabel(container);
    // Shown in the empty option so "blank" reads as what it actually means
    // here: this box travels with the one it is packed inside.
    const assignment = assignments.get(container.id);
    const inheritedDay = assignment?.dayInherited ? dayLabel(assignment.productionDayId) : undefined;
    const inheritedLocation = assignment?.locationInherited
      ? locationLabel(assignment.locationId)
      : undefined;
    return (
      <div key={container.id} className="flex flex-col gap-2" style={{ marginLeft: depth > 0 ? 12 : 0 }}>
        <div className={`rounded-lg border p-2 flex flex-col gap-2 ${cardClass}`}>
          {/* Header row */}
          <div className="flex items-center gap-1.5 flex-wrap">
            <Box className={`w-3.5 h-3.5 flex-shrink-0 ${mutedText}`} />
            <input
              value={container.name}
              onChange={(e) => updateContainer(container.id, { name: e.target.value })}
              placeholder={t('logistics.containerName')}
              aria-label={t('logistics.nameForContainer', { name: container.name || container.id })}
              className={`${inputClass} font-semibold flex-1 min-w-[120px]`}
            />
            <select
              value={container.kind}
              onChange={(e) =>
                updateContainer(container.id, { kind: e.target.value as LogisticsContainerKind })
              }
              aria-label={t('logistics.kindForContainer', { name: container.name })}
              className={`${inputClass} !w-auto`}
            >
              {CONTAINER_KINDS.map((k) => (
                <option key={k} value={k}>
                  {t(`logistics.kind.${k}` as I18nKey)}
                </option>
              ))}
            </select>
            <select
              value={container.parentContainerId ?? ''}
              onChange={(e) =>
                updateContainer(container.id, {
                  parentContainerId: e.target.value || undefined,
                })
              }
              aria-label={t('logistics.parentForContainer', { name: container.name })}
              className={`${inputClass} !w-auto max-w-[170px]`}
            >
              <option value="">{t('logistics.topLevel')}</option>
              {containers
                .filter((c) => c.id !== container.id)
                .map((c) => (
                  <option key={c.id} value={c.id}>
                    {t('logistics.inContainer', { container: containerLabel(c) })}
                  </option>
                ))}
            </select>
            <button
              onClick={() => removeContainer(container.id)}
              title={t('logistics.deleteContainerTitle')}
              aria-label={t('logistics.deleteContainerNamed', { name: container.name })}
              className={`${iconBtnClass} hover:!text-red-500`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Routing — which shoot day it travels on, where it is going, and
              where the container physically is right now. Day and destination
              are optional; blank inherits from the container it sits in. The
              journey mark is never inherited: it is made by someone looking
              at this case. */}
          <div className="grid grid-cols-3 gap-1.5">
            <label className="flex flex-col gap-0.5">
              <span className={`text-[10px] ${mutedText}`}>{t('logistics.shootDay')}</span>
              <select
                value={container.productionDayId ?? ''}
                onChange={(e) =>
                  updateContainer(container.id, { productionDayId: e.target.value || undefined })
                }
                aria-label={t('logistics.shootDayFor', { name: container.name })}
                className={inputClass}
              >
                <option value="">
                  {inheritedDay ? t('logistics.inherited', { value: inheritedDay }) : t('logistics.notRouted')}
                </option>
                {productionDays.map((day) => (
                  <option key={day.id} value={day.id}>
                    {dayLabel(day.id)}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-0.5">
              <span className={`text-[10px] ${mutedText}`}>{t('logistics.goingTo')}</span>
              <select
                value={container.locationId ?? ''}
                onChange={(e) =>
                  updateContainer(container.id, { locationId: e.target.value || undefined })
                }
                aria-label={t('logistics.destinationFor', { name: container.name })}
                className={inputClass}
              >
                <option value="">
                  {inheritedLocation ? t('logistics.inherited', { value: inheritedLocation }) : t('logistics.notSet')}
                </option>
                {locations.map((location) => (
                  <option key={location.id} value={location.id}>
                    {location.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-0.5">
              <span className={`text-[10px] ${mutedText}`}>{t('logistics.journey')}</span>
              <select
                value={container.journey ?? ''}
                onChange={(e) =>
                  updateContainer(container.id, {
                    journey: (e.target.value || undefined) as LogisticsJourneyStage | undefined,
                  })
                }
                aria-label={t('logistics.journeyFor', { name: container.name })}
                className={inputClass}
              >
                <option value="">{t('logistics.notMarked')}</option>
                {JOURNEY_STAGES.map((stage) => (
                  <option key={stage} value={stage}>
                    {t(`logistics.journey.${stage}` as I18nKey)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Specs grid — all optional; blank stays unknown (rule 13) */}
          <div className="grid grid-cols-3 gap-1.5">
            <label className="flex flex-col gap-0.5">
              <span className={`text-[10px] ${mutedText}`}>{t('logistics.tareWeightKg')}</span>
              <input
                type="number"
                min={0}
                step="0.5"
                value={container.tareWeightKg ?? ''}
                onChange={(e) =>
                  updateContainer(container.id, { tareWeightKg: parseOptionalNumber(e.target.value) })
                }
                placeholder={t('logistics.unknownPlaceholder')}
                aria-label={t('logistics.tareFor', { name: container.name })}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className={`text-[10px] ${mutedText}`}>{t('logistics.usableVolumeLiters')}</span>
              <input
                type="number"
                min={0}
                step="1"
                value={container.usableVolumeLiters ?? ''}
                onChange={(e) =>
                  updateContainer(container.id, {
                    usableVolumeLiters: parseOptionalNumber(e.target.value),
                  })
                }
                placeholder={t('logistics.unknownPlaceholder')}
                aria-label={t('logistics.usableVolumeFor', { name: container.name })}
                className={inputClass}
              />
            </label>
            <label className="flex flex-col gap-0.5">
              <span className={`text-[10px] ${mutedText}`}>{t('logistics.maxPayloadKg')}</span>
              <input
                type="number"
                min={0}
                step="1"
                value={container.maxPayloadKg ?? ''}
                onChange={(e) =>
                  updateContainer(container.id, {
                    maxPayloadKg: parseOptionalNumber(e.target.value),
                  })
                }
                placeholder={t('logistics.unknownPlaceholder')}
                aria-label={t('logistics.maxPayloadFor', { name: container.name })}
                className={inputClass}
              />
            </label>
          </div>

          {/* Contents */}
          <div className={`rounded-lg border p-2 flex flex-col gap-1.5 ${subCardClass}`}>
            <h4 className={`text-[11px] font-bold ${headingText}`}>
              {t('logistics.packedItems')}
              <span className={`${chipClass} ml-1.5`}>{ownItems.length}</span>
            </h4>
            {ownItems.length === 0 && (
              <p className={`text-[10px] ${mutedText}`}>
                {t('logistics.nothingPacked')}
              </p>
            )}
            {ownItems.length > 0 && (
              <ul className="flex flex-col gap-1.5">
                {ownItems.map((item) => renderItemRow(item, ownerLabel))}
              </ul>
            )}
            {renderAddItemForm(container.id, ownerLabel)}
          </div>

          {/* Load card */}
          {renderLoadCard(container)}
        </div>

        {/* Nested child containers (one branch per child, cycle-guarded) */}
        {childContainers.map((child) => {
          if (visited.has(child.id)) return null;
          return renderContainerCard(child, depth + 1, new Set([...visited, child.id]));
        })}
      </div>
    );
  };

  // Roots: no parent, or parent reference missing (orphans stay visible),
  // then narrowed to the chosen shoot day. Containers routed to no day at all
  // stay on every day's list — unrouted gear must not vanish.
  const rootContainers = scope.roots;
  const hiddenByDayFilter = containers.length - fleet.containerCount;

  return (
    <TechnicalWorkspace title={t('workspace.logistics')} icon={Truck} subtitle={t('logistics.subtitle')} actions={<>
        {/* Day scope: what the panel shows and what the print button prints. */}
        <label className="flex items-center gap-1.5">
          <span className={`text-[11px] ${mutedText}`}>{t('logistics.day')}</span>
          <select
            value={dayFilterId ?? ''}
            onChange={(e) => runCommand(setLogisticsDayFilterCommand, { productionDayId: e.target.value || undefined })}
            aria-label={t('logistics.dayFilterAria')}
            className={`${inputClass} !w-auto max-w-[180px]`}
          >
            <option value="">{t('logistics.wholeProduction')}</option>
            {productionDays.map((day) => (
              <option key={day.id} value={day.id}>
                {dayLabel(day.id)}
              </option>
            ))}
          </select>
        </label>
        {/* The load list is worked from paper at the truck. */}
        <PdfExportButton onClick={() => openExportModal('logistics')} title={t('logistics.downloadPdfTitle')} className="ml-auto" />
      </>}>
      <TechnicalSection title={t('logistics.fleet')} icon={Truck} open>
        {dayFilterId && <p className="text-ink-muted">{t('logistics.dayScopeNote', { day: dayLabel(dayFilterId) ?? '' })}</p>}
        <div className="fleet-totals">
        <span className={`text-[11px] ${mutedText}`}>
          {t('logistics.containers')} <span className={`font-mono ${headingText}`}>{fleet.containerCount}</span>
        </span>
        <span className={`text-[11px] ${mutedText}`}>
          {t('logistics.knownWeightInclContents')}{' '}
          <span className={`font-mono ${headingText}`}>{fleet.knownWeightKg === null ? t('logistics.unknownCapital') : formatKg(fleet.knownWeightKg)}</span>
          {fleet.topLevelWithUnknownWeight > 0 && (
            <span className={`${unknownText}`}>
              {' '}
              {t(
                fleet.topLevelWithUnknownWeight === 1
                  ? 'logistics.topLevelUnknownOne'
                  : 'logistics.topLevelUnknownMany',
                { count: fleet.topLevelWithUnknownWeight },
              )}
            </span>
          )}
        </span>
        <span className={`text-[11px] ${mutedText}`}>
          {t('logistics.itemsWithoutWeight')}{' '}
          <span className={`font-mono ${headingText}`}>{fleet.unknownWeightItemCount}</span>
        </span>
        </div>
      </TechnicalSection>

      {/* Pack equipment — the manifest is already derived; nobody types it twice */}
      <TechnicalSection title={t('logistics.packEquipment')} icon={Wand2} count={packSource.length}>
        <div className="pt-2 space-y-2">
        <p className={`text-[10px] ${mutedText}`}>
          {t('logistics.packEquipmentNote')}
        </p>
        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={packScope}
            onChange={(e) => setPackScope(e.target.value as PackScope)}
            aria-label={t('logistics.packScopeAria')}
            className={`${inputClass} !w-auto`}
          >
            <option value="scene">{t('logistics.thisScene', { name: activeSetup.name })}</option>
            <option value="production">{t('logistics.wholeProductionPeak')}</option>
          </select>
          <select
            value={packTargetId}
            onChange={(e) => setPackTargetId(e.target.value)}
            aria-label={t('logistics.packTargetAria')}
            className={`${inputClass} !w-auto max-w-[180px]`}
          >
            <option value="">{t('logistics.intoUnassigned')}</option>
            {containers.map((c) => (
              <option key={c.id} value={c.id}>
                {t('logistics.intoContainer', { container: containerLabel(c) })}
              </option>
            ))}
          </select>
          <button
            onClick={packEquipment}
            disabled={packSource.length === 0}
            title={t('logistics.packTitle')}
            aria-label={t('logistics.packAria')}
            className={primaryBtnClass}
          >
            <Wand2 className="w-3.5 h-3.5" />
            {t('logistics.pack')}
          </button>
        </div>
        {packReport && <p className={`text-[10px] ${mutedText}`}>{packReport}</p>}
        </div>
      </TechnicalSection>

      {/* Containers */}
      <TechnicalSection title={t('logistics.containers')} icon={Package} count={fleet.containerCount}>
        <div className="pt-2 space-y-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                addContainer(newKind, newName, newParentId || undefined);
                setNewName('');
                setNewParentId('');
              }
            }}
            placeholder={t('logistics.newContainerNamePlaceholder', { kind: t(`logistics.kind.${newKind}` as I18nKey) })}
            aria-label={t('logistics.newContainerName')}
            className={`${inputClass} flex-1 min-w-[140px]`}
          />
          <select
            value={newKind}
            onChange={(e) => setNewKind(e.target.value as LogisticsContainerKind)}
            aria-label={t('logistics.newContainerKind')}
            className={`${inputClass} !w-auto`}
          >
            {CONTAINER_KINDS.map((k) => (
              <option key={k} value={k}>
                {t(`logistics.kind.${k}` as I18nKey)}
              </option>
            ))}
          </select>
          <select
            value={newParentId}
            onChange={(e) => setNewParentId(e.target.value)}
            aria-label={t('logistics.parentForNew')}
            className={`${inputClass} !w-auto max-w-[180px]`}
          >
            <option value="">{t('logistics.topLevel')}</option>
            {containers.map((c) => (
              <option key={c.id} value={c.id}>
                {t('logistics.inContainer', { container: containerLabel(c) })}
              </option>
            ))}
          </select>
          <button
            onClick={() => {
              addContainer(newKind, newName, newParentId || undefined);
              setNewName('');
              setNewParentId('');
            }}
            title={t('logistics.addContainer')}
            aria-label={t('logistics.addContainer')}
            className={primaryBtnClass}
          >
            <Plus className="w-3.5 h-3.5" />
            {t('logistics.container')}
          </button>
        </div>
        {containers.length === 0 && (
          <EmptyState icon={<Package className="w-5 h-5" />} title={t('logistics.noContainersYet')}>
            {t('logistics.noContainersHint')}
          </EmptyState>
        )}
        {hiddenByDayFilter > 0 && (
          <p className={`text-[10px] ${mutedText}`}>
            {t(hiddenByDayFilter === 1 ? 'logistics.hiddenByDayOne' : 'logistics.hiddenByDayMany', {
              day: dayLabel(dayFilterId) ?? '',
              count: hiddenByDayFilter,
            })}
          </p>
        )}
        <div className="flex flex-col gap-2">
          {rootContainers.map((c) => renderContainerCard(c, 0, new Set([c.id])))}
        </div>
        </div>
      </TechnicalSection>

      {/* Unassigned pool — items not inside any known container */}
      <TechnicalSection title={t('logistics.unassignedItems')} icon={Box} count={unassignedItems.length}>
        <div className="pt-2 space-y-2">
        <p className={`text-[10px] ${mutedText}`}>
          {t('logistics.unassignedNote')}
        </p>
        {unassignedItems.length === 0 && (
          <p className={`text-[11px] ${mutedText}`}>{t('logistics.everythingPacked')}</p>
        )}
        {unassignedItems.length > 0 && (
          <ul className="flex flex-col gap-1.5">
            {unassignedItems.map((item) => renderItemRow(item, t('logistics.unassignedPool')))}
          </ul>
        )}
        {renderAddItemForm(UNASSIGNED_CONTAINER_ID, t('logistics.unassignedPool'))}
        </div>
      </TechnicalSection>

      {/* Safety note (plan §24) — rendered exactly once at the bottom */}
      <div
        className={`rounded-xl border px-3 py-2.5 text-[11px] leading-relaxed flex items-start gap-2 ${
          'bg-warn-soft border-amber-200 dark:border-amber-800 text-warn'
        }`}
      >
        <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" />
        <p>{t('opsTech.logistics.disclaimer')}</p>
      </div>
    </TechnicalWorkspace>
  );
};
