import type { Project } from '../../types';
import type { ShotDefaults } from '../shots/defaults';
import type { CommandResult } from './types';
import { commandTimestamp } from './types';

export const setShotDefaultsCommand = (project: Project, input: { defaults: ShotDefaults }): CommandResult => {
  const set = Object.fromEntries(Object.entries(input.defaults).filter(([, value]) => value !== undefined)) as ShotDefaults;
  const { shotDefaults: _previous, ...rest } = project;
  return {
    project: Object.keys(set).length ? { ...rest, shotDefaults: set } : rest,
    meta: { type: 'setShotDefaults', timestamp: commandTimestamp(), description: 'Change new shot defaults' },
  };
};
