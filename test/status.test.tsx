import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

const config = { adapter: 'shim', installed: '2026-10-29T14:06:00+01:00', beatEverySeconds: 60, runsDir: 'runs' };

// The board row for a night: its link target, then the text of each cell.
function boardRow(html: string, night: string): { href: string | undefined; cells: string[] } | null {
  const row = [...html.matchAll(/<tr>(.*?)<\/tr>/g)].map((m) => m[1]).find((r) => r.includes(`>${night}</a>`));
  if (!row) return null;
  return {
    href: /href="([^"]*)"/.exec(row)?.[1],
    cells: [...row.matchAll(/<td>(.*?)<\/td>/g)].map((m) => m[1].replace(/<[^>]*>/g, '')),
  };
}

describe('status board', () => {
  it('shows the lane banner and the nights on disk', async () => {
    process.env.LANE_MARKER = 'TEST-MARKER';
    const res = await createApp(config).request('/');
    const html = await res.text();
    expect(res.status).toBe(200);
    expect(html).toContain('TEST-MARKER');
    expect(html).toContain('2026-10-28');
  });

  it('links each night on disk to its digest, with ok / retry / fail line counts', async () => {
    const html = await (await createApp(config).request('/')).text();
    expect(boardRow(html, '2026-10-28')).toEqual({ href: '/digest/2026-10-28', cells: ['2026-10-28', '10', '4', '1'] });
    expect(boardRow(html, '2026-10-27')).toEqual({ href: '/digest/2026-10-27', cells: ['2026-10-27', '7', '0', '0'] });
  });

  it('still links a night whose file cannot be read, with — for its counts', async () => {
    const runsDir = mkdtempSync(join(tmpdir(), 'rig-runs-'));
    mkdirSync(join(runsDir, '2026-01-01.jsonl'));
    const html = await (await createApp({ ...config, runsDir }).request('/')).text();
    expect(boardRow(html, '2026-01-01')).toEqual({ href: '/digest/2026-01-01', cells: ['2026-01-01', '—', '—', '—'] });
  });

  it('health answers with the lane id', async () => {
    const res = await createApp(config).request('/health');
    expect(await res.json()).toEqual({ ok: true, lane: 'lane-07' });
  });
});
