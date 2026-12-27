import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { assignCastCommand } from '../../domain/commands/people';
import { charactersPlayedBy, type Person } from '../../domain/people';
import type { Character } from '../../domain/script/types';
import { useLanguage } from '../../i18n/LanguageContext';

/** The characters a person plays. Character facts are shown here and edited in the Bible. */
export const PersonRoles: React.FC<{ person: Person; catalog: Character[] }> = ({ person, catalog }) => {
  const { t } = useLanguage();
  const { project, runCommand } = useFloorPlan();
  const { openRecord } = useWorkspaceUI();
  const played = charactersPlayedBy(project, person.id, catalog);
  const others = catalog.filter((character) => !played.some((role) => role.character.id === character.id));
  const assign = (characterId: string, personId: string) =>
    runCommand(assignCastCommand, { characterId, personId, characters: catalog }, { domain: 'people' });

  if (catalog.length === 0) return null;
  return (
    <section aria-label={t('contacts.charactersPlayedBy', { name: person.displayName })} className="space-y-2 rounded-xl border border-line bg-surface p-3">
      <h4 className="text-xs font-bold">{t('contacts.plays')}</h4>
      {played.length === 0 && <p className="text-xs text-ink-muted">{t('contacts.noCharacterYet')}</p>}
      <ul className="space-y-2">
        {played.map(({ character, profile }) => (
          <li key={character.id} className="rounded-lg border border-line px-2.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto font-semibold">
                {t('contacts.playsCharacter', { name: character.canonicalName })}
                {profile?.age && <span className="font-normal text-ink-muted">{t('contacts.characterAgeSuffix', { age: profile.age })}</span>}
              </span>
              <button type="button" onClick={() => openRecord({ kind: 'character', id: character.id })} className="flex items-center gap-1 font-semibold text-accent-ink hover:underline">
                {t('contacts.openInBible')} <ArrowRight className="size-3" />
              </button>
              <button type="button" aria-label={t('contacts.unassignCharacter', { name: character.canonicalName })} title={t('contacts.unassign')} onClick={() => assign(character.id, '')} className="rounded p-1 hover:bg-surface-hover">
                <X className="size-3" />
              </button>
            </div>
            {profile?.description && <p className="mt-1 line-clamp-2 text-ink-muted">{profile.description}</p>}
            {profile?.arc && <p className="mt-1 line-clamp-2 text-ink-muted">{t('contacts.arc', { arc: profile.arc })}</p>}
          </li>
        ))}
      </ul>
      {others.length > 0 && (
        <select aria-label={t('contacts.assignCharacter')} value="" onChange={(event) => { if (event.target.value) assign(event.target.value, person.id); }} className="min-h-[34px] w-full rounded-md border border-line bg-field px-2 py-1 text-xs">
          <option value="">{t('contacts.assignCharacterEllipsis')}</option>
          {others.map((character) => {
            const holder = project.people?.find((item) => item.id === project.castAssignments?.find((cast) => cast.characterId === character.id)?.personId);
            return <option key={character.id} value={character.id}>{holder ? t('contacts.characterNowHolder', { character: character.canonicalName, holder: holder.displayName }) : character.canonicalName}</option>;
          })}
        </select>
      )}
    </section>
  );
};
