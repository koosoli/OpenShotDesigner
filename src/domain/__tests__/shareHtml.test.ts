import { describe, expect, it } from 'vitest';
import { createProject } from '../../utils/projectLibrary';
import type { Project } from '../../types';
import { buildShareHtml, safeHref, scrubContacts, shareCastPeople } from '../share/shareHtml';

const attack = '<script>alert("x")</script>';

const project = (): Project => ({
  ...createProject({ title: `Film ${attack}` }),
  productionCompany: 'Acme Films',
  productionCompanyInfo: { phone: '+41 44 111 22 33', email: 'office@acme.test' },
  brief: { client: attack, goal: 'Call Bob on +41 79 555 66 77 or bob@private.test', brandColors: ['#112233', 'red;}</style>'] },
  referenceLinks: [
    { id: 'a', title: 'Good', url: 'https://example.com/?q="><x' },
    { id: 'b', title: 'Bad', url: 'javascript:alert(1)' },
    { id: 'c', title: 'Mail', url: 'mailto:secret@private.test' },
  ],
  people: [
    { id: 'p1', displayName: 'Ana', kind: 'cast', phone: '079 111 11 11', email: 'ana@private.test', notes: 'MEDICAL-ana', rate: 'RATE-ana' },
    { id: 'p2', displayName: 'OtherActor', kind: 'cast', phone: '079 222 22 22', email: 'other@private.test', notes: 'MEDICAL-other' },
  ],
  characters: [{ id: 'c1', canonicalName: 'HERO', aliases: [] }, { id: 'c2', canonicalName: 'VILLAIN', aliases: [] }],
  castAssignments: [
    { id: 'x1', characterId: 'c1', personId: 'p1', castNumber: 1 },
    { id: 'x2', characterId: 'c2', personId: 'p2', castNumber: 2 },
  ],
  scriptScenes: [
    { id: 's1', sceneNumber: '1', heading: 'INT. KITCHEN - DAY', characterIds: ['c1'], breakdownItemIds: [], synopsis: 'Hero cooks' },
    { id: 's2', sceneNumber: '2', heading: 'EXT. SECRET LAIR - NIGHT', characterIds: ['c2'], breakdownItemIds: [], synopsis: 'Villain plots' },
  ],
  productionDays: [{ id: 'd1', name: 'Day 1', date: '2026-12-28', crewCall: '08:00', scheduleBlockIds: ['b1', 'b2'] }],
  scheduleBlocks: [
    { id: 'b1', kind: 'scene', scriptSceneId: 's1' },
    { id: 'b2', kind: 'scene', scriptSceneId: 's2' },
  ],
});

const build = (audience: 'client' | 'cast' | 'crew', personId?: string) =>
  buildShareHtml({ project: project(), audience, personId, generatedOn: '2026-12-24' });

describe('share file', () => {
  it('escapes user text and carries a strict CSP with no scripts', () => {
    for (const html of [build('client'), build('cast', 'p1'), build('crew')]) {
      expect(html).not.toContain('<script');
      expect(html).toContain("default-src 'none'");
      expect(html).toContain('&lt;script&gt;');
    }
    expect(build('client')).not.toContain('red;}');
  });

  it('links only to web addresses', () => {
    const html = build('client');
    expect(html).toContain('href="https://example.com/?q=%22%3E%3Cx"');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('secret@private.test');
    expect(safeHref('data:text/html,x')).toBeNull();
  });

  it('never carries personal contacts, rates or medical notes', () => {
    for (const html of [build('client'), build('cast', 'p1'), build('crew')]) {
      for (const secret of ['private.test', '555 66 77', '111 11 11', '222 22 22', 'MEDICAL', 'RATE-']) {
        expect(html).not.toContain(secret);
      }
      expect(html).toContain('+41 44 111 22 33');
      expect(html).toContain('mailto:office@acme.test');
    }
  });

  it('gives a cast member their own scenes and nobody else’s', () => {
    const html = build('cast', 'p1');
    expect(html).toContain('KITCHEN');
    expect(html).toContain('08:00');
    for (const other of ['OtherActor', 'VILLAIN', 'SECRET LAIR', 'Villain plots']) expect(html).not.toContain(other);
    expect(() => build('cast')).toThrow();
    expect(shareCastPeople(project()).map((person) => person.id)).toEqual(['p1', 'p2']);
  });

  it('scrubs numbers without eating dates or times', () => {
    expect(scrubContacts('Shoot 2026-12-28, 09:00 - 17:00, take 12')).toBe('Shoot 2026-12-28, 09:00 - 17:00, take 12');
    expect(scrubContacts('ring (044) 123 45 67')).toBe('ring [removed]');
  });
});
