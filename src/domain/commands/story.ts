import type { Project } from '../../types';
import type { StoryBoard } from '../story/types';
import type { CommandResult } from './types';
import { commandTimestamp } from './types';

/** Replace the story board. The description is what the undo entry reads. */
export const setStoryBoardCommand = (
  project: Project,
  input: { board: StoryBoard; description: string },
): CommandResult => ({
  project: { ...project, storyBoard: input.board },
  meta: { type: 'setStoryBoard', timestamp: commandTimestamp(), description: input.description },
});
