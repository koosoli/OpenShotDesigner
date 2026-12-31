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
  /** The crew-list person this login belongs to (one record per human). */
  personId?: string;
  /** Mirror of the person's display name; the crew list is the source. */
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
  /** SHA-256 hex of the producer recovery code; shown once when generated. */
  recoveryCodeHash?: string;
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
/**
 * The departments of a mainland crew （中国版编排， Jamie 2026-12-29,
 * split further 2026-12-30), aligned with the China-edition navigation
 * (`domain/workspace/cnDepartments.ts`): 制片/导演/主创/选角/摄影/移动/
 * 灯光/美术/服装/造型/化妆/录音/剪辑后期/其他. 服装/造型/化妆 used to
 * be one 造型服化 department (`costume`); 主创人员 (the named heads)
 * and 其他 (clients / investors) are departments of their own now.
 * 通告单/排期 (`schedule`) belongs to 制片组 (plus 主创/选角/其他 who
 * only read it) — there is one call sheet, not one per department.
 * A leader manages only their own department's modules; crew see only
 * what is granted.
 */
export const DEPARTMENTS: Department[] = [
  { id: 'production', modules: ['overview', 'documents', 'locations', 'tasks', 'logistics', 'schedule', 'run_of_show', 'budget', 'contacts', 'delivery', 'interviews'] },
  { id: 'finance', modules: ['budget', 'contacts', 'documents', 'schedule'] },
  { id: 'directing', modules: ['bible', 'story', 'script', 'moodboard', 'storyboard', 'shots', 'floorplan', 'continuity', 'delivery'] },
  { id: 'cast', modules: ['contacts', 'schedule', 'documents'] },
  { id: 'camera', modules: ['shots', 'storyboard', 'floorplan', 'equipment', 'connections', 'delivery'] },
  { id: 'grip', modules: ['equipment', 'rigging', 'floorplan'] },
  { id: 'lighting', modules: ['equipment', 'power', 'rigging', 'floorplan', 'connections'] },
  { id: 'art', modules: ['moodboard', 'locations', 'floorplan', 'logistics', 'documents'] },
  { id: 'wardrobe', modules: ['continuity', 'contacts', 'moodboard', 'documents'] },
  { id: 'styling', modules: ['continuity', 'contacts', 'moodboard', 'documents'] },
  { id: 'makeup', modules: ['continuity', 'contacts', 'moodboard', 'documents'] },
  { id: 'sound', modules: ['equipment', 'connections', 'continuity', 'script', 'delivery'] },
  { id: 'post', modules: ['storyboard', 'shots', 'delivery', 'interviews', 'script', 'continuity'] },
  { id: 'other', modules: ['overview', 'schedule', 'documents', 'delivery'] },
];
/**
 * Department ids stored before the 2026-12-30 split. A member saved
 * under the old 造型服化组 (`costume`) lands in 服装组 — the closest
 * of the three new groups — instead of pointing at a department that
 * no longer exists; the producer can move them to 造型/化妆.
 */
const LEGACY_DEPARTMENT_IDS: Record<string, string> = { costume: 'wardrobe', keycrew: 'directing' };
export const normalizeDepartmentId = (department: string): string =>
  LEGACY_DEPARTMENT_IDS[department] ?? department;
export const departmentModules = (dept: string): string[] =>
  DEPARTMENTS.find((d) => d.id === normalizeDepartmentId(dept))?.modules ?? [];

/**
 * Access is stored per department + file (`camera:floorplan`), not per
 * file alone (Jamie, 2026-12-31): the same file (floorplan, script,
 * moodboard…) is listed under several departments, and ticking it under
 * one department lit up every other department that lists it. Plain
 * module keys are the pre-2026-12-31 format; they still count everywhere
 * until the first edit expands them into per-department keys.
 */
export const scopedAccessKey = (dept: string, moduleId: string): string =>
  `${normalizeDepartmentId(dept)}:${moduleId}`;

export const deptModuleAccess = (
  access: Record<string, ModuleAccess>, dept: string, moduleId: string,
): ModuleAccess => access[scopedAccessKey(dept, moduleId)] ?? access[moduleId] ?? 'hidden';

/** Expand legacy plain module keys into every department listing them. */
export function expandLegacyAccess(
  access: Record<string, ModuleAccess>,
): Record<string, ModuleAccess> {
  const next = { ...access };
  for (const moduleId of PERM_MODULES) {
    const plain = next[moduleId];
    if (plain === undefined) continue;
    for (const dept of DEPARTMENTS) {
      if (dept.modules.includes(moduleId)) next[scopedAccessKey(dept.id, moduleId)] ??= plain;
    }
    delete next[moduleId];
  }
  return next;
}

