import { useEffect, useRef } from 'react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { setProjectSectionCommand, type SetProjectSectionInput } from '../../domain/commands/projectSection';
import type { CommandResult } from '../../domain/commands/types';
import type { Project } from '../../types';

/**
 * Writes made against the latest project. Image storing and confirm dialogs
 * finish after the render that started them, so their closures are stale; a
 * write is dropped if another project has been opened meanwhile.
 */
export const useBibleWrites = () => {
  const floorPlan = useFloorPlan();
  const latest = useRef(floorPlan);
  useEffect(() => { latest.current = floorPlan; });
  const projectId = floorPlan.project.id;

  const run = <TInput,>(command: (project: Project, input: TInput) => CommandResult, input: TInput, domain: 'project' | 'people' = 'project') => {
    const { project, runCommand } = latest.current;
    if (project.id === projectId) runCommand(command, input, { domain });
  };
  const write = (build: (project: Project) => SetProjectSectionInput['sections'], description: string) =>
    run(setProjectSectionCommand, { sections: build(latest.current.project), description });

  return { run, write };
};
