#!/usr/bin/env node
/**
 * OpenShotDesigner temporary cloud-server edition (zero dependencies).
 *
 * One production per server: the project JSON lives on this machine, crew
 * sign in with the name + password from the crew list, and the server only
 * sends the modules that member may see. Writes are checked server-side:
 * read-only / hidden modules cannot be changed even by a tampered client.
 *
 * Env: PORT (default 3000), OSD_DATA_DIR (default ./data),
 *      OSD_DIST_DIR (default ../dist), OSD_ADMIN_TOKEN (bootstrap import).
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = process.env.OSD_DATA_DIR || path.join(here, 'data');
const DIST_DIR = process.env.OSD_DIST_DIR || path.join(here, '..', 'dist');
const PROJECT_FILE = path.join(DATA_DIR, 'project.json');
const META_FILE = path.join(DATA_DIR, 'meta.json');
fs.mkdirSync(DATA_DIR, { recursive: true });

/** Project top-level keys grouped by permission module (see PERM_MODULES). */
export const MODULE_KEYS = {
  overview: ['brief', 'projectType', 'coverImageId'],
  bible: ['productionDocuments', 'characterProfiles', 'worldNotes', 'referenceLinks'],
  story: ['storyBoard'],
  script: ['scriptTitle', 'scriptText', 'scriptLines', 'scriptRevisions', 'titlePage',
    'sceneNumbersLocked', 'avScriptRows', 'scriptFormatMode', 'characters', 'scriptScenes',
    'breakdownItems', 'doodOverrides', 'doodDropAfterDays', 'scriptRevisionColor', 'scriptPageLock', 'screenplayLayout'],
  moodboard: ['moodBoards'],
  storyboard: [],
  shots: ['shotDefaults', 'productionSegments'],
  floorplan: ['setups', 'activeSetupId'],
  documents: ['productionFolder', 'standingCallSheet', 'documentLanguage'],
  locations: ['locations'],
  contacts: ['people', 'castAssignments', 'productionCompanyInfo'],
  budget: ['budget'],
  tasks: ['taskBoards', 'tasks'],
  equipment: [],
  connections: ['connectionDiagrams', 'powerPlan'],
  power: ['powerPlan'],
  rigging: ['trussProfiles', 'trussElements', 'suspendedLoads', 'riggingItems', 'riggingAssumptions'],
  logistics: ['logisticsContainers', 'packedItems', 'logisticsDayFilterId'],
  schedule: ['productionDays', 'scheduleBlocks', 'productionCalendarEvents', 'coverageMatrix'],
  run_of_show: ['runOfShowCues'],
  continuity: ['continuityCrew', 'continuityDayFilterId', 'takes', 'continuityNotes',
    'performerTimeReports', 'productionReportNotes'],
  interviews: ['interviews', 'onCamera', 'releaseForm'],
  delivery: ['deliverables'],
};
/** Keys every signed-in member receives (identity of the production). */
const CORE_KEYS = ['id', 'schemaVersion', 'title', 'director', 'cinematographer',
  'productionCompany', 'logo', 'logoName', 'date', 'updatedAt'];
const SENSITIVE = new Set(['budget', 'contacts']);
const DEPARTMENTS = {
  production: ['overview', 'documents', 'locations', 'tasks', 'logistics', 'schedule', 'run_of_show'],
  directing: ['bible', 'story', 'script', 'moodboard', 'storyboard', 'shots', 'floorplan', 'continuity'],
  camera: ['shots', 'storyboard', 'floorplan', 'equipment', 'connections'],
  lighting: ['equipment', 'power', 'rigging', 'floorplan'],
  art: ['moodboard', 'locations', 'floorplan', 'logistics'],
  sound: ['equipment', 'connections', 'continuity'],
  post: ['storyboard', 'shots', 'delivery', 'interviews'],
  cast: ['schedule', 'documents'],
};

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const hashCode = (code) => sha256(`osd-perm:${code}`);
const hashRecovery = (code) => sha256(`osd-perm:recovery:${code.toUpperCase().replace(/[^A-Z0-9]/g, '')}`);
const eq = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const clone = (v) => (v === undefined ? undefined : JSON.parse(JSON.stringify(v)));

let project = null;
let version = 0;
try {
  project = JSON.parse(fs.readFileSync(PROJECT_FILE, 'utf8'));
  version = JSON.parse(fs.readFileSync(META_FILE, 'utf8')).version || 0;
} catch { /* first boot: no project imported yet */ }

