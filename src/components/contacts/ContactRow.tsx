import { BookOpen, Mail, Phone } from 'lucide-react';
import { callSheetPhone, usesProductionPhone, type Person, type PersonKind, type PlayedCharacter, type Portrait } from '../../domain/people';
import { PersonAvatar } from './PersonAvatar';
import { useLanguage } from '../../i18n/LanguageContext';
import { displayRole } from './roleLabels';
import type { I18nKey } from '../../i18n/dictionary';

const KIND_LABEL_KEYS: Record<PersonKind, I18nKey> = {
  crew: 'contacts.kind.crew',
  cast: 'contacts.kind.cast',
  talent: 'contacts.kind.talent',
  contact: 'contacts.kind.contact',
  client: 'contacts.kind.client',
  artist: 'contacts.kind.artist',
  other: 'contacts.kind.other',
};

const kindTint: Record<PersonKind, string> = {
  crew: 'bg-accent-soft text-accent-ink',
  cast: 'bg-ok-soft text-ok',
  talent: 'bg-ok-soft text-ok',
  contact: 'bg-surface-muted text-ink-soft',
  client: 'bg-violet-500/10 text-violet-800 dark:text-violet-200',
  artist: 'bg-pink-500/10 text-pink-800 dark:text-pink-200',
  other: 'bg-surface-muted text-ink-soft',
};

/** Contact links are independent keyboard targets, outside the edit button. */
export function ContactRow({ person, onEdit, roles, portrait, onOpenCharacter, hideContactDetails = false }: {
  person: Person;
  onEdit: () => void;
  /** Leader managing permissions without a contacts grant: no phone/email. */
  hideContactDetails?: boolean;
  roles: PlayedCharacter[];
  portrait: Portrait;
  onOpenCharacter: (characterId: string) => void;
}) {
  const { t } = useLanguage();
  const phone = callSheetPhone(person);
  const production = usesProductionPhone(person);
  const kind = person.kind ?? 'other';
  return (
    <div className="flex items-center rounded-xl border border-line bg-surface hover:border-line-strong pr-2">
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left p-3 flex items-center gap-3">
        <PersonAvatar person={{ ...person, headshotAssetId: portrait.assetId, headshotFraming: portrait.framing }} size={36} fallbackClassName={kindTint[kind]} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold wrap-anywhere">{person.displayName}</span>
            <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${kindTint[kind]}`}>{t(KIND_LABEL_KEYS[kind])}</span>
          </span>
          <span className="block text-xs text-ink-muted truncate">
            {[person.role ? displayRole(t, person.role) : person.role, person.company, person.age && t('contacts.actorAgeValue', { age: person.age })].filter(Boolean).join(' · ') || '—'}
          </span>
          {roles.map(({ character, profile }) => (
            <span key={character.id} className="block text-xs text-ink-soft wrap-anywhere">
              {t('contacts.playsCharacter', { name: character.canonicalName })}{profile?.age ? t('contacts.characterAgeSuffix', { age: profile.age }) : ''}
            </span>
          ))}
        </span>
      </button>
      {roles.map(({ character }) => (
        <button key={character.id} type="button" onClick={() => onOpenCharacter(character.id)} aria-label={t('contacts.openInBibleFor', { name: character.canonicalName })} title={t('contacts.openInBibleFor', { name: character.canonicalName })} className="p-2.5 rounded-lg hover:bg-surface-hover">
          <BookOpen className="size-4 text-accent-ink" />
        </button>
      ))}
      {phone && !hideContactDetails && <a href={`tel:${phone.replace(/\s+/g, '')}`} aria-label={t('contacts.callPerson', { name: person.displayName })}
        title={production ? t('contacts.productionNumberTitle', { phone }) : phone}
        className="p-2.5 rounded-lg hover:bg-surface-hover">
        <Phone className={`size-4 ${production ? 'text-warn' : 'text-ok'}`} />
      </a>}
      {person.email && !hideContactDetails && <a href={`mailto:${person.email}`} aria-label={t('contacts.emailPerson', { name: person.displayName })}
        title={person.email} className="p-2.5 rounded-lg hover:bg-surface-hover">
        <Mail className="size-4 text-accent-ink" />
      </a>}
    </div>
  );
}
