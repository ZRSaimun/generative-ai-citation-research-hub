import { PLANNED_RUNS } from './benchmarkStatus';

export interface DraftFigures {
  collected: number;
  passed: number;
  pendingReview: number;
  failed: number;
  duplicate: number;
  platformConditions: number;
  audits: number;
  verified: number;
  verificationPending: number;
  conflict: number;
  notFound: number;
  supported: number;
  partial: number;
  unsupported: number;
  notAssessed: number;
}

function statusLine(figures: DraftFigures) {
  return `PRELIMINARY: ${figures.collected} of ${PLANNED_RUNS} planned prompt–platform runs are collected. This is not a results report.`;
}

export function buildDraftMarkdown(figures: DraftFigures) {
  return `# Verify Before You Trust (preliminary draft)

**${statusLine(figures)}**

## Methods

This benchmark plans ${PLANNED_RUNS} prompt–platform runs (prompts P01–P40 across seven platforms). Collection is incomplete. The current dataset holds ${figures.collected} stored raw runs across ${figures.platformConditions} platform conditions. Each stored response keeps its timestamp, platform, model metadata and SHA-256 hash. Citation validity and claim support are audited as separate dimensions.

## Results (preliminary descriptive counts only)

Stored runs by protocol status: ${figures.passed} passed, ${figures.pendingReview} pending review, ${figures.failed} failed (protocol failure, retained unchanged), ${figures.duplicate} flagged as duplicate.

Citation-audit records: ${figures.audits}. Verification status: ${figures.verified} verified, ${figures.verificationPending} pending, ${figures.conflict} conflict, ${figures.notFound} not found. Claim support among assessed records: ${figures.supported} supported, ${figures.partial} partial, ${figures.unsupported} unsupported; ${figures.notAssessed} not assessed.

These counts describe the current dataset only. They are not final benchmark results. No inferential statistics are reported, and no conclusions are drawn until the planned collection and audit gates are complete.

## Data availability

Statistics must be reproduced from the exported research-runs and citation-audit files once collection is complete. Missing runs, protocol failures, runs pending review and unresolved citations remain visible.
`;
}

export function buildDraftLatex(figures: DraftFigures) {
  return `\\documentclass[twocolumn]{article}
\\title{Verify Before You Trust (preliminary draft)}
\\begin{document}
\\maketitle
\\textbf{${statusLine(figures)}}
\\section{Methods}
This benchmark plans ${PLANNED_RUNS} prompt--platform runs. Collection is incomplete: ${figures.collected} raw runs are stored. Raw outputs are immutable and identified by SHA-256 hashes.
\\section{Results (preliminary descriptive counts only)}
Stored runs: ${figures.passed} passed, ${figures.pendingReview} pending review, ${figures.failed} failed, ${figures.duplicate} duplicate. Audit records: ${figures.audits}; verified ${figures.verified}; supported claim--source pairs ${figures.supported}. These counts are provisional. No inferential statistics are reported.
\\end{document}
`;
}
