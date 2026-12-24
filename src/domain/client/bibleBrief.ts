import type { ClientApproval, ProjectBrief, ProjectType } from './types';

const CLIENT_TYPES: ReadonlySet<ProjectType> = new Set(['brand', 'documentary', 'event', 'social']);

/** Project types where the bible opens on the brief. */
export const isClientProject = (type: ProjectType | undefined): boolean => !!type && CLIENT_TYPES.has(type);

/**
 * Apply an edit to the brief. A client approved a particular concept, so
 * changing its wording clears the approval; surrounding whitespace does not count.
 */
export const applyBriefChange = (brief: ProjectBrief | undefined, patch: Partial<ProjectBrief>): ProjectBrief => {
  const next: ProjectBrief = { ...brief, ...patch };
  if ('concept' in patch && (patch.concept ?? '').trim() !== (brief?.concept ?? '').trim()) delete next.approval;
  return next;
};

/** Null when there is no concept to approve or nobody is named. */
export const approveConcept = (brief: ProjectBrief | undefined, approval: ClientApproval): ProjectBrief | null => {
  const by = approval.by.trim();
  if (!brief?.concept?.trim() || !by || !approval.date) return null;
  const note = approval.note?.trim();
  return { ...brief, approval: { by, date: approval.date, ...(note ? { note } : {}) } };
};

/** `#rrggbb`, accepting `rgb` shorthand and a missing hash; null otherwise. */
export const normalizeHexColor = (value: string): string | null => {
  const match = value.trim().match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (!match) return null;
  const hex = match[1].length === 3 ? [...match[1]].map((digit) => digit + digit).join('') : match[1];
  return `#${hex.toLowerCase()}`;
};
