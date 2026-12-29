import { describe, expect, it } from 'vitest';
import {
  accessOf, canManageMember, canSetAccess, defaultAccess, type PermMember,
} from './permissions';

const member = (role: PermMember['role'], department: string): PermMember => ({
  id: `${role}-${department}`, name: role, role, department,
  codeHash: 'x', access: defaultAccess(role, department),
});

describe('project permissions', () => {
  it('producer edits everything including sensitive modules', () => {
    const p = member('producer', 'production');
    expect(accessOf(p, 'budget')).toBe('edit');
    expect(accessOf(p, 'contacts')).toBe('edit');
  });
  it('leader edits own department, reads others, sensitive hidden', () => {
    const l = member('leader', 'camera');
    expect(accessOf(l, 'shots')).toBe('edit');
    expect(accessOf(l, 'script')).toBe('read');
    expect(accessOf(l, 'budget')).toBe('hidden');
    expect(accessOf(l, 'contacts')).toBe('hidden');
  });
  it('crew reads own department only, sensitive hidden', () => {
    const c = member('crew', 'camera');
    expect(accessOf(c, 'shots')).toBe('read');
    expect(accessOf(c, 'budget')).toBe('hidden');
    expect(accessOf(c, 'script')).toBe('hidden');
  });
  it('leader manages only own-department crew and own modules', () => {
    const l = member('leader', 'camera');
    expect(canManageMember(l, member('crew', 'camera'))).toBe(true);
    expect(canManageMember(l, member('crew', 'sound'))).toBe(false);
    expect(canManageMember(l, member('leader', 'camera'))).toBe(false);
    expect(canManageMember(l, member('producer', 'production'))).toBe(false);
    expect(canSetAccess(l, member('crew', 'camera'), 'shots')).toBe(true);
    expect(canSetAccess(l, member('crew', 'camera'), 'budget')).toBe(false);
    expect(canSetAccess(l, member('crew', 'camera'), 'script')).toBe(false);
  });
  it('crew manages nobody; no member means legacy full access', () => {
    expect(canManageMember(member('crew', 'camera'), member('crew', 'camera'))).toBe(false);
    expect(accessOf(null, 'budget')).toBe('edit');
  });
});
