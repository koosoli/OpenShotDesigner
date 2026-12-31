import { CompactManifest } from './CompactManifest';
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { ViewSwitcher } from '../common/ViewSwitcher';
import { PanelTitle } from '../common/PanelHeader';
import { PanelMenu } from '../common/PanelMenu';
import { useDismiss } from '../common/useDismiss';
import { usePersistentUiState } from '../../utils/usePersistentUiState';
import { createPortal } from 'react-dom';
import {
  Anchor,
  BatteryCharging,
  Boxes,
  Cable,
  Camera,
  ChevronDown,
  ChevronRight,
  Copy,
  Crosshair,
  Edit2,
  FileSpreadsheet,
  FileText,
  Info,
  LayoutGrid,
  Layers,
  Mic,
  MoreHorizontal,
  Package,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Table,
  Trash2,
  X,
  Workflow,
  Zap,
  Clapperboard,
} from 'lucide-react';
import { EquipmentItemModal, type EquipmentItemForm } from './EquipmentItemModal';
import { BrandOptions, ModelOptions, usesFixtureDatabase } from './GearOptions';
import { PackageItemModal, type PackageItemForm } from './PackageItemModal';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import { useFixtureCatalog } from '../inspector/useFixtureCatalog';
import { waitForImages } from '../../utils/image';
import { EquipmentCategory, EquipmentItem, LightElement, MasterEquipmentItem } from '../../types';
import { cameraPackageLetter, linkedCameraEquipmentLetter } from '../../domain/equipment/cameraEquipmentLink';
import {
  CAMERA_PACKAGE_PRESETS,
  EQUIPMENT_CATEGORIES,
  EquipmentPreset,
  QUICK_EQUIPMENT_PRESETS,
  deriveAllScenesEquipment,
  deriveSceneEquipment,
  getBrandsForCategory,
  getCategoryMeta,
  getModelsForBrand,
} from '../../utils/equipmentList';
import { exportEquipmentToCsv } from '../../utils/exportEquipmentCsv';
import { buildPdfFilename, createEquipmentManifestPdf, equipmentManifestItemsFromEquipmentItems } from '../../utils/pdf';
import { bytesToBlob, downloadBlob } from '../../utils/download';
import { computePowerSummary } from '../../utils/powerPlanning';
import { autoPatchFixtures, collectFixturePatches, findConflicts, sortedPatchRows } from '../../utils/dmxPatch';
import { DmxPatchPrintView } from '../reports/DmxPatchPrintView';
import { DmxUniverseView } from './DmxUniverseView';
import { SignalFlowView } from './SignalFlowView';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import {
  fixtureModeLabel,
  fixtureProfileLinkUpdates,
  fixtureSpecsLine,
  gearProfileUpdates,
  mergeGearBrands,
  mergeGearModels,
} from '../../domain/fixtures';
import type { FixtureProfile, GearBrandOption, GearModelOption } from '../../domain/fixtures';
import { formatQuantity } from '../../domain/documentFormat';
import { useLanguage } from '../../i18n/LanguageContext';
import { catalogNameByEnglish } from '../../i18n/catalogDisplay';
import type { I18nKey } from '../../i18n/dictionary';
import { NumberField } from '../inspector/shared/NumberField';
/** Display labels for equipment categories; stored category values stay English. */
const CATEGORY_LABEL_KEYS: Record<EquipmentCategory, I18nKey> = {
  camera: 'equipment.category.camera',
  lighting: 'equipment.category.lighting',
  grip: 'equipment.category.grip',
  audio: 'equipment.category.audio',
  power_media: 'equipment.category.power_media',
  cables: 'equipment.category.cables',
  props: 'equipment.category.props',
  expendables: 'equipment.category.expendables',
  other: 'equipment.category.other',
};
const CATEGORY_SHORT_LABEL_KEYS: Record<EquipmentCategory, I18nKey> = {
  camera: 'equipment.categoryShort.camera',
  lighting: 'equipment.categoryShort.lighting',
  grip: 'equipment.categoryShort.grip',
  audio: 'equipment.categoryShort.audio',
  power_media: 'equipment.categoryShort.power_media',
  cables: 'equipment.categoryShort.cables',
  props: 'equipment.categoryShort.props',
  expendables: 'equipment.categoryShort.expendables',
  other: 'equipment.categoryShort.other',
};



