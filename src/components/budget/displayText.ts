/**
 * Display-layer localisation for budget domain strings. `deriveBudgetSummary`
 * emits fixed English warnings/details/labels (also CSV/print content), so
 * the panel maps the exact known strings through `t()` and passes
 * user-entered text (roles, departments, notes) through untouched.
 * English `t()` values reproduce the domain wording verbatim.
 */
import type { AppLanguage, I18nKey, I18nParams } from '../../i18n/dictionary';

export type Translate = (key: I18nKey, params?: I18nParams) => string;

const tr = (t: Translate, key: string, params?: I18nParams): string =>
  t(key as I18nKey, params);

const WARNING_KEYS: Record<string, string> = {
  'No shooting days scheduled yet': 'opsTech.budget.warningNoShootDays',
  'Not needed on any scheduled day': 'opsTech.budget.warningNotNeededDay',
  'Its setups are not on any scheduled day': 'opsTech.budget.warningSetupsNotScheduled',
  'This gear is no longer on any plan; remove the rate if it is not coming':
    'opsTech.budget.warningGearNoLonger',
  'Priced over the shooting days, and none are scheduled yet':
    'opsTech.budget.warningPricedNoDays',
};

export const budgetWarningText = (t: Translate, warning: string): string => {
  const key = WARNING_KEYS[warning];
  return key ? tr(t, key) : warning;
};

export const budgetLabelText = (t: Translate, label: string): string =>
  label === 'Untitled line' ? tr(t, 'opsTech.budget.untitledLine') : label;

/** Equipment categories with an existing short label in the dictionary. */
const EQUIPMENT_CATEGORIES = new Set([
  'camera',
  'lighting',
  'grip',
  'audio',
  'power_media',
  'cables',
  'props',
  'expendables',
  'other',
]);

export const equipmentCategoryText = (
  t: Translate,
  lang: AppLanguage,
  category: string,
): string =>
  lang === 'zh' && EQUIPMENT_CATEGORIES.has(category)
    ? t(`equipment.categoryShort.${category}` as I18nKey)
    : category;

/**
 * Entry detail: the fixed "No longer on any plan", an equipment
 * `<category>[ · ×N]` line, or user text (role/department/notes) verbatim.
 * The actuals view appends the already-translated no-rate note after the
 * equipment line, so that suffix shape is handled too.
 */
export const budgetDetailText = (t: Translate, lang: AppLanguage, detail: string): string => {
  if (detail === 'No longer on any plan') return tr(t, 'opsTech.budget.detailNoLonger');
  const m = detail.match(/^([a-z_]+)((?: · ×\d+)?(?: · .+)?)$/);
  if (m && EQUIPMENT_CATEGORIES.has(m[1])) {
    return `${equipmentCategoryText(t, lang, m[1])}${m[2]}`;
  }
  return detail;
};