/** Set one department's file; other departments listing it are untouched. */
export function setDeptModuleAccess(
  access: Record<string, ModuleAccess>, dept: string, moduleId: string, next: ModuleAccess,
): Record<string, ModuleAccess> {
  const expanded = expandLegacyAccess(access);
  expanded[scopedAccessKey(dept, moduleId)] = next;
  return expanded;
}

/**
 * Department checkbox state, judged on that department's own files only:
 * all granted -> check, some -> amber dash, none -> empty box.
 */
export function departmentToggleState(
  access: Record<string, ModuleAccess>, modules: string[], kind: 'view' | 'edit', deptId?: string,
): 'all' | 'some' | 'none' {
  const value = (m: string) => (deptId ? deptModuleAccess(access, deptId, m) : (access[m] ?? 'hidden'));
  const granted = modules.filter((m) => (kind === 'edit'
    ? value(m) === 'edit'
    : value(m) !== 'hidden')).length;
  if (granted === 0) return 'none';
  return granted === modules.length ? 'all' : 'some';
}

/**
 * Clicking a department checkbox. Granting "view" must never downgrade a
 * file that is already editable to read-only; it only lifts hidden files
 * to read. Clicking again when everything is granted revokes:
 * view -> hidden (edit goes with it), edit -> read (view stays).
 * With a department id only that department's files change.
 */
export function applyDepartmentToggle(
  access: Record<string, ModuleAccess>, modules: string[], kind: 'view' | 'edit', deptId?: string,
): Record<string, ModuleAccess> {
  const next = deptId ? expandLegacyAccess(access) : { ...access };
  const key = (m: string) => (deptId ? scopedAccessKey(deptId, m) : m);
  const state = departmentToggleState(access, modules, kind, deptId);
  for (const m of modules) {
    if (kind === 'view') {
      if (state === 'all') next[key(m)] = 'hidden';
      else if ((next[key(m)] ?? 'hidden') === 'hidden') next[key(m)] = 'read';
    } else if (state === 'all') {
      if (next[key(m)] === 'edit') next[key(m)] = 'read';
    } else next[key(m)] = 'edit';
  }
  return next;
}

/** Default access template for a new member, per department + file. */
export function defaultAccess(role: PermRole, department: string): Record<string, ModuleAccess> {
  const access: Record<string, ModuleAccess> = {};
  const ownDept = normalizeDepartmentId(department);
  for (const dept of DEPARTMENTS) {
    for (const m of dept.modules) {
      if (role === 'producer') access[scopedAccessKey(dept.id, m)] = 'edit';
      else if (SENSITIVE_MODULES.has(m)) access[scopedAccessKey(dept.id, m)] = 'hidden';
      else if (role === 'leader') access[scopedAccessKey(dept.id, m)] = dept.id === ownDept ? 'edit' : 'read';
      else access[scopedAccessKey(dept.id, m)] =
        dept.id === ownDept || (dept.id === 'production' && (m === 'schedule' || m === 'documents'))
          ? 'read' : 'hidden';
    }
  }
  return access;
}

const ACCESS_RANK: Record<ModuleAccess, number> = { hidden: 0, read: 1, edit: 2 };

export const accessOf = (member: PermMember | null, moduleId: string): ModuleAccess => {
  if (!member) return 'edit'; // permissions not enabled: legacy behaviour
  if (member.role === 'producer') return 'edit';
  // Granted under any department counts; legacy plain keys count too.
  let best: ModuleAccess = member.access[moduleId] ?? 'hidden';
  for (const [key, value] of Object.entries(member.access)) {
    if (key.endsWith(`:${moduleId}`) && ACCESS_RANK[value] > ACCESS_RANK[best]) best = value;
  }
  return best;
};

/** Who may add / remove / re-permission whom. */
export function canManageMember(actor: PermMember | null, target: PermMember): boolean {
  if (!actor) return true; // not enabled yet: whoever enables it becomes producer
  if (actor.role === 'producer') return true;
  if (actor.role === 'leader') return target.role === 'crew'
    && normalizeDepartmentId(target.department) === normalizeDepartmentId(actor.department);
  return false;
}

/** A leader may only change access to their own department's modules. */
export function canSetAccess(actor: PermMember | null, target: PermMember, moduleId: string): boolean {
  if (!canManageMember(actor, target)) return false;
  if (!actor || actor.role === 'producer') return true;
  return departmentModules(actor.department).includes(moduleId) && !SENSITIVE_MODULES.has(moduleId);
}

/**
 * Sign-in name matching is forgiving: case and repeated/edge spaces do not
 * matter ("Jamie li" = "jamie  Li"). A producer locked out by capitalisation
 * at the gate reads exactly like a wrong password.
 */