export const EquipmentPanel: React.FC = () => {
  // Prefix for pairing each caption with its control (`htmlFor`/`id`). From
  // `useId` so two instances of this panel on screen cannot collide — the
  // captions used to be plain siblings with no `htmlFor`, which meant screen
  // readers announced every one of these inputs unlabelled.
  const fieldId = useId();
  const { activeSetup, project, addCustomEquipmentItem, updateEquipmentItem, deleteEquipmentItem, resetSceneEquipment, addPackageItem, updatePackageItem, deletePackageItem, updateElement, quickAddElement, selectElement, selectedElementIds, setHighlightedElement } = useFloorPlan();
  const { openExportModal, theme, activeCnEntry } = useWorkspaceUI();
  const { t, lang, edition } = useLanguage();
  /* 中国版各部门器材只显示本部门分类 (Jamie, 2026-12-31): entering via
     灯光组器材 shows lighting gear only — 摄影/录音/移动等其他部门分类
     are dropped from list, chips, presets and the add form. Data stays;
     the original edition (and any non-department entry) shows all. */
  const cnGearCategory: EquipmentCategory | null = edition === 'cn' && activeCnEntry
    ? ({ camera: 'camera', grip: 'grip', lighting: 'lighting', sound: 'audio' } as Record<string, EquipmentCategory>)[
        activeCnEntry.split(':')[2] === 'equipment' ? activeCnEntry.split(':')[0] : ''] ?? null
    : null;
  const visibleCategories = cnGearCategory
    ? EQUIPMENT_CATEGORIES.filter((cat) => cat.key === cnGearCategory)
    : EQUIPMENT_CATEGORIES;
  const { confirm } = useDialogs();
  // Re-render when the fixture catalog changes: the bundled snapshot arrives
  // asynchronously and an online refresh can replace it, and both change the
  // wattage and specs derived below — and the brand / model options offered
  // for lighting rows.
  const fixtureCatalog = useFixtureCatalog();
  const fixtureProfiles = fixtureCatalog.profiles;

  /** Brands offered for a department: curated names plus database makers. */
  const brandOptionsFor = (category: EquipmentCategory): GearBrandOption[] =>
    mergeGearBrands(getBrandsForCategory(category), usesFixtureDatabase(category) ? fixtureProfiles : []);

  /** Models offered for a brand, with database profiles attached where they exist. */
  const modelOptionsFor = (category: EquipmentCategory, brand: string | undefined): GearModelOption[] =>
    mergeGearModels(
      getModelsForBrand(category, brand || ''),
      usesFixtureDatabase(category) ? fixtureProfiles : [],
      brand,
    );

  const profileById = (id: string | undefined): FixtureProfile | undefined =>
    id ? fixtureProfiles.find((profile) => profile.id === id) : undefined;

  /**
   * Whether the specs field may be overwritten when a new database model is
   * chosen. Anything the user typed themselves is left alone; only an empty
   * field or a line this code generated for the previous profile is replaced.
   */
  /**
   * Push a fixture-database link onto the plan element a gear row stands for.
   *
   * The DMX patch bay addresses canvas fixtures — it reads `dmxChannelCount`
   * off the light element, not off the equipment row. So a footprint recorded
   * only on the row is a footprint the patch bay cannot see, which is exactly
   * what "nothing to patch" meant: the gear list knew the fixture was an
   * ARRI L7 with a 20-channel personality and the light on the plan did not.
   * Both halves describe one physical fixture, so both get the link.
   */
  const syncFixtureLinkToElement = (
    item: EquipmentItem,
    profile: FixtureProfile | undefined,
    modeId: string | undefined,
  ) => {
    const elementId = resolveItemElementId(item);
    if (!elementId) return;
    const element = activeSetup.elements.find((candidate) => candidate.id === elementId);
    if (!element || element.type !== 'light') return;
    updateElement(
      elementId,
      profile
        ? fixtureProfileLinkUpdates(profile, modeId)
        : { fixtureProfileId: undefined, fixtureModeId: undefined, dmxModeName: undefined, dmxChannelCount: undefined },
    );
  };

  /**
   * Put a gear-list fixture that is not on the plan onto it, carrying its
   * database link. An off-plan row cannot be patched at all — the patch bay
   * has no element to address — so this is the step that makes one patchable
   * rather than a silent no-op.
   */
  const placeFixtureOnPlan = (item: EquipmentItem, profile: FixtureProfile) => {
    const link = fixtureProfileLinkUpdates(profile, item.fixtureModeId);
    const elementId = quickAddElement({
      type: 'light',
      fixtureType: 'led_panel',
      name: item.name,
      ...link,
    });
    updateEquipmentItem(item.id, { elementId });
    selectElement(elementId);
  };

  const specsIsDerived = (specs: string | undefined, previousProfileId: string | undefined, previousModeId: string | undefined): boolean => {
    if (!specs || !specs.trim()) return true;
    const previous = profileById(previousProfileId);
    return previous ? specs.trim() === fixtureSpecsLine(previous, previousModeId) : false;
  };

  const isLight = theme === 'light';

  // Scope: 'current' scene or 'all' scenes master manifest
  const [scope, setScope] = useState<'current' | 'all'>('current');
  // View style: 'spreadsheet' (default) or 'cards'
  const [viewStyle, setViewStyle] = usePersistentUiState<'manifest' | 'spreadsheet' | 'cards'>('gear.layout', 'manifest');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<EquipmentCategory | 'all'>('all');
  useEffect(() => { setSelectedCategory(cnGearCategory ?? 'all'); }, [cnGearCategory]);
  const [isPresetDrawerOpen, setIsPresetDrawerOpen] = useState(false);
  const [isGearActionsOpen, setIsGearActionsOpen] = useState(false);
  const gearActionsRef = useRef<HTMLDivElement>(null);
  useDismiss(isGearActionsOpen, useCallback(() => setIsGearActionsOpen(false), []), gearActionsRef);
  const [editingItem, setEditingItem] = useState<EquipmentItem | null>(null);
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);

  // Expand / collapse state for packages (defaults to collapsed)
  const [expandedPackages, setExpandedPackages] = useState<Record<string, boolean>>({});

  // Package modal state for adding an accessory to a specific package
  const [activePackageTargetId, setActivePackageTargetId] = useState<string | null>(null);
  const [isAddPackageItemModalOpen, setIsAddPackageItemModalOpen] = useState(false);
  const [packageFormData, setPackageFormData] = useState<PackageItemForm>({
    category: 'power_media',
    name: 'V-Mount Batteries (4-Pack) & Charger',
    brand: 'Anton Bauer',
    model: 'Titon 150 V-Mount (156Wh)',
    quantity: 4,
    roleOrFunction: 'Camera Power',
    specs: '14.4V High-Draw · Quad Fast Charger',
  });

  // Form state for general add / edit modal
  const [formData, setFormData] = useState<EquipmentItemForm>({
    category: 'camera',
    name: '',
    brand: '',
    model: '',
    quantity: 1,
    roleOrFunction: '',
    specs: '',
    notes: '',
    targetPackageId: '',
  });

  const togglePackageExpand = (id: string) => {
    setExpandedPackages((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  // Derive current scene equipment vs all scenes equipment
  const currentSceneEquipment = useMemo(
    () => deriveSceneEquipment(activeSetup),
    [activeSetup]
  );

  const powerSummary = useMemo(() => computePowerSummary(activeSetup.elements || []), [activeSetup.elements]);

  // DMX patch summary for floor-plan light fixtures
  const fixtureElements = useMemo(
    () => (activeSetup.elements || []).filter((e): e is LightElement => e.type === 'light'),
    [activeSetup.elements]
  );
  const dmxPatches = useMemo(() => findConflicts(collectFixturePatches(fixtureElements)), [fixtureElements]);
  const dmxableCount = dmxPatches.filter((p) => p.dmxable).length;
  const dmxPatchedCount = dmxPatches.filter((p) => p.dmxable && p.universe && p.address).length;
  const dmxConflictCount = dmxPatches.filter((p) => p.dmxable && p.conflict).length;
  /** Nothing to collapse when the scene has neither a power draw nor a patchable fixture. */
  const hasTechnicalBand =
    powerSummary.poweredCablesCount > 0 || powerSummary.totalWatts > 0 || dmxableCount > 0;
  const [dmxPatchStart, setDmxPatchStart] = useState({ universe: 1, address: 1 });
  const [dmxPatchOpen, setDmxPatchOpen] = useState(false);
  const [isUniverseViewOpen, setIsUniverseViewOpen] = useState(false);
  const [isSignalFlowOpen, setIsSignalFlowOpen] = useState(false);
  /** When true, the printable DMX patch sheet is mounted and printing starts. */
  const [dmxPrintOpen, setDmxPrintOpen] = useState(false);
  /**
   * Chrome-reduction state (see the technical band below).
   *
   * The panel used to stack eight full-width bands above the first row of
   * data: title, context line, view switches, search, department chips, a
   * permanent hint, the power summary and the DMX summary. Roughly half the
   * panel height was controls. Two of those bands now live behind one
   * collapsible digest, and the hint can be dismissed for good — both
   * persisted, because a band that reopens on reload is worse than one that
   * never collapsed.
   */
  const [isTechnicalBandOpen, setTechnicalBandOpen] = usePersistentUiState('gear.technicalBand', false);
  const [isEditingHintDismissed, setEditingHintDismissed] = usePersistentUiState('gear.editingHint.dismissed', false);
  // Both gear modals are overlays rather than real <dialog>s, so they need their
  // own focus trap to stay reachable by keyboard and to hand focus back on close.
  const dmxSheetRows = useMemo(() => sortedPatchRows(dmxPatches), [dmxPatches]);
  const tableWrapRef = useRef<HTMLDivElement>(null);

  // --- Gear list <-> floor-plan selection sync -------------------------------
  /** Resolve the canvas element a gear row points at (lights, props, tracks,
   *  cables link directly; camera packages resolve via their letter). */
  const resolveItemElementId = (item: EquipmentItem): string | null => {
    const id = item.elementId;
    if (!id) return null;
    if (activeSetup.elements.some((el) => el.id === id)) return id;
    const letter = linkedCameraEquipmentLetter(id);
    if (letter !== undefined) {
      const cam = activeSetup.elements.find(
        (el) => el.type === 'camera' && cameraPackageLetter(el.cameraLabel) === letter
      );
      if (cam) return cam.id;
    }
    return null;
  };

  /** Selecting a gear row also selects its fixture on the floor plan — with
   *  the same amber flash a shot-list camera selection produces. */
  const locateGearOnPlan = (item: EquipmentItem) => {
    const elementId = resolveItemElementId(item);
    if (!elementId) return;
    selectElement(elementId);
    setHighlightedElement(elementId);
    window.setTimeout(() => setHighlightedElement(null), 1500);
  };

  /** Clicking a gear row selects its element on the floor plan (the reverse of
   *  canvas -> gear-list highlighting). Controls inside the row keep their own
   *  behavior; double-click still opens the full editor on top of it. */
  const handleGearRowClick = (
    event: React.MouseEvent,
    item: EquipmentItem | MasterEquipmentItem
  ) => {
    if (!resolveItemElementId(item)) return;
    const target = event.target as HTMLElement;
    if (target.closest('button, a, input, select, textarea, label')) return;
    locateGearOnPlan(item);
  };

  // Mount the hidden patch sheet, let the browser paint it, print, unmount.
  useEffect(() => {
    if (!dmxPrintOpen) return;
    const unmount = () => setDmxPrintOpen(false);
    window.addEventListener('afterprint', unmount);
    let cancelled = false;
    const printTimer = window.setTimeout(() => {
      void waitForImages(document.body).then(() => {
        if (!cancelled) window.print();
      });
    }, 50);
    const fallbackTimer = window.setTimeout(unmount, 15000);
    return () => {
      cancelled = true;
      window.removeEventListener('afterprint', unmount);
      window.clearTimeout(printTimer);
      window.clearTimeout(fallbackTimer);
    };
  }, [dmxPrintOpen]);

  const handleAutoPatch = () => {
    const assigned = autoPatchFixtures(
      collectFixturePatches(fixtureElements),
      dmxPatchStart.universe,
      dmxPatchStart.address
    );
    fixtureElements.forEach((light, i) => {
      updateElement(light.id, {
        dmxUniverse: assigned[i].universe,
        dmxAddress: assigned[i].address,
      });
    });
  };

  const handleClearDmx = () => {
    fixtureElements.forEach((light) => {
      updateElement(light.id, { dmxUniverse: undefined, dmxAddress: undefined });
    });
  };

  const allScenesEquipment = useMemo(
    () => deriveAllScenesEquipment(project.setups || [activeSetup]),
    [project.setups, activeSetup]
  );

  // Available camera packages in current scene for target dropdown
  const availableCameraPackages = useMemo(() => {
    return currentSceneEquipment.filter(
      (item) => item.isPackage || item.name.includes('Package') || item.category === 'camera'
    );
  }, [currentSceneEquipment]);

  // Active dataset based on scope
  const activeItems: (EquipmentItem | MasterEquipmentItem)[] =
    (scope === 'current' ? currentSceneEquipment : allScenesEquipment)
      .filter((item) => !cnGearCategory || item.category === cnGearCategory);

  // Filtered by category & search query
  const filteredItems = useMemo(() => {
    return activeItems.filter((item) => {
      if (selectedCategory !== 'all' && item.category !== selectedCategory) {
        return false;
      }
      if (!searchQuery.trim()) return true;

      const q = searchQuery.toLowerCase();
      const matchName = item.name.toLowerCase().includes(q);
      const matchBrand = (item.brand || '').toLowerCase().includes(q);
      const matchModel = (item.model || '').toLowerCase().includes(q);
      const matchRole = (item.roleOrFunction || '').toLowerCase().includes(q);
      const matchSpecs = (item.specs || '').toLowerCase().includes(q);
      const matchCategory = item.category.toLowerCase().includes(q);

      // Search nested package items as well
      const matchPackage = (item.packageItems || []).some(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.brand || '').toLowerCase().includes(q) ||
          (p.model || '').toLowerCase().includes(q) ||
          (p.specs || '').toLowerCase().includes(q)
      );

      let matchScenes = false;
      if ('usedInSetups' in item) {
        matchScenes = item.usedInSetups.some(
          (s) =>
            s.name.toLowerCase().includes(q) ||
            (s.sceneNumber && s.sceneNumber.toLowerCase().includes(q))
        );
      }

      return matchName || matchBrand || matchModel || matchRole || matchSpecs || matchCategory || matchPackage || matchScenes;
    });
  }, [activeItems, selectedCategory, searchQuery]);

  // Group filtered items by rubric category
  const groupedItems = useMemo(() => {
    const map = new Map<EquipmentCategory, (EquipmentItem | MasterEquipmentItem)[]>();
    EQUIPMENT_CATEGORIES.forEach((cat) => map.set(cat.key, []));

    filteredItems.forEach((item) => {
      const list = map.get(item.category) || [];
      list.push(item);
      map.set(item.category, list);
    });

    return map;
  }, [filteredItems]);

  // Summary counts (including sub-package items)
  const totalItemCount = useMemo(() => {
    return activeItems.reduce((sum, item) => {
      let subSum = 0;
      if (item.packageItems) {
        subSum = item.packageItems.reduce((s, p) => s + p.quantity, 0);
      }
      return sum + item.quantity + subSum;
    }, 0);
  }, [activeItems]);

  /** Canvas selection highlights (and scrolls to) the matching gear rows. */
  const highlightedItemIds = useMemo(() => {
    if (selectedElementIds.length === 0 || scope !== 'current') return new Set<string>();
    const ids = new Set<string>();
    for (const item of filteredItems) {
      const elementId = resolveItemElementId(item);
      if (elementId && selectedElementIds.includes(elementId)) ids.add(item.id);
    }
    return ids;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredItems, selectedElementIds, activeSetup.elements]);

  useEffect(() => {
    const first = [...highlightedItemIds][0];
    if (!first) return;
    tableWrapRef.current
      ?.querySelector(`[data-elem-id="${CSS.escape(first)}"]`)
      ?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [highlightedItemIds]);

  const totalUniqueCount = useMemo(() => {
    return activeItems.reduce((count, item) => {
      return count + 1 + (item.packageItems ? item.packageItems.length : 0);
    }, 0);
  }, [activeItems]);

  const getCategoryIcon = (category: EquipmentCategory, className = 'w-4 h-4') => {
    switch (category) {
      case 'camera':
        return <Camera className={className} />;
      case 'lighting':
        return <Sun className={className} />;
      case 'grip':
        return <Anchor className={className} />;
      case 'audio':
        return <Mic className={className} />;
      case 'power_media':
        return <BatteryCharging className={className} />;
      case 'cables':
        return <Cable className={className} />;
      case 'props':
        return <Package className={className} />;
      case 'expendables':
        return <Sparkles className={className} />;
      default:
        return <Boxes className={className} />;
    }
  };

  const openAddModal = (presetCategory?: EquipmentCategory) => {
    const cat = cnGearCategory || presetCategory || (selectedCategory !== 'all' ? selectedCategory : 'lighting');
    const defaultBrand = getBrandsForCategory(cat)[0] || '';
    const defaultOption = modelOptionsFor(cat, defaultBrand)[0];
    const linked = defaultOption && defaultOption.profile ? gearProfileUpdates(defaultOption.profile) : undefined;

    setEditingItem(null);
    setFormData({
      category: cat,
      name: (defaultOption && defaultOption.model) || '',
      brand: defaultBrand,
      model: (defaultOption && defaultOption.model) || '',
      quantity: 1,
      roleOrFunction: '',
      specs: linked?.specs ?? '',
      notes: '',
      targetPackageId: '',
      fixtureProfileId: linked?.fixtureProfileId,
      fixtureModeId: linked?.fixtureModeId,
    });
    setIsAddModalOpen(true);
  };

  const openEditModal = (item: EquipmentItem) => {
    setEditingItem(item);
    setFormData({
      category: item.category,
      name: item.name,
      brand: item.brand || '',
      model: item.model || '',
      quantity: item.quantity,
      roleOrFunction: item.roleOrFunction || '',
      specs: item.specs || '',
      notes: item.notes || '',
      targetPackageId: '',
      fixtureProfileId: item.fixtureProfileId,
      fixtureModeId: item.fixtureModeId,
    });
    setIsAddModalOpen(true);
  };

  const openAddPackageItemModal = (packageId: string) => {
    setActivePackageTargetId(packageId);
    const defaultPreset = CAMERA_PACKAGE_PRESETS[0];
    setPackageFormData({
      category: defaultPreset.category,
      name: defaultPreset.name,
      brand: defaultPreset.brand,
      model: defaultPreset.model,
      quantity: defaultPreset.quantity,
      roleOrFunction: defaultPreset.roleOrFunction,
      specs: defaultPreset.specs,
    });
    setIsAddPackageItemModalOpen(true);
  };

  const handleSaveModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) return;

    if (formData.targetPackageId) {
      // User selected to attach this item into a specific camera package
      addPackageItem(formData.targetPackageId, {
        category: formData.category,
        name: formData.name.trim(),
        brand: formData.brand.trim() || undefined,
        model: formData.model.trim() || undefined,
        quantity: Math.max(1, Number(formData.quantity) || 1),
        roleOrFunction: formData.roleOrFunction.trim() || undefined,
        specs: formData.specs.trim() || undefined,
      });
      setExpandedPackages((prev) => ({ ...prev, [formData.targetPackageId!]: true }));
    } else if (editingItem) {
      updateEquipmentItem(editingItem.id, {
        category: formData.category,
        name: formData.name.trim(),
        brand: formData.brand.trim() || undefined,
        model: formData.model.trim() || undefined,
        quantity: Math.max(1, Number(formData.quantity) || 1),
        roleOrFunction: formData.roleOrFunction.trim() || undefined,
        specs: formData.specs.trim() || undefined,
        notes: formData.notes.trim() || undefined,
        fixtureProfileId: formData.fixtureProfileId,
        fixtureModeId: formData.fixtureModeId,
      });
      // Keep the fixture on the plan in step with the row, so the DMX patch
      // bay sees the footprint chosen here.
      syncFixtureLinkToElement(editingItem, profileById(formData.fixtureProfileId), formData.fixtureModeId);
    } else {
      addCustomEquipmentItem({
        category: formData.category,
        name: formData.name.trim(),
        brand: formData.brand.trim() || undefined,
        model: formData.model.trim() || undefined,
        quantity: Math.max(1, Number(formData.quantity) || 1),
        roleOrFunction: formData.roleOrFunction.trim() || undefined,
        specs: formData.specs.trim() || undefined,
        notes: formData.notes.trim() || undefined,
        fixtureProfileId: formData.fixtureProfileId,
        fixtureModeId: formData.fixtureModeId,
      });
    }

    setIsAddModalOpen(false);
    setEditingItem(null);
  };

  const handleSavePackageItemModal = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePackageTargetId || !packageFormData.name.trim()) return;

    addPackageItem(activePackageTargetId, {
      category: packageFormData.category,
      name: packageFormData.name.trim(),
      brand: packageFormData.brand.trim() || undefined,
      model: packageFormData.model.trim() || undefined,
      quantity: Math.max(1, Number(packageFormData.quantity) || 1),
      roleOrFunction: packageFormData.roleOrFunction.trim() || undefined,
      specs: packageFormData.specs.trim() || undefined,
    });

    setExpandedPackages((prev) => ({ ...prev, [activePackageTargetId]: true }));
    setIsAddPackageItemModalOpen(false);
    setActivePackageTargetId(null);
  };

  const handleAddPreset = (preset: EquipmentPreset) => {
    addCustomEquipmentItem({
      category: preset.category,
      name: preset.name,
      brand: preset.brand,
      model: preset.model,
      quantity: preset.quantity,
      roleOrFunction: preset.roleOrFunction,
      specs: preset.specs,
    });
  };

  const handleAddPackagePreset = (packageId: string, preset: (typeof CAMERA_PACKAGE_PRESETS)[0]) => {
    addPackageItem(packageId, {
      category: preset.category,
      name: preset.name,
      brand: preset.brand,
      model: preset.model,
      quantity: preset.quantity,
      roleOrFunction: preset.roleOrFunction,
      specs: preset.specs,
    });
    setExpandedPackages((prev) => ({ ...prev, [packageId]: true }));
  };

  const handleExportCsv = () => {
    exportEquipmentToCsv(
      activeSetup,
      project.title,
      scope,
      project.setups || [activeSetup]
    );
  };

  const handleDownloadPdf = async () => {
    const bytes = await createEquipmentManifestPdf({
      productionTitle: project.title,
      scopeLabel: scope === 'all' ? 'Master package' : `Scene ${activeSetup.sceneNumber || ''} — ${activeSetup.name || ''}`.trim(),
      items: equipmentManifestItemsFromEquipmentItems(activeItems),
    });
    downloadBlob(
      bytesToBlob(bytes, 'application/pdf'),
      buildPdfFilename({ production: project.title, document: 'equipment-manifest' }),
    );
  };

  const cardBg = isLight ? 'bg-white border-slate-300 text-slate-950 shadow-xs' : 'bg-slate-900 border-slate-800 text-slate-100';
  const rowBg = isLight ? 'bg-white hover:bg-slate-50/90 border-b border-slate-200 text-slate-950' : 'bg-slate-950/60 border-b border-slate-800/80 hover:bg-slate-800/50 text-slate-100';
  const inputClass = isLight
    ? 'w-full bg-slate-50 hover:bg-white focus:bg-white text-slate-950 font-bold placeholder:text-slate-400 border border-slate-300/80 hover:border-sky-500 focus:border-sky-600 rounded px-1.5 py-1 text-xs focus:outline-hidden transition-all shadow-2xs'
    : 'w-full bg-transparent focus:bg-slate-800 rounded px-1.5 py-1 border border-transparent hover:border-slate-700 focus:border-sky-500 focus:outline-hidden transition-all text-slate-100 font-bold placeholder:text-slate-500 text-xs';

  return (
    <div className={`h-full flex flex-col min-h-0 bg-surface-muted text-ink`}>
      {/* 1. Header Toolbar */}
      <div className={`p-2.5 border-b flex flex-col gap-2 ${isLight ? 'border-slate-300 bg-white text-slate-950 shadow-2xs' : 'border-slate-800 bg-slate-950/40 text-slate-100'}`}>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <PanelTitle
            icon={<Boxes />}
            title={t('equipment.manifestTitle')}
            subtitle={scope === 'current'
              ? t('equipment.subtitleScene', { units: totalItemCount, items: totalUniqueCount, scene: activeSetup.sceneNumber || '1', name: activeSetup.name })
              : t('equipment.subtitleWhole', { units: totalItemCount, items: totalUniqueCount, scenes: project.setups?.length || 1 })}
          />

          <div className="flex items-center gap-1.5 flex-wrap justify-end">
            <ViewSwitcher
              label={t('equipment.layoutLabel')}
              value={viewStyle}
              onChange={setViewStyle}
              className="flex-none"
              widthPerLabel={60}
              items={[
                { id: 'manifest', icon: FileText, label: t('equipment.viewList') },
                { id: 'spreadsheet', icon: Table, label: t('equipment.viewDetails') },
                { id: 'cards', icon: LayoutGrid, label: t('equipment.viewCards') },
              ]}
            />
            <ViewSwitcher
              label={t('equipment.scopeLabel')}
              value={scope}
              onChange={setScope}
              className="flex-none"
              widthPerLabel={60}
              items={[
                { id: 'current', icon: Clapperboard, label: t('equipment.sceneNamed', { scene: activeSetup.sceneNumber || '1' }) },
                { id: 'all', icon: Layers, label: t('equipment.allScenes'), count: project.setups?.length || 1 },
              ]}
            />
            {scope === 'current' && (
              <button
                onClick={() => setIsUniverseViewOpen((v) => !v)}
                title={t('equipment.dmxMapTitle')}
                aria-pressed={isUniverseViewOpen}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                  isUniverseViewOpen ? 'bg-accent-soft text-accent-ink' : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
                }`}
              >
                <Zap className="w-3.5 h-3.5" />
                <span>{t('equipment.dmxMap')}</span>
              </button>
            )}
            {scope === 'current' && (
              <button
                onClick={() => setIsSignalFlowOpen((v) => !v)}
                title={t('equipment.signalFlowTitle')}
                aria-pressed={isSignalFlowOpen}
                className={`h-8 px-2.5 rounded-lg text-[11px] font-semibold whitespace-nowrap flex items-center gap-1.5 transition-colors ${
                  isSignalFlowOpen ? 'bg-accent-soft text-accent-ink' : 'text-ink-muted hover:text-ink hover:bg-surface-hover'
                }`}
              >
                <Workflow className="w-3.5 h-3.5" />
                <span>{t('equipment.signalFlow')}</span>
              </button>
            )}
          </div>
        </div>

        {/* Action Controls & Fast Add */}
        <div className="flex items-center gap-1.5 flex-wrap">
          {/* Search */}
          <div className="relative flex-1 min-w-[150px]">
            <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 opacity-70 pointer-events-none text-slate-700 dark:text-slate-300" />
            <input
              type="text"
              placeholder={t('equipment.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-8 pr-7 py-1 text-xs rounded-lg border font-semibold focus:outline-hidden focus:ring-2 focus:ring-sky-500 ${
                'bg-surface-sunken border-line-strong text-ink placeholder:text-slate-500'
              }`}
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                title={t('equipment.clearSearch')}
                aria-label={t('equipment.clearSearch')}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {/* Quick Presets Toggle */}
          <button
            onClick={() => setIsPresetDrawerOpen((prev) => !prev)}
            title={t('equipment.fastAddTitle')}
            aria-pressed={isPresetDrawerOpen}
            className={`h-8 w-8 rounded-lg border flex items-center justify-center transition-colors ${
              isPresetDrawerOpen
                ? 'bg-amber-500 text-slate-950 border-amber-400 shadow-xs'
                : isLight
                  ? 'border-slate-300 bg-slate-100 hover:bg-slate-200 text-slate-900'
                  : 'border-slate-700 hover:bg-slate-800 text-slate-300'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
          </button>

          {/* Add Custom Gear Button */}
          {scope === 'current' && (
            <button
              onClick={() => openAddModal()}
              title={t('equipment.addCustomTitle')}
              className="px-3 py-1 rounded-lg bg-accent hover:bg-accent-hover text-white text-[11px] font-black flex items-center gap-1 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{t('equipment.addGear')}</span>
            </button>
          )}

          <div className="relative" ref={gearActionsRef}>
            <button type="button" onClick={() => setIsGearActionsOpen((open) => !open)} aria-expanded={isGearActionsOpen} title={t('equipment.moreActions')} aria-label={t('equipment.moreActions')} className={`h-8 w-8 rounded-lg border flex items-center justify-center border-line-strong bg-surface-muted hover:bg-surface-hover`}>
              <MoreHorizontal className="w-4 h-4" />
            </button>
            {isGearActionsOpen && (
              <PanelMenu className="absolute right-0 top-9 z-30 w-48 rounded-lg border p-1 shadow-xl border-line-strong bg-surface">
                <button onClick={() => { handleExportCsv(); setIsGearActionsOpen(false); }} className={`w-full h-8 px-2 rounded-md text-left text-[11px] font-semibold flex items-center gap-2 hover:bg-surface-hover`}><FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />{t('equipment.csvExport')}</button>
                <button onClick={() => { void handleDownloadPdf(); setIsGearActionsOpen(false); }} className={`w-full h-8 px-2 rounded-md text-left text-[11px] font-semibold flex items-center gap-2 hover:bg-surface-hover`}><FileText className="w-3.5 h-3.5 text-sky-600" />{t('equipment.pdfExport')}</button>
                <button onClick={() => { openExportModal('equipment'); setIsGearActionsOpen(false); }} className={`w-full h-8 px-2 rounded-md text-left text-[11px] font-semibold flex items-center gap-2 hover:bg-surface-hover`}><Printer className="w-3.5 h-3.5 text-sky-600" />{t('equipment.printPreview')}</button>
                {scope === 'current' && (activeSetup.customEquipment || []).length > 0 && <button onClick={() => { void confirm({ title: t('equipment.resetSceneTitle'), message: t('equipment.resetSceneMessage'), confirmLabel: t('equipment.reset'), danger: true }).then((confirmed) => { if (confirmed) resetSceneEquipment(); }); setIsGearActionsOpen(false); }} className={`w-full h-8 px-2 rounded-md text-left text-[11px] font-semibold flex items-center gap-2 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30`}><RotateCcw className="w-3.5 h-3.5" />{t('equipment.resetOverrides')}</button>}
              </PanelMenu>
            )}
          </div>
        </div>

        {/* 2. Fast Add Presets Drawer */}
        {isPresetDrawerOpen && (
          <div
            className={`p-3 rounded-xl border flex flex-col gap-2 animate-in fade-in slide-in-from-top-1 shadow-sm ${
              'bg-warn-soft border-amber-300 dark:border-amber-900/60 text-amber-950 dark:text-amber-100'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5">
                <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
                <span className="text-xs font-black uppercase tracking-wider text-amber-950 dark:text-amber-200">
                  {t('equipment.fastAddPresets')}
                </span>
              </div>
              <span className="text-[11px] font-semibold opacity-80">{t('equipment.fastAddHint', { scene: activeSetup.sceneNumber || '1' })}</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-52 overflow-y-auto custom-scrollbar pr-0.5">
              {QUICK_EQUIPMENT_PRESETS.filter((preset) => !cnGearCategory || preset.category === cnGearCategory).map((preset, idx) => {
                return (
                  <button
                    key={idx}
                    onClick={() => handleAddPreset(preset)}
                    className={`p-2 rounded-lg border text-left flex flex-col gap-0.5 transition-all group ${
                      isLight
                        ? 'bg-white border-amber-300 hover:border-amber-600 hover:bg-amber-100/50 hover:shadow-xs text-slate-950'
                        : 'bg-slate-900 border-amber-800/50 hover:border-amber-500 hover:bg-slate-850 text-slate-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-black truncate group-hover:text-amber-700 dark:group-hover:text-amber-400 text-slate-950 dark:text-slate-100">
                        {catalogNameByEnglish(t, lang, preset.name)}
                      </span>
                      <span className="font-mono text-[10px] font-black text-amber-800 dark:text-amber-400 flex-shrink-0">
                        ×{preset.quantity}
                      </span>
                    </div>
                    <div className="flex items-center gap-1 text-[10px] font-semibold text-slate-700 dark:text-slate-400">
                      <span>{t(CATEGORY_SHORT_LABEL_KEYS[preset.category])}</span>
                      {preset.brand && <span>· {preset.brand}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {viewStyle === 'manifest' ? (
          <label className="flex items-center gap-2 text-xs font-medium">
            {t('equipment.department')}
            <select value={selectedCategory}
              onChange={(event) => setSelectedCategory(event.target.value as EquipmentCategory | 'all')}
              className="rounded border border-line-strong bg-field px-2 py-1.5">
              {!cnGearCategory && <option value="all">{t('continuity.allDepartments')}</option>}
              {visibleCategories.map((category) => <option key={category.key} value={category.key}>{t(CATEGORY_LABEL_KEYS[category.key])}</option>)}
            </select>
          </label>
        ) : <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-1 pt-0.5">
          {!cnGearCategory && <button
            onClick={() => setSelectedCategory('all')}
            aria-pressed={selectedCategory === 'all'}
            className={`px-2.5 py-1 rounded-full text-[11px] font-black whitespace-nowrap transition-colors flex items-center gap-1 ${
              selectedCategory === 'all'
                ? isLight
                  ? 'bg-slate-950 text-white shadow-xs'
                  : 'bg-white text-slate-950 shadow-xs'
                : isLight
                  ? 'bg-slate-200 text-slate-900 hover:bg-slate-300'
                  : 'bg-slate-800 text-slate-200 hover:bg-slate-700'
            }`}
          >
            <span>{t('equipment.allDepartmentsCap')}</span>
            <span className="font-mono text-[10px] opacity-80">({totalItemCount})</span>
          </button>}

          {visibleCategories.map((cat) => {
            const count = (groupedItems.get(cat.key) || []).reduce((sum, item) => {
              const subSum = (item.packageItems || []).filter((p) => p.category === cat.key).reduce((s, p) => s + p.quantity, 0);
              return sum + (item.category === cat.key ? item.quantity : 0) + subSum;
            }, 0);

            return (
              <button
                key={cat.key}
                onClick={() => setSelectedCategory(cat.key)}
                aria-pressed={selectedCategory === cat.key}
                className={`px-3 py-1.5 rounded-full text-xs font-black whitespace-nowrap transition-all flex items-center gap-1.5 border shadow-2xs ${
                  selectedCategory === cat.key
                    ? `${cat.badgeBg} ${cat.badgeText} ${cat.borderColor} ring-2 ring-sky-500 shadow-sm`
                    : isLight
                      ? 'bg-white text-slate-950 border-slate-300 hover:border-slate-400 hover:bg-slate-100'
                      : 'bg-slate-800 text-slate-200 border-slate-700 hover:bg-slate-700'
                }`}
                style={
                  selectedCategory === cat.key && isLight
                    ? { backgroundColor: cat.accentColor, color: '#ffffff', borderColor: cat.accentColor }
                    : undefined
                }
              >
                <span
                  className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                  style={{ backgroundColor: cat.accentColor }}
                />
                {getCategoryIcon(cat.key, 'w-3.5 h-3.5')}
                <span>{t(CATEGORY_SHORT_LABEL_KEYS[cat.key])}</span>
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full font-black ${
                    selectedCategory === cat.key
                      ? 'bg-black/20 text-white'
                      : isLight
                        ? 'bg-slate-200 text-slate-950'
                        : 'bg-slate-700 text-slate-200'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>}

        {/* 4. Interactive editing hint — teaches one thing, once.
             Dismissible and persisted: it was a permanent full-width band
             explaining a click target the user learns on their first attempt. */}
        {!isEditingHintDismissed && (
        <div
          className={`px-3 py-1.5 rounded-lg border flex items-center justify-between gap-2 text-xs font-semibold ${
            scope === 'current'
              ? isLight
                ? 'bg-sky-50 border-sky-300 text-sky-950'
                : 'bg-sky-950/40 border-sky-800 text-sky-100'
              : isLight
                ? 'bg-violet-50 border-violet-300 text-violet-950'
                : 'bg-violet-950/40 border-violet-800 text-violet-100'
          }`}
        >
          <div className="flex items-center gap-1.5">
            <Info className="w-4 h-4 flex-shrink-0 text-sky-600 dark:text-sky-400" />
            <span>
              {scope === 'all' ? t('equipment.hintPeak')
                : viewStyle === 'manifest' ? t('equipment.hintManifest')
                : t('equipment.hintKit')}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {scope === 'current' && viewStyle !== 'manifest' && (
              <span className="text-[10px] font-bold opacity-80 hidden sm:inline text-slate-700 dark:text-slate-300">
                {t('equipment.doubleClickHint')}
              </span>
            )}
            <button
              type="button"
              onClick={() => setEditingHintDismissed(true)}
              title={t('equipment.dismissHint')}
              aria-label={t('equipment.dismissHint')}
              className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10 transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
        )}

        {/*
          4b/4c. Technical load & patch, behind one digest line.

          Power and DMX were two always-open full-width strips carrying eleven
          numbers between them. They matter enormously to a gaffer patching a
          rig and not at all to someone adding a lens to the camera kit, and
          the panel showed both to everyone all the time. The collapsed row
          keeps the headline figures — a real overload or a patch conflict is
          still visible without expanding — and the detail is one click away.
        */}
        {scope === 'current' && hasTechnicalBand && (
          <div className={`rounded-lg border overflow-hidden border-line-strong bg-white dark:bg-slate-950/40`}>
            <button
              type="button"
              onClick={() => setTechnicalBandOpen((open) => !open)}
              aria-expanded={isTechnicalBandOpen}
              className={`w-full px-3 py-1.5 flex items-center gap-x-3 gap-y-1 flex-wrap text-left text-[11px] font-bold transition-colors hover:bg-surface-sunken`}
            >
              <span className="flex items-center gap-1.5 uppercase tracking-wider">
                <Zap className="w-3.5 h-3.5 text-warn" />
                {t('equipment.loadAndPatch')}
              </span>
              {powerSummary.totalWatts > 0 && (
                <span className="font-mono text-rose-600 dark:text-rose-400">
                  {formatQuantity(powerSummary.totalWatts)} W
                </span>
              )}
              {powerSummary.poweredCablesCount > 0 && (
                <span className="font-mono opacity-70">{t(powerSummary.poweredCablesCount === 1 ? 'equipment.runsOne' : 'equipment.runsMany', { count: powerSummary.poweredCablesCount })}</span>
              )}
              {dmxableCount > 0 && (
                <span className={`font-mono ${dmxConflictCount > 0 ? 'text-rose-600 dark:text-rose-400' : 'opacity-70'}`}>
                  DMX {dmxPatchedCount}/{dmxableCount}
                  {dmxConflictCount > 0 ? ` · ${t(dmxConflictCount === 1 ? 'equipment.conflictsOne' : 'equipment.conflictsMany', { count: dmxConflictCount })}` : ''}
                </span>
              )}
              <span className="ml-auto opacity-60">{isTechnicalBandOpen ? '▾' : '▸'}</span>
            </button>
            {isTechnicalBandOpen && (
              <div className="p-2 pt-0 space-y-2">

        {scope === 'current' && (powerSummary.poweredCablesCount > 0 || powerSummary.totalWatts > 0) && (
          <div
            className={`px-3 py-2.5 rounded-lg border flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs ${
              'bg-rose-50/70 dark:bg-rose-950/30 border-rose-200 dark:border-rose-800/50 text-rose-950 dark:text-rose-100'
            }`}
          >
            <div className="flex items-center gap-1.5 font-black uppercase tracking-wider text-[11px]">
              <Zap className="w-4 h-4 text-rose-500 dark:text-rose-400" />
              {t('equipment.powerLoad')}
            </div>
            <span className="font-mono font-bold">
              {t('equipment.wattsTotal', { watts: formatQuantity(powerSummary.totalWatts) })}
            </span>
            <span className="opacity-80">
              {t('equipment.powerBreakdown', { lights: formatQuantity(powerSummary.lightingWatts), cameras: formatQuantity(powerSummary.cameraWatts), set: formatQuantity(powerSummary.propWatts) })}
            </span>
            <span className="flex items-center gap-1.5 ml-auto">
              <Cable className="w-3.5 h-3.5 text-rose-500 dark:text-rose-400" />
              <span className="font-mono font-bold">{t(powerSummary.poweredCablesCount === 1 ? 'equipment.powerRunsOne' : 'equipment.powerRunsMany', { count: powerSummary.poweredCablesCount })}</span>
              <span className="opacity-80">{t('equipment.circuitsSupply', { circuits: powerSummary.estimatedCircuits20A, kw: powerSummary.recommendedSupplyKw })}</span>
            </span>
          </div>
        )}

        {/* 4c. DMX Patch summary (floor plan light fixtures) */}
        {scope === 'current' && dmxableCount > 0 && (
          <div
            className={`rounded-lg border text-xs overflow-hidden ${
              'bg-amber-50/60 dark:bg-amber-950/25 border-amber-200 dark:border-amber-800/50 text-amber-950 dark:text-amber-100'
            }`}
          >
            <div className={`flex items-center border-b border-amber-200 dark:border-amber-800/50`}>
              <button
                onClick={() => setDmxPatchOpen((v) => !v)}
                className="flex-1 min-w-0 px-3 py-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-left"
                aria-expanded={dmxPatchOpen}
              >
              <div className="flex items-center gap-1.5 font-black uppercase tracking-wider text-[11px]">
                <Zap className="w-4 h-4 text-warn dark:text-amber-400" />
                {t('equipment.dmxPatch')}
              </div>
              <span className="font-mono font-bold">
                {t('equipment.patchedCount', { patched: dmxPatchedCount, total: dmxableCount })}
              </span>
              {dmxConflictCount > 0 ? (
                <span className="font-mono font-bold text-rose-600 dark:text-rose-400">{t(dmxConflictCount === 1 ? 'equipment.conflictsOne' : 'equipment.conflictsMany', { count: dmxConflictCount })}</span>
              ) : (
                dmxPatchedCount > 0 && <span className="opacity-70">{t('equipment.noConflicts')}</span>
              )}
                <span className="ml-auto opacity-80">{dmxPatchOpen ? '▾' : '▸'} {t('equipment.patchToggle')}</span>
              </button>
              <button
                onClick={() => setIsUniverseViewOpen(true)}
                title={t('equipment.universeViewTitle')}
                className={`shrink-0 mr-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-black flex items-center gap-1.5 transition-colors ${
                  isLight
                    ? 'border-amber-300 bg-white/80 text-amber-800 hover:bg-amber-100'
                    : 'border-amber-700/70 bg-amber-950/30 text-amber-200 hover:bg-amber-900/50'
                }`}
              >
                <Zap className="w-3.5 h-3.5" /> {t('equipment.universeView')}
              </button>
              <button
                onClick={() => setDmxPrintOpen(true)}
                disabled={dmxSheetRows.length === 0}
                title={t('equipment.printPatchSheetTitle')}
                aria-label={t('equipment.printPatchSheet')}
                className={`shrink-0 mr-2 px-2.5 py-1.5 rounded-lg border text-[11px] font-black flex items-center gap-1.5 transition-colors disabled:opacity-40 ${
                  isLight
                    ? 'border-slate-300 bg-white/80 text-slate-700 hover:bg-slate-100'
                    : 'border-slate-700 bg-slate-950/40 text-slate-200 hover:bg-slate-800'
                }`}
              >
                <Printer className="w-3.5 h-3.5" /> {t('equipment.print')}
              </button>
            </div>

            {dmxPatchOpen && (
              <div className="p-3 space-y-3">
                <div className="flex flex-wrap items-end gap-2">
                  <div>
                    <label htmlFor={`${fieldId}-start-universe`} className="opacity-60 block mb-1 text-[10px]">{t('equipment.startUniverse')}</label>
                    <NumberField id={`${fieldId}-start-universe`}
                      min={1}
                      integer
                      live
                      value={dmxPatchStart.universe}
                      onCommit={(universe) => setDmxPatchStart((s) => ({ ...s, universe }))}
                      className={`w-16 border rounded px-1.5 py-1 font-mono text-xs bg-field text-ink border-line-strong`}
                    />
                  </div>
                  <div>
                    <label htmlFor={`${fieldId}-start-address`} className="opacity-60 block mb-1 text-[10px]">{t('equipment.startAddress')}</label>
                    <NumberField id={`${fieldId}-start-address`}
                      min={1}
                      max={512}
                      integer
                      live
                      value={dmxPatchStart.address}
                      onCommit={(address) => setDmxPatchStart((s) => ({ ...s, address }))}
                      className={`w-20 border rounded px-1.5 py-1 font-mono text-xs bg-field text-ink border-line-strong`}
                    />
                  </div>
                  <button
                    onClick={handleAutoPatch}
                    className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-xs font-black flex items-center gap-1 shadow-xs"
                  >
                    <Zap className="w-3.5 h-3.5" /> {t('equipment.autoPatch')}
                  </button>
                  <button
                    onClick={handleClearDmx}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-black border-line-strong text-ink-soft hover:bg-surface-hover`}
                  >
                    {t('equipment.clear')}
                  </button>
                  <span className="text-[10px] opacity-60 ml-auto max-w-[180px] leading-snug">
                    {t('equipment.autoPatchHint')}
                  </span>
                </div>

                <div className="max-h-64 overflow-y-auto custom-scrollbar rounded-lg border divide-y divide-slate-200 dark:divide-slate-800">
                  {dmxPatches.map((p) =>
                    !p.dmxable ? null : (
                      <button
                        key={p.light.id}
                        onClick={() => selectElement(p.light.id)}
                        className={`w-full flex items-center gap-2 px-2.5 py-1.5 text-left hover:opacity-80 ${
                          'bg-white/60 dark:bg-slate-950/40'
                        }`}
                      >
                        <span className={`w-2 h-2 rounded-full shrink-0 ${p.universe && p.address ? (p.conflict ? 'bg-rose-500' : 'bg-emerald-500') : 'bg-slate-400'}`} />
                        <span className="truncate flex-1 min-w-0">
                          <span className="font-semibold">{p.label}</span>
                          {p.role && <span className="opacity-50 font-normal"> · {p.role}</span>}
                        </span>
                        <span className="opacity-50 font-mono text-[10px]">{p.channels}ch</span>
                        <span className={`font-mono font-bold ${p.conflict ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                          {p.universe && p.address ? `U${p.universe}:${String(p.address).padStart(3, '0')}` : '—'}
                        </span>
                      </button>
                    )
                  )}
                </div>
              </div>
            )}
          </div>
        )}
              </div>
            )}
          </div>
        )}
      </div>

      {/* 5. Equipment Main Content: Spreadsheet View (Default) vs Rubric Cards */}
      <div className="flex-1 overflow-y-auto custom-scrollbar p-2.5">
        {filteredItems.length === 0 ? (
          <div className={`m-4 p-8 text-center border-2 border-dashed rounded-2xl border-line-strong bg-surface`}>
            <Boxes className="w-12 h-12 mx-auto mb-2 opacity-40 text-sky-600 dark:text-sky-400" />
            <p className="text-sm font-black text-slate-950 dark:text-slate-100">{t('equipment.noEquipmentFound')}</p>
            <p className="text-xs opacity-80 mt-1 max-w-sm mx-auto text-slate-700 dark:text-slate-300">
              {searchQuery
                ? t('equipment.noGearMatching', { query: searchQuery })
                : t('equipment.noGearHint')}
            </p>
            {scope === 'current' && (
              <div className="flex items-center justify-center gap-2 mt-4">
                <button
                  onClick={() => openAddModal()}
                  className="px-3.5 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-black flex items-center gap-1 shadow-xs"
                >
                  <Plus className="w-4 h-4" /> {t('equipment.addFirstItem')}
                </button>
                <button
                  onClick={() => setIsPresetDrawerOpen(true)}
                  className={`px-3.5 py-1.5 rounded-lg border text-xs font-black flex items-center gap-1 ${
                    isLight
                      ? 'border-amber-400 text-amber-900 bg-amber-50 hover:bg-amber-100'
                      : 'border-amber-500/40 text-amber-300 hover:bg-amber-500/10'
                  }`}
                >
                  <Sparkles className="w-4 h-4" /> {t('equipment.fastPresets')}
                </button>
              </div>
            )}
          </div>
        ) : viewStyle === 'manifest' ? (
          <CompactManifest items={filteredItems} editable={scope === 'current'} department={(item) => t(CATEGORY_LABEL_KEYS[item.category])}
            onEdit={openEditModal} onRemove={deleteEquipmentItem} onLocate={locateGearOnPlan}
            wrapRef={tableWrapRef} highlighted={highlightedItemIds} groupByDepartment={selectedCategory === 'all'} />
        ) : viewStyle === 'spreadsheet' ? (
          /* ========================================================================= */
          /* SPREADSHEET DATA GRID VIEW (WITH PROMINENT OPENABLE CAMERA PACKAGES)      */
          /* ========================================================================= */
          <div className={`border rounded-xl overflow-hidden shadow-xs ${cardBg}`}>
            <div ref={tableWrapRef} className="overflow-x-auto custom-scrollbar">
              <table className="w-full text-left text-xs border-collapse font-sans">
                <thead>
                  <tr
                    className={`border-b text-[11px] font-mono uppercase font-black sticky top-0 z-10 ${
                      'bg-slate-200 dark:bg-slate-950 text-ink border-line-strong'
                    }`}
                  >
                    <th className="p-2.5 w-28 whitespace-nowrap">{t('equipment.col.department')}</th>
                    <th className="p-2.5 min-w-[230px]">{t('equipment.col.itemPackage')}</th>
                    <th className="p-2.5 min-w-[140px]">{t('equipment.col.brand')}</th>
                    <th className="p-2.5 min-w-[160px]">{t('equipment.col.modelVariant')}</th>
                    <th className="p-2.5 w-28 text-center">{t('equipment.col.qty')}</th>
                    <th className="p-2.5 min-w-[150px]">{t('equipment.col.roleFunction')}</th>
                    <th className="p-2.5 min-w-[220px]">{t('equipment.col.specsNotes')}</th>
                    {scope === 'all' && (
                      <th className="p-2.5 min-w-[160px] font-mono text-[10px]">{t('equipment.col.sceneUsagePeak')}</th>
                    )}
                    {scope === 'current' && <th className="p-2.5 w-28 text-right pr-3">{t('equipment.col.actions')}</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {filteredItems.map((item, index) => {
                    const meta = getCategoryMeta(item.category);
                    const isMaster = 'usedInSetups' in item;
                    const masterItem = isMaster ? (item as MasterEquipmentItem) : null;
                    const isEditable = scope === 'current';
                    const isPackage = item.isPackage || (item.packageItems && item.packageItems.length > 0) || item.name.includes('Package');
                    const isExpanded = !!expandedPackages[item.id];
                    const packageItems = item.packageItems || [];

                    // Brand + model options for this row: the department catalog
                    // merged with the fixture database for lighting (plan §17),
                    // plus whatever the row already holds so a hand-typed or
                    // canvas-derived value is never silently dropped from its
                    // own dropdown.
                    const rowBrandOptions = brandOptionsFor(item.category);
                    const brandSelectOptions =
                      item.brand && !rowBrandOptions.some((option) => option.brand === item.brand)
                        ? [{ brand: item.brand, fromDepartment: true, profileCount: 0 }, ...rowBrandOptions]
                        : rowBrandOptions;
                    const rowModelOptions = modelOptionsFor(item.category, item.brand);
                    const modelSelectOptions =
                      item.model && !rowModelOptions.some((option) => option.model === item.model)
                        ? [{ model: item.model }, ...rowModelOptions]
                        : rowModelOptions;
                    const rowProfile = profileById(item.fixtureProfileId);

                    return (
                      <React.Fragment key={item.id}>
                        {selectedCategory === 'all' && filteredItems[index - 1]?.category !== item.category && (
                          <tr><th scope="row" colSpan={8} className="border-y border-line bg-surface-sunken px-3 py-2 text-sm font-semibold text-ink">
                            {t(CATEGORY_LABEL_KEYS[item.category])}
                          </th></tr>
                        )}
                        {/* MAIN ITEM ROW */}
                        <tr
                          data-elem-id={resolveItemElementId(item) ?? undefined}
                          onClick={(e) => handleGearRowClick(e, item)}
                          onDoubleClick={() => {
                            if (isEditable) openEditModal(item);
                          }}
                          className={`transition-colors group cursor-pointer ${
                            highlightedItemIds.has(item.id)
                              ? isLight
                                ? '!bg-cyan-100 ring-2 ring-inset ring-cyan-500'
                                : '!bg-cyan-950/60 ring-2 ring-inset ring-cyan-400'
                              : isPackage
                              ? isExpanded
                                ? isLight
                                  ? 'bg-sky-100/70 border-b-2 border-sky-400 text-slate-950'
                                  : 'bg-sky-950/40 border-b-2 border-sky-800 text-slate-100'
                                : isLight
                                  ? 'bg-sky-50/50 hover:bg-sky-100/70 text-slate-950 border-b border-slate-200'
                                  : 'bg-sky-950/20 hover:bg-sky-950/40 text-slate-100 border-b border-slate-800'
                              : isLight
                                ? 'bg-white hover:bg-slate-50 border-b border-slate-200 text-slate-950'
                                : 'hover:bg-slate-850/50 odd:bg-slate-900 even:bg-slate-950/30 text-slate-100 border-b border-slate-800'
                          }`}
                        >
                          {/* 1. Department Selector / Badge */}
                          <td className="p-2.5 align-middle">
                            {isEditable ? (
                              <select
                                aria-label={t('equipment.categoryAria')}
                                value={item.category}
                                onChange={(e) => {
                                  const newCat = e.target.value as EquipmentCategory;
                                  const firstBrand = getBrandsForCategory(newCat)[0] || item.brand;
                                  const firstModel = getModelsForBrand(newCat, firstBrand || '')[0] || item.model;
                                  updateEquipmentItem(item.id, {
                                    category: newCat,
                                    brand: firstBrand,
                                    model: firstModel,
                                  });
                                }}
                                className={`text-[11px] font-black uppercase tracking-wide rounded-md px-2 py-1 border shadow-xs cursor-pointer ${meta.badgeBg} ${meta.badgeText} ${meta.borderColor}`}
                                style={{
                                  backgroundColor: isLight ? meta.accentColor : undefined,
                                  color: isLight ? '#ffffff' : undefined,
                                  borderColor: isLight ? meta.accentColor : undefined,
                                }}
                              >
                                {visibleCategories.map((c) => (
                                  <option key={c.key} value={c.key} className="bg-white text-slate-950 dark:bg-slate-800 dark:text-slate-100 font-bold">
                                    {t(CATEGORY_SHORT_LABEL_KEYS[c.key])}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <span
                                className={`px-2 py-0.5 rounded-md text-[11px] font-black inline-flex items-center gap-1.5 border shadow-xs ${meta.badgeBg} ${meta.badgeText} ${meta.borderColor}`}
                                style={{
                                  backgroundColor: isLight ? meta.accentColor : undefined,
                                  color: isLight ? '#ffffff' : undefined,
                                  borderColor: isLight ? meta.accentColor : undefined,
                                }}
                              >
                                {getCategoryIcon(item.category, 'w-3 h-3')}
                                <span>{t(CATEGORY_SHORT_LABEL_KEYS[item.category])}</span>
                              </span>
                            )}
                          </td>

                          {/* 2. Item Name & Prominent Package Open / Add Triggers */}
                          <td className="p-2.5 align-middle">
                            <div className="flex items-center gap-2 flex-wrap">
                              {/* Open Kit Button */}
                              {isPackage && (
                                <button
                                  onClick={() => togglePackageExpand(item.id)}
                                  title={isExpanded ? t('equipment.collapseKitTitle') : t('equipment.openKitTitle')}
                                  aria-expanded={isExpanded}
                                  className={`order-last px-2 py-0.5 rounded-md text-[11px] font-semibold transition-colors flex items-center gap-1 ${
                                    isExpanded
                                      ? 'bg-accent-soft text-accent-ink'
                                      : 'text-accent-ink hover:bg-accent-soft'
                                  }`}
                                >
                                  <Package className="w-3.5 h-3.5" />
                                  <span>{isExpanded ? t('equipment.closeKit') : t('equipment.kit')}</span>
                                  <span className="font-mono text-[10px] opacity-90">({packageItems.length})</span>
                                  {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                </button>
                              )}

                              {/* Quick "+ Add to Kit" button directly on row */}
                              {isPackage && isEditable && (
                                <button
                                  onClick={() => openAddPackageItemModal(item.id)}
                                  title={t('equipment.addToKitTitle', { name: item.name })}
                                  aria-label={t('equipment.addGearToNamed', { name: item.name })}
                                  className="order-last px-2 py-0.5 rounded-md text-[11px] font-semibold flex items-center gap-1 transition-colors text-ink-muted hover:text-ok hover:bg-ok-soft"
                                >
                                  <Plus className="w-3.5 h-3.5" />
                                  <span>{t('equipment.addToKit')}</span>
                                </button>
                              )}

                              {isEditable ? (
                                <input
                                  type="text"
                                  value={item.name}
                                  onChange={(e) =>
                                    updateEquipmentItem(item.id, { name: e.target.value })
                                  }
                                  placeholder={t('equipment.itemNamePlaceholderShort')}
                                  aria-label={t('equipment.editItemNameTitle')} title={t('equipment.editItemNameTitle')}
                                  className={`${inputClass} font-black text-xs`}
                                />
                              ) : (
                                <span className="font-black text-xs text-slate-950 dark:text-slate-100">{catalogNameByEnglish(t, lang, item.name)}</span>
                              )}

                              {item.isCustom ? (
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black border flex-shrink-0 bg-violet-100 dark:bg-violet-500/15 text-violet-950 dark:text-violet-400 border-violet-300 dark:border-violet-500/30`}>
                                  {t('equipment.customBadge')}
                                </span>
                              ) : (
                                <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black border flex-shrink-0 bg-accent-soft text-sky-950 dark:text-sky-400 border-sky-300 dark:border-sky-500/30`}>
                                  {t('equipment.canvasBadge')}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* 3. Brand (Drop-Down) */}
                          <td className="p-2.5 align-middle">
                            {isEditable ? (
                              <select
                                value={item.brand || ''}
                                onChange={(e) => {
                                  const newBrand = e.target.value;
                                  const options = modelOptionsFor(item.category, newBrand);
                                  const keepModel = options.some((option) => option.model === item.model);
                                  const next = keepModel
                                    ? options.find((option) => option.model === item.model)
                                    : options[0];
                                  const linked = next && next.profile ? gearProfileUpdates(next.profile) : undefined;
                                  updateEquipmentItem(item.id, {
                                    brand: newBrand,
                                    model: next ? next.model : item.model,
                                    fixtureProfileId: linked?.fixtureProfileId,
                                    fixtureModeId: linked?.fixtureModeId,
                                    ...(specsIsDerived(item.specs, item.fixtureProfileId, item.fixtureModeId)
                                      ? { specs: linked?.specs || undefined }
                                      : {}),
                                  });
                                  syncFixtureLinkToElement(item, next?.profile, linked?.fixtureModeId);
                                }}
                                aria-label={t('equipment.selectBrandTitle')} title={t('equipment.selectBrandTitle')}
                                className={`${inputClass} cursor-pointer`}
                              >
                                {!item.brand && <option value="" disabled>{t('equipment.selectBrand')}</option>}
                                <BrandOptions options={brandSelectOptions} />
                              </select>
                            ) : (
                              <span className="font-bold text-slate-950 dark:text-slate-200">
                                {item.brand || <span className="opacity-40 font-normal">—</span>}
                              </span>
                            )}
                          </td>

                          {/* 4. Model / Variant (Drop-Down) */}
                          <td className="p-2.5 align-middle">
                            {isEditable ? (
                              <select
                                value={item.model || ''}
                                onChange={(e) => {
                                  const newModel = e.target.value;
                                  const chosen = modelSelectOptions.find((option) => option.model === newModel);
                                  const linked = chosen && chosen.profile ? gearProfileUpdates(chosen.profile) : undefined;
                                  const updates: Partial<EquipmentItem> = {
                                    model: newModel,
                                    fixtureProfileId: linked?.fixtureProfileId,
                                    fixtureModeId: linked?.fixtureModeId,
                                  };
                                  if (linked) updates.brand = linked.brand;
                                  if (specsIsDerived(item.specs, item.fixtureProfileId, item.fixtureModeId)) {
                                    updates.specs = linked?.specs || undefined;
                                  }
                                  if (!item.name || item.name.includes('Package') || item.name.includes('Custom')) {
                                    updates.name = newModel;
                                  }
                                  updateEquipmentItem(item.id, updates);
                                  syncFixtureLinkToElement(item, chosen?.profile, linked?.fixtureModeId);
                                }}
                                aria-label={t('equipment.selectModelTitle')} title={t('equipment.selectModelTitle')}
                                className={`${inputClass} font-mono text-[11px] cursor-pointer`}
                              >
                                {!item.model && <option value="" disabled>{t('equipment.selectModel')}</option>}
                                <ModelOptions options={modelSelectOptions} />
                              </select>
                            ) : (
                              <span className="font-mono text-[11px] font-bold text-slate-950 dark:text-slate-300">
                                {item.model ? catalogNameByEnglish(t, lang, item.model) : <span className="opacity-40 font-normal">—</span>}
                              </span>
                            )}
                            {rowProfile && (
                              <div className="mt-0.5 flex flex-wrap items-center gap-1">
                                <span
                                  title={t('equipment.linkedFixtureTitle', { manufacturer: rowProfile.manufacturer === 'Generic' ? t('opsTech.genericManufacturer') : rowProfile.manufacturer, model: rowProfile.model, specs: fixtureSpecsLine(rowProfile, item.fixtureModeId).replace('No DMX modes listed', t('opsTech.equipment.noDmxModesListed')) || t('equipment.noMeasuredDataLower') })}
                                  className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-black border ${
                                    'bg-violet-100 dark:bg-violet-500/15 text-violet-950 dark:text-violet-300 border-violet-300 dark:border-violet-500/30'
                                  }`}
                                >
                                  ◆ {(() => {
                                    const mode = rowProfile.modes.find((candidate) => candidate.id === item.fixtureModeId) ?? rowProfile.modes[0];
                                    return mode ? fixtureModeLabel(mode) : 'DB';
                                  })()}
                                </span>
                                {/* The patch bay addresses fixtures on the plan.
                                    A row that is not on the plan therefore has
                                    nothing to patch — say so, and offer the one
                                    step that fixes it. */}
                                {isEditable && !resolveItemElementId(item) && (
                                  <button
                                    type="button"
                                    onClick={(event) => {
                                      event.stopPropagation();
                                      placeFixtureOnPlan(item, rowProfile);
                                    }}
                                    title={t('equipment.placeOnPlanTitle')}
                                    className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-black border ${
                                      'bg-amber-100 dark:bg-amber-500/15 text-amber-950 dark:text-amber-300 border-amber-300 dark:border-amber-500/30 hover:bg-amber-200 dark:hover:bg-amber-500/25'
                                    }`}
                                  >
                                    {t('equipment.placeOnPlanToPatch')}
                                  </button>
                                )}
                              </div>
                            )}
                          </td>

                          {/* 5. Quantity Stepper */}
                          <td className="p-2.5 align-middle text-center">
                            <div className={`inline-flex items-center rounded-lg border overflow-hidden text-xs border-line-strong bg-slate-100 dark:bg-black/40`}>
                              {isEditable && (
                                <button
                                  onClick={() =>
                                    updateEquipmentItem(item.id, {
                                      quantity: Math.max(1, item.quantity - 1),
                                    })
                                  }
                                  title={t('equipment.decreaseQty')}
                                  aria-label={t('equipment.decreaseQtyNamed', { name: item.name })}
                                  className="px-2 py-0.5 hover:bg-slate-300 dark:hover:bg-slate-500/20 transition-colors font-mono font-black text-slate-950 dark:text-slate-300"
                                >
                                  -
                                </button>
                              )}
                              {isEditable ? (
                                <NumberField
                                  min={1}
                                  integer
                                  live
                                  value={item.quantity}
                                  aria-label={t('equipment.qtyNamed', { name: item.name })}
                                  onCommit={(quantity) => updateEquipmentItem(item.id, { quantity })}
                                  className="w-10 bg-transparent text-center font-mono font-black py-0.5 focus:outline-hidden text-slate-950 dark:text-slate-100"
                                />
                              ) : (
                                <span className="px-2.5 py-0.5 font-mono font-black text-center min-w-[28px] text-slate-950 dark:text-slate-100">
                                  {item.quantity}
                                </span>
                              )}
                              {isEditable && (
                                <button
                                  onClick={() =>
                                    updateEquipmentItem(item.id, {
                                      quantity: item.quantity + 1,
                                    })
                                  }
                                  title={t('equipment.increaseQty')}
                                  aria-label={t('equipment.increaseQtyNamed', { name: item.name })}
                                  className="px-2 py-0.5 hover:bg-slate-300 dark:hover:bg-slate-500/20 transition-colors font-mono font-black text-slate-950 dark:text-slate-300"
                                >
                                  +
                                </button>
                              )}
                            </div>
                          </td>

                          {/* 6. Role / Function */}
                          <td className="p-2.5 align-middle">
                            {isEditable ? (
                              <input
                                type="text"
                                value={item.roleOrFunction || ''}
                                onChange={(e) =>
                                  updateEquipmentItem(item.id, { roleOrFunction: e.target.value })
                                }
                                placeholder={t('equipment.rolePlaceholderShort')}
                                className={`${inputClass} text-xs font-semibold`}
                              />
                            ) : (
                              <span className="text-slate-950 dark:text-slate-200 font-semibold">
                                {item.roleOrFunction || <span className="opacity-40 font-normal">—</span>}
                              </span>
                            )}
                          </td>

                          {/* 7. Specs & Notes */}
                          <td className="p-2.5 align-middle">
                            {isEditable ? (
                              <input
                                type="text"
                                value={item.specs || item.notes || ''}
                                onChange={(e) =>
                                  updateEquipmentItem(item.id, { specs: e.target.value })
                                }
                                placeholder={t('equipment.specsPlaceholderShort')}
                                className={`${inputClass} text-[11px] font-medium`}
                              />
                            ) : (
                              <span className="text-[11px] text-slate-800 dark:text-slate-300 font-medium">
                                {(item.specs || item.notes)?.replace('No DMX modes listed', t('opsTech.equipment.noDmxModesListed')) || <span className="opacity-40 font-normal">—</span>}
                              </span>
                            )}
                          </td>

                          {/* Master Scene Usage (All Scenes View) */}
                          {scope === 'all' && masterItem && (
                            <td className="p-2.5 align-middle text-[10px] font-mono text-slate-950 dark:text-slate-300">
                              <div className="flex flex-wrap gap-1 items-center">
                                {masterItem.usedInSetups.map((s, sIdx) => (
                                  <span
                                    key={sIdx}
                                    className={`px-1.5 py-0.5 rounded text-[10px] font-bold border bg-violet-100 dark:bg-violet-500/15 text-violet-950 dark:text-violet-300 border-violet-300 dark:border-violet-500/20`}
                                  >
                                    {s.sceneNumber ? t('equipment.sceneShortNamed', { scene: s.sceneNumber }) : s.name} (×{s.quantity})
                                  </span>
                                ))}
                              </div>
                              <div className="text-[10px] font-bold opacity-80 mt-0.5">
                                {t('equipment.peakConcurrent', { count: masterItem.maxConcurrentQuantity })}
                              </div>
                            </td>
                          )}

                          {/* 8. Row Actions */}
                          {isEditable && (
                            <td className="p-2.5 align-middle text-right pr-3">
                              <div className="inline-flex items-center gap-1">
                                {resolveItemElementId(item) && (
                                  <button
                                    onClick={() => locateGearOnPlan(item)}
                                    title={t('equipment.showOnPlan')}
                                    aria-label={t('equipment.showOnPlan')}
                                    className="p-1.5 rounded hover:bg-cyan-100 hover:text-cyan-700 dark:hover:bg-cyan-500/15 dark:hover:text-cyan-400 text-slate-700 dark:text-slate-400 transition-colors"
                                  >
                                    <Crosshair className="w-4 h-4" />
                                  </button>
                                )}
                                <button
                                  onClick={() => openEditModal(item)}
                                  title={t('equipment.openFullEditor')}
                                  aria-label={t('equipment.openFullEditor')}
                                  className="p-1.5 rounded hover:bg-sky-100 hover:text-sky-700 dark:hover:bg-sky-500/15 dark:hover:text-sky-400 text-slate-700 dark:text-slate-400 transition-colors"
                                >
                                  <Edit2 className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() =>
                                    addCustomEquipmentItem({
                                      category: item.category,
                                      name: t('opsTech.equipment.copyName', { name: item.name }),
                                      brand: item.brand,
                                      model: item.model,
                                      quantity: item.quantity,
                                      roleOrFunction: item.roleOrFunction,
                                      specs: item.specs,
                                      notes: item.notes,
                                      isPackage: item.isPackage,
                                      packageItems: item.packageItems ? JSON.parse(JSON.stringify(item.packageItems)) : undefined,
                                    })
                                  }
                                  title={t('equipment.duplicateItem')}
                                  aria-label={t('equipment.duplicateItem')}
                                  className="p-1.5 rounded hover:bg-emerald-100 hover:text-emerald-700 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-400 text-slate-700 dark:text-slate-400 transition-colors"
                                >
                                  <Copy className="w-4 h-4" />
                                </button>
                                <button
                                  onClick={() => deleteEquipmentItem(item.id)}
                                  title={t('equipment.removeFromManifest')}
                                  aria-label={t('equipment.removeFromManifest')}
                                  className="p-1.5 rounded hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 text-slate-700 dark:text-slate-400 transition-colors"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>

                        {/* ============================================================= */}
                        {/* NESTED OPENABLE PACKAGE KIT DRAWER (BATTERIES, CARDS, MONITORS)*/}
                        {/* ============================================================= */}
                        {isPackage && isExpanded && (
                          <tr className={isLight ? 'bg-sky-50/90 border-b-2 border-sky-400 text-slate-950' : 'bg-slate-950/95 border-b-2 border-sky-800 text-slate-100'}>
                            <td colSpan={scope === 'all' ? 8 : 8} className="p-0">
                              <div className="pl-6 pr-3 py-3 border-l-4 border-sky-600 flex flex-col gap-2.5">
                                {/* Kit Header Bar */}
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                  <div className="flex items-center gap-2">
                                    <div className={`p-1.5 rounded-md bg-sky-200 dark:bg-sky-500/20 text-sky-900 dark:text-sky-400`}>
                                      <Package className="w-4 h-4" />
                                    </div>
                                    <div>
                                      <span className="text-xs font-black uppercase tracking-wider text-sky-950 dark:text-sky-300 font-mono flex items-center gap-1.5">
                                        <span>{t('equipment.kitManifestTitle', { name: item.name })}</span>
                                        <span className={`px-2 py-0.5 rounded-full font-black text-[10px] ${isLight ? 'bg-sky-200 text-sky-950 border border-sky-300' : 'bg-sky-500/20 text-sky-300'}`}>
                                          {t('equipment.kitComponentsUnits', { components: packageItems.length, units: packageItems.reduce((s, p) => s + p.quantity, 0) })}
                                        </span>
                                      </span>
                                      <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-400">
                                        {t('equipment.kitContentsHint')}
                                      </p>
                                    </div>
                                  </div>

                                  {isEditable && (
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        onClick={() => openAddPackageItemModal(item.id)}
                                        className="px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-700 text-white text-xs font-black flex items-center gap-1 shadow-md transition-all"
                                      >
                                        <Plus className="w-3.5 h-3.5" />
                                        <span>{t('equipment.addCustomItemToNamed', { name: item.name.split(' ')[0] })}</span>
                                      </button>
                                    </div>
                                  )}
                                </div>

                                {/* 1-Click Fast Presets Toolbar for this Camera Package */}
                                {isEditable && (
                                  <div className={`p-2.5 rounded-xl border flex flex-col gap-1.5 ${isLight ? 'bg-white border-sky-300 shadow-xs' : 'bg-sky-500/10 border-sky-500/20'}`}>
                                    <div className="flex items-center justify-between">
                                      <span className="text-[11px] font-black font-mono uppercase text-sky-950 dark:text-sky-400 flex items-center gap-1">
                                        <Sparkles className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                                        <span>{t('equipment.fastPresetsForNamed', { name: item.name })}</span>
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-1.5 flex-wrap">
                                      {CAMERA_PACKAGE_PRESETS.map((pkgPreset, pIdx) => (
                                        <button
                                          key={pIdx}
                                          onClick={() => handleAddPackagePreset(item.id, pkgPreset)}
                                          title={t('equipment.addPresetTitle', { preset: catalogNameByEnglish(t, lang, pkgPreset.name), name: item.name, specs: pkgPreset.specs })}
                                          className={`px-2.5 py-1 rounded-lg text-left border text-[11px] font-black transition-all flex items-center gap-1 group shadow-2xs ${
                                            isLight
                                              ? 'bg-slate-50 border-slate-300 hover:bg-sky-600 hover:text-white hover:border-sky-600 text-slate-950'
                                              : 'bg-slate-900 border-sky-800 hover:bg-sky-600 hover:text-white hover:border-sky-500 text-slate-200'
                                          }`}
                                        >
                                          <Plus className="w-3 h-3 text-sky-600 dark:text-sky-400 group-hover:text-white flex-shrink-0" />
                                          <span>{catalogNameByEnglish(t, lang, pkgPreset.name)}</span>
                                          <span className="font-mono text-[10px] opacity-80 ml-0.5">x{pkgPreset.quantity}</span>
                                        </button>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {/* Kit Sub-Items Table */}
                                <div className={`border-2 rounded-xl overflow-hidden shadow-md border-sky-300 dark:border-sky-500/30 bg-surface text-ink`}>
                                  <table className="w-full text-left text-xs border-collapse font-sans">
                                    <thead>
                                      <tr className={`border-b text-[10px] font-mono uppercase font-black bg-sky-100 dark:bg-slate-950 text-sky-950 dark:text-slate-200 border-sky-300 dark:border-slate-800`}>
                                        <th className="p-2 w-28">{t('equipment.col.department')}</th>
                                        <th className="p-2 min-w-[200px]">{t('equipment.col.packageAccessory')}</th>
                                        <th className="p-2 min-w-[130px]">{t('equipment.col.brand')}</th>
                                        <th className="p-2 min-w-[140px]">{t('equipment.col.model')}</th>
                                        <th className="p-2 w-28 text-center">{t('equipment.col.qty')}</th>
                                        <th className="p-2 min-w-[140px]">{t('equipment.col.roleFunction')}</th>
                                        <th className="p-2 min-w-[200px]">{t('equipment.col.technicalSpecs')}</th>
                                        {isEditable && <th className="p-2 w-20 text-right pr-3">{t('equipment.col.action')}</th>}
                                      </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                                      {packageItems.length === 0 ? (
                                        <tr>
                                          <td colSpan={8} className="p-6 text-center">
                                            <div className="max-w-md mx-auto flex flex-col items-center gap-2">
                                              <Package className="w-8 h-8 opacity-40 text-sky-600 dark:text-sky-400" />
                                              <p className="text-xs font-black text-slate-950 dark:text-slate-200">
                                                {t('equipment.noPackageItems')}
                                              </p>
                                              <p className="text-[11px] font-semibold text-slate-700 dark:text-slate-400">
                                                {t('equipment.noPackageItemsHint')}
                                              </p>
                                              {isEditable && (
                                                <div className="flex items-center gap-2 mt-2">
                                                  <button
                                                    onClick={() => handleAddPackagePreset(item.id, CAMERA_PACKAGE_PRESETS[0])}
                                                    className="px-3 py-1 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-black flex items-center gap-1 shadow-xs"
                                                  >
                                                    <Plus className="w-3.5 h-3.5" /> {t('equipment.addBatteries')}
                                                  </button>
                                                  <button
                                                    onClick={() => handleAddPackagePreset(item.id, CAMERA_PACKAGE_PRESETS[2])}
                                                    className="px-3 py-1 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-black flex items-center gap-1 shadow-xs"
                                                  >
                                                    <Plus className="w-3.5 h-3.5" /> {t('equipment.addMediaCards')}
                                                  </button>
                                                  <button
                                                    onClick={() => openAddPackageItemModal(item.id)}
                                                    className={`px-3 py-1 rounded-lg border text-xs font-black flex items-center gap-1 ${isLight ? 'border-sky-500 text-sky-900 bg-sky-50 hover:bg-sky-100' : 'border-sky-500 text-sky-400 hover:bg-sky-500/10'}`}
                                                  >
                                                    <Plus className="w-3.5 h-3.5" /> {t('equipment.customItemButton')}
                                                  </button>
                                                </div>
                                              )}
                                            </div>
                                          </td>
                                        </tr>
                                      ) : (
                                        packageItems.map((subItem) => {
                                          const subMeta = getCategoryMeta(subItem.category);
                                          const subBrands = getBrandsForCategory(subItem.category);
                                          const subModels = getModelsForBrand(subItem.category, subItem.brand || '');
                                          const subBrandOptions = subBrands.includes(subItem.brand || '')
                                            ? subBrands
                                            : subItem.brand
                                              ? [subItem.brand, ...subBrands]
                                              : subBrands;
                                          const subModelOptions = subModels.includes(subItem.model || '')
                                            ? subModels
                                            : subItem.model
                                              ? [subItem.model, ...subModels]
                                              : subModels;
                                          return (
                                            <tr
                                              key={subItem.id}
                                              className={isLight ? 'bg-white hover:bg-sky-50 text-slate-950' : 'hover:bg-slate-850/70 text-slate-100'}
                                            >
                                              {/* Sub Department */}
                                              <td className="p-2 align-middle">
                                                {isEditable ? (
                                                  <select
                                                    value={subItem.category}
                                                    onChange={(e) =>
                                                      updatePackageItem(item.id, subItem.id, {
                                                        category: e.target.value as EquipmentCategory,
                                                      })
                                                    }
                                                    className={`text-[10px] font-black uppercase tracking-wide rounded px-2 py-0.5 border shadow-2xs cursor-pointer ${subMeta.badgeBg} ${subMeta.badgeText} ${subMeta.borderColor}`}
                                                    style={{
                                                      backgroundColor: isLight ? subMeta.accentColor : undefined,
                                                      color: isLight ? '#ffffff' : undefined,
                                                      borderColor: isLight ? subMeta.accentColor : undefined,
                                                    }}
                                                  >
                                                    {visibleCategories.map((c) => (
                                                      <option key={c.key} value={c.key} className="bg-white text-slate-950 dark:bg-slate-800 dark:text-slate-100 font-bold">
                                                        {t(CATEGORY_SHORT_LABEL_KEYS[c.key])}
                                                      </option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  <span
                                                    className={`text-[10px] font-black uppercase px-2 py-0.5 rounded border shadow-2xs ${subMeta.badgeBg} ${subMeta.badgeText} ${subMeta.borderColor}`}
                                                    style={{
                                                      backgroundColor: isLight ? subMeta.accentColor : undefined,
                                                      color: isLight ? '#ffffff' : undefined,
                                                      borderColor: isLight ? subMeta.accentColor : undefined,
                                                    }}
                                                  >
                                                    {t(CATEGORY_SHORT_LABEL_KEYS[subItem.category])}
                                                  </span>
                                                )}
                                              </td>

                                              {/* Sub Name */}
                                              <td className="p-2 align-middle">
                                                {isEditable ? (
                                                  <input
                                                    type="text"
                                                    value={subItem.name}
                                                    onChange={(e) =>
                                                      updatePackageItem(item.id, subItem.id, { name: e.target.value })
                                                    }
                                                    className={`${inputClass} text-xs font-black`}
                                                  />
                                                ) : (
                                                  <span className="text-xs font-black text-slate-950 dark:text-slate-100">{catalogNameByEnglish(t, lang, subItem.name)}</span>
                                                )}
                                              </td>

                                              {/* Sub Brand */}
                                              <td className="p-2 align-middle">
                                                {isEditable ? (
                                                  <select
                                                    value={subItem.brand || ''}
                                                    onChange={(e) => {
                                                      const newBrand = e.target.value;
                                                      const models = getModelsForBrand(subItem.category, newBrand);
                                                      updatePackageItem(item.id, subItem.id, {
                                                        brand: newBrand,
                                                        model: models.length > 0 && !models.includes(subItem.model || '') ? models[0] : subItem.model,
                                                      });
                                                    }}
                                                    aria-label={t('equipment.selectBrandCatalogTitle')} title={t('equipment.selectBrandCatalogTitle')}
                                                    className={`${inputClass} text-xs cursor-pointer`}
                                                  >
                                                    {!subItem.brand && <option value="" disabled>{t('equipment.selectBrand')}</option>}
                                                    {subBrandOptions.map((b) => (
                                                      <option key={b} value={b} className="bg-white text-slate-950 dark:bg-slate-800 dark:text-slate-100 font-bold">
                                                        {catalogNameByEnglish(t, lang, b)}
                                                      </option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  <span className="text-xs font-bold text-slate-950 dark:text-slate-200">{subItem.brand || '—'}</span>
                                                )}
                                              </td>

                                              {/* Sub Model */}
                                              <td className="p-2 align-middle">
                                                {isEditable ? (
                                                  <select
                                                    value={subItem.model || ''}
                                                    onChange={(e) =>
                                                      updatePackageItem(item.id, subItem.id, { model: e.target.value })
                                                    }
                                                    aria-label={t('equipment.selectModelBrandTitle')} title={t('equipment.selectModelBrandTitle')}
                                                    className={`${inputClass} text-[11px] font-mono cursor-pointer`}
                                                  >
                                                    {!subItem.model && <option value="" disabled>{t('equipment.selectModel')}</option>}
                                                    {subModelOptions.map((m) => (
                                                      <option key={m} value={m} className="bg-white text-slate-950 dark:bg-slate-800 dark:text-slate-100 font-mono font-bold">
                                                        {catalogNameByEnglish(t, lang, m)}
                                                      </option>
                                                    ))}
                                                  </select>
                                                ) : (
                                                  <span className="text-[11px] font-mono font-bold text-slate-950 dark:text-slate-300">{subItem.model ? catalogNameByEnglish(t, lang, subItem.model) : '—'}</span>
                                                )}
                                              </td>

                                              {/* Sub Quantity */}
                                              <td className="p-2 align-middle text-center">
                                                <div className={`inline-flex items-center rounded-lg border overflow-hidden text-xs border-line-strong bg-slate-100 dark:bg-black/40`}>
                                                  {isEditable && (
                                                    <button
                                                      onClick={() =>
                                                        updatePackageItem(item.id, subItem.id, {
                                                          quantity: Math.max(1, subItem.quantity - 1),
                                                        })
                                                      }
                                                      title={t('equipment.decreaseQty')}
                                                      aria-label={t('equipment.decreaseQtyNamed', { name: subItem.name })}
                                                      className="px-1.5 py-0.5 hover:bg-slate-300 font-mono font-black text-slate-950 dark:text-slate-300"
                                                    >
                                                      -
                                                    </button>
                                                  )}
                                                  {isEditable ? (
                                                    <NumberField
                                                      min={1}
                                                      integer
                                                      live
                                                      value={subItem.quantity}
                                                      aria-label={t('equipment.qtyNamed', { name: subItem.name })}
                                                      onCommit={(quantity) => updatePackageItem(item.id, subItem.id, { quantity })}
                                                      className="w-10 bg-transparent text-center font-mono font-black py-0.5 focus:outline-hidden text-slate-950 dark:text-slate-100"
                                                    />
                                                  ) : (
                                                    <span className="px-2 py-0.5 font-mono font-black text-center text-slate-950 dark:text-slate-100">
                                                      {subItem.quantity}
                                                    </span>
                                                  )}
                                                  {isEditable && (
                                                    <button
                                                      onClick={() =>
                                                        updatePackageItem(item.id, subItem.id, {
                                                          quantity: subItem.quantity + 1,
                                                        })
                                                      }
                                                      title={t('equipment.increaseQty')}
                                                      aria-label={t('equipment.increaseQtyNamed', { name: subItem.name })}
                                                      className="px-1.5 py-0.5 hover:bg-slate-300 font-mono font-black text-slate-950 dark:text-slate-300"
                                                    >
                                                      +
                                                    </button>
                                                  )}
                                                </div>
                                              </td>

                                              {/* Sub Role */}
                                              <td className="p-2 align-middle">
                                                {isEditable ? (
                                                  <input
                                                    type="text"
                                                    value={subItem.roleOrFunction || ''}
                                                    onChange={(e) =>
                                                      updatePackageItem(item.id, subItem.id, { roleOrFunction: e.target.value })
                                                    }
                                                    placeholder={t('equipment.rolePlaceholderTiny')}
                                                    className={`${inputClass} text-xs font-semibold`}
                                                  />
                                                ) : (
                                                  <span className="text-xs font-semibold text-slate-950 dark:text-slate-200">{subItem.roleOrFunction || '—'}</span>
                                                )}
                                              </td>

                                              {/* Sub Specs */}
                                              <td className="p-2 align-middle">
                                                {isEditable ? (
                                                  <input
                                                    type="text"
                                                    value={subItem.specs || ''}
                                                    onChange={(e) =>
                                                      updatePackageItem(item.id, subItem.id, { specs: e.target.value })
                                                    }
                                                    placeholder={t('equipment.specsPlaceholderTiny')}
                                                    className={`${inputClass} text-[11px] font-medium`}
                                                  />
                                                ) : (
                                                  <span className="text-[11px] font-medium text-slate-800 dark:text-slate-300">{subItem.specs ? subItem.specs.replace('No DMX modes listed', t('opsTech.equipment.noDmxModesListed')) : '—'}</span>
                                                )}
                                              </td>

                                              {/* Sub Actions */}
                                              {isEditable && (
                                                <td className="p-2 align-middle text-right pr-3">
                                                  <div className="inline-flex items-center gap-1">
                                                    <button
                                                      onClick={() =>
                                                        addPackageItem(item.id, {
                                                          ...subItem,
                                                          name: t('opsTech.equipment.copyName', { name: subItem.name }),
                                                        })
                                                      }
                                                      title={t('equipment.duplicateAccessory')}
                                                      aria-label={t('equipment.duplicateAccessory')}
                                                      className="p-1 rounded hover:bg-emerald-100 hover:text-emerald-700 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-400 text-slate-700 dark:text-slate-400 transition-colors"
                                                    >
                                                      <Copy className="w-3.5 h-3.5" />
                                                    </button>
                                                    <button
                                                      onClick={() => deletePackageItem(item.id, subItem.id)}
                                                      title={t('equipment.removeFromPackage')}
                                                      aria-label={t('equipment.removeFromPackage')}
                                                      className="p-1 rounded hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 text-slate-700 dark:text-slate-400 transition-colors"
                                                    >
                                                      <Trash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                  </div>
                                                </td>
                                              )}
                                            </tr>
                                          );
                                        })
                                      )}
                                    </tbody>
                                  </table>
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Spreadsheet Table Footer Summary */}
            <div
              className={`p-2.5 border-t flex items-center justify-between text-xs font-mono font-black ${
                'bg-slate-200 dark:bg-slate-950 text-ink border-line-strong'
              }`}
            >
              <div className="flex items-center gap-3">
                <span>{t('equipment.totalRows', { count: filteredItems.length })}</span>
                <span>•</span>
                <span>{t('equipment.totalGearUnits', { count: totalItemCount })}</span>
              </div>
              {scope === 'current' && (
                <button
                  onClick={() => openAddModal()}
                  className="px-2.5 py-1 rounded bg-accent hover:bg-accent-hover text-white text-[11px] font-black flex items-center gap-1 shadow-xs"
                >
                  <Plus className="w-3.5 h-3.5" /> {t('equipment.addRow')}
                </button>
              )}
            </div>
          </div>
        ) : (
          /* ========================================================================= */
          /* DEPARTMENT RUBRIC CARDS VIEW                                             */
          /* ========================================================================= */
          <div className="flex flex-col gap-3">
            {visibleCategories.map((cat) => {
              const items = groupedItems.get(cat.key) || [];
              if (items.length === 0) return null;

              const rubricTotalQty = items.reduce((sum, item) => {
                const subSum = (item.packageItems || []).reduce((s, p) => s + p.quantity, 0);
                return sum + item.quantity + subSum;
              }, 0);

              return (
                <details key={cat.key} className={`group border-2 rounded-xl overflow-hidden shadow-xs ${cardBg}`}>
                  {/* Rubric Header */}
                  <summary
                    className={`px-3.5 py-2.5 border-b flex items-center justify-between ${
                      'bg-slate-200 dark:bg-slate-950 text-ink border-line-strong'
                    } cursor-pointer list-none [&::-webkit-details-marker]:hidden`}
                  >
                    <div className="flex items-center gap-2">
                      <span className={`p-1.5 rounded-md border ${cat.badgeBg} ${cat.badgeText} ${cat.borderColor}`}>
                        {getCategoryIcon(cat.key, 'w-4 h-4')}
                      </span>
                      <span className="text-xs font-black uppercase tracking-wider text-slate-950 dark:text-slate-100">{t(CATEGORY_LABEL_KEYS[cat.key])}</span>
                      <span className="text-[11px] font-mono font-bold opacity-80">
                        {t('equipment.itemsUnits', { items: items.length, units: rubricTotalQty })}
                      </span>
                      <span className="transition-transform group-open:rotate-90">›</span>
                    </div>

                    {scope === 'current' && (
                      <button
                        onClick={(event) => { event.preventDefault(); event.stopPropagation(); openAddModal(cat.key); }}
                        title={t('equipment.addItemToNamed', { name: t(CATEGORY_LABEL_KEYS[cat.key]) })}
                        aria-label={t('equipment.addItemToNamed', { name: t(CATEGORY_LABEL_KEYS[cat.key]) })}
                        className="p-1.5 rounded text-slate-800 hover:text-sky-700 hover:bg-sky-100 dark:text-slate-400 dark:hover:text-sky-400 dark:hover:bg-sky-500/10 transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    )}
                  </summary>

                  {/* Rubric Items */}
                  <div className="divide-y divide-slate-200 dark:divide-slate-800">
                    {items.map((item) => {
                      const isMaster = 'usedInSetups' in item;
                      const masterItem = isMaster ? (item as MasterEquipmentItem) : null;
                      const isPackage = item.isPackage || (item.packageItems && item.packageItems.length > 0) || item.name.includes('Package');
                      const isExpanded = !!expandedPackages[item.id];
                      const packageItems = item.packageItems || [];

                      return (
                        <div
                          key={item.id}
                          onClick={(e) => handleGearRowClick(e, item)}
                          onDoubleClick={() => {
                            if (scope === 'current') openEditModal(item);
                          }}
                          className={`p-3 flex flex-col gap-2 transition-colors cursor-pointer ${rowBg}`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                {isPackage && (
                                  <button
                                    onClick={() => togglePackageExpand(item.id)}
                                    aria-expanded={isExpanded}
                                    className={`px-2.5 py-1 rounded-lg text-xs font-black transition-all flex items-center gap-1 ${
                                      isExpanded
                                        ? 'bg-accent text-white'
                                        : isLight
                                          ? 'bg-accent hover:bg-accent-hover text-white'
                                          : 'bg-sky-500/20 text-sky-300'
                                    }`}
                                  >
                                    <Package className="w-3.5 h-3.5" />
                                    <span>{isExpanded ? t('equipment.closeKitCap') : t('equipment.openKitCap')}</span>
                                    <span className="font-mono text-[10px] opacity-90">({packageItems.length})</span>
                                    {isExpanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                                  </button>
                                )}

                                {isPackage && scope === 'current' && (
                                  <button
                                    onClick={() => openAddPackageItemModal(item.id)}
                                    className={`px-2.5 py-1 rounded-lg text-[11px] font-black flex items-center gap-1 ${
                                      isLight
                                        ? 'bg-emerald-700 text-white hover:bg-emerald-700'
                                        : 'bg-emerald-600/20 hover:bg-emerald-600 hover:text-white border border-emerald-500/30 text-emerald-300'
                                    }`}
                                  >
                                    <Plus className="w-3.5 h-3.5" />
                                    <span>{t('equipment.addGearToKit')}</span>
                                  </button>
                                )}

                                <span className="text-xs font-black leading-tight text-slate-950 dark:text-slate-100">{catalogNameByEnglish(t, lang, item.name)}</span>
                                {item.isCustom ? (
                                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black border bg-violet-100 dark:bg-violet-500/15 text-violet-950 dark:text-violet-400 border-violet-300 dark:border-violet-500/30`}>
                                    {t('equipment.customBadge')}
                                  </span>
                                ) : (
                                  <span className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-black border bg-accent-soft text-sky-950 dark:text-sky-400 border-sky-300 dark:border-sky-500/30`}>
                                    {t('equipment.canvasBadge')}
                                  </span>
                                )}
                                {item.roleOrFunction && (
                                  <span className={`px-2 py-0.5 rounded text-[10px] font-bold bg-slate-200 dark:bg-slate-500/15 text-slate-950 dark:text-slate-300`}>
                                    {item.roleOrFunction}
                                  </span>
                                )}
                              </div>

                              {/* Brand & Model */}
                              {(item.brand || item.model) && (
                                <div className="text-xs font-mono text-slate-950 dark:text-slate-300 mt-1 flex items-center gap-1.5">
                                  {item.brand && <span className="font-black">{item.brand === 'Generic' ? t('opsTech.genericManufacturer') : catalogNameByEnglish(t, lang, item.brand)}</span>}
                                  {item.brand && item.model && <span>·</span>}
                                  {item.model && <span className="font-bold">{catalogNameByEnglish(t, lang, item.model)}</span>}
                                </div>
                              )}

                              {/* Technical Specs */}
                              {item.specs && (
                                <div className="text-[11px] text-slate-800 dark:text-slate-400 mt-0.5 line-clamp-2 font-medium">
                                  {item.specs.replace('No DMX modes listed', t('opsTech.equipment.noDmxModesListed'))}
                                </div>
                              )}

                              {/* Master Scene Usage Tags */}
                              {masterItem && (
                                <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                                  <span className="text-[10px] font-mono uppercase font-black opacity-80">{t('equipment.usedIn')}</span>
                                  {masterItem.usedInSetups.map((s, sIdx) => (
                                    <span
                                      key={sIdx}
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border bg-violet-100 dark:bg-violet-500/15 text-violet-950 dark:text-violet-300 border-violet-300 dark:border-violet-500/20`}
                                    >
                                      {s.sceneNumber ? t('equipment.sceneShortNamed', { scene: s.sceneNumber }) : s.name} (×{s.quantity})
                                    </span>
                                  ))}
                                  <span className="text-[10px] font-mono font-bold opacity-80 ml-1">
                                    {t('equipment.peakConcurrentInline', { count: masterItem.maxConcurrentQuantity })}
                                  </span>
                                </div>
                              )}
                            </div>

                            {/* Quantity & Actions */}
                            <div className="flex items-center gap-2 flex-shrink-0">
                              {/* Quantity pill / Stepper */}
                              <div className={`flex items-center rounded-lg border overflow-hidden text-xs border-line-strong bg-slate-100 dark:bg-black/40`}>
                                {scope === 'current' && (
                                  <button
                                    onClick={() =>
                                      updateEquipmentItem(item.id, {
                                        quantity: Math.max(1, item.quantity - 1),
                                      })
                                    }
                                    title={t('equipment.decreaseQty')}
                                    aria-label={t('equipment.decreaseQtyNamed', { name: item.name })}
                                    className="px-2 py-0.5 hover:bg-slate-300 dark:hover:bg-slate-500/20 transition-colors font-mono font-black text-slate-950 dark:text-slate-300"
                                  >
                                    -
                                  </button>
                                )}
                                <span className="px-2.5 py-0.5 font-mono font-black text-center min-w-[28px] text-slate-950 dark:text-slate-100">
                                  {item.quantity}
                                </span>
                                {scope === 'current' && (
                                  <button
                                    onClick={() =>
                                      updateEquipmentItem(item.id, {
                                        quantity: item.quantity + 1,
                                      })
                                    }
                                    title={t('equipment.increaseQty')}
                                    aria-label={t('equipment.increaseQtyNamed', { name: item.name })}
                                    className="px-2 py-0.5 hover:bg-slate-300 dark:hover:bg-slate-500/20 transition-colors font-mono font-black text-slate-950 dark:text-slate-300"
                                  >
                                    +
                                  </button>
                                )}
                              </div>

                              {/* Item Actions */}
                              {scope === 'current' && (
                                <div className="flex items-center gap-1">
                                  <button
                                    onClick={() => openEditModal(item)}
                                    title={t('equipment.editItemTitle')}
                                    aria-label={t('equipment.editItemTitle')}
                                    className="p-1.5 rounded hover:bg-sky-100 hover:text-sky-700 dark:hover:bg-sky-500/15 dark:hover:text-sky-400 text-slate-700 dark:text-slate-400 transition-colors"
                                  >
                                    <Edit2 className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() =>
                                      addCustomEquipmentItem({
                                        category: item.category,
                                        name: t('opsTech.equipment.copyName', { name: item.name }),
                                        brand: item.brand,
                                        model: item.model,
                                        quantity: item.quantity,
                                        roleOrFunction: item.roleOrFunction,
                                        specs: item.specs,
                                        notes: item.notes,
                                        isPackage: item.isPackage,
                                        packageItems: item.packageItems ? JSON.parse(JSON.stringify(item.packageItems)) : undefined,
                                      })
                                    }
                                    title={t('equipment.duplicateItem')}
                                    aria-label={t('equipment.duplicateItem')}
                                    className="p-1.5 rounded hover:bg-emerald-100 hover:text-emerald-700 dark:hover:bg-emerald-500/15 dark:hover:text-emerald-400 text-slate-700 dark:text-slate-400 transition-colors"
                                  >
                                    <Copy className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => deleteEquipmentItem(item.id)}
                                    title={t('equipment.removeFromManifest')}
                                    aria-label={t('equipment.removeFromManifest')}
                                    className="p-1.5 rounded hover:bg-rose-100 hover:text-rose-700 dark:hover:bg-rose-500/15 dark:hover:text-rose-400 text-slate-700 dark:text-slate-400 transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              )}
                            </div>
                          </div>

                          {/* Nested Package Items in Card View */}
                          {isPackage && isExpanded && (
                            <div className={`mt-1 pl-3 border-l-4 border-sky-600 flex flex-col gap-2 p-2.5 rounded-r-xl ${isLight ? 'bg-sky-50 border-sky-300' : 'bg-black/30'}`}>
                              <div className="flex items-center justify-between">
                                <span className="text-[11px] font-black uppercase tracking-wider text-sky-950 dark:text-sky-300 font-mono">
                                  {t('equipment.packageKitComponents', { count: packageItems.length })}
                                </span>
                                {scope === 'current' && (
                                  <button
                                    onClick={() => openAddPackageItemModal(item.id)}
                                    className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-700 text-white text-[10px] font-black flex items-center gap-0.5 shadow-xs"
                                  >
                                    <Plus className="w-3 h-3" /> {t('equipment.addGearPlus')}
                                  </button>
                                )}
                              </div>

                              <div className="space-y-1.5">
                                {packageItems.map((sub) => (
                                  <div
                                    key={sub.id}
                                    className={`flex items-center justify-between text-xs px-2.5 py-1.5 rounded-lg border ${
                                      isLight
                                        ? 'bg-white border-slate-300 text-slate-950 shadow-2xs'
                                        : 'bg-slate-900 border-slate-700 text-slate-100'
                                    }`}
                                  >
                                    <div className="flex items-center gap-2">
                                      <span className="font-mono font-black text-sky-700 dark:text-sky-400">x{sub.quantity}</span>
                                      <span className="font-black text-slate-950 dark:text-slate-100">{sub.name}</span>
                                      {sub.brand && <span className="font-semibold text-slate-700 dark:text-slate-300">· {sub.brand}</span>}
                                    </div>
                                    {scope === 'current' && (
                                      <button
                                        onClick={() => deletePackageItem(item.id, sub.id)}
                                        title={t('equipment.removeNamedFromPackage', { name: sub.name })}
                                        aria-label={t('equipment.removeNamedFromPackage', { name: sub.name })}
                                        className="text-slate-600 hover:text-rose-600 p-0.5 dark:text-slate-400 dark:hover:text-rose-400"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    )}
                                  </div>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </details>
              );
            })}
          </div>
        )}
      </div>

      {/* 6. Add / Edit General Item Modal */}
      {isAddModalOpen && (
        <EquipmentItemModal
          fieldId={fieldId}
          isLight={isLight}
          sceneLabel={t('equipment.sceneLabel', { scene: activeSetup.sceneNumber || '1', name: activeSetup.name })}
          form={formData}
          setForm={setFormData}
          editingItem={editingItem}
          availableCameraPackages={availableCameraPackages}
          allowedCategories={visibleCategories.map((cat) => cat.key)}
          brandOptionsFor={brandOptionsFor}
          modelOptionsFor={modelOptionsFor}
          profileById={profileById}
          specsIsDerived={specsIsDerived}
          onSubmit={handleSaveModal}
          onClose={() => setIsAddModalOpen(false)}
        />
      )}

      {/* 7. DEDICATED ADD ITEM TO CAMERA PACKAGE MODAL */}
      {isAddPackageItemModalOpen && (
        <PackageItemModal
          fieldId={fieldId}
          isLight={isLight}
          form={packageFormData}
          setForm={setPackageFormData}
          onSubmit={handleSavePackageItemModal}
          onClose={() => setIsAddPackageItemModalOpen(false)}
        />
      )}
      {/* 8. DMX Universe View Modal */}
      {isUniverseViewOpen && scope === 'current' && (
        <DmxUniverseView onClose={() => setIsUniverseViewOpen(false)} />
      )}
      {isSignalFlowOpen && scope === 'current' && (
        <SignalFlowView onClose={() => setIsSignalFlowOpen(false)} />
      )}

      {dmxPrintOpen &&
        createPortal(
          <div className="dmx-print-host">
            <DmxPatchPrintView
              rows={dmxSheetRows}
              productionTitle={project.title}
              sceneName={activeSetup.name ? `Scene ${activeSetup.sceneNumber || ''}: ${activeSetup.name}` : undefined}
            />
          </div>,
          document.body
        )}
    </div>
  );
};
