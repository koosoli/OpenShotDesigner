import { useState } from 'react';
import { ShieldCheck, Trash2, UserPlus } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { moduleLabel } from '../../i18n/workspaceLabels';
import { usePermissions } from '../../context/PermissionsContext';
import {
  DEPARTMENTS, PERM_MODULES, canManageMember, canSetAccess, defaultAccess,
  hashCode, newMemberId, type ModuleAccess, type PermMember, type PermRole,
} from '../../domain/permissions';
import type { I18nKey } from '../../i18n/dictionary';

const inputCls = 'rounded-md border border-line bg-surface px-2 py-1.5 text-xs text-ink';
const btnCls = 'rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50';

export function IdentityGate() {
  const { t } = useLanguage();
  const { members, signIn } = usePermissions();
  const [memberId, setMemberId] = useState(members[0]?.id ?? '');
  const [code, setCode] = useState('');
  const [error, setError] = useState(false);
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-label={t('perm.gateTitle')}>
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-2xl">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><ShieldCheck size={16} />{t('perm.gateTitle')}</h2>
        <p className="mt-1 text-xs text-ink-soft">{t('perm.gateHint')}</p>
        <label className="mt-4 block text-xs text-ink-soft">{t('perm.name')}
          <select data-perm-gate-member className={`${inputCls} mt-1 w-full`} value={memberId} onChange={(e) => setMemberId(e.target.value)}>
            {members.map((m) => <option key={m.id} value={m.id}>{m.name} · {t(`perm.role.${m.role}` as I18nKey)}</option>)}
          </select>
        </label>
        <label className="mt-3 block text-xs text-ink-soft">{t('perm.code')}
          <input data-perm-gate-code type="password" className={`${inputCls} mt-1 w-full`} value={code}
            onChange={(e) => { setCode(e.target.value); setError(false); }}
            onKeyDown={(e) => { if (e.key === 'Enter') void signIn(memberId, code).then((ok) => setError(!ok)); }} />
        </label>
        {error && <p className="mt-2 text-xs text-red-500">{t('perm.wrongCode')}</p>}
        <button type="button" data-perm-gate-enter className={`${btnCls} mt-4 w-full`}
          onClick={() => void signIn(memberId, code).then((ok) => setError(!ok))}>{t('perm.enter')}</button>
        <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">{t('perm.localNote')}</p>
      </div>
    </div>
  );
}

