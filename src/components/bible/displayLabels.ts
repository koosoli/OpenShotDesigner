import type { I18nKey, I18nParams } from '../../i18n/dictionary';

export type Translate = (key: I18nKey, params?: I18nParams) => string;

/**
 * Character-name validation messages (`characterNameError`) as shown in the
 * notice dialog; the domain wording stays the fallback.
 */
export const characterNameErrorDisplay = (t: Translate, error: string): string => {
  if (error === 'Enter a name.') return t('scheduleScript.bible.enterName');
  const match = /^"(.+)" already uses that name\.$/.exec(error);
  if (match) return t('scheduleScript.bible.nameTaken', { name: match[1] });
  return error;
};
