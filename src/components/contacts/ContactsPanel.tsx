import React, { useEffect, useMemo, useRef, useState } from 'react';
import { displayRole } from './roleLabels';
import { cachedScriptBreakdown } from '../../domain/script/breakdownCache';
import { PanelTitle } from '../common/PanelHeader';
import {
  Download,
  ChevronRight,
  Plus,
  Search,
  Trash2,
  Upload,
  UserRound,
  Users,
  X,
} from 'lucide-react';
import { useFloorPlan } from '../../context/FloorPlanContext';
import { useDialogs } from '../dialog/DialogProvider';
import {
  assignCastCommand,
  assignKeyRoleCommand,
  importPeopleCommand,
  removePersonCommand,
  setCastNumberCommand,
  upsertPersonCommand,
} from '../../domain/commands';
import type { Person, PersonKind, UnavailableRange } from '../../domain/people';
import {
  KEY_CREW_ROLES,
  PERSON_KINDS,
  PRODUCTION_DEPARTMENTS,
  keyCrewMember,
  castPersonForCharacter,
  charactersPlayedBy,
  personPortrait,
  filterPeople,
  groupPeopleByCategory,
  isKeyCrew,
  personCategory,
  parsePeopleCsv,
  peopleToCsv,
} from '../../domain/people';
import { buildUsageIndex, usagesFor } from '../../domain/usage';
import { UsageList } from '../common/UsageList';
import { ContactRow } from './ContactRow';
import { PersonRoles } from './PersonRoles';
import { HeadshotField } from './HeadshotField';
import { PersonPhotosField } from './PersonPhotosField';
import { departmentIdForPerson } from '../../domain/permissions';
import { CN_DEPARTMENTS } from '../../domain/workspace';
import { cnDepartmentLabel } from '../../i18n/workspaceLabels';
import { RateCardFields } from '../budget/RateCardFields';
import { DEFAULT_BUDGET_SETTINGS } from '../../domain/budget';
import { createId } from '../../domain/ids';
import { downloadCsv, safeFileName } from '../../utils/download';
import { useWorkspaceUI } from '../../context/WorkspaceUIContext';
import { PdfExportButton } from '../common/PdfExportButton';
import { useLanguage } from '../../i18n/LanguageContext';
import { usePermissions } from '../../context/PermissionsContext';
import { PermissionsSection, PersonPermissionBar } from '../permissions/PersonPermissions';
import type { I18nKey } from '../../i18n/dictionary';
import { NumberField } from '../inspector/shared/NumberField';

/** Display labels for domain person kinds; stored values stay untouched. */
const KIND_LABEL_KEYS: Record<PersonKind, I18nKey> = {
  crew: 'contacts.kind.crew',
  cast: 'contacts.kind.cast',
  talent: 'contacts.kind.talent',
  contact: 'contacts.kind.contact',
  client: 'contacts.kind.client',
  artist: 'contacts.kind.artist',
  other: 'contacts.kind.other',
};

/** Display labels for domain key-crew roles, keyed by the domain role key. */
const KEY_ROLE_LABEL_KEYS: Record<string, I18nKey> = {
  director: 'contacts.keyRole.director',
  cinematographer: 'contacts.keyRole.cinematographer',
  producer: 'contacts.keyRole.producer',
  line_producer: 'contacts.keyRole.line_producer',
  first_ad: 'contacts.keyRole.first_ad',
  second_ad: 'contacts.keyRole.second_ad',
  production_designer: 'contacts.keyRole.production_designer',
  gaffer: 'contacts.keyRole.gaffer',
  key_grip: 'contacts.keyRole.key_grip',
  sound_mixer: 'contacts.keyRole.sound_mixer',
  script_supervisor: 'contacts.keyRole.script_supervisor',
  first_ac: 'contacts.keyRole.first_ac',
  editor: 'contacts.keyRole.editor',
};

/** Department suggestions: the stored value stays the domain's English name. */
const DEPARTMENT_LABEL_KEYS: Record<string, I18nKey> = {
  Production: 'shell.contacts.dept.production', Direction: 'shell.contacts.dept.direction',
  Camera: 'shell.contacts.dept.camera', 'Lighting / Electric': 'shell.contacts.dept.lightingElectric',
  Grip: 'shell.contacts.dept.grip', Sound: 'shell.contacts.dept.sound', Art: 'shell.contacts.dept.art',
  Costume: 'shell.contacts.dept.costume', Styling: 'shell.contacts.dept.styling',
  'Hair & Makeup': 'shell.contacts.dept.hairMakeup', Clients: 'shell.contacts.dept.clients',
  Locations: 'shell.contacts.dept.locations', Transport: 'shell.contacts.dept.transport',
  Stunts: 'shell.contacts.dept.stunts', VFX: 'shell.contacts.dept.vfx', Post: 'shell.contacts.dept.post',
  Cast: 'shell.contacts.dept.cast', Other: 'shell.contacts.dept.other',
};

const EMPTY_DRAFT = (): Person => ({ id: createId('person'), displayName: '', kind: 'crew' });

interface PersonFormProps {
  draft: Person;
  onChange: (next: Person) => void;
  onSave: () => void;
  onCancel: () => void;
  onDelete?: () => void;
  isLight: boolean;
  playsCharacter: boolean;
  /** The saved record being edited; permissions live on it, not on the draft.
   *  Absent for a brand-new person, who must be saved before a login can be
   *  attached (otherwise cancelling would leave an orphan login). */
  savedPerson?: Person;
}

