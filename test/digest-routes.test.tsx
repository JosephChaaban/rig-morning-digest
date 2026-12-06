import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { readNight } from '../src/digest/read.js';
import type { Night } from '../src/digest/types.js';

// Plan morning-digest § 2d: routes for § 2a (page) and § 2b (JSON), against a temp runs dir
// (runs/ is read-only).
const LINES = '2026-01-01'; // three jobs, logged out of job order
const EMPTY = '2026-01-02'; // empty file
const BAD = '2026-01-03'; // one good line, one bad line
const MISSING = '2026-01-04'; // no file

const runsDir = mkdtempSync(join(tmpdir(), 'rig-routes-'));
const app = createApp({ adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60, runsDir });

beforeAll(() => {
  writeFileSync(
    join(runsDir, `${LINES}.jsonl`),
    [
      { at: '2026-01-01T23:00:00+01:00', job: 'zeta/backup', status: 'ok', owner: 'rook' },
      { at: '2026-01-01T23:05:00+01:00', job: 'alpha/build', status: 'retry', owner: 'lane-07', error: 'upstream 503' },
      { at: '2026-01-02T00:10:00+01:00', job: 'mid/sync', status: 'fail', owner: null, error: 'quota exceeded' },
      { at: '2026-01-02T00:15:00+01:00', job: 'alpha/build', status: 'ok', owner: 'lane-07' },
    ]
      .map((o) => JSON.stringify(o))
      .join('\n') + '\n',
  );
  writeFileSync(join(runsDir, `${EMPTY}.jsonl`), '');
  writeFileSync(
    join(runsDir, `${BAD}.jsonl`),
    JSON.stringify({ at: '2026-01-03T23:00:00+01:00', job: 'alpha/build', status: 'ok', owner: 'rook' }) + '\n{not json\n',
  );
});

afterAll(() => {
  rmSync(runsDir, { recursive: true, force: true });
});

describe('GET /digest/:night', () => {
  it('renders a night with lines', async () => {
    const res = await app.request(`/digest/${LINES}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/^text\/html/);
    const html = await res.text();
    for (const job of ['alpha/build', 'mid/sync', 'zeta/backup']) expect(html).toContain(job);
  });

  it('answers 404 for a night with no file', async () => {
    const res = await app.request(`/digest/${MISSING}`);
    expect(res.status).toBe(404);
  });

  it('says "nothing ran" for an empty night', async () => {
    const res = await app.request(`/digest/${EMPTY}`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('nothing ran');
  });

  it('still renders a night with a bad line', async () => {
    const res = await app.request(`/digest/${BAD}`);
    expect(res.status).toBe(200);
    expect(await res.text()).toContain('alpha/build');
  });
});

describe('GET /api/digest/:night', () => {
  it('returns the night as readNight reads it', async () => {
    const res = await app.request(`/api/digest/${LINES}`);
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toMatch(/^application\/json/);
    const body: unknown = await res.json();
    expect(body).toMatchObject({ night: LINES, badLines: 0 });
    expect(body).toEqual(readNight(runsDir, LINES));
  });

  it('answers 404 for a night with no file', async () => {
    const res = await app.request(`/api/digest/${MISSING}`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'no such night' });
  });

  it('returns no rows for an empty night', async () => {
    const res = await app.request(`/api/digest/${EMPTY}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ night: EMPTY, rows: [], badLines: 0 });
  });

  it('counts a bad line and keeps the good one', async () => {
    const res = await app.request(`/api/digest/${BAD}`);
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ night: BAD, badLines: 1, rows: [{ job: 'alpha/build' }] });
  });
});

describe('page and JSON agree', () => {
  it('list the same jobs in the same order', async () => {
    const body: unknown = await (await app.request(`/api/digest/${LINES}`)).json();
    expect(body).toMatchObject({ rows: expect.any(Array) });
    const jobs = (body as Pick<Night, 'rows'>).rows.map((r) => r.job);
    expect(jobs).toEqual(['alpha/build', 'mid/sync', 'zeta/backup']);

    // The page's jobs in the order it shows them: each job the page contains, by first position.
    const html = await (await app.request(`/digest/${LINES}`)).text();
    const shown = jobs.filter((j) => html.includes(j)).sort((a, b) => html.indexOf(a) - html.indexOf(b));
    expect(shown).toEqual(jobs);
  });
});
