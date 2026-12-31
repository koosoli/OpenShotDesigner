import { useEffect, useRef, useState } from 'react';
import { ChevronDown, KeyRound, Lock, ShieldCheck, Trash2 } from 'lucide-react';
import { useLanguage } from '../../i18n/LanguageContext';
import { moduleLabel } from '../../i18n/workspaceLabels';
import { usePermissions } from '../../context/PermissionsContext';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import {
  DEPARTMENTS, applyDepartmentToggle, canManageMember, canSetAccess,
  defaultAccess, departmentToggleState, normalizeDepartmentId,
  departmentIdForPerson, departmentModules, deptModuleAccess, setDeptModuleAccess,
  generateRecoveryCode, hashCode,
  hashRecoveryCode, newMemberId, normalizePassword,
  type ModuleAccess, type PermMember, type PermRole,
} from '../../domain/permissions';
import type { Person } from '../../domain/people';
import type { I18nKey } from '../../i18n/dictionary';

const inputCls = 'rounded-md border border-line bg-surface px-2 py-1.5 text-xs text-ink';
const btnCls = 'rounded-md bg-sky-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-sky-500 disabled:opacity-50';
const smallBtnCls = 'rounded-md border border-line px-2 py-1 text-[11px] font-semibold text-ink-soft hover:text-ink disabled:opacity-40';

type ToggleState = 'all' | 'some' | 'none';

/**
 * One big View/Edit toggle. This used to be a 13px checkbox inside a 26px
 * label, with the department name and the rest of the chip dead to clicks —
 * tapping the department name or just missing the tiny box changed nothing
 * and read as "the permission picker is broken" (Jamie, 2026-12-29). Now the
 * whole button is the target, and the three states are unmistakable at a
 * glance: filled + check (all), amber + dash (some), plain + empty box
 * (none). Disabled buttons say why via title and a lock.
 */