const CUSTOM_VALUE = '__custom__';

/**
 * A stored English enum shown in the interface language. The old department
 * field was a text input with a datalist: the box always displayed the stored
 * value ("Production") with the Chinese label as a second suggestion, and
 * picking from that list felt unchangeable. A real select displays the
 * localized label while the stored value stays the domain enum; free-text
 * values (CSV imports, multi-role titles) keep working via Custom.
 */
const LocalizedValueSelect: React.FC<{
  label: string;
  value: string | undefined;
  options: { value: string; label: string }[];
  emptyLabel: string;
  customLabel: string;
  customPlaceholder?: string;
  onChange: (next: string | undefined) => void;
  inputCls: string;
  labelCls: string;
}> = ({ label, value, options, emptyLabel, customLabel, customPlaceholder, onChange, inputCls, labelCls }) => {
  const known = value !== undefined && options.some((option) => option.value === value);
  const [customMode, setCustomMode] = useState(value !== undefined && !known);
  const selected = customMode ? CUSTOM_VALUE : known ? (value as string) : '';
  return (
    <label className="block space-y-1">
      <span className={labelCls}>{label}</span>
      <select
        aria-label={label}
        value={selected}
        onChange={(e) => {
          const next = e.target.value;
          if (next === CUSTOM_VALUE) {
            setCustomMode(true);
            if (known || value === undefined) onChange(undefined);
          } else {
            setCustomMode(false);
            onChange(next || undefined);
          }
        }}
        className={inputCls}
      >
        <option value="">{emptyLabel}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>{option.label}</option>
        ))}
        <option value={CUSTOM_VALUE}>{customLabel}</option>
      </select>
      {customMode && (
        <input
          aria-label={customLabel}
          value={known ? '' : value ?? ''}
          onChange={(e) => onChange(e.target.value || undefined)}
          placeholder={customPlaceholder}
          className={inputCls}
        />
      )}
    </label>
  );
};

