import { describe, expect, it } from 'vitest';
import { PLANNED_RUNS, classifyRun, summariseMatrix, wilsonInterval, type RunLike } from './benchmarkStatus';

const run = (prompt: string, platform: string, protocol: RunLike['protocol_status'], hash: string): RunLike => ({ prompt_code: prompt, platform, protocol_status: protocol, immutable_hash: hash });

describe('classifyRun', () => {
  it('never counts pending review as passed', () => {
    expect(classifyRun(run('P14', 'Microsoft Copilot', 'pending', 'a'), false)).toBe('pending_review');
  });
  it('keeps passed and failed separate', () => {
    expect(classifyRun(run('P01', 'Claude', 'passed', 'a'), false)).toBe('passed');
    expect(classifyRun(run('P07', 'Microsoft Copilot', 'failed', 'b'), false)).toBe('failed');
  });
  it('flags shared hashes as duplicate and treats no record as missing', () => {
    expect(classifyRun(run('P01', 'Claude', 'passed', 'a'), true)).toBe('duplicate');
    expect(classifyRun(undefined, false)).toBe('missing');
  });
});

describe('summariseMatrix', () => {
  it('reports the planned matrix size as 280', () => {
    expect(summariseMatrix([]).planned).toBe(PLANNED_RUNS);
    expect(PLANNED_RUNS).toBe(280);
  });

  it('separates collected, passed, pending review, failed and missing', () => {
    const summary = summariseMatrix([
      run('P01', 'Claude', 'passed', 'h1'),
      run('P02', 'Claude', 'pending', 'h2'),
      run('P03', 'Microsoft Copilot', 'failed', 'h3'),
    ]);
    expect(summary.collected).toBe(3);
    expect(summary.passed).toBe(1);
    expect(summary.pendingReview).toBe(1);
    expect(summary.failed).toBe(1);
    expect(summary.duplicate).toBe(0);
    expect(summary.missing).toBe(PLANNED_RUNS - 3);
    expect(summary.unmatched).toBe(0);
  });

  it('matches platform names loosely and flags extra records for one cell', () => {
    const summary = summariseMatrix([
      run('P01', 'microsoft copilot', 'passed', 'h1'),
      run('P01', 'Microsoft Copilot', 'passed', 'h2'),
    ]);
    expect(summary.extraRecords).toBe(1);
    expect(summary.missing).toBe(PLANNED_RUNS - 1);
  });

  it('reports runs outside the matrix as unmatched', () => {
    const summary = summariseMatrix([run('P99', 'Claude', 'passed', 'h1')]);
    expect(summary.unmatched).toBe(1);
    expect(summary.passed).toBe(0);
  });

  it('marks runs sharing a hash as duplicates', () => {
    const summary = summariseMatrix([run('P01', 'Claude', 'passed', 'same'), run('P02', 'Claude', 'passed', 'same')]);
    expect(summary.duplicate).toBe(2);
    expect(summary.passed).toBe(0);
  });
});

describe('wilsonInterval', () => {
  it('returns a dash when there is nothing to estimate', () => {
    expect(wilsonInterval(0, 0)).toBe('—');
  });
  it('returns a percentage range', () => {
    expect(wilsonInterval(60, 100)).toMatch(/^\d+–\d+%$/);
  });
});
