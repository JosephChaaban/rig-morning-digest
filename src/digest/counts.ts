import { readLines } from './read.js';
import type { RunStatus } from './types.js';

export type StatusCounts = Record<RunStatus, number>;

// Lines per status in a night; bad lines count for none. null when the file can't be read.
// Counted from the lines, not the rows: a row keeps only its last status, so a job that
// failed and then ran ok would hide its fail.
export function countNight(runsDir: string, night: string): StatusCounts | null {
  const log = readLines(runsDir, night);
  if (!log) return null;
  const counts: StatusCounts = { ok: 0, retry: 0, fail: 0 };
  for (const line of log.lines) counts[line.status]++;
  return counts;
}