const PersonForm: React.FC<PersonFormProps> = ({ draft, onChange, onSave, onCancel, onDelete, isLight, playsCharacter, savedPerson }) => {
  const { t } = useLanguage();
  const { project } = useFloorPlan();
  const budgetSettings = project.budget?.settings ?? DEFAULT_BUDGET_SETTINGS;
  const inputCls = `min-h-[34px] w-full rounded-md border px-2 py-1 text-xs outline-none ${
    'border-line-strong bg-field text-ink focus:border-accent'
  }`;
  const labelCls = `text-[10px] font-bold uppercase tracking-wider text-ink-muted`;
  const field = (key: keyof Person, label: string, placeholder?: string, type = 'text') => (
    <label className="block space-y-1">
      <span className={labelCls}>{label}</span>
      <input
        type={type}
        value={(draft[key] as string | undefined) ?? ''}
        onChange={(e) => onChange({ ...draft, [key]: e.target.value || undefined })}
        placeholder={placeholder}
        className={inputCls}
      />
    </label>
  );
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSave();
      }}
      className={`rounded-xl border p-3 space-y-2 border-sky-200 dark:border-sky-900/60 bg-accent-soft`}
    >
      <div className="grid grid-cols-2 gap-2">
        <label className="block space-y-1 col-span-2 sm:col-span-1">
          <span className={labelCls}>{t('contacts.nameRequired')}</span>
          <input
            autoFocus
            value={draft.displayName}
            onChange={(e) => onChange({ ...draft, displayName: e.target.value })}
            placeholder={t('contacts.fullName')}
            className={inputCls}
            required
          />
        </label>
        {field('age', playsCharacter || draft.kind === 'cast' || draft.kind === 'talent' ? t('contacts.actorAge') : t('contacts.age'))}
        <label className="block space-y-1">
          <span className={labelCls}>{t('inspector.type')}</span>
          <select value={draft.kind ?? 'other'} onChange={(e) => onChange({ ...draft, kind: e.target.value as PersonKind })} className={inputCls}>
            {PERSON_KINDS.map((kind) => (
              <option key={kind} value={kind}>{t(KIND_LABEL_KEYS[kind])}</option>
            ))}
          </select>
        </label>
        <LocalizedValueSelect
          label={t('continuity.department')}
          value={draft.department}
          options={PRODUCTION_DEPARTMENTS.map((department) => ({
            value: department,
            label: DEPARTMENT_LABEL_KEYS[department] ? t(DEPARTMENT_LABEL_KEYS[department]) : department,
          }))}
          emptyLabel={t('contacts.noDepartment')}
          customLabel={t('contacts.customValue')}
          customPlaceholder={t('contacts.departmentPlaceholder')}
          onChange={(department) => onChange({ ...draft, department })}
          inputCls={inputCls}
          labelCls={labelCls}
        />
        <HeadshotField draft={draft} onChange={onChange} isLight={isLight} />
        {(personCategory(draft) === 'actor' || (draft.photos?.length ?? 0) > 0) && (
          <PersonPhotosField draft={draft} onChange={onChange} />
        )}
        <LocalizedValueSelect
          label={t('contacts.rolePosition')}
          value={draft.role}
          options={KEY_CREW_ROLES.map((role) => ({
            value: role.label,
            label: KEY_ROLE_LABEL_KEYS[role.key] ? t(KEY_ROLE_LABEL_KEYS[role.key]) : role.label,
          }))}
          emptyLabel={t('contacts.noRole')}
          customLabel={t('contacts.customValue')}
          customPlaceholder={t('contacts.rolePlaceholder')}
          onChange={(role) => onChange({ ...draft, role })}
          inputCls={inputCls}
          labelCls={labelCls}
        />
        {field('phone', t('contacts.workPhone'), '+1 555 0100', 'tel')}
        {/* Held for emergencies and deliberately never suggested for paperwork:
            a call sheet is copied, printed and left on a table. */}
        {field('privatePhone', t('contacts.privatePhone'), t('contacts.privatePhonePlaceholder'), 'tel')}
        {/* A number issued for this job only — a rented handset, a department
            line. When present it is what the call sheet prints, because that is
            the number the unit should ring today. */}
        {field('productionPhone', t('contacts.productionPhone'), t('contacts.productionPhonePlaceholder'), 'tel')}
        {field('email', t('contacts.email'), 'name@example.com', 'email')}
        {field('company', t('contacts.companyAgency'))}
        {/* The structured rate the budget prices by; the free-text note beside
            it keeps whatever a number cannot say ("+ overtime after 10h"). */}
        <RateCardFields
          value={draft.rateCard}
          onChange={(rateCard) => onChange({ ...draft, rateCard })}
          currency={budgetSettings.currency}
          defaultVatPercent={budgetSettings.defaultVatPercent}
          inputCls={inputCls}
          labelCls={labelCls}
        />
        {field('rate', t('contacts.rateNotes'), t('contacts.rateNotesPlaceholder'))}
        <div className="col-span-2">{field('address', t('contacts.address'), t('contacts.addressPlaceholder'))}</div>
        <div className="col-span-2">{field('emergencyContact', t('contacts.emergencyContact'), t('contacts.emergencyContactPlaceholder'))}</div>
        {/* Lodging for away shoots — every part optional on its own, because a
            production often knows the hotel before the dates or the reverse. */}
        {field('hotelName', t('contacts.hotel'), 'Hotel Astoria')}
        <div className="grid grid-cols-2 gap-2">
          {field('hotelCheckIn', t('contacts.checkIn'), '', 'date')}
          {field('hotelCheckOut', t('contacts.checkOut'), '', 'date')}
        </div>
        <div className="col-span-2">{field('hotelAddress', t('contacts.hotelAddress'), t('contacts.addressPlaceholder'))}</div>
        {/* Days this person is known to be elsewhere. The schedule-health
            warnings read these and say so on the stripboard; blank rows are
            dropped as they are edited rather than saved as junk. */}
        <div className="col-span-2 space-y-1">
          <span className={labelCls}>{t('contacts.unavailable')}</span>
          {(draft.unavailableRanges ?? []).map((entry: UnavailableRange) => (
            <div key={entry.id} className="grid grid-cols-[1fr_1fr_1.2fr_auto] gap-1.5 items-center">
              <input
                type="date"
                value={entry.from}
                aria-label={t('contacts.unavailableFrom')}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    unavailableRanges: (draft.unavailableRanges ?? []).map((existing) =>
                      existing.id === entry.id ? { ...existing, from: e.target.value } : existing,
                    ),
                  })
                }
                className={inputCls}
              />
              <input
                type="date"
                value={entry.to}
                min={entry.from || undefined}
                aria-label={t('contacts.unavailableTo')}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    unavailableRanges: (draft.unavailableRanges ?? []).map((existing) =>
                      existing.id === entry.id ? { ...existing, to: e.target.value } : existing,
                    ),
                  })
                }
                className={inputCls}
              />
              <input
                value={entry.note ?? ''}
                placeholder={t('contacts.reasonOptional')}
                aria-label={t('contacts.reasonForUnavailability', { date: entry.from })}
                onChange={(e) =>
                  onChange({
                    ...draft,
                    unavailableRanges: (draft.unavailableRanges ?? []).map((existing) =>
                      existing.id === entry.id
                        ? { ...existing, note: e.target.value || undefined }
                        : existing,
                    ),
                  })
                }
                className={inputCls}
              />
              <button
                type="button"
                onClick={() =>
                  onChange({
                    ...draft,
                    unavailableRanges: (draft.unavailableRanges ?? []).filter(
                      (existing) => existing.id !== entry.id,
                    ),
                  })
                }
                aria-label={t('contacts.removeUnavailableDates')}
                className={`p-1.5 rounded-lg border border-line-strong hover:bg-surface-hover hover:!text-red-500`}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={() => {
              // Keep rows being typed, drop ones emptied entirely, and always
              // land the user on a fresh blank row to fill in.
              const kept = (draft.unavailableRanges ?? []).filter((entry) => entry.from || entry.to || entry.note);
              onChange({
                ...draft,
                unavailableRanges: [...kept, { id: createId('unavail'), from: '', to: '' }],
              });
            }}
            className={`px-2 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1 border-line-strong hover:bg-surface-hover`}
          >
            <Plus className="w-3 h-3" /> {t('contacts.addDatesAway')}
          </button>
        </div>
      </div>
      <label className="block space-y-1">
        <span className={labelCls}>{t('inspector.notes')}</span>
        <textarea
          value={draft.notes ?? ''}
          onChange={(e) => onChange({ ...draft, notes: e.target.value || undefined })}
          rows={2}
          className={`${inputCls} resize-y`}
          placeholder={t('contacts.notesPlaceholder')}
        />
      </label>
      {/* Permissions are edited here too, not only on the list row: opening
          the detail used to replace the row (and its permission bar), so
          there was nowhere in the detail to change them. Same component and
          same data as the list bar, so the two stay in sync; changes apply
          immediately, independently of this form's Save. */}
      {savedPerson ? (
        <div className="space-y-1">
          <PersonPermissionBar person={savedPerson} />
          <p className="text-[10px] text-ink-muted">{t('perm.detailHint')}</p>
        </div>
      ) : (
        <p className="text-[11px] text-ink-muted">{t('perm.saveFirstHint')}</p>
      )}
      <div className="flex items-center gap-2 pt-1">
        <button type="submit" disabled={!draft.displayName.trim()} className="px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-white text-xs font-bold disabled:opacity-40">
          {t('common.save')}
        </button>
        <button type="button" onClick={onCancel} className={`px-3 py-1.5 rounded-lg border text-xs font-semibold border-line-strong hover:bg-surface-hover`}>
          {t('common.cancel')}
        </button>
        {onDelete && (
          <button type="button" onClick={onDelete} className="ml-auto px-2.5 py-1.5 rounded-lg border border-rose-500/40 text-rose-500 text-xs font-bold flex items-center gap-1 hover:bg-rose-500/10">
            <Trash2 className="w-3.5 h-3.5" /> {t('common.delete')}
          </button>
        )}
      </div>
    </form>
  );
};

