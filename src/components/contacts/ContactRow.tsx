import { Mail, Phone } from 'lucide-react';
import { callSheetPhone, usesProductionPhone, PERSON_KIND_LABELS, type Person, type PersonKind } from '../../domain/people';
import { PersonAvatar } from './PersonAvatar';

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
export function ContactRow({ person, onEdit }: { person: Person; onEdit: () => void }) {
  const phone = callSheetPhone(person);
  const production = usesProductionPhone(person);
  const kind = person.kind ?? 'other';
  return (
    <div className="flex items-center rounded-xl border border-line bg-surface hover:border-line-strong pr-2">
      <button type="button" onClick={onEdit} className="min-w-0 flex-1 text-left p-3 flex items-center gap-3">
        <PersonAvatar person={person} size={36} fallbackClassName={kindTint[kind]} />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-semibold wrap-anywhere">{person.displayName}</span>
            <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${kindTint[kind]}`}>{PERSON_KIND_LABELS[kind]}</span>
          </span>
          <span className="block text-xs text-ink-muted truncate">{[person.role, person.company].filter(Boolean).join(' · ') || '—'}</span>
        </span>
      </button>
      {phone && <a href={`tel:${phone.replace(/\s+/g, '')}`} aria-label={`Call ${person.displayName}`}
        title={production ? `${phone} — production number, used on call sheets` : phone}
        className="p-2.5 rounded-lg hover:bg-surface-hover">
        <Phone className={`size-4 ${production ? 'text-warn' : 'text-ok'}`} />
      </a>}
      {person.email && <a href={`mailto:${person.email}`} aria-label={`Email ${person.displayName}`}
        title={person.email} className="p-2.5 rounded-lg hover:bg-surface-hover">
        <Mail className="size-4 text-accent-ink" />
      </a>}
    </div>
  );
}
