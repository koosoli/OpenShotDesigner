/**
 * The contacts panel — and the download it fires.
 *
 * This panel is one of the three that created a DETACHED anchor and so
 * downloaded nothing at all in Firefox. The fix routes it through
 * `utils/download`, but the fix being structural is not the same as it being
 * guarded: nothing stopped the next person re-inlining an anchor here. These
 * tests close that, by asserting at the button what the helper guarantees.
 *
 * The export also gained a byte-order mark. It is the one file in the app that
 * is entirely people's names, so a BOM-less CSV meant every accented name came
 * out of Excel as mojibake.
 *
 * BEHAVIOUR-ONLY (see `renderWithProject`): drive the DOM, assert what is
 * visible or what was handed to the browser. Nothing here asserts props or
 * context internals.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, screen } from '@testing-library/react';

vi.mock('../../context/FloorPlanContext', async () => {
  const harness = await import('./renderWithProject');
  return { useFloorPlan: () => harness.currentDeps() };
});
vi.mock('../../context/WorkspaceUIContext', async () => {
  const harness = await import('./renderWithProject');
  return { useWorkspaceUI: () => harness.currentWorkspaceUI() };
});

import { ContactsPanel } from '../contacts/ContactsPanel';
import { LanguageProvider } from '../../i18n/LanguageContext';
import { PermissionsProvider } from '../../context/PermissionsContext';
import { currentProject, exportsOpened, projectFixture, renderWithProject } from './renderWithProject';
import { captureDownloads, startsWithBom, type DownloadCapture } from '../../utils/__tests__/captureDownloads';
import type { Project } from '../../types';

let capture: DownloadCapture;

beforeEach(() => {
  capture = captureDownloads();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** A production with a crew list, including a name that needs UTF-8. */
const withCrew = (overrides: Partial<Project> = {}): Project =>
  projectFixture({
    title: 'The Long Wait',
    people: [
      { id: 'p1', displayName: 'Chloé Bergström', kind: 'crew', department: 'Camera', role: '1st AC', email: 'chloe@example.com', phone: '+352 1234' },
      { id: 'p2', displayName: 'Sam Okafor', kind: 'crew', department: 'Sound', role: 'Mixer', email: 'sam@example.com', phone: '' },
    ],
    ...overrides,
  } as Partial<Project>);

const render = (project: Project) =>
  renderWithProject(<ContactsPanel />, project, { scriptLines: [] });

