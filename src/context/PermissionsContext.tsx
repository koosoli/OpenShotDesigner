import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useFloorPlan } from './FloorPlanContext';
import { fetchServerMemberId } from '../utils/serverMode';
import {
  accessOf, effectiveAccess, generateRecoveryCode, hashCode, hashRecoveryCode, linkMembersToPeople,
  memberNameMatches, normalizePassword,
  type ModuleAccess, type PermMember, type ProjectPermissions,
} from '../domain/permissions';

interface PermissionsState {
  enabled: boolean;
  members: PermMember[];
  /** Current member; null when permissions are off (implicit full access). */
  current: PermMember | null;
  /** True when enabled but nobody has signed in yet in this tab. */
  needsSignIn: boolean;
  /** Interface access (leaders can always open the crew list to manage). */
  access: (moduleId: string) => ModuleAccess;
  /** Granted access with no interface overrides (sensitive-detail checks). */
  rawAccess: (moduleId: string) => ModuleAccess;
  /** Producer / leader (or permissions off): may see permission controls. */
  canManagePermissions: boolean;
  memberForPerson: (personId: string) => PermMember | undefined;
  /** Sign in by crew-list name + password, as typed at the gate. */
  signIn: (name: string, code: string) => Promise<boolean>;
  /** Check producer name + password without changing the signed-in identity (disabling permissions). */
  verifyProducer: (name: string, code: string) => Promise<boolean>;
  /** Last successfully signed-in name on this device, per project (name only, never the password). */
  lastSignInName: string;
  signOut: () => void;
  hasRecoveryCode: boolean;
  /** Forgot-password at the gate: recovery code resets a producer password. */
  resetProducerPassword: (name: string, recoveryCode: string, newPassword: string) => Promise<boolean>;
  /** Last resort at the gate: permissions off, passwords cleared, data kept. */
  clearPermissions: () => void;
  /** Producer generates/regenerates the recovery code; returned once. */
  generateRecovery: () => Promise<string>;
  save: (next: ProjectPermissions, asMemberId?: string) => void;
}

const Ctx = createContext<PermissionsState | null>(null);
const sessionKey = (projectId: string) => `osd-perm-member:${projectId}`;
const lastNameKey = (projectId: string) => `osd-perm-last-name:${projectId}`;
const rememberName = (projectId: string, name: string) => {
  try { localStorage.setItem(lastNameKey(projectId), name); } catch { /* name prefill only */ }
};

