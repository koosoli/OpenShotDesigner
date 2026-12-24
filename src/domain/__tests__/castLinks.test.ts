import { describe, expect, it } from 'vitest';
import type { Project } from '../../types';
import { resolveOnCamera, saveAsContactCommand } from '../client/release';
import { patchPersonCommand } from '../commands/collections';
import { castNewActorCommand, removePersonCommand } from '../commands/people';
import { characterPortrait, charactersPlayedBy, parsePeopleCsv, peopleToCsv, personPortrait } from '../people';

const base = {
  characters: [{ id: 'c1', canonicalName: 'MARA', aliases: [] }],
  characterProfiles: [{ characterId: 'c1', age: '30s' }],
} as unknown as Project;

describe('cast links', () => {
  it('casts a new actor in one step and keeps actor and character age apart', () => {
    const { project } = castNewActorCommand(base, { characterId: 'c1', personId: 'p1', name: 'Ana Ruiz', age: '42' });
    expect(project.people).toEqual([{ id: 'p1', displayName: 'Ana Ruiz', kind: 'cast', department: 'Cast', age: '42' }]);
    const [role] = charactersPlayedBy(project, 'p1');
    expect([role.character.canonicalName, role.profile?.age]).toEqual(['MARA', '30s']);
  });

  it('falls back between headshot and character portrait without copying', () => {
    const cast = castNewActorCommand(base, { characterId: 'c1', personId: 'p1', name: 'Ana' }).project;
    const withHeadshot = patchPersonCommand(cast, { personId: 'p1', updates: { headshotAssetId: 'face' } }).project;
    expect(characterPortrait(withHeadshot, 'c1').assetId).toBe('face');
    const withReference = { ...cast, characterProfiles: [{ characterId: 'c1', imageIds: ['ref'] }] };
    expect(personPortrait(withReference, 'p1').assetId).toBe('ref');
    expect(withReference.people?.[0].headshotAssetId).toBeUndefined();
  });

  it('lets a linked on-camera entry follow its contact, and keeps the last values when the contact goes', () => {
    const start = { onCamera: [{ id: 'o1', name: 'Sam', role: 'Baker', release: 'signed' }] } as Project;
    const linked = saveAsContactCommand(start, { id: 'o1', personId: 'p1' }).project;
    const renamed = patchPersonCommand(linked, { personId: 'p1', updates: { displayName: 'Sam Ortiz', role: 'Head baker' } }).project;
    expect(resolveOnCamera(renamed)[0]).toMatchObject({ name: 'Sam Ortiz', role: 'Head baker' });
    const removed = removePersonCommand(renamed, { personId: 'p1' }).project;
    expect(removed.onCamera?.[0]).toMatchObject({ name: 'Sam Ortiz', role: 'Head baker', release: 'signed' });
    expect(removed.onCamera?.[0].personId).toBeUndefined();
  });

  it('renames the mirrored director along with the contact', () => {
    const start = { director: 'Jo', people: [{ id: 'd', displayName: 'Jo', role: 'Director' }] } as Project;
    expect(patchPersonCommand(start, { personId: 'd', updates: { displayName: 'Jo Lind' } }).project.director).toBe('Jo Lind');
  });

  it('round-trips actor age through the contacts CSV', () => {
    expect(parsePeopleCsv(peopleToCsv([{ id: 'p', displayName: 'Ana', age: '42' }]))[0].age).toBe('42');
  });
});