function PermToggle({ state, label, title, disabled, onClick, dataAttr, dataValue }: {
  state: ToggleState;
  label: string;
  title: string;
  disabled?: boolean;
  onClick: () => void;
  dataAttr: string;
  dataValue: string;
}) {
  const stateCls = state === 'all'
    ? 'border-sky-600 bg-sky-600 text-white hover:bg-sky-500'
    : state === 'some'
      ? 'border-amber-500 bg-amber-500/30 text-ink hover:bg-amber-500/45'
      : 'border-line bg-surface text-ink-soft hover:border-sky-500 hover:text-ink';
  return (
    <button
      type="button"
      {...{ [dataAttr]: dataValue }}
      data-state={state}
      aria-pressed={state === 'all' ? true : state === 'some' ? 'mixed' : false}
      aria-label={`${label} — ${title}`}
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex min-h-[32px] min-w-[58px] items-center justify-center gap-1 rounded-md border px-2.5 py-1 text-xs font-bold transition-colors ${stateCls} disabled:cursor-not-allowed disabled:opacity-45 disabled:saturate-0`}
    >
      {disabled
        ? <Lock size={12} aria-hidden />
        : <span aria-hidden className="text-sm leading-none">{state === 'all' ? '✓' : state === 'some' ? '–' : '☐'}</span>}
      {label}
    </button>
  );
}

/** Shown exactly once when a recovery code is generated. */
export function RecoveryCodeBanner({ code, onDismiss }: { code: string; onDismiss: () => void }) {
  const { t } = useLanguage();
  return (
    <div data-perm-recovery-shown className="mt-3 rounded-xl border-2 border-amber-500/70 bg-amber-500/10 p-3">
      <h4 className="text-sm font-bold text-ink">{t('perm.recoveryShownTitle')}</h4>
      <p data-perm-recovery-code className="mt-1 select-all font-mono text-lg font-bold tracking-widest text-ink">{code}</p>
      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{t('perm.recoveryShownHint')}</p>
      <button type="button" data-perm-recovery-saved className={`${btnCls} mt-2`} onClick={onDismiss}>
        {t('perm.recoverySaved')}
      </button>
    </div>
  );
}

/** Opening a permission-enabled project: name (as on the crew list) + password. */
export function IdentityGate() {
  const { t } = useLanguage();
  const { signIn, hasRecoveryCode, resetProducerPassword, clearPermissions, lastSignInName } = usePermissions();
  const { openDashboard } = useWorkspaceUI();
  const [mode, setMode] = useState<'signIn' | 'forgot' | 'clear'>('signIn');
  // Prefill the last signed-in name for this project (Jamie 2026-12-29);
  // the password is never stored and is always typed fresh.
  const [name, setName] = useState(lastSignInName);
  const nameTouched = useRef(false);
  // Project switch can mount the gate before the remembered name loads.
  useEffect(() => { if (lastSignInName && !nameTouched.current) setName(lastSignInName); }, [lastSignInName]);
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmWord, setConfirmWord] = useState('');
  const [error, setError] = useState('');
  const [resetDone, setResetDone] = useState(false);
  const [showCode, setShowCode] = useState(false);
  const enter = () => void signIn(name, code).then((ok) => setError(ok ? '' : t('perm.wrongCode')));
  const reset = () => void resetProducerPassword(name, recovery, newPassword).then((ok) => {
    if (ok) { setMode('signIn'); setCode(''); setRecovery(''); setNewPassword(''); setError(''); setResetDone(true); }
    else setError(t('perm.wrongRecovery'));
  });
  const field = (label: string, value: string, set: (v: string) => void, attrs: Record<string, string>) => (
    <label className="mt-3 block text-xs text-ink-soft">{label}
      <input {...attrs} className={`${inputCls} mt-1 w-full`} value={value}
        onChange={(e) => { set(e.target.value); setError(''); }} />
    </label>
  );
  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-label={t('perm.gateTitle')}>
      <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-2xl">
        {mode === 'signIn' && (<>
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><ShieldCheck size={16} />{t('perm.gateTitle')}</h2>
          <p className="mt-1 text-xs text-ink-soft">{t('perm.gateHint')}</p>
          {resetDone && <p data-perm-reset-done className="mt-2 text-xs font-semibold text-ok">{t('perm.resetDone')}</p>}
          <label className="mt-4 block text-xs text-ink-soft">{t('perm.name')}
            <input data-perm-gate-name autoFocus={!name} autoComplete="username" className={`${inputCls} mt-1 w-full`} value={name}
              onChange={(e) => { nameTouched.current = true; setName(e.target.value); setError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') enter(); }} />
          </label>
          <label className="mt-3 block text-xs text-ink-soft">{t('perm.code')}
            <input data-perm-gate-code autoFocus={!!name} autoComplete="current-password" type={showCode ? 'text' : 'password'} className={`${inputCls} mt-1 w-full`} value={code}
              onChange={(e) => { setCode(e.target.value); setError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') enter(); }} />
          </label>
          <button type="button" data-perm-show-code className="mt-1 block text-[11px] text-ink-soft hover:underline"
            onClick={() => setShowCode(!showCode)}>{t(showCode ? 'perm.hidePassword' : 'perm.showPassword')}</button>
          {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
          <button type="button" data-perm-gate-enter className={`${btnCls} mt-4 w-full`} onClick={enter}>{t('perm.enter')}</button>
          <button type="button" data-perm-forgot className="mt-3 block text-xs font-semibold text-sky-500 hover:underline"
            onClick={() => { setMode(hasRecoveryCode ? 'forgot' : 'clear'); setError(''); }}>
            {t('perm.forgot')}
          </button>
        </>)}
        {mode === 'forgot' && (<>
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><KeyRound size={16} />{t('perm.forgotTitle')}</h2>
          <p className="mt-1 text-xs text-ink-soft">{t('perm.forgotHint')}</p>
          {field(t('perm.name'), name, setName, { 'data-perm-reset-name': '' })}
          {field(t('perm.recoveryCode'), recovery, setRecovery, { 'data-perm-reset-recovery': '', autoComplete: 'off' })}
          {field(t('perm.newPassword'), newPassword, setNewPassword, { 'data-perm-reset-new': '', type: showCode ? 'text' : 'password', autoComplete: 'new-password' })}
          <button type="button" data-perm-show-code className="mt-1 block text-[11px] text-ink-soft hover:underline"
            onClick={() => setShowCode(!showCode)}>{t(showCode ? 'perm.hidePassword' : 'perm.showPassword')}</button>
          {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
          <button type="button" data-perm-reset-submit className={`${btnCls} mt-4 w-full`}
            disabled={!name || !recovery || !newPassword} onClick={reset}>{t('perm.resetPassword')}</button>
          <button type="button" data-perm-no-recovery className="mt-3 block text-xs font-semibold text-sky-500 hover:underline"
            onClick={() => { setMode('clear'); setError(''); }}>{t('perm.noRecovery')}</button>
          <button type="button" data-perm-back className="mt-2 block text-xs text-ink-soft hover:underline"
            onClick={() => { setMode('signIn'); setError(''); }}>{t('perm.backToSignIn')}</button>
        </>)}
        {mode === 'clear' && (<>
          <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><ShieldCheck size={16} />{t('perm.clearTitle')}</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">{t('perm.clearHint')}</p>
          {field(t('perm.clearConfirmLabel'), confirmWord, setConfirmWord, { 'data-perm-clear-confirm': '', autoComplete: 'off' })}
          <button type="button" data-perm-clear-submit className="mt-4 w-full rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-500 disabled:opacity-50"
            disabled={confirmWord.trim() !== t('perm.clearConfirmWord')}
            onClick={clearPermissions}>{t('perm.clearButton')}</button>
          <button type="button" data-perm-back className="mt-3 block text-xs text-ink-soft hover:underline"
            onClick={() => { setMode('signIn'); setError(''); }}>{t('perm.backToSignIn')}</button>
        </>)}
        <button type="button" data-perm-back-library className={`${smallBtnCls} mt-4 w-full py-1.5`}
          onClick={openDashboard}>{t('perm.backToLibrary')}</button>
        <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">{t('perm.localNote')}</p>
      </div>
    </div>
  );
}

/**
 * Enable / disable block shown at the top of the crew list. There is no
 * separate members page any more: logins live on each crew-list person.
 */
export function PermissionsSection({ people }: { people: Person[] }) {
  const { t } = useLanguage();
  const { enabled, members, current, save, hasRecoveryCode, generateRecovery } = usePermissions();
  const [recoveryShown, setRecoveryShown] = useState('');
  const [selfId, setSelfId] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  if (!enabled) {
    const hasLogins = members.some((m) => m.role === 'producer' && m.codeHash);
    return (
      <section data-perm-section className="rounded-xl border-2 border-sky-500/60 bg-sky-500/10 p-3">
        <h3 className="flex items-center gap-2 text-base font-bold text-ink"><ShieldCheck size={17} />{t('perm.enableTitle')}
          <span data-perm-state="off" className="inline-flex items-center gap-1 rounded-full bg-surface-hover px-1.5 py-px text-[10px] font-bold text-ink-muted"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-ink-muted/50" />{t('perm.stateOff')}</span>
        </h3>
        <p className="mt-1 text-xs font-medium leading-relaxed text-ink">{t('perm.notEnabledYet')}</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-soft">{t('perm.intro')}</p>
        {hasLogins ? (
          <button type="button" data-perm-reenable className={`${btnCls} mt-3`}
            onClick={() => save({ enabled: true, members })}>{t('perm.reenable')}</button>
        ) : people.length === 0 ? (
          <p className="mt-2 text-xs text-ink-soft">{t('perm.enableNoPeople')}</p>
        ) : (
          <>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">{t('perm.enableHint')}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-ink-soft">{t('perm.enablePickSelf')}
                <select data-perm-producer-person aria-label={t('perm.enablePickSelf')} className={inputCls}
                  value={selfId} onChange={(e) => setSelfId(e.target.value)}>
                  <option value="">—</option>
                  {people.map((p) => <option key={p.id} value={p.id}>{p.displayName}</option>)}
                </select>
              </label>
              <input data-perm-producer-code aria-label={t('perm.code')} placeholder={t('perm.code')} type="password"
                className={inputCls} value={code} onChange={(e) => setCode(e.target.value)} />
              <button type="button" data-perm-enable className={btnCls} onClick={() => {
                const self = people.find((p) => p.id === selfId);
                if (!self || !code) { setError(t('perm.needNameCode')); return; }
                const recoveryCode = generateRecoveryCode();
                void Promise.all([hashCode(normalizePassword(code)), hashRecoveryCode(recoveryCode)])
                  .then(([codeHash, recoveryCodeHash]) => {
                  const existing = members.find((m) => m.personId === self.id);
                  const producer: PermMember = {
                    ...(existing ?? { id: newMemberId(), department: 'production' }),
                    personId: self.id, name: self.displayName,
                    role: 'producer', codeHash,
                    access: defaultAccess('producer', existing?.department ?? 'production'),
                  };
                  save({ enabled: true, members: [...members.filter((m) => m.id !== producer.id), producer], recoveryCodeHash }, producer.id);
                  setRecoveryShown(recoveryCode);
                  setCode(''); setError('');
                  });
              }}>{t('perm.enable')}</button>
            </div>
            {error && <p className="mt-2 text-xs text-red-500">{error}</p>}
          </>
        )}
        <p className="mt-3 text-[11px] leading-relaxed text-ink-soft">{t('perm.localNote')}</p>
      </section>
    );
  }

  if (!current || current.role === 'crew') return null;
  return (
    <section data-perm-section className="rounded-xl border border-line bg-surface-sunken p-3">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-ink"><ShieldCheck size={15} />{t('perm.title')}
        <span data-perm-state="on" className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-1.5 py-px text-[10px] font-bold text-emerald-600 dark:text-emerald-400"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-emerald-500" />{t('perm.stateOn')}</span>
      </h3>
      <p className="mt-1 text-xs leading-relaxed text-ink-soft">{t('perm.intro')}</p>
      {current.role === 'leader' && <p className="mt-1 text-xs text-ink-soft">{t('perm.leaderScope')}</p>}
      <p className="mt-1 text-xs text-ink-soft">{t('perm.resetMemberHint')}</p>
      {recoveryShown && <RecoveryCodeBanner code={recoveryShown} onDismiss={() => setRecoveryShown('')} />}
      {current.role === 'producer' && !recoveryShown && (
        <div className="mt-2">
          {!hasRecoveryCode && <p className="mb-1 text-xs font-semibold text-ink">{t('perm.recoveryNone')}</p>}
          <button type="button" data-perm-recovery-generate className={smallBtnCls}
            onClick={() => void generateRecovery().then(setRecoveryShown)}>
            {t(hasRecoveryCode ? 'perm.recoveryRegenerate' : 'perm.recoveryGenerate')}
          </button>
        </div>
      )}
    </section>
  );
}


/**
 * 关闭所有权限 (Jamie, 2026-12-31): lives only in the producer's
 * top-right 权限设置 menu — never inside a department page. Three
 * clicks, then producer name + password must verify before permissions
 * actually turn off.
 */
export function DisablePermissionsControl() {
  const { t } = useLanguage();
  const { enabled, members, current, save, verifyProducer } = usePermissions();
  const [clicks, setClicks] = useState(0);
  const [ask, setAsk] = useState(false);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  useEffect(() => {
    if (!clicks || ask) return;
    const timer = setTimeout(() => setClicks(0), 5000);
    return () => clearTimeout(timer);
  }, [clicks, ask]);
  if (!enabled || current?.role !== 'producer') return null;
  return (
    <div>
      <button type="button" data-perm-disable data-disable-clicks={clicks}
        className="w-full rounded px-2.5 py-1.5 text-left text-xs font-semibold text-red-500 hover:bg-red-500/10"
        onClick={() => {
          const next = clicks + 1;
          if (next >= 3) { setClicks(0); setName(current.name); setCode(''); setError(''); setAsk(true); }
          else setClicks(next);
        }}>{t('perm.disable')}</button>
      <p className="px-2.5 pb-1 text-[11px] leading-relaxed text-ink-soft">
        {clicks > 0 ? t('perm.disableClicksLeft', { n: String(3 - clicks) }) : t('perm.disableHint')}
      </p>
      {ask && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4" role="dialog" aria-label={t('perm.disableConfirmTitle')}>
          <div className="w-full max-w-sm rounded-2xl border border-line bg-surface p-5 shadow-2xl">
            <h2 className="flex items-center gap-2 text-sm font-bold text-ink"><ShieldCheck size={16} />{t('perm.disableConfirmTitle')}</h2>
            <p className="mt-1 text-xs text-ink-soft">{t('perm.disableConfirmHint')}</p>
            <label className="mt-4 block text-xs text-ink-soft">{t('perm.name')}
              <input data-perm-disable-name autoComplete="username" className={`${inputCls} mt-1 w-full`} value={name}
                onChange={(e) => { setName(e.target.value); setError(''); }} />
            </label>
            <label className="mt-3 block text-xs text-ink-soft">{t('perm.code')}
              <input data-perm-disable-code autoFocus type="password" autoComplete="current-password" className={`${inputCls} mt-1 w-full`} value={code}
                onChange={(e) => { setCode(e.target.value); setError(''); }}
                onKeyDown={(e) => { if (e.key === 'Enter') document.querySelector<HTMLButtonElement>('[data-perm-disable-confirm]')?.click(); }} />
            </label>
            {error && <p data-perm-disable-error className="mt-2 text-xs text-red-500">{error}</p>}
            <div className="mt-4 flex gap-2">
              <button type="button" data-perm-disable-confirm className={btnCls} onClick={() => {
                void verifyProducer(name, code).then((ok) => {
                  if (ok) { setAsk(false); save({ enabled: false, members }); }
                  else setError(t('perm.wrongCode'));
                });
              }}>{t('perm.disableConfirm')}</button>
              <button type="button" data-perm-disable-cancel className={smallBtnCls}
                onClick={() => { setAsk(false); setCode(''); setError(''); }}>{t('perm.cancel')}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * The permission selection + password that sits behind each crew-list person.
 * Producer manages everyone; a leader only crew in their own department;
 * crew never see this bar at all.
 */
export function PersonPermissionBar({ person }: { person: Person }) {
  const { t } = useLanguage();
  const { enabled, members, current, memberForPerson, save } = usePermissions();
  const [open, setOpen] = useState(false);
  const [recoveryShown, setRecoveryShown] = useState('');
  const [password, setPassword] = useState('');
  const [saved, setSaved] = useState(false);
  // Permission taps save immediately; flash a confirmation in the picker so
  // a tap never looks like it did nothing.
  const [justSaved, setJustSaved] = useState(false);
  useEffect(() => {
    if (!justSaved) return;
    const timer = setTimeout(() => setJustSaved(false), 2500);
    return () => clearTimeout(timer);
  }, [justSaved]);
  const member = memberForPerson(person.id);
  // 权限按部门分 (Jamie, 2026-12-30): each department row expands
  // (dropdown) to its own files for single-file ticking; the member's
  // own department starts open.
  const [expandedDepts, setExpandedDepts] = useState<string[] | null>(null);
  const expanded = expandedDepts ?? (member ? [normalizeDepartmentId(member.department)] : []);
  const toggleExpanded = (deptId: string) =>
    setExpandedDepts(expanded.includes(deptId)
      ? expanded.filter((id) => id !== deptId)
      : [...expanded, deptId]);

  // Visible on every crew row even before permissions are enabled, so the
  // controls can be found and pre-set; crew never see it once enabled.
  if (enabled && (!current || current.role === 'crew')) return null;

  // Who this person would be as a login: existing member, else a new crew
  // member in the department their crew-list record says.
  const target: PermMember = member
    ? { ...member, department: normalizeDepartmentId(member.department) }
    : {
        id: '', personId: person.id, name: person.displayName, role: 'crew',
        department: departmentIdForPerson(person.department), codeHash: '',
        access: defaultAccess('crew', departmentIdForPerson(person.department)),
      };
  if (!canManageMember(current, target)) return null;

  const isLastProducer = enabled && member?.role === 'producer'
    && members.filter((m) => m.role === 'producer').length <= 1;

  const patch = (next: PermMember) =>
    save({ enabled, members: members.map((m) => (m.id === next.id ? next : m)) });
  // Pre-setting role/permissions before enabling creates the login record
  // (no password yet); enabling happens when the producer sets a password.
  const upsert = (next: PermMember) => {
    const withId = next.id ? next : { ...next, id: newMemberId() };
    save({ enabled, members: [...members.filter((m) => m.id !== withId.id), withId] });
    return withId;
  };

  const setPasswordFor = (base: PermMember) => {
    if (!password) return;
    void hashCode(normalizePassword(password)).then(async (codeHash) => {
      const next = { ...base, id: base.id || newMemberId(), codeHash };
      const nextMembers = [...members.filter((m) => m.id !== next.id), next];
      // Setting the producer's password while permissions are off turns
      // them on and signs the producer in — no separate enable step needed.
      // Enabling also generates the one-time recovery code.
      if (!enabled && next.role === 'producer') {
        const recoveryCode = generateRecoveryCode();
        const recoveryCodeHash = await hashRecoveryCode(recoveryCode);
        save({ enabled: true, members: nextMembers, recoveryCodeHash }, next.id);
        setRecoveryShown(recoveryCode);
      } else save({ enabled, members: nextMembers });
      setPassword(''); setSaved(true);
    });
  };

  const setModuleAccess = (deptId: string, moduleId: string, next: ModuleAccess) => {
    if (!member) return;
    patch({ ...member, access: setDeptModuleAccess(member.access ?? {}, deptId, moduleId, next) });
    setJustSaved(true);
  };
  const toggleDepartment = (deptId: string, kind: 'view' | 'edit') => {
    if (!member) return;
    const modules = departmentModules(deptId)
      .filter((moduleId) => canSetAccess(current, member, moduleId));
    patch({ ...member, access: applyDepartmentToggle(member.access ?? {}, modules, kind, deptId) });
    setJustSaved(true);
  };
  const stateTitle = (state: ToggleState) =>
    t(state === 'all' ? 'perm.stateAll' : state === 'some' ? 'perm.stateSome' : 'perm.stateNone');

  return (
    <div data-perm-bar={person.displayName} className="rounded-xl border-2 border-sky-500/50 bg-sky-500/10 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <ShieldCheck size={15} className="text-sky-500" />
        <span className="text-xs font-bold text-ink">{t('perm.barLabel')}</span>
        {member ? (
          <span className="text-[11px] font-semibold text-ink">
            {t(`perm.role.${member.role}` as I18nKey)} · {t(`perm.dept.${normalizeDepartmentId(member.department)}` as I18nKey)}
            {current?.id === member.id ? ` (${t('perm.you')})` : ''}
          </span>
        ) : (
          <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[11px] font-semibold text-ink">{t('perm.noLogin')}</span>
        )}
        {(!enabled || current?.role === 'producer') && (
          <>
            <select aria-label={t('perm.role')} data-perm-role={person.displayName} className={inputCls} value={target.role} disabled={!!member && (current?.id === member.id || isLastProducer)}
              title={isLastProducer ? t('perm.lastProducer') : undefined}
              onChange={(e) => {
                const role = e.target.value as PermRole;
                upsert({ ...target, role, access: defaultAccess(role, target.department) });
              }}>
              <option value="producer">{t('perm.role.producer')}</option>
              <option value="leader">{t('perm.role.leader')}</option>
              <option value="crew">{t('perm.role.crew')}</option>
            </select>
            <select aria-label={t('perm.department')} data-perm-dept={person.displayName} className={inputCls} value={target.department}
              onChange={(e) => upsert({ ...target, department: e.target.value, access: defaultAccess(target.role, e.target.value) })}>
              {DEPARTMENTS.map((d) => <option key={d.id} value={d.id}>{t(`perm.dept.${d.id}` as I18nKey)}</option>)}
            </select>
          </>
        )}
        <span className="flex-1" />
        <input aria-label={t('perm.code')} data-perm-password={person.displayName} type="password"
          placeholder={member ? t('perm.codeNew') : t('perm.code')} className={`${inputCls} w-36`}
          value={password} onChange={(e) => { setPassword(e.target.value); setSaved(false); }}
          onKeyDown={(e) => {
            // The bar also sits inside the person detail form; Enter here
            // sets the password, it must not submit that form.
            if (e.key === 'Enter') { e.preventDefault(); setPasswordFor(target); }
          }} />
        <button type="button" data-perm-set-password={person.displayName} className={member?.codeHash ? smallBtnCls : btnCls}
          disabled={!password} onClick={() => setPasswordFor(target)}>
          <KeyRound size={12} className="mr-1 inline" />{member ? t('perm.passwordSet') : t('perm.grantLogin')}
        </button>
        {saved && <span className="text-[11px] text-ok">{t('perm.passwordSaved')}</span>}
        <button type="button" data-perm-select={person.displayName} aria-expanded={open}
          className={btnCls} onClick={() => { if (!member) upsert(target); setOpen(!open); }}>{t('perm.select')}</button>
        {member && (
          <button type="button" aria-label={t('perm.removeLogin')} data-perm-remove={person.displayName}
            disabled={isLastProducer || current?.id === member.id}
            title={isLastProducer ? t('perm.lastProducer') : t('perm.removeLogin')}
            className="rounded-md border border-line p-1.5 text-ink-soft hover:text-red-500 disabled:opacity-40"
            onClick={() => save({ enabled, members: members.filter((m) => m.id !== member.id) })}>
            <Trash2 size={13} />
          </button>
        )}
      </div>

      {recoveryShown && <RecoveryCodeBanner code={recoveryShown} onDismiss={() => setRecoveryShown('')} />}
      {open && member && member.role === 'producer' && (
        <p data-perm-picker={person.displayName} className="mt-2 text-xs font-medium text-ink">{t('perm.producerAll')}</p>
      )}
      {open && member && member.role !== 'producer' && (
        <div data-perm-picker={person.displayName} className="mt-3 space-y-3">
          <p className="flex flex-wrap items-center gap-2 text-[11px] leading-relaxed text-ink-soft">
            <span className="flex-1">{t('perm.toggleHint')}</span>
            {justSaved && (
              <span data-perm-saved className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-bold text-emerald-600 dark:text-emerald-400">
                ✓ {t('perm.changeSaved')}
              </span>
            )}
          </p>
          {current?.role === 'leader' && (
            <p className="text-[11px] leading-relaxed text-ink-soft">
              {t('perm.leaderScope')} {t('perm.onlyManageable')}
            </p>
          )}
          <div className="space-y-1.5">
            {DEPARTMENTS.map((dept) => {
              const modules = departmentModules(dept.id);
              const access = member.access ?? {};
              const manageable = modules.filter((m) => canSetAccess(current, member, m));
              const viewState = departmentToggleState(access, manageable, 'view', dept.id);
              const editState = departmentToggleState(access, manageable, 'edit', dept.id);
              const deptName = t(`perm.dept.${dept.id}` as I18nKey);
              const isOpen = expanded.includes(dept.id);
              return (
                <div key={dept.id} data-perm-dept-row={dept.id} className="rounded-lg border border-line bg-surface">
                  <div className="flex flex-wrap items-center gap-1.5 px-2 py-1.5 text-xs text-ink">
                    <button
                      type="button"
                      data-perm-dept-expand={`${person.displayName}:${dept.id}`}
                      aria-expanded={isOpen}
                      aria-label={t(isOpen ? 'perm.hideDeptFiles' : 'perm.showDeptFiles', { dept: deptName })}
                      title={t(isOpen ? 'perm.hideDeptFiles' : 'perm.showDeptFiles', { dept: deptName })}
                      onClick={() => toggleExpanded(dept.id)}
                      className="flex min-h-[32px] flex-1 items-center gap-1.5 text-left font-semibold hover:text-sky-500"
                    >
                      <ChevronDown size={14} aria-hidden className={isOpen ? 'rotate-180 transition-transform' : 'transition-transform'} />
                      <span>{deptName}</span>
                      <span className="font-normal text-ink-muted">{t('perm.deptFiles')} · {modules.length}</span>
                    </button>
                    <PermToggle state={viewState} label={t('perm.canView')} disabled={manageable.length === 0}
                      title={`${deptName} · ${t('perm.canView')}: ${stateTitle(viewState)}`}
                      dataAttr="data-perm-dept-view" dataValue={`${person.displayName}:${dept.id}`}
                      onClick={() => toggleDepartment(dept.id, 'view')} />
                    <PermToggle state={editState} label={t('perm.canEditShort')} disabled={manageable.length === 0}
                      title={`${deptName} · ${t('perm.canEditShort')}: ${stateTitle(editState)}`}
                      dataAttr="data-perm-dept-edit" dataValue={`${person.displayName}:${dept.id}`}
                      onClick={() => toggleDepartment(dept.id, 'edit')} />
                  </div>
                  {isOpen && (
                    <div data-perm-dept-files={dept.id} className="grid gap-x-6 border-t border-line/60 px-2 py-1 sm:grid-cols-2">
                      {modules.map((moduleId) => {
                        const editable = canSetAccess(current, member, moduleId);
                        const moduleAccess = deptModuleAccess(access, dept.id, moduleId);
                        const label = moduleLabel(t, moduleId, moduleId);
                        const view: ToggleState = moduleAccess === 'hidden' ? 'none' : 'all';
                        const edit: ToggleState = moduleAccess === 'edit' ? 'all' : 'none';
                        return (
                          <div key={moduleId} className="flex items-center gap-2 border-t border-line/40 py-1 text-xs first:border-t-0 sm:[&:nth-child(2)]:border-t-0">
                            <span className={`flex-1 ${editable ? 'text-ink' : 'text-ink-soft'}`}>{label}</span>
                            <PermToggle state={view} label={t('perm.canView')} disabled={!editable}
                              title={editable ? `${label} · ${t('perm.canView')}: ${stateTitle(view)}` : t('perm.cannotSetModule')}
                              dataAttr="data-perm-view" dataValue={`${person.displayName}:${dept.id}:${moduleId}`}
                              onClick={() => setModuleAccess(dept.id, moduleId, moduleAccess === 'hidden' ? 'read' : 'hidden')} />
                            <PermToggle state={edit} label={t('perm.canEditShort')} disabled={!editable}
                              title={editable ? `${label} · ${t('perm.canEditShort')}: ${stateTitle(edit)}` : t('perm.cannotSetModule')}
                              dataAttr="data-perm-edit" dataValue={`${person.displayName}:${dept.id}:${moduleId}`}
                              onClick={() => setModuleAccess(dept.id, moduleId, moduleAccess === 'edit' ? 'read' : 'edit')} />
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