export function PermissionsProvider({ children }: { children: ReactNode }) {
  const { project, updateProjectMeta } = useFloorPlan();
  const perms = project.permissions;
  const enabled = !!perms?.enabled;
  const members = useMemo(() => perms?.members ?? [], [perms]);
  const [currentId, setCurrentId] = useState<string | null>(() => {
    try { return sessionStorage.getItem(sessionKey(project.id)); } catch { return null; }
  });
  useEffect(() => {
    try { setCurrentId(sessionStorage.getItem(sessionKey(project.id))); } catch { setCurrentId(null); }
    // Server edition: identity already proven at the server login page.
    void fetchServerMemberId().then((id) => { if (id) setCurrentId(id); });
  }, [project.id]);
  const [lastSignInName, setLastSignInName] = useState<string>(() => {
    try { return localStorage.getItem(lastNameKey(project.id)) ?? ''; } catch { return ''; }
  });
  useEffect(() => {
    try { setLastSignInName(localStorage.getItem(lastNameKey(project.id)) ?? ''); } catch { setLastSignInName(''); }
  }, [project.id]);
  const current = enabled ? members.find((m) => m.id === currentId) ?? null : null;

  // One record per human: link legacy members (from the old separate members
  // page) into the crew list, creating crew records for anyone missing, and
  // keep member names following the crew list. Runs once per drift.
  const migrating = useRef(false);
  useEffect(() => {
    if (!perms?.members.length || migrating.current) return;
    const people = project.people ?? [];
    const linked = linkMembersToPeople(perms, people);
    if (!linked.changed && linked.addedPeople.length === 0) return;
    migrating.current = true;
    updateProjectMeta({
      permissions: linked.permissions,
      people: [...people, ...linked.addedPeople.map((p) => ({ ...p, kind: 'crew' as const }))],
    }, false);
    migrating.current = false;
  }, [perms, project.people, updateProjectMeta]);

  const signIn = useCallback(async (name: string, code: string) => {
    const candidates = members.filter((m) => memberNameMatches(m.name, name));
    // Trimmed is the stored form; untrimmed keeps pre-trim passwords working.
    const hashes = await Promise.all([hashCode(normalizePassword(code)), hashCode(code)]);
    const member = candidates.find((m) => hashes.includes(m.codeHash));
    if (!member) return false;
    try { sessionStorage.setItem(sessionKey(project.id), member.id); } catch { /* tab-only */ }
    rememberName(project.id, member.name); setLastSignInName(member.name);
    setCurrentId(member.id);
    return true;
  }, [members, project.id]);

  const verifyProducer = useCallback(async (name: string, code: string) => {
    const candidates = members.filter((m) => m.role === 'producer' && memberNameMatches(m.name, name));
    const hashes = await Promise.all([hashCode(normalizePassword(code)), hashCode(code)]);
    return candidates.some((m) => hashes.includes(m.codeHash));
  }, [members]);

  const signOut = useCallback(() => {
    try { sessionStorage.removeItem(sessionKey(project.id)); } catch { /* ignore */ }
    setCurrentId(null);
  }, [project.id]);

  const save = useCallback((next: ProjectPermissions, asMemberId?: string) => {
    // Callers rebuild {enabled, members} and would silently drop the
    // recovery hash; keep it unless a caller explicitly replaces/clears it.
    const merged: ProjectPermissions = next.recoveryCodeHash === undefined
      ? { ...next, recoveryCodeHash: perms?.recoveryCodeHash }
      : next;
    // Auth writes stay out of undo history: Ctrl+Z at the gate (or anywhere)
    // must never silently revert a password reset / permission change.
    updateProjectMeta({ permissions: merged }, false);
    if (asMemberId) {
      try { sessionStorage.setItem(sessionKey(project.id), asMemberId); } catch { /* ignore */ }
      const who = next.members.find((m) => m.id === asMemberId);
      if (who) { rememberName(project.id, who.name); setLastSignInName(who.name); }
      setCurrentId(asMemberId);
    }
  }, [project.id, updateProjectMeta, perms?.recoveryCodeHash]);

  const resetProducerPassword = useCallback(async (name: string, recoveryCode: string, newPassword: string) => {
    if (!perms?.recoveryCodeHash || !normalizePassword(newPassword)) return false;
    if (await hashRecoveryCode(recoveryCode) !== perms.recoveryCodeHash) return false;
    // Every producer record under this name (duplicates from pre-set rows):
    // resetting only the first left the others holding the old password.
    const producers = members.filter((m) => m.role === 'producer' && memberNameMatches(m.name, name));
    if (producers.length === 0) return false;
    const codeHash = await hashCode(normalizePassword(newPassword));
    const ids = new Set(producers.map((m) => m.id));
    updateProjectMeta({
      permissions: { ...perms, members: members.map((m) => (ids.has(m.id) ? { ...m, codeHash } : m)) },
    }, false);
    // Sign straight in with the password just set: making the owner retype
    // it at the gate turned any typing slip into "reset worked, login
    // doesn't" with no way to tell which entry differed.
    try { sessionStorage.setItem(sessionKey(project.id), producers[0].id); } catch { /* tab-only */ }
    rememberName(project.id, producers[0].name); setLastSignInName(producers[0].name);
    setCurrentId(producers[0].id);
    return true;
  }, [perms, members, updateProjectMeta, project.id]);

  const clearPermissions = useCallback(() => {
    // Only the permission gate goes: project data is untouched, member
    // records and their access stay, but every password (and the recovery
    // code) is cleared so re-enabling means setting fresh passwords.
    updateProjectMeta({
      permissions: {
        enabled: false,
        members: members.map((m) => ({ ...m, codeHash: '' })),
      },
    }, false);
    try { sessionStorage.removeItem(sessionKey(project.id)); } catch { /* ignore */ }
    setCurrentId(null);
  }, [members, project.id, updateProjectMeta]);

  const generateRecovery = useCallback(async () => {
    const code = generateRecoveryCode();
    const recoveryCodeHash = await hashRecoveryCode(code);
    updateProjectMeta({ permissions: { enabled, members, recoveryCodeHash } }, false);
    return code;
  }, [enabled, members, updateProjectMeta]);

  const value = useMemo<PermissionsState>(() => ({
    enabled,
    members,
    current,
    needsSignIn: enabled && !current,
    access: (moduleId) => (enabled ? effectiveAccess(current, moduleId) : 'edit'),
    rawAccess: (moduleId) => (enabled ? accessOf(current, moduleId) : 'edit'),
    canManagePermissions: !enabled || (!!current && current.role !== 'crew'),
    memberForPerson: (personId) => members.find((m) => m.personId === personId),
    signIn, verifyProducer, signOut, save, lastSignInName,
    hasRecoveryCode: !!perms?.recoveryCodeHash,
    resetProducerPassword, clearPermissions, generateRecovery,
  }), [enabled, members, current, signIn, verifyProducer, signOut, save, lastSignInName, perms?.recoveryCodeHash,
    resetProducerPassword, clearPermissions, generateRecovery]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/**
 * Outside the provider (component tests, isolated panels) permissions are
 * simply off: full access, no gate — the same as a legacy project. The app
 * itself always mounts the provider.
 */
const PERMISSIONS_OFF: PermissionsState = {
  enabled: false, members: [], current: null, needsSignIn: false,
  access: () => 'edit', rawAccess: () => 'edit', canManagePermissions: true,
  memberForPerson: () => undefined,
  signIn: async () => false, verifyProducer: async () => false, signOut: () => {}, save: () => {}, lastSignInName: '',
  hasRecoveryCode: false,
  resetProducerPassword: async () => false, clearPermissions: () => {},
  generateRecovery: async () => '',
};

export function usePermissions(): PermissionsState {
  return useContext(Ctx) ?? PERMISSIONS_OFF;
}
