import type { I18nKey, I18nParams } from '../../i18n/dictionary';
import type { BreakdownCategory } from '../../domain/script';
import { BREAKDOWN_CATEGORIES } from '../../domain/script';
import type { RevisionColor } from '../../domain/script/revisionColors';
import { REVISION_COLORS } from '../../domain/script/revisionColors';
import type { StripColorKey } from '../../domain/scheduling/stripboardPrint';

/**
 * Display-layer localisation for script domain strings (breakdown category
 * labels, revision colours, strip tones). The domain values stay English —
 * they are stored, printed and exported — only what the interface shows is
 * rebuilt here, with the original as fallback.
 */
export type Translate = (key: I18nKey, params?: I18nParams) => string;

/** Breakdown department labels by category value. */
export const BREAKDOWN_CATEGORY_KEYS: Record<BreakdownCategory, I18nKey> = {
  prop: 'continuity.department.props',
  wardrobe: 'continuity.department.wardrobe',
  makeup: 'scheduleScript.breakdown.makeup',
  vehicle: 'category.vehicles',
  animal: 'scheduleScript.breakdown.animal',
  stunt: 'schedule.stunts',
  sfx: 'scheduleScript.breakdown.sfx',
  vfx: 'scheduleScript.breakdown.vfx',
  sound: 'scheduleScript.breakdown.sound',
  music: 'scheduleScript.breakdown.music',
  extras: 'scheduleScript.breakdown.extras',
  special_equipment: 'scheduleScript.breakdown.specialEquipment',
  other: 'schedule.other',
};

export const breakdownCategoryDisplay = (t: Translate, category: BreakdownCategory): string => {
  const key = BREAKDOWN_CATEGORY_KEYS[category];
  if (key) return t(key);
  return BREAKDOWN_CATEGORIES.find((entry) => entry.value === category)?.label ?? category;
};

/** Revision page-colour names by colour key; later rounds get a round prefix. */
const REVISION_COLOR_KEYS: Record<RevisionColor['key'], I18nKey> = {
  white: 'inspector.white2',
  blue: 'scheduleScript.revision.blue',
  pink: 'inspector.pink',
  yellow: 'scheduleScript.revision.yellow',
  green: 'scheduleScript.revision.green',
  goldenrod: 'scheduleScript.revision.goldenrod',
  buff: 'scheduleScript.revision.buff',
  salmon: 'scheduleScript.revision.salmon',
  cherry: 'scheduleScript.revision.cherry',
};

export const revisionColorDisplay = (t: Translate, color: RevisionColor): string => {
  const name = t(REVISION_COLOR_KEYS[color.key]);
  const round = Math.floor(color.index / REVISION_COLORS.length);
  if (round === 0) return name;
  if (round === 1) return t('scheduleScript.revision.round2', { color: name });
  if (round === 2) return t('scheduleScript.revision.round3', { color: name });
  if (round === 3) return t('scheduleScript.revision.round4', { color: name });
  if (round === 4) return t('scheduleScript.revision.round5', { color: name });
  return t('scheduleScript.revision.roundN', { round: round + 1, color: name });
};

/** Strip-colour legend labels (`STRIP_COLORS[].label`) by colour key. */
const STRIP_TONE_KEYS: Record<StripColorKey, I18nKey> = {
  int_day: 'scheduleScript.strip.intDay',
  ext_day: 'scheduleScript.strip.extDay',
  int_night: 'scheduleScript.strip.intNight',
  ext_night: 'scheduleScript.strip.extNight',
  meal: 'schedule.meal',
  move: 'scheduleScript.strip.companyMove',
  banner: 'scheduleScript.strip.banner',
};

export const stripToneDisplay = (t: Translate, colorKey: StripColorKey): string =>
  t(STRIP_TONE_KEYS[colorKey]);

/** Shot-size codes stay codes; only the one English word localises. */
export const shotSizeDisplay = (t: Translate, size: string): string =>
  size === 'Insert' ? t('scheduleScript.script.insertShot') : size;

/** Singular category word for report table headers (`label.replace(/s$/, '')`). */
const BREAKDOWN_CATEGORY_SINGULAR_KEYS: Partial<Record<BreakdownCategory, I18nKey>> = {
  prop: 'scheduleScript.breakdownSingular.prop',
  vehicle: 'scheduleScript.breakdownSingular.vehicle',
  animal: 'scheduleScript.breakdownSingular.animal',
  stunt: 'scheduleScript.breakdownSingular.stunt',
  sfx: 'scheduleScript.breakdownSingular.sfx',
  vfx: 'scheduleScript.breakdownSingular.vfx',
  extras: 'scheduleScript.breakdownSingular.extras',
};

export const breakdownCategorySingularDisplay = (t: Translate, category: BreakdownCategory): string => {
  const key = BREAKDOWN_CATEGORY_SINGULAR_KEYS[category];
  return key ? t(key) : breakdownCategoryDisplay(t, category);
};

/** Scene label in the revised-draft comparison (`compareScriptRevisions`). */
export const sceneRevisionLabelDisplay = (t: Translate, label: string): string => {
  if (label === 'Unnumbered scene') return t('scheduleScript.script.unnumberedScene');
  const match = /^Scene (\S+) — (.+)$/.exec(label);
  if (match) return t('scheduleScript.strip.sceneHeading', { scene: match[1], heading: match[2] });
  return label;
};
