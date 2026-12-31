import { describe, expect, it } from 'vitest';
import {
  accessOf, applyDepartmentToggle, canManageMember, canSetAccess, defaultAccess,
  DEPARTMENTS, PERM_MODULES, departmentIdForPerson, departmentModules, normalizeDepartmentId,
  departmentToggleState, deptModuleAccess, effectiveAccess, setDeptModuleAccess,
  generateRecoveryCode, hashRecoveryCode, linkMembersToPeople,
  memberNameMatches, normalizePassword, normalizeRecoveryCode, type PermMember,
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
  it('shared modules still obey permissions (Jamie, 2026-12-30)', () => {
    // 视觉参考 is shared across departments (same data, live), but a
    // member without the module granted sees nothing of it: the
    // department tabs filter on this same access, so no tab, no data.
    expect(accessOf(member('crew', 'camera'), 'moodboard')).toBe('hidden');
    expect(effectiveAccess(member('crew', 'camera'), 'moodboard')).toBe('hidden');
    expect(accessOf(member('crew', 'art'), 'moodboard')).toBe('read');
    expect(accessOf(member('crew', 'directing'), 'moodboard')).toBe('read');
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
  it('leader can open the crew list to manage, raw contacts stay hidden', () => {
    const l = member('leader', 'camera');
    expect(effectiveAccess(l, 'contacts')).toBe('edit');
    expect(accessOf(l, 'contacts')).toBe('hidden');
    expect(effectiveAccess(member('crew', 'camera'), 'contacts')).toBe('hidden');
  });
  it('legacy members link into the crew list, nobody is lost', () => {
    const legacy = [
      { ...member('producer', 'production'), id: 'm1', name: '制片人甲' },
      { ...member('crew', 'camera'), id: 'm2', name: '摄影助理丙' },
    ];
    const people = [{ id: 'p1', displayName: '制片人甲' }];
    const linked = linkMembersToPeople({ enabled: true, members: legacy }, people);
    expect(linked.changed).toBe(true);
    expect(linked.permissions.members[0].personId).toBe('p1');
    expect(linked.addedPeople).toHaveLength(1);
    expect(linked.addedPeople[0].displayName).toBe('摄影助理丙');
    expect(linked.permissions.members[1].personId).toBe(linked.addedPeople[0].id);
    // Second pass is a no-op (migration does not loop).
    const again = linkMembersToPeople(linked.permissions, [...people, ...linked.addedPeople]);
    expect(again.changed).toBe(false);
    expect(again.addedPeople).toHaveLength(0);
  });
  it('recovery code format, forgiving input, stable hash', async () => {
    const code = generateRecoveryCode();
    expect(code).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(normalizeRecoveryCode(code.toLowerCase().replace(/-/g, ' ')))
      .toBe(normalizeRecoveryCode(code));
    expect(await hashRecoveryCode(code.toLowerCase()))
      .toBe(await hashRecoveryCode(code));
    expect(await hashRecoveryCode('AAAA-AAAA-AAAA'))
      .not.toBe(await hashRecoveryCode(code));
  });
  it('department toggle: partial state, view never downgrades edit', () => {
    const modules = ['bible', 'script', 'floorplan'];
    const access = { bible: 'edit', script: 'edit', floorplan: 'hidden' } as const;
    expect(departmentToggleState({ ...access }, modules, 'view')).toBe('some');
    expect(departmentToggleState({ ...access }, modules, 'edit')).toBe('some');
    // Ticking department "view" lifts only the hidden module; edits stay.
    const viewed = applyDepartmentToggle({ ...access }, modules, 'view');
    expect(viewed).toEqual({ bible: 'edit', script: 'edit', floorplan: 'read' });
    expect(departmentToggleState(viewed, modules, 'view')).toBe('all');
    // Ticking again revokes view entirely.
    expect(applyDepartmentToggle(viewed, modules, 'view'))
      .toEqual({ bible: 'hidden', script: 'hidden', floorplan: 'hidden' });
    // Ticking department "edit" upgrades all; again drops edit back to read.
    const edited = applyDepartmentToggle(viewed, modules, 'edit');
    expect(edited).toEqual({ bible: 'edit', script: 'edit', floorplan: 'edit' });
    expect(applyDepartmentToggle(edited, modules, 'edit'))
      .toEqual({ bible: 'read', script: 'read', floorplan: 'read' });
    expect(departmentToggleState({}, modules, 'view')).toBe('none');
  });
  it('sign-in name matching forgives case and spacing; passwords trim', () => {
    expect(memberNameMatches('Jamie li', 'jamie  Li')).toBe(true);
    expect(memberNameMatches('Jamie li', ' Jamie li ')).toBe(true);
    expect(memberNameMatches('Jamie li', 'Jamie Lee')).toBe(false);
    expect(normalizePassword('  new456 ')).toBe('new456');
  });
  it('crew manages nobody; no member means legacy full access', () => {
    expect(canManageMember(member('crew', 'camera'), member('crew', 'camera'))).toBe(false);
    expect(accessOf(null, 'budget')).toBe('edit');
  });
  it('中国版权限部门：服装/造型/化妆拆分、其他独立、无主创人员 (Jamie 2026-12-31)', () => {
    expect(DEPARTMENTS.map((d) => d.id)).toEqual([
      'production', 'finance', 'directing', 'cast', 'camera', 'grip',
      'lighting', 'art', 'wardrobe', 'styling', 'makeup', 'sound', 'post', 'other',
    ]);
    // 旧存盘主创成员落导演组，不丢不报错
    expect(normalizeDepartmentId('keycrew')).toBe('directing');
    // 移动组管吊装、服装/造型/化妆各管连续性、选角管演职名单
    expect(departmentModules('grip')).toContain('rigging');
    for (const dept of ['wardrobe', 'styling', 'makeup']) {
      expect(departmentModules(dept), dept).toContain('continuity');
    }
    expect(departmentModules('cast')).toContain('contacts');
    expect(departmentIdForPerson('Grip')).toBe('grip');
    expect(departmentIdForPerson('Costume')).toBe('wardrobe');
    expect(departmentIdForPerson('Styling')).toBe('styling');
    expect(departmentIdForPerson('Hair & Makeup')).toBe('makeup');
    expect(departmentIdForPerson('Clients')).toBe('other');
    expect(departmentIdForPerson('Other')).toBe('other');
    // 旧项目造型服化组（costume）成员落服装组，不丢不报错
    expect(normalizeDepartmentId('costume')).toBe('wardrobe');
    expect(departmentModules('costume')).toEqual(departmentModules('wardrobe'));
    // 通告单/排期只归制片（主创/选角/其他只读一份），不进各部门文件清单
    expect(departmentModules('production')).toContain('schedule');
    for (const dept of ['directing', 'camera', 'grip', 'lighting', 'art', 'wardrobe', 'styling', 'makeup', 'sound', 'post']) {
      expect(departmentModules(dept), dept).not.toContain('schedule');
    }
    // 每个可授权模块至少归一个部门（权限下拉无孤儿文件）
    for (const moduleId of PERM_MODULES) {
      expect(DEPARTMENTS.some((d) => d.modules.includes(moduleId)), moduleId).toBe(true);
    }
    expect(departmentIdForPerson('Camera')).toBe('camera');
    // 新部门领导/组员默认权限与旧部门同一规则
    const gripLeader = member('leader', 'grip');
    expect(accessOf(gripLeader, 'rigging')).toBe('edit');
    expect(accessOf(gripLeader, 'budget')).toBe('hidden');
    expect(canManageMember(gripLeader, member('crew', 'grip'))).toBe(true);
    expect(canManageMember(gripLeader, member('crew', 'lighting'))).toBe(false);
    expect(canSetAccess(gripLeader, member('crew', 'grip'), 'rigging')).toBe(true);
    expect(canSetAccess(gripLeader, member('crew', 'grip'), 'power')).toBe(false);
  });
  it('部门勾选互不串扰：共享文件按部门分开存 (Jamie 2026-12-31 视频)', () => {
    // floorplan 同时在导演/摄影/移动/灯光/美术文件清单里
    let access: Record<string, 'hidden' | 'read' | 'edit'> = {};
    access = applyDepartmentToggle(access, departmentModules('camera'), 'view', 'camera');
    expect(departmentToggleState(access, departmentModules('camera'), 'view', 'camera')).toBe('all');
    // 其他部门不能跟着亮
    for (const dept of ['directing', 'grip', 'lighting', 'art']) {
      expect(departmentToggleState(access, departmentModules(dept), 'view', dept), dept).toBe('none');
    }
    // 勾改含看；取消改只降到看；取消看连改一起取消
    access = applyDepartmentToggle(access, departmentModules('camera'), 'edit', 'camera');
    expect(departmentToggleState(access, departmentModules('camera'), 'edit', 'camera')).toBe('all');
    expect(departmentToggleState(access, departmentModules('camera'), 'view', 'camera')).toBe('all');
    access = applyDepartmentToggle(access, departmentModules('camera'), 'edit', 'camera');
    expect(departmentToggleState(access, departmentModules('camera'), 'edit', 'camera')).toBe('none');
    expect(departmentToggleState(access, departmentModules('camera'), 'view', 'camera')).toBe('all');
    access = applyDepartmentToggle(access, departmentModules('camera'), 'edit', 'camera');
    access = applyDepartmentToggle(access, departmentModules('camera'), 'view', 'camera');
    expect(departmentToggleState(access, departmentModules('camera'), 'view', 'camera')).toBe('none');
    expect(departmentToggleState(access, departmentModules('camera'), 'edit', 'camera')).toBe('none');
    // 单文件勾选只动本部门；部分状态正确
    access = setDeptModuleAccess(access, 'camera', 'floorplan', 'edit');
    expect(deptModuleAccess(access, 'camera', 'floorplan')).toBe('edit');
    expect(deptModuleAccess(access, 'art', 'floorplan')).toBe('hidden');
    expect(departmentToggleState(access, departmentModules('camera'), 'view', 'camera')).toBe('some');
    expect(departmentToggleState(access, departmentModules('camera'), 'edit', 'camera')).toBe('some');
    // 旧存盘 plain key：各部门都算已开通，首次编辑展开后互不串扰
    const legacy = { floorplan: 'read' } as const;
    expect(deptModuleAccess({ ...legacy }, 'art', 'floorplan')).toBe('read');
    const migrated = setDeptModuleAccess({ ...legacy }, 'camera', 'floorplan', 'hidden');
    expect(deptModuleAccess(migrated, 'camera', 'floorplan')).toBe('hidden');
    expect(deptModuleAccess(migrated, 'art', 'floorplan')).toBe('read');
    // 任一部门开通即能看该文件
    const crew = { ...member('crew', 'camera'), access: migrated };
    expect(accessOf(crew, 'floorplan')).toBe('read');
  });
});