describe('exporting the contact list', () => {
  it('attaches the anchor before clicking it', async () => {
    // The Firefox bug, asserted at the button rather than at the helper. A
    // detached anchor downloads nothing there, with no error to report.
    render(withCrew());
    fireEvent.click(screen.getByText('Export CSV'));
    expect((await capture.only()).attachedWhenClicked).toBe(true);
  });

  it('writes a byte-order mark, so Excel reads the names as UTF-8', async () => {
    // Without one Excel guesses the encoding and every accented name arrives
    // as mojibake — on the one export that is nothing but people's names.
    // (The illustration is left out on purpose: writing the broken bytes here
    // would trip `check:encoding`, which is exactly what that guard is for.)
    // export that is nothing but people's names.
    render(withCrew());
    fireEvent.click(screen.getByText('Export CSV'));
    const file = await capture.only();
    expect(startsWithBom(file.bytes)).toBe(true);
    expect(file.text).toContain('Chloé Bergström');
  });

  it('names the file after the production, safely', async () => {
    render(withCrew({ title: 'Ocean’s 11: Director/Draft "2"' } as Partial<Project>));
    fireEvent.click(screen.getByText('Export CSV'));
    const { filename } = await capture.only();
    expect(filename).toBe('Ocean’s_11_Director_Draft_2-contacts.csv');
    expect(filename).not.toMatch(/[/:"<>|?*\\]/);
  });

  it('falls back to a usable name for an untitled production', async () => {
    render(withCrew({ title: '' } as Partial<Project>));
    fireEvent.click(screen.getByText('Export CSV'));
    expect((await capture.only()).filename).toBe('production-contacts.csv');
  });

  it('carries every person, not just the first', async () => {
    render(withCrew());
    fireEvent.click(screen.getByText('Export CSV'));
    const { text } = await capture.only();
    expect(text).toContain('Chloé Bergström');
    expect(text).toContain('Sam Okafor');
  });

  it('revokes the object URL it created', () => {
    render(withCrew());
    fireEvent.click(screen.getByText('Export CSV'));
    expect(capture.objectUrlsRevoked).toEqual(capture.objectUrlsCreated);
    expect(capture.objectUrlsCreated).toHaveLength(1);
  });

  it('offers nothing to export when there is nobody on the list', () => {
    // Exporting a header row and no rows is a file that looks like a failure.
    render(projectFixture({ title: 'The Long Wait' }));
    expect(screen.getByText('Export CSV').closest('button')?.disabled).toBe(true);
  });
});

describe('the printable list', () => {
  it('asks the print studio for the crew section', () => {
    render(withCrew());
    fireEvent.click(screen.getByRole('button', { name: 'Download the contact list as a PDF' }));
    expect(exportsOpened()).toEqual(['crew']);
  });

  it('is unavailable with nobody to print', () => {
    render(projectFixture({ title: 'The Long Wait' }));
    expect(
      (screen.getByRole('button', { name: 'Download the contact list as a PDF' }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});

describe('showing the list', () => {
  it('shows each person with their role', () => {
    render(withCrew());
    expect(screen.getByDisplayValue('Chloé Bergström')).toBeTruthy();
    expect(screen.getByDisplayValue('Sam Okafor')).toBeTruthy();
  });

  // The panel's EDITING flow (draft, save, delete) is deliberately not covered
  // here: this file exists for the download path, and the save mechanics need
  // reading properly rather than a test written against a guess at them.
  // `currentProject` is ready for whoever does that.
});

describe('assigning key crew jobs', () => {
  it('lets one person hold several jobs without duplicating their contact', () => {
    render(withCrew());

    fireEvent.change(screen.getByLabelText('Gaffer'), { target: { value: 'p1' } });
    fireEvent.change(screen.getByLabelText('Key Grip'), { target: { value: 'p1' } });

    expect(currentProject().people).toHaveLength(2);
    expect(currentProject().people?.find((person) => person.id === 'p1')?.role).toBe(
      '1st AC / Gaffer / Key Grip',
    );
    expect((screen.getByLabelText('Gaffer') as HTMLSelectElement).value).toBe('p1');
    expect((screen.getByLabelText('Key Grip') as HTMLSelectElement).value).toBe('p1');
  });
});

describe('assigning production cast numbers', () => {
  it('assigns a number automatically and lets the user replace it', () => {
    renderWithProject(
      <ContactsPanel />,
      projectFixture({
        people: [{ id: 'actor-1', displayName: 'Alex Hunter', kind: 'cast' }],
        characters: [{ id: 'char-alex', canonicalName: 'ALEX', aliases: [] }],
      }) as Project,
      { scriptLines: [] },
    );

    fireEvent.change(screen.getByLabelText('Performer for ALEX'), { target: { value: 'actor-1' } });
    const number = screen.getByLabelText('Cast number for ALEX') as HTMLInputElement;
    expect(number.value).toBe('1');

    fireEvent.change(number, { target: { value: '7' } });
    expect(currentProject().castAssignments?.[0]).toEqual(expect.objectContaining({ personId: 'actor-1', castNumber: 7 }));
  });
});

describe('person detail: department, rate and permissions (2026-12-29 feedback)', () => {
  const openDetail = (name: string) => {
    const row = screen.getAllByText(name).find((el) => el.closest('button'));
    fireEvent.click(row!.closest('button')!);
  };

  it('shows the department in Chinese, changes it, and keeps the stored enum', () => {
    localStorage.setItem('openshotdesigner_lang', 'zh');
    try {
      renderWithProject(
        <LanguageProvider><ContactsPanel /></LanguageProvider>,
        withCrew({
          people: [{ id: 'p1', displayName: 'Jamie li', kind: 'crew', department: 'Production', role: 'Producer' }],
        }),
        { scriptLines: [] },
      );
      openDetail('Jamie li');
      const department = screen.getAllByLabelText('部门').find((el) => (el as HTMLSelectElement).value === 'Production') as HTMLSelectElement;
      // Displayed label is Chinese; the stored value stays the English enum.
      expect(department.value).toBe('Production');
      expect(department.selectedOptions[0].textContent).toBe('制片');
      const role = screen.getByLabelText('职务') as HTMLSelectElement;
      expect(role.value).toBe('Producer');
      expect(role.selectedOptions[0].textContent).toBe('制片人');

      fireEvent.change(department, { target: { value: 'Camera' } });
      fireEvent.click(screen.getByText('保存'));
      expect(currentProject().people?.[0].department).toBe('Camera');
    } finally {
      localStorage.removeItem('openshotdesigner_lang');
    }
  });

  it('lets the 0 in the rate box be deleted and retyped', () => {
    render(withCrew({
      people: [{ id: 'p1', displayName: 'Jamie li', kind: 'crew', rateCard: { amount: 0, basis: 'day' } }],
    }));
    openDetail('Jamie li');
    const rate = screen.getByLabelText(/Rate \(EUR, net\)/) as HTMLInputElement;
    expect(rate.value).toBe('0');
    fireEvent.focus(rate);
    fireEvent.change(rate, { target: { value: '' } });
    expect(rate.value).toBe('');
    fireEvent.change(rate, { target: { value: '500' } });
    fireEvent.blur(rate);
    fireEvent.click(screen.getByText('Save'));
    expect(currentProject().people?.[0].rateCard?.amount).toBe(500);
  });

  it('clearing the rate and blurring clears the card instead of refilling 0', () => {
    render(withCrew({
      people: [{ id: 'p1', displayName: 'Jamie li', kind: 'crew', rateCard: { amount: 0, basis: 'day' } }],
    }));
    openDetail('Jamie li');
    const rate = screen.getByLabelText(/Rate \(EUR, net\)/) as HTMLInputElement;
    fireEvent.focus(rate);
    fireEvent.change(rate, { target: { value: '' } });
    fireEvent.blur(rate);
    expect(rate.value).toBe('');
    fireEvent.click(screen.getByText('Save'));
    expect(currentProject().people?.[0].rateCard).toBeUndefined();
  });

  it('keeps the permission controls inside the detail form', () => {
    const { container } = render(withCrew({
      people: [{ id: 'p1', displayName: 'Jamie li', kind: 'crew', department: 'Production', role: 'Producer' }],
    }));
    openDetail('Jamie li');
    // Exactly one bar (the detail one replaced the list row), with role,
    // department, password and the permission picker all reachable.
    expect(container.querySelectorAll('[data-perm-bar="Jamie li"]')).toHaveLength(1);
    expect(container.querySelector('[data-perm-role="Jamie li"]')).not.toBeNull();
    expect(container.querySelector('[data-perm-dept="Jamie li"]')).not.toBeNull();
    expect(container.querySelector('[data-perm-password="Jamie li"]')).not.toBeNull();
    expect(container.querySelector('[data-perm-select="Jamie li"]')).not.toBeNull();
  });

  it('department View/Edit buttons toggle a directing crew member and move the modules', () => {
    // Jamie 2026-12-29: tapping camera/lighting View/Edit for a directing
    // crew member looked like nothing happened (13px checkboxes, dead chip
    // area). The toggles are now whole buttons with an explicit state.
    const { container } = renderWithProject(
      <PermissionsProvider><ContactsPanel /></PermissionsProvider>,
      withCrew({
        people: [{ id: 'p1', displayName: 'qqq', kind: 'crew', department: 'Direction', role: '1st AD' }],
      }),
      { scriptLines: [] },
    );
    const q = (sel: string) => container.querySelector(sel) as HTMLButtonElement;
    fireEvent.click(q('[data-perm-select="qqq"]'));
    // Jamie 2026-12-30: permissions are grouped by department; a
    // department's files live in its dropdown. Own department
    // (directing) starts open, camera/lighting open on demand.
    expect(container.querySelector('[data-perm-dept-files="directing"]')).not.toBeNull();
    expect(container.querySelector('[data-perm-dept-files="camera"]')).toBeNull();
    fireEvent.click(q('[data-perm-dept-expand="qqq:camera"]'));
    fireEvent.click(q('[data-perm-dept-expand="qqq:lighting"]'));
    expect(container.querySelector('[data-perm-dept-files="camera"]')).not.toBeNull();
    // Directing crew: camera files start ungranted under camera itself
    // (shared files no longer leak in from directing, Jamie 2026-12-31).
    expect(q('[data-perm-dept-view="qqq:camera"]').dataset.state).toBe('none');
    expect(q('[data-perm-view="qqq:camera:equipment"]').dataset.state).toBe('none');
    fireEvent.click(q('[data-perm-dept-view="qqq:camera"]'));
    expect(q('[data-perm-dept-view="qqq:camera"]').dataset.state).toBe('all');
    expect(q('[data-perm-view="qqq:camera:equipment"]').dataset.state).toBe('all');
    expect(container.querySelector('[data-perm-saved]')).not.toBeNull();
    // Lighting Edit grants edit on its modules; View must not downgrade them.
    fireEvent.click(q('[data-perm-dept-edit="qqq:lighting"]'));
    expect(q('[data-perm-dept-edit="qqq:lighting"]').dataset.state).toBe('all');
    expect(q('[data-perm-edit="qqq:lighting:power"]').dataset.state).toBe('all');
    fireEvent.click(q('[data-perm-dept-view="qqq:camera"]'));
    expect(q('[data-perm-dept-view="qqq:camera"]').dataset.state).toBe('none');
    expect(q('[data-perm-view="qqq:camera:equipment"]').dataset.state).toBe('none');
    // Single file tick inside the department dropdown.
    fireEvent.click(q('[data-perm-dept-files="camera"] [data-perm-view="qqq:camera:equipment"]'));
    expect(q('[data-perm-dept-files="camera"] [data-perm-view="qqq:camera:equipment"]').dataset.state).toBe('all');
    fireEvent.click(q('[data-perm-dept-files="camera"] [data-perm-view="qqq:camera:equipment"]'));
    expect(q('[data-perm-dept-files="camera"] [data-perm-view="qqq:camera:equipment"]').dataset.state).toBe('none');
    // Persisted on the project, not just painted.
    const member = currentProject().permissions?.members.find((m) => m.name === 'qqq');
    // Stored per department + file (Jamie 2026-12-31): camera equipment
    // off must not touch lighting equipment, which stayed editable.
    expect(member?.access['lighting:power']).toBe('edit');
    expect(member?.access['camera:equipment']).toBe('hidden');
    expect(member?.access['lighting:equipment']).toBe('edit');
    expect(container.querySelector('[data-perm-dept-row="keycrew"]')).toBeNull();
  });
});