function MemberRow({ member, expanded, onToggle }: { member: PermMember; expanded: boolean; onToggle: () => void }) {
  const { t } = useLanguage();
  const { current, members, save } = usePermissions();
  const manageable = canManageMember(current, member);
  const isLastProducer = member.role === 'producer' && members.filter((m) => m.role === 'producer').length <= 1;
  const [newCode, setNewCode] = useState('');

  const patch = (next: PermMember) =>
    save({ enabled: true, members: members.map((m) => (m.id === member.id ? next : m)) });

  return (
    <div className="rounded-xl border border-line bg-surface-muted/40 p-3" data-perm-member={member.name}>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className="text-xs font-bold text-ink" onClick={onToggle}>
          {member.name}{current?.id === member.id ? ` (${t('perm.you')})` : ''}
        </button>
        <span className="text-[11px] text-ink-soft">
          {t(`perm.role.${member.role}` as I18nKey)} · {t(`perm.dept.${member.department}` as I18nKey)}
        </span>
        <span className="flex-1" />
        {manageable && (
          <button type="button" aria-label={t('perm.remove')} disabled={isLastProducer || current?.id === member.id}
            title={isLastProducer ? t('perm.lastProducer') : t('perm.remove')}
            className="rounded-md border border-line p-1.5 text-ink-soft hover:text-red-500 disabled:opacity-40"
            onClick={() => save({ enabled: true, members: members.filter((m) => m.id !== member.id) })}>
            <Trash2 size={13} />
          </button>
        )}
      </div>
      {expanded && manageable && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap gap-2">
            <input aria-label={t('perm.name')} className={inputCls} value={member.name}
              onChange={(e) => patch({ ...member, name: e.target.value })} />
            {current?.role === 'producer' && (
              <>
                <select aria-label={t('perm.role')} className={inputCls} value={member.role}
                  onChange={(e) => {
                    const role = e.target.value as PermRole;
                    patch({ ...member, role, access: defaultAccess(role, member.department) });
                  }}>
                  <option value="producer">{t('perm.role.producer')}</option>
                  <option value="leader">{t('perm.role.leader')}</option>
                  <option value="crew">{t('perm.role.crew')}</option>
                </select>
                <select aria-label={t('perm.department')} className={inputCls} value={member.department}
                  onChange={(e) => patch({ ...member, department: e.target.value, access: defaultAccess(member.role, e.target.value) })}>
                  {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{t(`perm.dept.${d.id}` as I18nKey)}</option>)}
                </select>
              </>
            )}
            <input aria-label={t('perm.codeNew')} type="password" placeholder={t('perm.codeNew')} className={inputCls}
              value={newCode} onChange={(e) => setNewCode(e.target.value)}
              onBlur={() => { if (newCode) void hashCode(newCode).then((codeHash) => { patch({ ...member, codeHash }); setNewCode(''); }); }} />
          </div>
          <table className="w-full text-xs">
            <tbody>
              {PERM_MODULES.map((moduleId) => {
                const editable = canSetAccess(current, member, moduleId) && member.role !== 'producer';
                return (
                  <tr key={moduleId} className="border-t border-line/60">
                    <td className="py-1 pr-2 text-ink">{moduleLabel(t, moduleId, moduleId)}</td>
                    <td className="py-1 text-right">
                      <select aria-label={`${moduleLabel(t, moduleId, moduleId)}`} disabled={!editable}
                        data-perm-access={`${member.name}:${moduleId}`}
                        className={inputCls} value={member.role === 'producer' ? 'edit' : member.access[moduleId] ?? 'hidden'}
                        onChange={(e) => patch({ ...member, access: { ...member.access, [moduleId]: e.target.value as ModuleAccess } })}>
                        <option value="hidden">{t('perm.access.hidden')}</option>
                        <option value="read">{t('perm.access.read')}</option>
                        <option value="edit">{t('perm.access.edit')}</option>
                      </select>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export function PermissionsPanel() {
  const { t } = useLanguage();
  const { enabled, members, current, save } = usePermissions();
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [role, setRole] = useState<PermRole>('crew');
  const [department, setDepartment] = useState(current?.role === 'leader' ? current.department : 'camera');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [error, setError] = useState('');

  if (!enabled) {
    return (
      <div className="h-full overflow-y-auto p-4">
        <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><ShieldCheck size={16} />{t('perm.enableTitle')}</h2>
        <p className="mt-2 text-xs leading-relaxed text-ink-soft">{t('perm.intro')}</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">{t('perm.enableHint')}</p>
        <div className="mt-4 flex max-w-md flex-col gap-2">
          <input data-perm-producer-name aria-label={t('perm.producerName')} placeholder={t('perm.producerName')}
            className={inputCls} value={name} onChange={(e) => setName(e.target.value)} />
          <input data-perm-producer-code aria-label={t('perm.code')} placeholder={t('perm.code')} type="password"
            className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} />
          {error && <p className="text-xs text-red-500">{error}</p>}
          <button type="button" data-perm-enable className={btnCls} onClick={() => {
            if (!name.trim() || !code) { setError(t('perm.needNameCode')); return; }
            void hashCode(code).then((codeHash) => {
              const producer: PermMember = {
                id: newMemberId(), name: name.trim(), role: 'producer', department: 'production',
                codeHash, access: defaultAccess('producer', 'production'),
              };
              save({ enabled: true, members: [producer] }, producer.id);
              setName(''); setCode('');
            });
          }}>{t('perm.enable')}</button>
        </div>
        <p className="mt-4 max-w-md text-[11px] leading-relaxed text-ink-soft">{t('perm.localNote')}</p>
      </div>
    );
  }

  const visibleMembers = current?.role === 'leader'
    ? members.filter((m) => m.id === current.id || (m.role === 'crew' && m.department === current.department))
    : members;

  return (
    <div className="h-full overflow-y-auto p-4">
      <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><ShieldCheck size={16} />{t('perm.title')}</h2>
      <p className="mt-2 text-xs leading-relaxed text-ink-soft">{t('perm.intro')}</p>
      {current?.role === 'leader' && <p className="mt-1 text-xs text-ink-soft">{t('perm.leaderScope')}</p>}
      <div className="mt-4 space-y-2">
        {visibleMembers.map((m) => (
          <MemberRow key={m.id} member={m} expanded={expandedId === m.id}
            onToggle={() => setExpandedId(expandedId === m.id ? null : m.id)} />
        ))}
      </div>
      <div className="mt-5 rounded-xl border border-line p-3">
        <h3 className="flex items-center gap-2 text-xs font-bold text-ink"><UserPlus size={14} />{t('perm.addMember')}</h3>
        <div className="mt-2 flex flex-wrap gap-2">
          <input data-perm-new-name aria-label={t('perm.name')} placeholder={t('perm.name')} className={inputCls}
            value={name} onChange={(e) => setName(e.target.value)} />
          <input data-perm-new-code aria-label={t('perm.code')} placeholder={t('perm.code')} type="password" className={inputCls}
            value={code} onChange={(e) => setCode(e.target.value)} />
          {current?.role === 'producer' && (
            <>
              <select aria-label={t('perm.role')} className={inputCls} value={role} onChange={(e) => setRole(e.target.value as PermRole)}>
                <option value="leader">{t('perm.role.leader')}</option>
                <option value="crew">{t('perm.role.crew')}</option>
                <option value="producer">{t('perm.role.producer')}</option>
              </select>
              <select aria-label={t('perm.department')} className={inputCls} value={department} onChange={(e) => setDepartment(e.target.value)}>
                {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{t(`perm.dept.${d.id}` as I18nKey)}</option>)}
              </select>
            </>
          )}
          <button type="button" data-perm-add className={btnCls} onClick={() => {
            if (!name.trim() || !code) { setError(t('perm.needNameCode')); return; }
            const dept = current?.role === 'leader' ? current.department : department;
            const newRole = current?.role === 'leader' ? 'crew' : role;
            void hashCode(code).then((codeHash) => {
              const member: PermMember = {
                id: newMemberId(), name: name.trim(), role: newRole, department: dept,
                codeHash, access: defaultAccess(newRole, dept),
              };
              save({ enabled: true, members: [...members, member] });
              setName(''); setCode(''); setError('');
            });
          }}>{t('perm.addMember')}</button>
        </div>
        {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
      </div>
      {current?.role === 'producer' && (
        <div className="mt-5">
          <button type="button" className="rounded-md border border-line px-3 py-1.5 text-xs text-ink-soft hover:text-red-500"
            onClick={() => save({ enabled: false, members })}>{t('perm.disable')}</button>
          <p className="mt-1 text-[11px] text-ink-soft">{t('perm.disableHint')}</p>
        </div>
      )}
      <p className="mt-4 text-[11px] leading-relaxed text-ink-soft">{t('perm.localNote')}</p>
    </div>
  );
}
