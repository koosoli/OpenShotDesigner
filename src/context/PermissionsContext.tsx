import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useFloorPlan } from './FloorPlanContext';
import {
  accessOf, hashCode, type ModuleAccess, type PermMember, type ProjectPermissions,
} from '../domain/permissions';

interface PermissionsState {
  enabled: boolean;
  members: PermMember[];
  /** Current member; null when permissions are off (implicit full access). */
  current: PermMember | null;
  /** True when enabled but nobody has signed in yet in this tab. */
  needsSignIn: boolean;
  access: (moduleId: string) => ModuleAccess;
  canSeePermissionsPage: boolean;
  signIn: (memberId: string, code: string) => Promise<boolean>;
  signOut: () => void;
  save: (next: ProjectPermissions, asMemberId?: string) => void;
}

const Ctx = createContext<PermissionsState | null>(null);
const sessionKey = (projectId: string) => `osd-perm-member:${projectId}`;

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
  }, [project.id]);
  const current = enabled ? members.find((m) => m.id === currentId) ?? null : null;

  const signIn = useCallback(async (memberId: string, code: string) => {
    const member = members.find((m) => m.id === memberId);
    if (!member) return false;
    if ((await hashCode(code)) !== member.codeHash) return false;
    try { sessionStorage.setItem(sessionKey(project.id), memberId); } catch { /* tab-only */ }
    setCurrentId(memberId);
    return true;
  }, [members, project.id]);

  const signOut = useCallback(() => {
    try { sessionStorage.removeItem(sessionKey(project.id)); } catch { /* ignore */ }
    setCurrentId(null);
  }, [project.id]);

  const save = useCallback((next: ProjectPermissions, asMemberId?: string) => {
    updateProjectMeta({ permissions: next });
    if (asMemberId) {
      try { sessionStorage.setItem(sessionKey(project.id), asMemberId); } catch { /* ignore */ }
      setCurrentId(asMemberId);
    }
  }, [project.id, updateProjectMeta]);

  const value = useMemo<PermissionsState>(() => ({
    enabled,
    members,
    current,
    needsSignIn: enabled && !current,
    access: (moduleId) => (enabled ? accessOf(current, moduleId) : 'edit'),
    canSeePermissionsPage: !enabled || (!!current && current.role !== 'crew'),
    signIn, signOut, save,
  }), [enabled, members, current, signIn, signOut, save]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePermissions(): PermissionsState {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('usePermissions outside PermissionsProvider');
  return ctx;
}
