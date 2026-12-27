import React from 'react';
import { ArrowRight, MapPin, Users } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { charactersPlayedBy } from '../../domain/people/castLinks';
import { primaryButton } from './fields';
import { useLanguage } from '../../i18n/LanguageContext';

interface Entry { id: string; title: string; detail: string; onOpen?: () => void }

const Directory: React.FC<{ entries: Entry[]; empty: string; action: string; icon: React.ReactNode; onOpen: () => void }> = ({ entries, empty, action, icon, onOpen }) => (
  <div className="mx-auto max-w-3xl space-y-3 p-4">
    <button type="button" className={primaryButton} onClick={onOpen}>{action} <ArrowRight className="size-3.5" /></button>
    {entries.length === 0 ? (
      <p className="flex items-center gap-2 text-sm text-ink-muted">{icon} {empty}</p>
    ) : (
      <ul className="divide-y divide-line rounded-xl border border-line">
        {entries.map((entry) => (
          <li key={entry.id}>
            {React.createElement(
              entry.onOpen ? 'button' : 'div',
              entry.onOpen ? { type: 'button', onClick: entry.onOpen, className: 'block w-full px-3 py-2 text-left hover:bg-surface-hover' } : { className: 'px-3 py-2' },
              <span className="block text-sm font-semibold text-ink wrap-anywhere">{entry.title}</span>,
              entry.detail && <span className="block text-xs text-ink-muted wrap-anywhere">{entry.detail}</span>,
            )}
          </li>
        ))}
      </ul>
    )}
  </div>
);

export const LocationsTab: React.FC = () => {
  const { t } = useLanguage();
  const { project } = useFloorPlan();
  const { setActiveRightTab } = useWorkspaceUI();
  return (
    <Directory
      entries={(project.locations ?? []).map((location) => ({ id: location.id, title: location.name, detail: location.address ?? '' }))}
      empty={t('bible.noLocationsYet')}
      action={t('bible.openLocations')}
      icon={<MapPin className="size-4" />}
      onOpen={() => setActiveRightTab('locations')}
    />
  );
};

export const PeopleTab: React.FC = () => {
  const { t } = useLanguage();
  const { project } = useFloorPlan();
  const { setActiveRightTab, openRecord } = useWorkspaceUI();
  return (
    <Directory
      entries={(project.people ?? []).map((person) => ({
        id: person.id,
        title: person.displayName,
        detail: [
          person.role,
          person.department,
          person.age && t('contacts.actorAgeValue', { age: person.age }),
          ...charactersPlayedBy(project, person.id).map(({ character }) => t('contacts.playsCharacter', { name: character.canonicalName })),
        ].filter(Boolean).join(' · '),
        onOpen: () => openRecord({ kind: 'person', id: person.id }),
      }))}
      empty={t('bible.noPeopleYet')}
      action={t('bible.openContacts')}
      icon={<Users className="size-4" />}
      onOpen={() => setActiveRightTab('contacts')}
    />
  );
};