export const normalizeMemberName = (name: string): string =>
  name.trim().replace(/\s+/g, ' ').toLowerCase();
export const memberNameMatches = (memberName: string, typed: string): boolean =>
  normalizeMemberName(memberName) === normalizeMemberName(typed);

/**
 * Passwords are stored trimmed: a stray leading/trailing space typed while
 * setting or resetting (invisible in a password field) must not lock the
 * owner out at the next sign-in. Sign-in also accepts the untrimmed hash so
 * passwords set before this rule keep working.
 */
export const normalizePassword = (code: string): string => code.trim();

export async function hashCode(code: string): Promise<string> {
  const data = new TextEncoder().encode(`osd-perm:${code}`);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export const newMemberId = (): string =>
  `m-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * What the interface actually allows. Same as `accessOf`, except a department
 * leader can always open the crew list — that is where they manage their own
 * department's permissions now that there is no separate members page. This
 * does NOT grant the sensitive contact details inside it; the panel hides
 * phone/email unless the raw `contacts` access allows them.
 */
export const effectiveAccess = (member: PermMember | null, moduleId: string): ModuleAccess => {
  if (member?.role === 'leader' && moduleId === 'contacts') return 'edit';
  return accessOf(member, moduleId);
};

/** Crew-list department names (stored English) -> permission department ids. */
const PERSON_DEPARTMENT_IDS: Record<string, string> = {
  Production: 'production', Direction: 'directing', Camera: 'camera',
  'Lighting / Electric': 'lighting', Grip: 'grip', Sound: 'sound',
  Art: 'art', Costume: 'wardrobe', Styling: 'styling', 'Hair & Makeup': 'makeup',
  Locations: 'production', Transport: 'production', Stunts: 'directing',
  VFX: 'post', Post: 'post', Cast: 'cast', Clients: 'other', Other: 'other',
};
export const departmentIdForPerson = (department?: string): string =>
  PERSON_DEPARTMENT_IDS[(department ?? '').trim()] ?? 'production';

export interface LinkablePerson { id: string; displayName: string; department?: string }

/**
 * Merge the old separate member list into the crew list: every member ends up
 * linked to exactly one person (matched by personId, then by unique name),
 * members with no matching person get a crew-list record created for them so
 * nobody's login is lost, and member names follow the crew list. Pure: the
 * caller persists `permissions` and appends `addedPeople`.
 */
export function linkMembersToPeople(
  perms: ProjectPermissions,
  people: LinkablePerson[],
): { permissions: ProjectPermissions; addedPeople: LinkablePerson[]; changed: boolean } {
  const byId = new Map(people.map((person) => [person.id, person]));
  const addedPeople: LinkablePerson[] = [];
  let changed = false;
  const members = perms.members.map((member) => {
    let person = member.personId ? byId.get(member.personId) : undefined;
    if (!person) {
      const named = people.filter((p) => p.displayName.trim() === member.name.trim());
      if (named.length === 1) person = named[0];
    }
    if (!person) {
      person = {
        id: `person-${member.id}`,
        displayName: member.name,
        department: { production: 'Production', directing: 'Direction', camera: 'Camera',
          lighting: 'Lighting / Electric', grip: 'Grip', art: 'Art',
          wardrobe: 'Costume', styling: 'Styling', makeup: 'Hair & Makeup',
          sound: 'Sound', post: 'Post', cast: 'Cast', other: 'Clients',
        }[normalizeDepartmentId(member.department)],
      };
      addedPeople.push(person);
      byId.set(person.id, person);
    }
    const department = normalizeDepartmentId(member.department);
    if (member.personId !== person.id || member.name !== person.displayName
      || member.department !== department) changed = true;
    return { ...member, personId: person.id, name: person.displayName, department };
  });
  return { permissions: { ...perms, members }, addedPeople, changed };
}

/** Recovery code: 12 unambiguous characters as XXXX-XXXX-XXXX, shown once. */
export function generateRecoveryCode(): string {
  const alphabet = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  const chars = [...bytes].map((b) => alphabet[b % alphabet.length]);
  return [chars.slice(0, 4), chars.slice(4, 8), chars.slice(8, 12)]
    .map((part) => part.join('')).join('-');
}

/** Forgiving input: case, dashes and spaces do not matter. */
export const normalizeRecoveryCode = (code: string): string =>
  code.toUpperCase().replace(/[^A-Z0-9]/g, '');

export const hashRecoveryCode = (code: string): Promise<string> =>
  hashCode(`recovery:${normalizeRecoveryCode(code)}`);
