import { describe, expect, it } from 'vitest';
import type { Project } from '../../../types';
import { eraseOnCameraCommand, newOnCamera, releaseFileType, saveAsContactCommand } from '../release';
import type { Interview } from '../types';

const interview = (id: string, onCameraId?: string): Interview => ({ id, name: id, questions: [], ...(onCameraId ? { onCameraId } : {}) });

describe('releases', () => {
  it('accepts PDFs and images only', () => {
    expect(releaseFileType({ name: 'a.pdf', type: '' })).toBe('application/pdf');
    expect(releaseFileType({ name: 'a.JPEG', type: '' })).toBe('image/jpeg');
    expect(releaseFileType({ name: 'a.svg', type: 'image/svg+xml' })).toBeNull();
    expect(releaseFileType({ name: 'a.docx', type: '' })).toBeNull();
  });

  it('erases the person and their interviews, also from saved revisions', () => {
    const gone = newOnCamera({ name: 'Ada', releaseAssetId: 'asset-local-1' });
    const kept = newOnCamera({ name: 'Bo' });
    const project = {
      onCamera: [gone, kept],
      interviews: [interview('a', gone.id), interview('b', kept.id)],
      revisions: [{ id: 'r', name: 'r', createdAt: '', snapshot: {
        onCamera: [gone, kept],
        // Linked only in the current project, and only in the revision.
        interviews: [interview('a'), interview('old', gone.id), interview('b', kept.id)],
      } }],
    } as unknown as Project;
    const result = eraseOnCameraCommand(project, { id: gone.id });
    expect(result.project.onCamera).toEqual([kept]);
    expect(result.project.interviews?.map((item) => item.id)).toEqual(['b']);
    expect(result.project.revisions?.[0].snapshot.onCamera).toEqual([kept]);
    expect(result.project.revisions?.[0].snapshot.interviews?.map((item) => item.id)).toEqual(['b']);
    expect(JSON.stringify(result)).not.toContain('Ada');
    expect(project.onCamera).toHaveLength(2);
  });

  it('saves a contact and links it', () => {
    const entry = newOnCamera({ name: 'Ada', organisation: 'Org' });
    const { project } = saveAsContactCommand({ onCamera: [entry] } as Project, { id: entry.id, personId: 'person-1' });
    expect(project.people).toEqual([{ id: 'person-1', displayName: 'Ada', kind: 'talent', company: 'Org' }]);
    expect(project.onCamera?.[0].personId).toBe('person-1');
  });
});
