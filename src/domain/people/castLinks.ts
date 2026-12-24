/**
 * Reads across the Person <-> Character link. Actor facts stay on the `Person`,
 * character facts on the `CharacterProfile`; screens read both from here and
 * never copy one onto the other.
 */
import type { Project } from '../../types';
import type { CharacterProfile } from '../client/types';
import type { Character } from '../script/types';
import type { HeadshotFraming } from './headshot';
import type { CastAssignment } from './types';

export interface PlayedCharacter {
  character: Character;
  assignment: CastAssignment;
  profile?: CharacterProfile;
}

/** The characters a person plays, in cast-number order. Pass the on-screen catalogue to include script-only cues. */
export const charactersPlayedBy = (
  project: Pick<Project, 'castAssignments' | 'characterProfiles' | 'characters'>,
  personId: string,
  catalog: readonly Character[] = project.characters ?? [],
): PlayedCharacter[] =>
  (project.castAssignments ?? [])
    .filter((assignment) => assignment.personId === personId)
    .sort((a, b) => a.castNumber - b.castNumber)
    .flatMap((assignment) => {
      const character = catalog.find((item) => item.id === assignment.characterId);
      const profile = project.characterProfiles?.find((item) => item.characterId === assignment.characterId);
      return character ? [{ character, assignment, profile }] : [];
    });

export interface Portrait {
  assetId?: string;
  framing?: HeadshotFraming;
}

/** The actor's headshot, else the first reference image of a character they play. */
export const personPortrait = (
  project: Pick<Project, 'castAssignments' | 'characterProfiles' | 'people'>,
  personId: string,
): Portrait => {
  const person = project.people?.find((item) => item.id === personId);
  if (person?.headshotAssetId) return { assetId: person.headshotAssetId, framing: person.headshotFraming };
  for (const assignment of project.castAssignments ?? []) {
    if (assignment.personId !== personId) continue;
    const assetId = project.characterProfiles?.find((item) => item.characterId === assignment.characterId)?.imageIds?.[0];
    if (assetId) return { assetId };
  }
  return {};
};

/** The character's portrait image, else the headshot of whoever plays them. */
export const characterPortrait = (
  project: Pick<Project, 'castAssignments' | 'characterProfiles' | 'people'>,
  characterId: string,
): Portrait => {
  const own = project.characterProfiles?.find((item) => item.characterId === characterId)?.imageIds?.[0];
  if (own) return { assetId: own };
  const personId = project.castAssignments?.find((item) => item.characterId === characterId)?.personId;
  const person = project.people?.find((item) => item.id === personId);
  return person?.headshotAssetId ? { assetId: person.headshotAssetId, framing: person.headshotFraming } : {};
};
