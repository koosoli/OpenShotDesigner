/**
 * Character records for the bible.
 *
 * Added and renamed characters live in the persisted catalogue
 * (`project.characters`), which script derivation merges into and never prunes
 * (`mergeCharacterCatalogs`). A rename keeps the old name as an alias so cues
 * already in the script stay attached to the same id.
 */
import type { Project } from '../../types';
import type { CommandResult } from '../commands/types';
import { commandTimestamp } from '../commands/types';
import { setProjectSectionCommand } from '../commands/projectSection';
import { mergeCharacterCatalogs, normalizeCharacterName } from '../script/logic';
import type { Character, ScriptScene } from '../script/types';
import type { CharacterProfile } from './types';

const nameKey = (value: string): string => value.replace(/\s+/g, ' ').trim().toLowerCase();

const cleanName = (value: string): string => value.replace(/\s+/g, ' ').trim().toUpperCase();

/** Why `name` cannot be used, or null when it can. `selfId` is the character being renamed. */
export const characterNameError = (
  catalog: readonly Character[],
  name: string,
  selfId?: string,
): string | null => {
  const key = nameKey(name);
  if (!key) return 'Enter a name.';
  const clash = catalog.find((character) =>
    character.id !== selfId &&
    [character.canonicalName, ...character.aliases].some((candidate) => nameKey(candidate) === key));
  return clash ? `"${clash.canonicalName}" already uses that name.` : null;
};

export interface CharacterNameInput {
  /** The catalogue on screen (persisted plus script-discovered), persisted with the change. */
  catalog: Character[];
  characterId: string;
  name: string;
}

export const addCharacterCommand = (project: Project, input: CharacterNameInput): CommandResult => {
  const characters = mergeCharacterCatalogs(project.characters ?? [], input.catalog);
  const error = characterNameError(characters, input.name);
  if (error) throw new Error(`addCharacter: ${error}`);
  const name = cleanName(input.name);
  return {
    project: { ...project, characters: [...characters, { id: input.characterId, canonicalName: name, aliases: [] }] },
    meta: { type: 'addCharacter', entityId: input.characterId, timestamp: commandTimestamp(), description: `Add character ${name}` },
  };
};

export const renameCharacterCommand = (project: Project, input: CharacterNameInput): CommandResult => {
  const characters = mergeCharacterCatalogs(project.characters ?? [], input.catalog);
  const current = characters.find((character) => character.id === input.characterId);
  if (!current) throw new Error(`renameCharacter: unknown character id "${input.characterId}".`);
  const error = characterNameError(characters, input.name, current.id);
  if (error) throw new Error(`renameCharacter: ${error}`);
  const name = cleanName(input.name);
  const aliases = [current.canonicalName, ...current.aliases].filter(
    (alias, index, all) => nameKey(alias) !== nameKey(name) && all.findIndex((other) => nameKey(other) === nameKey(alias)) === index,
  );
  return {
    project: {
      ...project,
      characters: characters.map((character) => (character.id === current.id ? { ...character, canonicalName: name, aliases } : character)),
    },
    meta: { type: 'renameCharacter', entityId: current.id, timestamp: commandTimestamp(), description: `Rename ${current.canonicalName} to ${name}` },
  };
};

/** The whole profile list with one character's profile patched (created if absent). */
export const patchProfile = (
  profiles: readonly CharacterProfile[] | undefined,
  characterId: string,
  patch: Partial<Omit<CharacterProfile, 'characterId'>>,
): CharacterProfile[] => {
  const list = profiles ?? [];
  if (!list.some((profile) => profile.characterId === characterId)) return [...list, { characterId, ...patch }];
  return list.map((profile) => (profile.characterId === characterId ? { ...profile, ...patch } : profile));
};

export interface SaveProfileInput {
  catalog: Character[];
  characterId: string;
  patch: (current: CharacterProfile | undefined) => Partial<Omit<CharacterProfile, 'characterId'>>;
  description: string;
}

/**
 * Write a profile and, in the same undo step, persist a character that so far
 * only exists as a script cue, so the profile never points at a throwaway id.
 */
export const saveProfileCommand = (project: Project, input: SaveProfileInput): CommandResult => {
  const persisted = project.characters?.some((character) => character.id === input.characterId);
  const current = project.characterProfiles?.find((profile) => profile.characterId === input.characterId);
  return setProjectSectionCommand(
    persisted ? project : { ...project, characters: mergeCharacterCatalogs(project.characters ?? [], input.catalog) },
    {
      sections: { characterProfiles: patchProfile(project.characterProfiles, input.characterId, input.patch(current)) },
      description: input.description,
    },
  );
};

/** What is still blank on a character, for the hint in the list. */
export const characterGaps = (profile: CharacterProfile | undefined, isCast: boolean): string[] => [
  ...(isCast ? [] : ['actor']),
  ...(profile?.age?.trim() ? [] : ['character age']),
  ...(profile?.description?.trim() ? [] : ['description']),
  ...(profile?.backstory?.trim() ? [] : ['backstory']),
  ...(profile?.arc?.trim() ? [] : ['arc']),
  ...(profile?.imageIds?.length ? [] : ['reference image']),
];
export const CHARACTER_FIELD_COUNT = 6;

export interface CharacterSceneAppearance {
  sceneId: string;
  sceneNumber: string;
  heading: string;
  speaks: boolean;
}

const escapeRegExp = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Scenes the character is in: "speaks" when they have a cue there, otherwise
 * "appears" when an action line names them. A lower-case match is ignored, so a
 * character called BILL is not found in "pays the bill".
 */
export const characterSceneAppearances = (
  lines: ReadonlyArray<{ id: string; type?: string; text: string }>,
  scenes: readonly ScriptScene[],
  character: Character,
): CharacterSceneAppearance[] => {
  const names = [...new Set(
    [character.canonicalName, ...character.aliases]
      .map((name) => nameKey(normalizeCharacterName(name).canonicalName))
      .filter(Boolean),
  )];
  if (names.length === 0) return [];
  const pattern = new RegExp(
    `(?<![\\p{L}\\p{N}])(?:${names.map(escapeRegExp).join('|')})(?![\\p{L}\\p{N}])`,
    'giu',
  );
  const mentioned = new Set<string>();
  let sceneId: string | undefined;
  for (const line of lines) {
    if (line.type === 'scene') sceneId = line.id;
    else if (line.type === 'action' && sceneId) {
      const found = line.text.replace(/\s+/g, ' ').match(pattern);
      if (found?.some((match) => match !== match.toLowerCase())) mentioned.add(sceneId);
    }
  }
  return scenes
    .filter((scene) => !scene.omitted && (scene.characterIds.includes(character.id) || mentioned.has(scene.id)))
    .map((scene) => ({
      sceneId: scene.id,
      sceneNumber: scene.sceneNumber,
      heading: scene.heading,
      speaks: scene.characterIds.includes(character.id),
    }));
};
