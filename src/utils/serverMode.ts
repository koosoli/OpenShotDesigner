import type { Project } from '../types';
import { migrateProject } from '../domain/migrations';

/**
 * Temporary cloud-server edition bridge. When the app is served by
 * server-collab/server.mjs, /api/health answers serverMode and the project
 * lives on the server: this browser only ever receives the modules the
 * signed-in member may see, and saves are checked server-side.
 * On GitHub Pages / local files every call quietly no-ops.
 */
let serverMode: boolean | null = null;
let serverVersion = 0;
let lastPutAt = 0;

async function api(path: string, init?: RequestInit): Promise<Response | null> {
  try {
    return await fetch(path, { credentials: 'same-origin', ...init });
  } catch {
    return null;
  }
}

export async function detectServerMode(): Promise<boolean> {
  if (serverMode !== null) return serverMode;
  const res = await api('/api/health');
  serverMode = !!res?.ok && (await res.json().catch(() => null))?.serverMode === true;
  return serverMode;
}

export async function fetchServerProject(): Promise<Project | null> {
  if (!(await detectServerMode())) return null;
  const res = await api('/api/project');
  if (!res?.ok) return null;
  const data = await res.json().catch(() => null);
  if (!data?.project) return null;
  serverVersion = data.version ?? 0;
  return migrateProject(data.project).project;
}

export async function pushServerProject(project: Project): Promise<void> {
  if (!(await detectServerMode())) return;
  lastPutAt = Date.now();
  const res = await api('/api/project', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ project }),
  });
  const data = await res?.json().catch(() => null);
  if (data?.version) serverVersion = data.version;
}

/** Poll for other crew members' changes; returns the newer project or null. */
export async function pollServerProject(): Promise<Project | null> {
  if (!(await detectServerMode())) return null;
  if (Date.now() - lastPutAt < 3000) return null; // our own save settling
  const res = await api('/api/me');
  if (!res?.ok) return null;
  const me = await res.json().catch(() => null);
  if (!me || me.version <= serverVersion) return null;
  return fetchServerProject();
}

export async function fetchServerMemberId(): Promise<string | null> {
  if (!(await detectServerMode())) return null;
  const res = await api('/api/me');
  if (!res?.ok) return null;
  const me = await res.json().catch(() => null);
  return me?.memberId ?? null;
}
