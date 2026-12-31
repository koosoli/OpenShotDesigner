#!/usr/bin/env node
/** Two-account server test: permission filtering, read-only rejection, sync. */
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
const hashCode = (c) => sha(`osd-perm:${c}`);
const hashRecovery = (c) => sha(`osd-perm:recovery:${c.replace(/-/g, '')}`);
const allEdit = Object.fromEntries(
  ['overview','bible','story','script','moodboard','storyboard','shots','floorplan','documents',
   'locations','contacts','budget','tasks','equipment','connections','power','rigging','logistics',
   'schedule','run_of_show','continuity','interviews','delivery'].map((m) => [m, 'edit']));
const crewAccess = { ...Object.fromEntries(Object.keys(allEdit).map((m) => [m, 'hidden'])),
  schedule: 'read', documents: 'read', floorplan: 'read', tasks: 'edit' };
const leaderAccess = { ...crewAccess, contacts: 'edit', budget: 'hidden', floorplan: 'edit' };

const project = {
  id: 'p1', title: 'Test Film', director: 'D', cinematographer: 'C', date: '2026-12-29',
  setups: [{ id: 's1', name: 'Scene 1' }], activeSetupId: 's1',
  budget: { secret: 'BUDGET-SECRET' },
  scriptText: 'SCRIPT-SECRET',
  tasks: [{ id: 't1', title: 'old task' }],
  people: [{ id: 'person1', displayName: 'Jamie', phone: '13800000000', rate: 9999 }],
  permissions: { enabled: true, recoveryCodeHash: hashRecovery('ABCD-EFGH-JKMN'), members: [
    { id: 'm1', name: 'Jamie', role: 'producer', department: 'production',
      codeHash: hashCode('producer-pw'), access: allEdit },
    { id: 'm2', name: 'Leader Li', role: 'leader', department: 'camera',
      codeHash: hashCode('leader-pw'), access: leaderAccess },
    { id: 'm3', name: 'Crew Wang', role: 'crew', department: 'camera',
      codeHash: hashCode('crew-pw'), access: crewAccess },
  ] },
};

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'osd-server-test-'));
const env = { ...process.env, PORT: '3217', OSD_DATA_DIR: dataDir, OSD_ADMIN_TOKEN: 'test-token' };
const proc = spawn('node', ['server-collab/server.mjs'], { env, stdio: 'pipe' });
const base = 'http://127.0.0.1:3217';
const wait = async () => { for (let i = 0; i < 50; i++) {
  try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* retry */ }
  await new Promise((r) => setTimeout(r, 100)); } throw new Error('server did not start'); };
let pass = 0, fail = 0;
const check = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} ${name}`); if (cond) pass++; else fail++; };
const login = async (name, password) => {
  const res = await fetch(`${base}/api/login`, { method: 'POST',
    headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name, password }) });
  return { res, cookie: res.headers.get('set-cookie')?.split(';')[0] };
};
const api = (cookie, method, route, body) => fetch(`${base}${route}`, { method,
  headers: { 'Content-Type': 'application/json', Cookie: cookie },
  body: body ? JSON.stringify(body) : undefined });

try {
  await wait();
  let res = await fetch(`${base}/api/import`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-token': 'wrong' },
    body: JSON.stringify(project) });
  check('import rejects wrong admin token', res.status === 403);
  res = await fetch(`${base}/api/import`, { method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-admin-token': 'test-token' },
    body: JSON.stringify(project) });
  check('import with admin token', res.ok);

  check('wrong password rejected', (await login('Jamie', 'nope')).res.status === 401);
  const producer = await login('Jamie', 'producer-pw');
  const leader = await login('Leader Li', 'leader-pw');
  const crew = await login('Crew Wang', 'crew-pw');
  check('three accounts sign in', producer.res.ok && leader.res.ok && crew.res.ok);

  const crewView = await (await api(crew.cookie, 'GET', '/api/project')).json();
  const crewJson = JSON.stringify(crewView);
  check('crew: budget not sent', !crewJson.includes('BUDGET-SECRET'));
  check('crew: script not sent', !crewJson.includes('SCRIPT-SECRET'));
  check('crew: phone/rate not sent', !crewJson.includes('13800000000') && !crewJson.includes('9999'));
  check('crew: password hashes not sent', !crewJson.includes(hashCode('producer-pw')));
  check('crew: allowed tasks sent', crewJson.includes('old task'));

  const tampered = { ...crewView.project, budget: { secret: 'HACKED' } };
  res = await api(crew.cookie, 'PUT', '/api/project', { project: tampered });
  check('crew read-only/hidden write rejected 403', res.status === 403);

  const crewEdit = { ...crewView.project, tasks: [{ id: 't1', title: 'crew updated task' }] };
  res = await api(crew.cookie, 'PUT', '/api/project', { project: crewEdit });
  check('crew editable module save ok', res.ok);
  const producerView = await (await api(producer.cookie, 'GET', '/api/project')).json();
  check('sync: producer sees crew change', JSON.stringify(producerView).includes('crew updated task'));
  check('producer still sees budget', JSON.stringify(producerView).includes('BUDGET-SECRET'));

  res = await api(leader.cookie, 'POST', '/api/permissions',
    { memberId: 'm3', access: { budget: 'edit' } });
  check('leader cannot grant sensitive budget', res.status === 403);
  res = await api(leader.cookie, 'POST', '/api/permissions',
    { memberId: 'm3', access: { floorplan: 'edit' } });
  check('leader grants own-department module', res.ok);
  res = await api(crew.cookie, 'POST', '/api/permissions',
    { memberId: 'm3', access: { budget: 'edit' } });
  check('crew has no permission function', res.status === 403);

  res = await fetch(`${base}/api/recover`, { method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Jamie', recoveryCode: 'XXXX-XXXX-XXXX', newPassword: 'new-pw' }) });
  check('wrong recovery code rejected', res.status === 401);
  res = await fetch(`${base}/api/recover`, { method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'Jamie', recoveryCode: 'abcd-efgh-jkmn', newPassword: 'new-pw' }) });
  check('recovery code resets producer password', res.ok);
  check('new producer password works', (await login('Jamie', 'new-pw')).res.ok);

  res = await api(crew.cookie, 'GET', '/api/export');
  check('export producer-only', res.status === 403);
  const producer2 = await login('Jamie', 'new-pw');
  res = await api(producer2.cookie, 'GET', '/api/export');
  check('producer export backup', res.ok && (await res.text()).includes('BUDGET-SECRET'));
} finally {
  proc.kill();
  fs.rmSync(dataDir, { recursive: true, force: true });
}
console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
