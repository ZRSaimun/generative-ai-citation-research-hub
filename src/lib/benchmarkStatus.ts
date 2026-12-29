export const PLANNED_RUNS = 280;
export const PLATFORMS = ['ChatGPT', 'Claude', 'Gemini', 'Perplexity', 'Microsoft Copilot', 'DeepSeek', 'Grok'] as const;
export const PROMPT_CODES = Array.from({ length: 40 }, (_, index) => `P${String(index + 1).padStart(2, '0')}`);

export type ProtocolState = 'passed' | 'pending' | 'failed';
export type CellStatus = 'missing' | 'passed' | 'pending_review' | 'failed' | 'duplicate';

export interface RunLike {
  prompt_code: string;
  platform: string;
  protocol_status: ProtocolState;
  immutable_hash: string;
}

export function normalizePlatform(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function duplicateHashSet(runs: { immutable_hash: string }[]) {
  const counts = new Map<string, number>();
  runs.forEach((run) => counts.set(run.immutable_hash, (counts.get(run.immutable_hash) ?? 0) + 1));
  return new Set([...counts.entries()].filter(([, count]) => count > 1).map(([hash]) => hash));
}

export function classifyRun(run: RunLike | undefined, duplicate: boolean): CellStatus {
  if (!run) return 'missing';
  if (duplicate) return 'duplicate';
  if (run.protocol_status === 'passed') return 'passed';
  if (run.protocol_status === 'failed') return 'failed';
  return 'pending_review';
}

export interface MatrixCell<T extends RunLike = RunLike> {
  prompt: string;
  platform: string;
  run?: T;
  status: CellStatus;
}

export interface MatrixSummary<T extends RunLike = RunLike> {
  planned: number;
  collected: number;
  passed: number;
  pendingReview: number;
  failed: number;
  duplicate: number;
  missing: number;
  extraRecords: number;
  unmatched: number;
  cells: MatrixCell<T>[];
}

/** Builds the P01–P40 × platform matrix from stored runs. Each run is matched to exactly one cell. */
export function summariseMatrix<T extends RunLike>(runs: T[], promptCodes: readonly string[] = PROMPT_CODES, platforms: readonly string[] = PLATFORMS): MatrixSummary<T> {
  const duplicates = duplicateHashSet(runs);
  const claimed = new Set<T>();
  const cells: MatrixCell<T>[] = [];
  let extraRecords = 0;

  for (const prompt of promptCodes) {
    for (const platform of platforms) {
      const matches = runs.filter((run) => run.prompt_code === prompt && normalizePlatform(run.platform) === normalizePlatform(platform));
      const run = matches[0];
      if (run) claimed.add(run);
      extraRecords += Math.max(0, matches.length - 1);
      cells.push({ prompt, platform, run, status: classifyRun(run, run ? duplicates.has(run.immutable_hash) : false) });
    }
  }

  const count = (status: CellStatus) => cells.filter((cell) => cell.status === status).length;
  return {
    planned: promptCodes.length * platforms.length,
    collected: runs.length,
    passed: count('passed'),
    pendingReview: count('pending_review'),
    failed: count('failed'),
    duplicate: count('duplicate'),
    missing: count('missing'),
    extraRecords,
    unmatched: runs.length - claimed.size,
    cells,
  };
}

export function wilsonInterval(successes: number, total: number) {
  if (!total) return '—';
  const p = successes / total;
  const z = 1.96;
  const denominator = 1 + (z * z) / total;
  const centre = (p + (z * z) / (2 * total)) / denominator;
  const spread = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * total)) / total)) / denominator;
  return `${Math.round(Math.max(0, centre - spread) * 100)}–${Math.round(Math.min(1, centre + spread) * 100)}%`;
}