/**
 * Production contacts / crew list (plan §4.5). People are project-level shared
 * state; cast ↔ character links live in `castAssignments`. Everything here
 * works without a screenplay — the cast section simply stays empty.
 */
export const ContactsPanel: React.FC = () => {
  const { t, edition } = useLanguage();
  const { project, runCommand, scriptLines } = useFloorPlan();
  const { theme, openExportModal, recordFocus, clearRecordFocus, openRecord, activeCnEntry } = useWorkspaceUI();
  const perm = usePermissions();
  // Editing the crew list itself needs the raw contacts grant (or producer /
  // permissions off). A leader without that grant is here only to manage
  // their department's permissions, and does not see phone/email details.
  const canEditPeople = !perm.enabled || perm.current?.role === 'producer' || perm.rawAccess('contacts') === 'edit';
  const hideContactDetails = perm.enabled && perm.current?.role !== 'producer' && perm.rawAccess('contacts') === 'hidden';
  const { confirm } = useDialogs();
  const isLight = theme === 'light';
  const people = useMemo(() => project.people ?? [], [project.people]);
  const castAssignments = useMemo(() => project.castAssignments ?? [], [project.castAssignments]);

  const [query, setQuery] = useState('');
  const [kindFilter, setKindFilter] = useState<PersonKind | 'all'>('all');
  const [departmentFilter, setDepartmentFilter] = useState<string>('all');
  const focusId = recordFocus?.kind === 'person' ? recordFocus.id : null;
  const [editing, setEditing] = useState<Person | null>(() => people.find((person) => person.id === focusId) ?? null);
  // Fixed at mount, so saving or closing the editor never collapses its group.
  const [revealedId] = useState(focusId);
  const editorRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!focusId) return;
    editorRef.current?.scrollIntoView?.({ block: 'start' });
    clearRecordFocus();
  }, [focusId, clearRecordFocus]);
  const [isNew, setIsNew] = useState(false);
  const [importMessage, setImportMessage] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Every department is listed in the filter, not only ones that already
  // have people (Jamie, 2026-12-30: 全部部门下面把每一个部门都显示出来）;
  // custom department names people actually carry are appended.
  const departments = useMemo(
    () => [...PRODUCTION_DEPARTMENTS,
      ...[...new Set(people.map((person) => (person.department ?? '').trim()).filter(Boolean))]
        .filter((department) => !PRODUCTION_DEPARTMENTS.includes(department))
        .sort((a, b) => a.localeCompare(b))],
    [people],
  );
  // 中国版 department entry （组员 / 主创名单 / 演员名单 / 客户投资人）
  // scopes this list to that department's own people (Jamie, 2026-12-30):
  // other departments' crew and the 主创栏 do not mix in. Reached any
  // other way (original edition, search, record focus) the whole list
  // shows, grouped 工作人员 / 演员 / 其他.
  const scopeDept = edition === 'cn' && activeCnEntry
    ? (() => {
        const [dept, , module, , labelKey] = activeCnEntry.split(':');
        // 选角组 has both 组员 (its own staff) and 演员名单 (actors);
        // the entry label tells the two contacts entries apart.
        return module === 'contacts' ? (labelKey === 'cn.entry.deptCrew' ? `${dept}:crew` : dept) : null;
      })()
    : null;
  const [showAll, setShowAll] = useState(false);
  useEffect(() => { setShowAll(false); }, [activeCnEntry]);
  const scoped = scopeDept !== null && !showAll;
  const inScope = (person: Person): boolean => {
    if (!scoped) return true;
    if (scopeDept === 'keycrew') return isKeyCrew(person);
    if (scopeDept === 'cast') return personCategory(person) === 'actor';
    if (scopeDept === 'other') return personCategory(person) === 'other';
    const deptId = scopeDept.endsWith(':crew') ? scopeDept.slice(0, -5) : scopeDept;
    return personCategory(person) === 'staff'
      && departmentIdForPerson(person.department) === deptId;
  };
  // 中国版 department filter values are CN department ids （制片组/导演组/…,
  // all 14 listed); 主创/选角/其他 follow the same membership rule as the
  // department scope above. The original edition filters by the stored
  // department name.
  const inCnDepartment = (person: Person, deptId: string): boolean => {
    if (deptId === 'keycrew') return isKeyCrew(person);
    if (deptId === 'cast') return personCategory(person) === 'actor' || departmentIdForPerson(person.department) === 'cast';
    if (deptId === 'other') return personCategory(person) === 'other' || departmentIdForPerson(person.department) === 'other';
    return departmentIdForPerson(person.department) === deptId;
  };
  const visible = useMemo(
    () => filterPeople(people.filter(inScope), {
      // 中国版 has no type filter (Jamie, 2026-12-30: 全部类型删掉）.
      query,
      kind: edition === 'cn' ? 'all' : kindFilter,
      department: scoped || edition === 'cn' ? 'all' : departmentFilter,
    }).filter((person) => scoped || edition !== 'cn' || departmentFilter === 'all'
      || inCnDepartment(person, departmentFilter)),
    // inScope reads scopeDept/showAll; both are deps via scoped/scopeDept.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [people, query, kindFilter, departmentFilter, scoped, scopeDept, edition],
  );
  const categoryGroups = useMemo(() => groupPeopleByCategory(visible), [visible]);
  const groups = useMemo(() => categoryGroups.flatMap((group) => group.departments), [categoryGroups]);
  const filtering = !!query.trim() || (edition !== 'cn' && kindFilter !== 'all') || departmentFilter !== 'all';
  // Expanded by default so every person's permission bar is directly visible.
  const [expandAll, setExpandAll] = useState(true);
  const usageIndex = useMemo(() => buildUsageIndex(project), [project]);

  // Characters: persisted catalog merged with cues discovered in the script.
  const breakdown = useMemo(
    () => cachedScriptBreakdown(scriptLines, project.characters, project.locations),
    [scriptLines, project.characters, project.locations],
  );
  // Any person can play a character (assignCast accepts every id); order the
  // dropdown cast-first, then talent, then everyone else, alphabetical within
  // each group.
  const performers = useMemo(
    () =>
      [...people].sort((a, b) => {
        const rankOf = (person: Person) => (person.kind === 'cast' ? 0 : person.kind === 'talent' ? 1 : 2);
        return rankOf(a) - rankOf(b) || a.displayName.localeCompare(b.displayName);
      }),
    [people],
  );

  const savePerson = () => {
    if (!editing) return;
    runCommand(upsertPersonCommand, { person: editing }, { domain: 'people' });
    setEditing(null);
    setIsNew(false);
  };

  const deletePerson = (personId: string) => {
    void confirm({
      title: t('contacts.removeTitle'),
      message: t('contacts.removeMessage'),
      confirmLabel: t('contacts.remove'),
      danger: true,
    }).then((confirmed) => {
      if (!confirmed) return;
      // The reference sweep across cast, locations, tasks and call-sheet
      // pick-ups moved into `removePersonCommand`, so it is no longer
      // reachable only by rendering this panel.
      runCommand(removePersonCommand, { personId }, { domain: 'people' });
      if (editing?.id === personId) {
        setEditing(null);
        setIsNew(false);
      }
    });
  };

  const setCast = (characterId: string, personId: string) => {
    // The merged catalog rides along so discovered character ids stay stable.
    runCommand(
      assignCastCommand,
      { characterId, personId, characters: breakdown.characters },
      { domain: 'people' },
    );
  };

  const renumberCast = (characterId: string, castNumber: number) => {
    runCommand(setCastNumberCommand, { characterId, castNumber }, { domain: 'people' });
  };

  /**
   * Assign (or vacate) a key production role. Director / DP additionally mirror
   * into the legacy project fields the exports render, so the crew page and the
   * scene inspector can never drift apart.
   */
  const assignRole = (roleKey: string, personId: string) => {
    // Mirroring director / DP onto the project's own fields is the command's
    // job now, so the crew page and the printed header cannot drift apart
    // depending on which screen made the change.
    runCommand(assignKeyRoleCommand, { roleKey, personId }, { domain: 'people' });
  };

  /** Heads named only as free text in the project details, with nobody linked. */
  const { director: legacyDirector, cinematographer: legacyCinematographer } = project;
  const legacyOnlyHeads = useMemo(() => {
    // Read through a narrow map of just the two mirrored fields, so this memo
    // depends on those and not on the whole project object.
    const legacy: Record<string, string | undefined> = {
      director: legacyDirector,
      cinematographer: legacyCinematographer,
    };
    return KEY_CREW_ROLES.filter((role) => role.projectField)
      .filter((role) => !keyCrewMember(people, role.key))
      .map((role) => {
        const name = (legacy[role.projectField as string] ?? '').trim();
        return name ? { roleKey: role.key, roleLabel: role.label, name } : null;
      })
      .filter((head): head is { roleKey: string; roleLabel: string; name: string } => head !== null);
  }, [people, legacyDirector, legacyCinematographer]);

  const exportCsv = () => {
    // Was a detached anchor, which downloads nothing at all in Firefox, and
    // a BOM-less CSV, which mangles every accented name the moment Excel opens
    // it — on the one export that is entirely people's names.
    downloadCsv(
      peopleToCsv(people),
      `${safeFileName(project.title, 'production')}-contacts.csv`,
      { excelBom: true },
    );
  };

  const importCsv = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const imported = parsePeopleCsv(String(reader.result ?? ''));
      if (imported.length === 0) {
        setImportMessage(t('contacts.importNone'));
        return;
      }
      runCommand(importPeopleCommand, { people: imported }, { domain: 'people' });
      setImportMessage(t(imported.length === 1 ? 'contacts.importedOne' : 'contacts.importedMany', { count: imported.length }));
    };
    reader.readAsText(file);
  };

  const mutedCls = 'text-ink-muted';
  const inputCls = `min-h-[34px] rounded-md border px-2 py-1 text-xs outline-none ${
    'border-line bg-white dark:bg-slate-950/60 text-ink-soft focus:border-sky-400 dark:focus:border-sky-500'
  }`;
  const btnCls = `min-h-[34px] flex items-center gap-1.5 rounded-md px-2.5 text-xs font-semibold transition-colors ${
    'bg-slate-200/80 dark:bg-slate-800 text-ink-soft hover:bg-slate-300/80 dark:hover:bg-slate-700'
  }`;

  return (
    <div className={`h-full overflow-y-auto custom-scrollbar p-3 space-y-3 bg-surface`}>
      <input
        ref={fileInputRef}
        type="file"
        accept=".csv,text/csv"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (file) importCsv(file);
        }}
      />

      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div>
          <PanelTitle icon={<Users />} title={t('contacts.title')} count={people.length} />
          <p className={`text-[11px] mt-0.5 ${mutedCls}`}>
            {t(castAssignments.length === 1 ? 'contacts.castAssignmentsOne' : 'contacts.castAssignmentsMany', { count: castAssignments.length })}
          </p>
        </div>
        {canEditPeople && (
        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            onClick={() => {
              const defaults: Record<string, Partial<Person>> = {
                production: { department: 'Production' }, directing: { department: 'Direction' },
                camera: { department: 'Camera' }, grip: { department: 'Grip' },
                lighting: { department: 'Lighting / Electric' }, art: { department: 'Art' },
                wardrobe: { department: 'Costume' }, styling: { department: 'Styling' },
                makeup: { department: 'Hair & Makeup' }, sound: { department: 'Sound' },
                post: { department: 'Post' },
                cast: { kind: 'cast', department: 'Cast' }, 'cast:crew': { kind: 'crew', department: 'Cast' },
                other: { kind: 'client', department: 'Clients' },
              };
              setEditing({ ...EMPTY_DRAFT(), ...(scoped && scopeDept ? (defaults[scopeDept] ?? defaults[scopeDept.replace(':crew', '')]) : undefined) });
              setIsNew(true);
            }}
            className="min-h-[34px] flex items-center gap-1.5 rounded-md px-3 bg-accent hover:bg-accent-hover text-white text-xs font-bold"
          >
            <Plus className="w-3.5 h-3.5" /> {t('contacts.addPerson')}
          </button>
          <button onClick={() => fileInputRef.current?.click()} className={btnCls} title={t('contacts.importCsvTitle')}>
            <Upload className="w-3.5 h-3.5" /> {t('schedule.importCSV')}
          </button>
          <button onClick={exportCsv} disabled={people.length === 0} className={`${btnCls} disabled:opacity-40`}>
            <Download className="w-3.5 h-3.5" /> {t('script.exportCSV')}
          </button>
          <PdfExportButton onClick={() => openExportModal('crew')} disabled={people.length === 0} title={t('contacts.pdfTitle')} />
        </div>
        )}
      </div>

      {/* 权限设置区不在部门页显示 (Jamie, 2026-12-31); only the full list. */}
      {!scoped && <PermissionsSection people={people} />}

      {scoped && scopeDept && (
        <div data-contacts-scope={scopeDept} className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-surface-sunken px-3 py-2">
          <span className="text-xs font-bold">{t('contacts.scopeOnly', { dept: cnDepartmentLabel(t, scopeDept.replace(':crew', '')) })}</span>
          <span className={`flex-1 text-[11px] ${mutedCls}`}>{t('contacts.scopeHint')}</span>
          <button type="button" data-contacts-show-all className={btnCls} onClick={() => setShowAll(true)}>
            {t('contacts.showAllPeople')}
          </button>
        </div>
      )}

      {importMessage && (
        <p className={`text-[11px] flex items-center gap-2 ${mutedCls}`}>
          {importMessage}
          <button
            onClick={() => setImportMessage(null)}
            className="p-0.5"
            title={t('contacts.dismissImport')}
            aria-label={t('contacts.dismissImport')}
          >
            <X className="w-3 h-3" />
          </button>
        </p>
      )}

      {editing && isNew && (
        <PersonForm key={editing.id} playsCharacter={false} draft={editing} onChange={setEditing} onSave={savePerson} onCancel={() => { setEditing(null); setIsNew(false); }} isLight={isLight} />
      )}

      {/* Key crew: the named heads paperwork refers to by role. Assignments are
          stored as the person's role title (single source of truth), and the
          two legacy project fields the exports read are mirrored on change. */}
      {(!scoped || scopeDept === 'keycrew') && (
      <details open data-key-crew-section className="group rounded-xl border p-3 space-y-3 border-line bg-surface-sunken">
        <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
          <ChevronRight className="size-4 group-open:rotate-90" /> {t('contacts.keyCrew')}
        </summary>
        <p className="text-xs text-ink-muted">{t('contacts.keyCrewHint')}</p>
        <div className="grid gap-x-6 gap-y-2 @2xl/workspace:grid-cols-2 @5xl/workspace:grid-cols-3">
          {KEY_CREW_ROLES.map((role) => {
            const holder = keyCrewMember(people, role.key);
            return (
              <label key={role.key} className="flex items-center gap-2">
                <span className={`w-[42%] shrink-0 text-xs font-medium ${mutedCls}`}>{KEY_ROLE_LABEL_KEYS[role.key] ? t(KEY_ROLE_LABEL_KEYS[role.key]) : role.label}</span>
                <select
                  value={holder?.id ?? ''}
                  disabled={!canEditPeople}
                  onChange={(e) => assignRole(role.key, e.target.value)}
                  className={`${inputCls} flex-1 min-w-0`}
                >
                  <option value="">{t('contacts.unassigned')}</option>
                  {people.map((person) => (
                    <option key={person.id} value={person.id}>
                      {person.displayName || t('contacts.unnamed')}
                    </option>
                  ))}
                </select>
              </label>
            );
          })}
        </div>
        {people.length === 0 && (
          <p className={`text-[10px] ${mutedCls}`}>{t('contacts.addPeopleFirst')}</p>
        )}
        {(legacyOnlyHeads.length > 0) && (
          <p className={`text-[10px] ${mutedCls}`}>
            {t('contacts.legacyHeads', { heads: legacyOnlyHeads.map((head) => t('contacts.legacyHead', { role: KEY_ROLE_LABEL_KEYS[head.roleKey] ? t(KEY_ROLE_LABEL_KEYS[head.roleKey]) : head.roleLabel, name: head.name })).join(' · ') })}
          </p>
        )}
      </details>
      )}

      <div className="flex items-center gap-1.5 flex-wrap">
        <div className="relative flex-1 min-w-[160px]">
          <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input aria-label={t('contacts.searchPeople')} value={query} onChange={(e) => setQuery(e.target.value)} placeholder={t('contacts.searchPlaceholder')} className={`${inputCls} w-full !pl-7`} />
        </div>
        {edition !== 'cn' && (
        <select aria-label={t('contacts.filterByType')} value={kindFilter} onChange={(e) => setKindFilter(e.target.value as PersonKind | 'all')} className={inputCls}>
          <option value="all">{t('contacts.allTypes')}</option>
          {PERSON_KINDS.map((kind) => <option key={kind} value={kind}>{t(KIND_LABEL_KEYS[kind])}</option>)}
        </select>
        )}
        {!scoped && (
        <select aria-label={t('contacts.filterByDepartment')} value={departmentFilter} onChange={(e) => setDepartmentFilter(e.target.value)} className={inputCls}>
          <option value="all">{t('contacts.allDepartments')}</option>
          {edition === 'cn'
            ? CN_DEPARTMENTS.map((dept) => <option key={dept.id} value={dept.id}>{cnDepartmentLabel(t, dept.id)}</option>)
            : departments.map((department) => <option key={department} value={department}>{DEPARTMENT_LABEL_KEYS[department] ? t(DEPARTMENT_LABEL_KEYS[department]) : department}</option>)}
        </select>
        )}
        {filtering ? (
          <button type="button" className={btnCls} onClick={() => {
            setQuery(''); setKindFilter('all'); setDepartmentFilter('all');
          }}>{t('contacts.clearFilters')}</button>
        ) : groups.length > 0 && (
          <button type="button" className={btnCls} onClick={() => setExpandAll(!expandAll)}>
            {expandAll ? t('contacts.collapseAll') : t('contacts.expandAll')}
          </button>
        )}
      </div>

      {people.length === 0 ? (
        <div className={`rounded-xl border border-dashed p-8 text-center border-line-strong`}>
          <UserRound className="w-8 h-8 mx-auto mb-2 text-accent-ink" />
          <p className="text-sm font-semibold">{t('contacts.noneYet')}</p>
          <p className={`text-xs mt-1 ${mutedCls}`}>{t('contacts.noneYetHint')}</p>
        </div>
      ) : groups.length === 0 ? (
        <p className={`text-xs ${mutedCls}`}>{t('contacts.noMatch')}</p>
      ) : (
        categoryGroups.map((categoryGroup) => (
          <section key={categoryGroup.category} data-people-category={categoryGroup.category} className="space-y-2">
            <h3 className="flex items-center gap-2 px-1 pt-1 text-sm font-bold">
              {t(`contacts.category.${categoryGroup.category}` as I18nKey)}
              <span className="rounded-full bg-surface-muted px-1.5 font-mono text-[10px] text-ink-muted">{categoryGroup.count}</span>
            </h3>
            {categoryGroup.departments.map((group) => (
          <details key={group.department} data-people-department={group.department} open={filtering || expandAll || group.people.some((person) => person.id === revealedId)} className="group rounded-xl border px-3 py-3 border-line bg-surface-sunken">
            <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden text-sm font-semibold flex items-center gap-2">
              <ChevronRight className="size-4 text-ink-muted group-open:rotate-90" />
              {DEPARTMENT_LABEL_KEYS[group.department] ? t(DEPARTMENT_LABEL_KEYS[group.department]) : group.department}
              <span className={`font-mono text-[10px] px-1.5 rounded-full bg-surface-muted text-ink-muted`}>{group.people.length}</span>
              <span className="ml-auto text-xs font-normal text-ink-muted truncate group-open:hidden">
                {group.people.map(person => person.displayName).join(' · ')}
              </span>
            </summary>
            <div className="space-y-1.5 pt-2">
            {group.people.map((person) =>
              editing && !isNew && editing.id === person.id ? (
                <div key={person.id} ref={editorRef} className="space-y-1.5">
                  <PersonForm
                    key={person.id}
                    playsCharacter={charactersPlayedBy(project, person.id, breakdown.characters).length > 0}
                    draft={editing}
                    onChange={setEditing}
                    onSave={savePerson}
                    onCancel={() => setEditing(null)}
                    onDelete={() => deletePerson(person.id)}
                    isLight={isLight}
                    savedPerson={person}
                  />
                  <PersonRoles person={person} catalog={breakdown.characters} />
                  {/* Where this person is used: days, call times, tasks, budget. */}
                  <UsageList entries={usagesFor(usageIndex, 'person', person.id)} isLight={isLight} />
                </div>
              ) : (
                <div key={person.id} className="space-y-1.5">
                  <ContactRow
                    person={person}
                    hideContactDetails={hideContactDetails}
                    roles={charactersPlayedBy(project, person.id, breakdown.characters)}
                    portrait={personPortrait(project, person.id)}
                    onOpenCharacter={(id) => openRecord({ kind: 'character', id })}
                    onEdit={() => {
                      if (!canEditPeople) return;
                      setEditing({ ...person });
                      setIsNew(false);
                    }}
                  />
                  <PersonPermissionBar person={person} />
                </div>
              ),
            )}
            </div>
          </details>
            ))}
          </section>
        ))
      )}

      {breakdown.characters.length > 0 && (!scoped || scopeDept === 'cast') && (
        <section className={`rounded-xl border p-3 space-y-2 border-line bg-surface-sunken`}>
          <h3 className="text-xs font-bold flex items-center gap-2">
            <UserRound className="w-3.5 h-3.5 text-ok" /> {t('contacts.castSection')}
          </h3>
          <p className={`text-[10px] ${mutedCls}`}>
            {t('contacts.castSectionHint')}
          </p>
          {performers.length === 0 && (
            <p className={`text-[11px] ${mutedCls}`}>{t('contacts.castEmptyHint')}</p>
          )}
          <div className="grid gap-1.5 sm:grid-cols-2">
            <div className={`hidden sm:grid sm:col-span-2 grid-cols-[minmax(0,1fr)_56px_160px] gap-2 px-0.5 text-[10px] font-black uppercase tracking-wider ${mutedCls}`}>
              <span>{t('continuity.character')}</span><span className="text-center">{t('contacts.castNumber')}</span><span>{t('schedule.performer')}</span>
            </div>
            {breakdown.characters.map((character) => {
              const assigned = castPersonForCharacter(castAssignments, people, character.id);
              const assignment = castAssignments.find((candidate) => candidate.characterId === character.id);
              return (
                <label key={character.id} className="flex items-center gap-2 text-xs">
                  <span className="font-bold uppercase tracking-wide truncate min-w-0 flex-1">{character.canonicalName}</span>
                  <NumberField
                    min={1}
                    step={1}
                    integer
                    live
                    value={assignment?.castNumber}
                    disabled={!canEditPeople || !assignment}
                    onCommit={(castNumber) => assignment && renumberCast(character.id, castNumber)}
                    aria-label={t('contacts.castNumberFor', { name: character.canonicalName })}
                    title={t('contacts.castNumberTitle')}
                    placeholder="#"
                    className={`${inputCls} !w-14 text-center font-mono disabled:opacity-40`}
                  />
                  <select disabled={!canEditPeople} aria-label={t('contacts.performerFor', { name: character.canonicalName })} value={assigned?.id ?? ''} onChange={(e) => setCast(character.id, e.target.value)} className={`${inputCls} w-40`}>
                    <option value="">{t('contacts.unassigned')}</option>
                    {performers.map((person) => {
                      const hint = person.role ? displayRole(t, person.role) : person.department ? (DEPARTMENT_LABEL_KEYS[person.department] ? t(DEPARTMENT_LABEL_KEYS[person.department]) : person.department) : undefined;
                      return (
                        <option key={person.id} value={person.id}>
                          {hint ? `${person.displayName} - ${hint}` : person.displayName}
                        </option>
                      );
                    })}
                  </select>
                </label>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
