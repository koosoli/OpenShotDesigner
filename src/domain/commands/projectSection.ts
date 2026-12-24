import type { Project } from '../../types';
import type { CommandResult } from './types';
import { commandTimestamp } from './types';

/** The v57 sections that are plain documents, replaced whole by their panel. */
export type ProjectSection =
  | 'projectType' | 'coverImageId' | 'brief' | 'characterProfiles' | 'worldNotes'
  | 'referenceLinks' | 'interviews' | 'onCamera' | 'releaseForm' | 'deliverables';

export interface SetProjectSectionInput {
  /** One or more sections; applied together as a single undo step. */
  sections: Partial<Pick<Project, ProjectSection>>;
  description: string;
}

export const setProjectSectionCommand = (project: Project, input: SetProjectSectionInput): CommandResult => ({
  project: { ...project, ...input.sections },
  meta: { type: 'setProjectSection', timestamp: commandTimestamp(), description: input.description },
});
