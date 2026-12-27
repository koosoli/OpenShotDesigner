import type { I18nKey, I18nParams } from '../../i18n/dictionary';

type Translate = (key: I18nKey, params?: I18nParams) => string;

/** Display mapping for common stored crew role names; unknown roles pass through. */
const ROLE_KEYS: Record<string, I18nKey> = {
  Director: 'shell.role.director',
  'Director of Photography': 'shell.role.dop',
  '1st Assistant Director': 'shell.role.firstAd',
  Producer: 'shell.role.producer',
  Gaffer: 'shell.role.gaffer',
  'Key Grip': 'shell.role.keyGrip',
  'Production Sound Mixer': 'shell.role.soundMixer',
  'Script Supervisor': 'shell.role.scriptSupervisor',
};

export const displayRole = (t: Translate, role: string): string => {
  const lead = role.match(/^Lead — (.+)$/);
  if (lead) return t('shell.role.lead', { character: lead[1] });
  const key = ROLE_KEYS[role];
  return key ? t(key) : role;
};
