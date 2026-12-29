/**
 * Project-local permissions (v1, local-first).
 *
 * There is no account server: the member list and per-module access live in
 * the project itself, each member proves identity with a personal code
 * (stored only as a SHA-256 hash), and the interface hides / locks what the
 * current member may not see or edit. This keeps honest crew from seeing or
 * touching what is not theirs; it is NOT a security boundary against someone
 * with technical access to the project file — that needs a server.
 */
export type PermRole = 'producer' | 'leader' | 'crew';
export type ModuleAccess = 'hidden' | 'read' | 'edit';

export interface PermMember {
  id: string;
  name: string;
  role: PermRole;
  /** Department id (see DEPARTMENTS); producers use 'production'. */
  department: string;
  /** SHA-256 hex of the member's identity code; never the code itself. */
  codeHash: string;
  access: Record<string, ModuleAccess>;
}

export interface ProjectPermissions {
  enabled: boolean;
  members: PermMember[];
}

/** Every module that can be gated. `floorplan` is the canvas + inspector. */
export const PERM_MODULES = [
  'overview', 'bible', 'story', 'script', 'moodboard', 'storyboard', 'shots',
  'floorplan', 'documents', 'locations', 'contacts', 'budget', 'tasks',
  'equipment', 'connections', 'power', 'rigging', 'logistics', 'schedule',
  'run_of_show', 'continuity', 'interviews', 'delivery',
] as const;

/** Money and private contact details: producer-only unless granted. */
export const SENSITIVE_MODULES: ReadonlySet<string> = new Set(['budget', 'contacts']);

export interface Department { id: string; modules: string[] }
export const DEPARTMENTS: Department[] = [
  { id: 'production', modules: ['overview', 'documents', 'locations', 'tasks', 'logistics', 'schedule', 'run_of_show'] },
  { id: 'directing', modules: ['bible', 'story', 'script', 'moodboard', 'storyboard', 'shots', 'floorplan', 'continuity'] },
  { id: 'camera', modules: ['shots', 'storyboard', 'floorplan', 'equipment', 'connections'] },
  { id: 'lighting', modules: ['equipment', 'power', 'rigging', 'floorplan'] },
  { id: 'art', modules: ['moodboard', 'locations', 'floorplan', 'logistics'] },
  { id: 'sound', modules: ['equipment', 'connections', 'continuity'] },
  { id: 'post', modules: ['storyboard', 'shots', 'delivery', 'interviews'] },
  { id: 'cast', modules: ['schedule', 'documents'] },
];
export const departmentModules = (dept: string): string[] =>
  DEPARTMENTS.find((d) => d.id === dept)?.modules ?? [];

/** Default access template for a new member. */
export function defaultAccess(role: PermRole, department: string): Record<string, ModuleAccess> {
  const access: Record<string, ModuleAccess> = {};
  const own = new Set(departmentModules(department));
  for (const m of PERM_MODULES) {
    if (role === 'producer') access[m] = 'edit';
    else if (SENSITIVE_MODULES.has(m)) access[m] = 'hidden';
    else if (role === 'leader') access[m] = own.has(m) ? 'edit' : 'read';
    else access[m] = own.has(m) || m === 'schedule' || m === 'documents' ? 'read' : 'hidden';
  }
  return access;
}

export const accessOf = (member: PermMember | null, moduleId: string): ModuleAccess => {
  if (!member) return 'edit'; // permissions not enabled: legacy behaviour
  if (member.role === 'producer') return 'edit';
  return member.access[moduleId] ?? 'hidden';
};

/** Who may add / remove / re-permission whom. */
export function canManageMember(actor: PermMember | null, target: PermMember): boolean {
  if (!actor) return true; // not enabled yet: whoever enables it becomes producer
  if (actor.role === 'producer') return true;
  if (actor.role === 'leader') return target.role === 'crew' && target.department === actor.department;
  return false;
}

/** A leader may only change access to their own department's modules. */
export function canSetAccess(actor: PermMember | null, target: PermMember, moduleId: string): boolean {
  if (!canManageMember(actor, target)) return false;
  if (!actor || actor.role === 'producer') return true;
  return departmentModules(actor.department).includes(moduleId) && !SENSITIVE_MODULES.has(moduleId);
}

export async function hashCode(code: string): Promise<string> {
  const data = new TextEncoder().encode(`osd-perm:${code}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const newMemberId = (): string =>
  `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