function persist() {
  version += 1;
  const tmp = `${PROJECT_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(project));
  fs.renameSync(tmp, PROJECT_FILE);
  fs.writeFileSync(META_FILE, JSON.stringify({ version, savedAt: new Date().toISOString() }));
}

const members = () => project?.permissions?.members ?? [];
const accessOf = (member, moduleId) => {
  if (!member) return 'hidden';
  if (member.role === 'producer') return 'edit';
  return member.access?.[moduleId] ?? 'hidden';
};
const canManage = (actor, target) => !!actor && (
  actor.role === 'producer'
  || (actor.role === 'leader' && target.role === 'crew' && target.department === actor.department));
const canSetAccess = (actor, target, moduleId) => canManage(actor, target)
  && (actor.role === 'producer'
    || ((DEPARTMENTS[actor.department] ?? []).includes(moduleId) && !SENSITIVE.has(moduleId)));

/** Strip secrets + hidden modules before anything leaves the server. */
export function filterProject(member) {
  const out = {};
  for (const k of CORE_KEYS) if (project[k] !== undefined) out[k] = clone(project[k]);
  for (const [moduleId, keys] of Object.entries(MODULE_KEYS)) {
    if (accessOf(member, moduleId) === 'hidden') continue;
    for (const k of keys) if (project[k] !== undefined) out[k] = clone(project[k]);
  }
  // Crew list is needed for names/roles; private fields follow contacts access.
  if (out.people && accessOf(member, 'contacts') !== 'edit') {
    out.people = out.people.map((p) => {
      const copy = { ...p };
      for (const f of ['phone', 'privatePhone', 'productionPhone', 'email', 'rate', 'rateNote',
        'address', 'emergencyContact', 'hotel', 'hotelAddress']) delete copy[f];
      return copy;
    });
  }
  // Permissions skeleton so the UI can gate modules; hashes never leave.
  const perms = project.permissions;
  out.permissions = {
    enabled: !!perms?.enabled,
    members: members().map((m) => ({
      id: m.id, personId: m.personId, name: m.name, role: m.role,
      department: m.department, codeHash: '', access: clone(m.access ?? {}),
    })),
  };
  if (!out.setups) { out.setups = []; out.activeSetupId = ''; }
  return out;
}

/**
 * Merge a client save: only modules the member may edit are taken from the
 * client; every other key keeps the server value. Returns changed modules.
 */
export function mergeSave(member, incoming) {
  const changed = [];
  for (const [moduleId, keys] of Object.entries(MODULE_KEYS)) {
    if (accessOf(member, moduleId) !== 'edit') continue;
    for (const k of keys) {
      if (k in incoming && !eq(incoming[k], project[k])) {
        project[k] = clone(incoming[k]);
        if (!changed.includes(moduleId)) changed.push(moduleId);
      }
    }
  }
  for (const k of CORE_KEYS) {
    if (member.role === 'producer' && k in incoming && k !== 'id' && !eq(incoming[k], project[k])) {
      project[k] = clone(incoming[k]);
    }
  }
  return changed;
}

/** Detect a tampered client trying to change read-only/hidden data. */
export function forbiddenChanges(member, incoming) {
  const bad = [];
  for (const [moduleId, keys] of Object.entries(MODULE_KEYS)) {
    if (accessOf(member, moduleId) === 'edit') continue;
    for (const k of keys) {
      // Client migrations backfill empty defaults for absent keys; only a
      // real change to existing server data counts as tampering.
      const empty = incoming[k] == null || (Array.isArray(incoming[k]) && !incoming[k].length)
        || (typeof incoming[k] === 'object' && !Object.keys(incoming[k]).length);
      if (k in incoming && !eq(incoming[k], project[k]) && !(project[k] === undefined && empty)) {
        bad.push(moduleId);
      }
    }
  }
  return [...new Set(bad)];
}

const sessions = new Map(); // token -> memberId
const newSession = (memberId) => {
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, memberId);
  return token;
};
const memberFromReq = (req) => {
  const cookie = req.headers.cookie || '';
  const token = /(?:^|;\s*)osd_session=([a-f0-9]+)/.exec(cookie)?.[1];
  const id = token && sessions.get(token);
  return members().find((m) => m.id === id) ?? null;
};

const send = (res, status, body, type = 'application/json') => {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
};
const readBody = (req) => new Promise((resolve) => {
  const chunks = [];
  req.on('data', (c) => chunks.push(c));
  req.on('end', () => {
    try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')); }
    catch { resolve(null); }
  });
});

const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  const route = `${req.method} ${url.pathname}`;

  if (route === 'GET /api/health') {
    return send(res, 200, { ok: true, serverMode: true, hasProject: !!project, version });
  }

  // Bootstrap: first import of the production (producer exports .osd / JSON).
  if (route === 'POST /api/import') {
    const token = process.env.OSD_ADMIN_TOKEN;
    if (!token || req.headers['x-admin-token'] !== token) return send(res, 403, { error: 'admin token required' });
    const body = await readBody(req);
    if (!body?.id || !body.permissions?.enabled) {
      return send(res, 400, { error: 'project JSON with permissions enabled required' });
    }
    project = body;
    persist();
    return send(res, 200, { ok: true, version });
  }

  if (route === 'POST /api/login') {
    const body = await readBody(req);
    const member = members().find((m) => m.name.trim() === String(body?.name ?? '').trim()
      && m.codeHash && m.codeHash === hashCode(String(body?.password ?? '')));
    if (!member) return send(res, 401, { error: 'name or password incorrect' });
    res.setHeader('Set-Cookie',
      `osd_session=${newSession(member.id)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=604800`);
    return send(res, 200, { ok: true, memberId: member.id, name: member.name, role: member.role });
  }

  // Forgot password: producer recovery code resets the producer password.
  if (route === 'POST /api/recover') {
    const body = await readBody(req);
    const perms = project?.permissions;
    const producer = members().find((m) => m.role === 'producer'
      && m.name.trim() === String(body?.name ?? '').trim());
    if (!perms?.recoveryCodeHash || !producer
      || hashRecovery(String(body?.recoveryCode ?? '')) !== perms.recoveryCodeHash
      || !body?.newPassword) return send(res, 401, { error: 'recovery failed' });
    producer.codeHash = hashCode(String(body.newPassword));
    persist();
    return send(res, 200, { ok: true });
  }

  const member = memberFromReq(req);
  if (url.pathname.startsWith('/api/')) {
    if (!member) return send(res, 401, { error: 'not signed in' });
    if (route === 'GET /api/me') {
      return send(res, 200, { memberId: member.id, name: member.name, role: member.role,
        department: member.department, access: member.access ?? {}, version });
    }
    if (route === 'POST /api/logout') {
      res.setHeader('Set-Cookie', 'osd_session=; HttpOnly; Path=/; Max-Age=0');
      return send(res, 200, { ok: true });
    }
    if (route === 'GET /api/project') {
      return send(res, 200, { version, project: filterProject(member) });
    }
    if (route === 'PUT /api/project') {
      const body = await readBody(req);
      if (!body?.project) return send(res, 400, { error: 'project required' });
      const bad = forbiddenChanges(member, body.project);
      if (bad.length) return send(res, 403, { error: 'read-only modules changed', modules: bad });
      const changed = mergeSave(member, body.project);
      if (changed.length) persist();
      return send(res, 200, { ok: true, version, changed });
    }
    // Permission management, enforced server-side (producer all, leader own dept).
    if (route === 'POST /api/permissions') {
      const body = await readBody(req);
      const target = members().find((m) => m.id === body?.memberId);
      if (!target || !canManage(member, target)) return send(res, 403, { error: 'cannot manage this member' });
      if (body.access) {
        for (const [moduleId, level] of Object.entries(body.access)) {
          if (!canSetAccess(member, target, moduleId)) {
            return send(res, 403, { error: `cannot set ${moduleId}` });
          }
          target.access = { ...target.access, [moduleId]: level };
        }
      }
      if (body.newPassword) target.codeHash = hashCode(String(body.newPassword));
      if (member.role === 'producer' && body.role) target.role = body.role;
      if (member.role === 'producer' && body.department) target.department = body.department;
      persist();
      return send(res, 200, { ok: true, version });
    }
    if (route === 'GET /api/export') {
      if (member.role !== 'producer') return send(res, 403, { error: 'producer only' });
      res.setHeader('Content-Disposition', 'attachment; filename="project-backup.json"');
      return send(res, 200, project);
    }
    return send(res, 404, { error: 'unknown api route' });
  }

  // Static app; unauthenticated visitors get the login page first.
  if (!member && project) {
    return send(res, 200, fs.readFileSync(path.join(here, 'public', 'login.html')), 'text/html');
  }
  let file = path.join(DIST_DIR, url.pathname === '/' ? 'index.html' : url.pathname);
  if (!file.startsWith(DIST_DIR) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
    file = path.join(DIST_DIR, 'index.html'); // SPA fallback
  }
  if (!fs.existsSync(file)) return send(res, 503, 'dist not built; run npm run build', 'text/plain');
  return send(res, 200, fs.readFileSync(file), MIME[path.extname(file)] || 'application/octet-stream');
});

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`OpenShotDesigner server on :${PORT} (project: ${project ? project.title : 'none imported'})`);
  });
}
export { server };
