import { describe, expect, it } from 'vitest';
import { CURRENT_PROJECT_SCHEMA_VERSION, migrateProject } from '../migrations';
import { migrateV54ToV55 } from '../migrations/v54-to-v55';

const v54Fixture = () => ({
  schemaVersion: 54,
  title: 'Connections',
  director: '',
  cinematographer: '',
  date: '2026-12-17',
  activeSetupId: 'setup-1',
  setups: [{ id: 'setup-1', name: 'S', sceneNumber: '1', elements: [] as unknown[] }],
  connectionDiagrams: [
    {
      id: 'cdiagram-1',
      name: 'Main',
      devices: [
        { id: 'd1', label: 'CAM', kind: 'source', x: 0, y: 0, width: 160, height: 80, ports: [] },
      ],
      cables: [],
    },
  ],
});

describe('migrateV54ToV55', () => {
  it('only moves the version and keeps every diagram untouched', () => {
    const before = v54Fixture();
    const after = migrateV54ToV55(structuredClone(before) as never);
    expect(after.schemaVersion).toBe(55);
    expect(after.connectionDiagrams).toEqual(before.connectionDiagrams);
  });

  it('loads a v54 project through the full migration chain', () => {
    const { project } = migrateProject(v54Fixture());
    expect(project.schemaVersion).toBe(CURRENT_PROJECT_SCHEMA_VERSION);
    expect(project.connectionDiagrams?.[0].devices[0].color).toBeUndefined();
  });
});
