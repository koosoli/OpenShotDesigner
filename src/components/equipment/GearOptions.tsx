import React from 'react';
import type { EquipmentCategory } from '../../types';
import type { GearBrandOption, GearModelOption } from '../../domain/fixtures';
import { useLanguage } from '../../i18n/LanguageContext';
import { catalogNameByEnglish } from '../../i18n/catalogDisplay';

/**
 * Only the lighting department has a real-fixture database behind it. Every
 * other category gets an empty profile list, which makes the merge helpers
 * fall through to the curated department names unchanged.
 */
export const usesFixtureDatabase = (category: EquipmentCategory): boolean => category === 'lighting';

/** `<optgroup>`s separating the curated department names from database entries. */
export const BrandOptions: React.FC<{ options: GearBrandOption[] }> = ({ options }) => {
  const { t, lang } = useLanguage();
  const department = options.filter((option) => option.fromDepartment);
  const database = options.filter((option) => !option.fromDepartment);
  const optionClass = 'bg-white text-slate-950 dark:bg-slate-800 dark:text-slate-100 font-bold';
  const label = (option: GearBrandOption) => {
    const brand = catalogNameByEnglish(t, lang, option.brand);
    return option.profileCount > 0 ? `${brand} (${option.profileCount})` : brand;
  };
  if (database.length === 0) {
    return (
      <>
        {department.map((option) => (
          <option key={option.brand} value={option.brand} className={optionClass}>
            {label(option)}
          </option>
        ))}
      </>
    );
  }
  return (
    <>
      <optgroup label={t('equipment.departmentCatalog')}>
        {department.map((option) => (
          <option key={option.brand} value={option.brand} className={optionClass}>
            {label(option)}
          </option>
        ))}
      </optgroup>
      <optgroup label={t('equipment.fixtureDatabaseMakers', { count: database.length })}>
        {database.map((option) => (
          <option key={option.brand} value={option.brand} className={optionClass}>
            {label(option)}
          </option>
        ))}
      </optgroup>
    </>
  );
};

/** Model options, marking the ones that carry database data with a ◆. */
export const ModelOptions: React.FC<{ options: GearModelOption[] }> = ({ options }) => {
  const { t, lang } = useLanguage();
  const optionClass = 'bg-white text-slate-950 dark:bg-slate-800 dark:text-slate-100 font-bold';
  const linked = options.filter((option) => option.profile);
  const plain = options.filter((option) => !option.profile);
  if (linked.length === 0) {
    return (
      <>
        {plain.map((option) => (
          <option key={option.model} value={option.model} className={optionClass}>
            {catalogNameByEnglish(t, lang, option.model)}
          </option>
        ))}
      </>
    );
  }
  return (
    <>
      <optgroup label={t('equipment.fixtureDatabaseDmx')}>
        {linked.map((option) => (
          <option key={option.model} value={option.model} className={optionClass}>
            {option.profile!.modes.length > 0
              ? t(option.profile!.modes.length === 1 ? 'equipment.dmxModeOne' : 'equipment.dmxModeMany', { model: catalogNameByEnglish(t, lang, option.model), count: option.profile!.modes.length })
              : `◆ ${catalogNameByEnglish(t, lang, option.model)}`}
          </option>
        ))}
      </optgroup>
      {plain.length > 0 && (
        <optgroup label={t('equipment.departmentCatalogNameOnly')}>
          {plain.map((option) => (
            <option key={option.model} value={option.model} className={optionClass}>
              {catalogNameByEnglish(t, lang, option.model)}
            </option>
          ))}
        </optgroup>
      )}
    </>
  );
};
