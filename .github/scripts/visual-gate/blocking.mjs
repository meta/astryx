// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Decides which of a pull request's changed visual shots block it.
 * @input `--verdict` and `--manifest` (this run), `--base-baseline`,
 *   `--head-baseline` and `--main-baseline` (the merge base's, the head's and
 *   the base branch tip's baseline manifests), `--main-report` (a folder
 *   with `main`'s latest green release `verdict.json` and `manifest.json`;
 *   missing or unreadable reads as no report), `--base-config` (the base's
 *   `visual-gate.config.json`; `prBlocksOwnChanges: true` makes an own change
 *   block), `--out`, `--summary-output`.
 * @output `blocking.json` (see lib/blocking.mjs), the summary, and the
 *   `blocks` step output: true when an own change moves and the base turns
 *   blocking on.
 *   The `test` join fails on it; this step exits 0.
 * @position pr-visual, after the visual check writes its verdict.
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  baselineUpdates,
  blockingSummary,
  decideBlocking,
} from './lib/blocking.mjs';

const readJson = file => {
  if (!file || !fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

/** @param {string[]} argv @param {NodeJS.ProcessEnv} env */
export function main(argv = process.argv.slice(2), env = process.env) {
  const arg = name => {
    const index = argv.indexOf(`--${name}`);
    return index === -1 ? undefined : argv[index + 1];
  };
  const verdict = readJson(arg('verdict'));
  if (verdict == null) {
    console.log('No visual verdict: nothing to decide.');
    return 0;
  }
  const reportDir = arg('main-report');
  const reportVerdict = reportDir
    ? readJson(path.join(reportDir, 'verdict.json'))
    : null;
  const reportManifest = reportDir
    ? readJson(path.join(reportDir, 'manifest.json'))
    : null;
  const mainReport =
    reportVerdict && reportManifest
      ? {verdict: reportVerdict, manifest: reportManifest}
      : null;
  const baseBaseline = readJson(arg('base-baseline'));
  const decision = decideBlocking({
    verdict,
    manifest: readJson(arg('manifest')),
    updatedBaselines: baselineUpdates(
      baseBaseline,
      readJson(arg('head-baseline')),
    ),
    mainReport,
    mainBaseline: readJson(arg('main-baseline')),
    baseBaseline,
  });
  const enforced = readJson(arg('base-config'))?.prBlocksOwnChanges === true;
  if (env.GITHUB_OUTPUT)
    fs.appendFileSync(
      env.GITHUB_OUTPUT,
      `blocks=${decision.blocks && enforced}\n`,
    );
  const out = arg('out');
  if (out)
    fs.writeFileSync(
      out,
      `${JSON.stringify({...decision, enforced}, null, 2)}\n`,
    );
  const summary = blockingSummary(decision, {
    enforced,
    baseUnreadable: baseBaseline == null,
  });
  process.stdout.write(summary);
  const summaryOutput = arg('summary-output');
  if (summaryOutput) fs.appendFileSync(summaryOutput, summary);
  return 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
