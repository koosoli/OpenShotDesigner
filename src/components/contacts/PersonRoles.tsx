import React from 'react';
import { ArrowRight, X } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { assignCastCommand } from '../../domain/commands/people';
import { charactersPlayedBy, type Person } from '../../domain/people';
import type { Character } from '../../domain/script/types';

/** The characters a person plays. Character facts are shown here and edited in the Bible. */
export const PersonRoles: React.FC<{ person: Person; catalog: Character[] }> = ({ person, catalog }) => {
  const { project, runCommand } = useFloorPlan();
  const { openRecord } = useWorkspaceUI();
  const played = charactersPlayedBy(project, person.id, catalog);
  const others = catalog.filter((character) => !played.some((role) => role.character.id === character.id));
  const assign = (characterId: string, personId: string) =>
    runCommand(assignCastCommand, { characterId, personId, characters: catalog }, { domain: 'people' });

  if (catalog.length === 0) return null;
  return (
    <section aria-label={`Characters played by ${person.displayName}`} className="space-y-2 rounded-xl border border-line bg-surface p-3">
      <h4 className="text-xs font-bold">Plays</h4>
      {played.length === 0 && <p className="text-xs text-ink-muted">No character yet.</p>}
      <ul className="space-y-2">
        {played.map(({ character, profile }) => (
          <li key={character.id} className="rounded-lg border border-line px-2.5 py-2 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="mr-auto font-semibold">
                Plays {character.canonicalName}
                {profile?.age && <span className="font-normal text-ink-muted">, character age {profile.age}</span>}
              </span>
              <button type="button" onClick={() => openRecord({ kind: 'character', id: character.id })} className="flex items-center gap-1 font-semibold text-accent-ink hover:underline">
                Open in Bible <ArrowRight className="size-3" />
              </button>
              <button type="button" aria-label={`Unassign ${character.canonicalName}`} title="Unassign" onClick={() => assign(character.id, '')} className="rounded p-1 hover:bg-surface-hover">
                <X className="size-3" />
              </button>
            </div>
            {profile?.description && <p className="mt-1 line-clamp-2 text-ink-muted">{profile.description}</p>}
            {profile?.arc && <p className="mt-1 line-clamp-2 text-ink-muted">Arc: {profile.arc}</p>}
          </li>
        ))}
      </ul>
      {others.length > 0 && (
        <select aria-label="Assign a character" value="" onChange={(event) => { if (event.target.value) assign(event.target.value, person.id); }} className="min-h-[34px] w-full rounded-md border border-line bg-field px-2 py-1 text-xs">
          <option value="">Assign a character…</option>
          {others.map((character) => {
            const holder = project.people?.find((item) => item.id === project.castAssignments?.find((cast) => cast.characterId === character.id)?.personId);
            return <option key={character.id} value={character.id}>{holder ? `${character.canonicalName} (now ${holder.displayName})` : character.canonicalName}</option>;
          })}
        </select>
      )}
    </section>
  );
};
