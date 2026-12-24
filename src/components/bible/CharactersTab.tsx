import React, { useEffect, useMemo, useState } from 'react';
import { Plus, User, Users } from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { characterPortrait } from '../../domain/people/castLinks';
import { createId } from '../../domain/ids';
import { addCharacterCommand, CHARACTER_FIELD_COUNT, characterGaps, characterNameError, characterSceneAppearances } from '../../domain/client/bibleCharacters';
import { cachedScriptBreakdown } from '../../domain/script/breakdownCache';
import { characterScriptStats } from '../../domain/script/characterStats';
import type { ScriptLine } from '../../types';
import { EmptyState } from '../common/EmptyState';
import { ProjectImage } from '../common/ProjectImage';
import { useDialogs } from '../dialog/DialogProvider';
import { CharacterDetail } from './CharacterDetail';
import { control, primaryButton } from './fields';

const NO_LINES: ScriptLine[] = [];
const NO_PAGES: ReadonlyMap<string, string> = new Map();

export const CharactersTab: React.FC = () => {
  const { project, runCommand } = useFloorPlan();
  const { prompt, notice } = useDialogs();
  const { recordFocus, clearRecordFocus } = useWorkspaceUI();
  const focusId = recordFocus?.kind === 'character' ? recordFocus.id : null;
  const [selectedId, setSelectedId] = useState<string | null>(focusId);
  useEffect(() => { if (focusId) clearRecordFocus(); }, [focusId, clearRecordFocus]);
  const [query, setQuery] = useState('');
  const lines = project.scriptLines ?? NO_LINES;
  const breakdown = cachedScriptBreakdown(lines, project.characters, project.locations, project.screenplayLayout);
  const { characters, scenes } = breakdown;

  const rows = useMemo(() => {
    const stats = characterScriptStats(lines, characters, scenes, NO_PAGES);
    return characters
      .map((character) => ({
        character,
        speeches: stats.get(character.id)?.speeches ?? 0,
        words: stats.get(character.id)?.words ?? 0,
        scenes: characterSceneAppearances(lines, scenes, character),
      }))
      .sort((a, b) => b.speeches - a.speeches || a.character.canonicalName.localeCompare(b.character.canonicalName));
  }, [lines, characters, scenes]);

  const add = async () => {
    const name = await prompt({ title: 'Add character', label: 'Character name', confirmLabel: 'Add' });
    if (name === null) return;
    const error = characterNameError(characters, name);
    if (error) {
      await notice({ title: 'Character not added', message: error });
      return;
    }
    const characterId = createId('char');
    runCommand(addCharacterCommand, { catalog: characters, characterId, name }, { domain: 'project' });
    setSelectedId(characterId);
    setQuery('');
  };

  if (rows.length === 0) {
    return (
      <div className="p-4">
        <EmptyState icon={<Users className="size-6" />} title="No characters yet" offerExamples={false} action={{ label: 'Add character', onClick: () => void add() }}>
          Characters who speak in the script appear here by themselves. You can also add the ones who never say a word.
        </EmptyState>
      </div>
    );
  }

  const selected = rows.find((row) => row.character.id === selectedId);
  // Wide layouts always show someone; narrow ones start on the list.
  const shown = selected ?? rows[0];
  const visible = rows.filter((row) => row.character.canonicalName.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <div className="flex h-full min-h-0">
      <aside aria-label="Characters" className={`min-h-0 w-full flex-col border-line @2xl:flex @2xl:w-64 @2xl:shrink-0 @2xl:border-r ${selected ? 'hidden' : 'flex'}`}>
        <div className="flex items-center gap-2 border-b border-line p-2">
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} aria-label="Find character" placeholder={`Find in ${rows.length}`} className={control} />
          <button type="button" className={`${primaryButton} shrink-0`} onClick={() => void add()}><Plus className="size-3.5" /> Add</button>
        </div>
        <ul className="min-h-0 flex-1 overflow-auto p-1.5">
          {visible.map(({ character, speeches, scenes: appearances }) => {
            const assignment = project.castAssignments?.find((item) => item.characterId === character.id);
            const actor = project.people?.find((person) => person.id === assignment?.personId);
            const profile = project.characterProfiles?.find((item) => item.characterId === character.id);
            const gaps = characterGaps(profile, !!actor);
            const done = CHARACTER_FIELD_COUNT - gaps.length;
            const current = character.id === shown.character.id;
            const count = appearances.length;
            return (
              <li key={character.id}>
                <button
                  type="button"
                  aria-current={current ? 'true' : undefined}
                  onClick={() => setSelectedId(character.id)}
                  className={`flex w-full items-center gap-2.5 rounded-lg p-2 text-left hover:bg-surface-hover ${current ? '@2xl:bg-accent-soft' : ''}`}
                >
                  <span className="grid size-9 shrink-0 place-items-center overflow-hidden rounded-full bg-surface-sunken text-ink-muted">
                    <ProjectImage imageRef={characterPortrait(project, character.id).assetId} alt="" className="size-full object-cover" fallback={<User className="size-4" />} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink">
                      {assignment && <span className="mr-1.5 text-xs font-normal tabular-nums text-ink-muted">{assignment.castNumber}</span>}
                      {character.canonicalName}
                    </span>
                    <span className="block truncate text-xs text-ink-muted">
                      {actor ? actor.displayName : 'Not cast'} · {count ? `${speeches} ${speeches === 1 ? 'speech' : 'speeches'}, ${count} ${count === 1 ? 'scene' : 'scenes'}` : 'Not in script'}
                    </span>
                  </span>
                  <span
                    title={gaps.length ? `Missing: ${gaps.join(', ')}` : 'Complete'}
                    className={`shrink-0 text-[10px] tabular-nums ${gaps.length ? 'text-ink-muted' : 'font-bold text-emerald-600 dark:text-emerald-400'}`}
                  >
                    {done}/{CHARACTER_FIELD_COUNT}
                    <span className="sr-only">{gaps.length ? ` filled, missing ${gaps.join(', ')}` : ' complete'}</span>
                  </span>
                </button>
              </li>
            );
          })}
          {visible.length === 0 && <li className="p-2 text-xs text-ink-muted">No character matches.</li>}
        </ul>
      </aside>
      <div className={`min-h-0 min-w-0 flex-1 overflow-auto @2xl:block ${selected ? 'block' : 'hidden'}`}>
        <CharacterDetail
          key={shown.character.id}
          character={shown.character}
          catalog={characters}
          appearances={shown.scenes}
          speeches={shown.speeches}
          words={shown.words}
          onBack={() => setSelectedId(null)}
        />
      </div>
    </div>
  );
};
