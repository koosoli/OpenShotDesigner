import { describe, expect, it } from 'vitest';
import type { Project } from '../../../types';
import { deriveScriptBreakdown } from '../../script/logic';
import { applyBriefChange, approveConcept, normalizeHexColor } from '../bibleBrief';
import { addCharacterCommand, characterGaps, characterSceneAppearances, renameCharacterCommand } from '../bibleCharacters';
import { safeLinkUrl } from '../bibleLinks';

const lines = [
  { id: 's1', type: 'scene', text: 'INT. HALL - DAY' },
  { id: 'a1', type: 'action', text: 'Bill waits. She pays the bill.' },
  { id: 's2', type: 'scene', text: 'INT. CAR - DAY' },
  { id: 'c1', type: 'character', text: 'BILL (V.O.)' },
  { id: 'd1', type: 'dialogue', text: 'Hello.' },
  { id: 's3', type: 'scene', text: 'EXT. SHOP - DAY' },
  { id: 'a2', type: 'action', text: 'A bill on the floor. Billy runs.' },
];
const empty = { characters: [] } as unknown as Project;

describe('bible characters', () => {
  it('keeps an added character through script re-derivation', () => {
    const { project } = addCharacterCommand(empty, { catalog: [], characterId: 'char-x', name: ' silent  guard ' });
    const derived = deriveScriptBreakdown(lines, project.characters);
    expect(derived.characters.find((c) => c.id === 'char-x')?.canonicalName).toBe('SILENT GUARD');
  });

  it('keeps cues attached to the same id after a rename', () => {
    const catalog = deriveScriptBreakdown(lines).characters;
    const id = catalog[0].id;
    const { project } = renameCharacterCommand(empty, { catalog, characterId: id, name: 'William' });
    const derived = deriveScriptBreakdown(lines, project.characters);
    expect(derived.characters).toHaveLength(1);
    expect(derived.scenes[1].characterIds).toEqual([id]);
  });

  it('rejects duplicate and empty names', () => {
    const catalog = [{ id: 'a', canonicalName: 'BILL', aliases: [] }];
    expect(() => addCharacterCommand(empty, { catalog, characterId: 'b', name: 'bill' })).toThrow();
    expect(() => addCharacterCommand(empty, { catalog, characterId: 'b', name: ' ' })).toThrow();
  });

  it('tells speaking from appearing', () => {
    const { characters, scenes } = deriveScriptBreakdown(lines);
    expect(characterSceneAppearances(lines, scenes, characters[0]).map((s) => [s.sceneId, s.speaks]))
      .toEqual([['s1', false], ['s2', true]]);
  });

  it('lists what is missing', () => {
    expect(characterGaps({ characterId: 'a', age: '30', arc: ' ' }, true))
      .toEqual(['description', 'backstory', 'arc', 'reference image']);
  });
});

describe('bible brief', () => {
  const approved = { concept: 'One take', approval: { by: 'Ana', date: '2026-01-02' } };

  it('clears approval when the concept changes, and only then', () => {
    expect(applyBriefChange(approved, { concept: 'Two takes' }).approval).toBeUndefined();
    expect(applyBriefChange(approved, { concept: ' One take ' }).approval).toEqual(approved.approval);
    expect(applyBriefChange(approved, { goal: 'Sell' }).approval).toEqual(approved.approval);
  });

  it('only approves a concept with a named approver and date', () => {
    expect(approveConcept({}, { by: 'Ana', date: '2026-01-02' })).toBeNull();
    expect(approveConcept({ concept: 'x' }, { by: ' ', date: '2026-01-02' })).toBeNull();
    expect(approveConcept({ concept: 'x' }, { by: ' Ana ', date: '2026-01-02', note: ' ' })?.approval)
      .toEqual({ by: 'Ana', date: '2026-01-02' });
  });

  it('normalises colours', () => {
    expect(normalizeHexColor('F0a')).toBe('#ff00aa');
    expect(normalizeHexColor('red')).toBeNull();
  });
});

describe('safeLinkUrl', () => {
  it('allows web and mail links', () => {
    expect(safeLinkUrl('https://a.example/x')).toBe('https://a.example/x');
    expect(safeLinkUrl('example.com:8080/a')).toBe('https://example.com:8080/a');
    expect(safeLinkUrl('a@example.com')).toBe('mailto:a@example.com');
  });

  it.each(['javascript:alert(1)', 'JavaScript:alert(1)', 'java\tscript:alert(1)', 'data:text/html,x', 'file:///etc/passwd', '/relative', 'https:evil', ''])(
    'refuses %j', (url) => expect(safeLinkUrl(url)).toBeNull(),
  );
});
