// Plan morning-digest, § 1. The contract every part of § 2 builds on: the reader fills it,
// the page, the JSON and the board link read it.

export type RunStatus = 'ok' | 'retry' | 'fail';

// One line of runs/<night>.jsonl, once parsed.
export type RunLine = {
  at: string; // ISO 8601 with the offset from the log; never converted to UTC
  job: string;
  status: RunStatus;
  owner: string | null;
  error?: string;
};

// One row per job in a night.
export type DigestRow = {
  job: string;
  owner: string | null; // null renders as "—"
  runs: number; // lines for this job
  retries: number; // lines with status "retry"
  lastStatus: RunStatus;
  lastError: string | null; // the error of the last line that had one
  firstAt: string;
  lastAt: string;
};

export type Night = {
  night: string; // YYYY-MM-DD
  rows: DigestRow[]; // sorted by job
  badLines: number; // lines that did not parse: counted, never thrown
};

// readNight(runsDir, night): null when runs/<night>.jsonl does not exist (the page answers 404).
// An empty file is a Night with no rows. Implemented in src/digest/read.ts.
export type ReadNight = (runsDir: string, night: string) => Night | null;
