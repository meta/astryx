// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Decides which of a pull request's changed visual shots block it.
 * @input `--verdict` and `--manifest` (this run), `--base-baseline`,
 *   `--head-baseline` and `--main-baseline` (the merge base's, the head's and
 *   the base branch tip's baseline manifests), `--main-history` (a folder of
 *   the baseline manifests of `main`'s commits after the merge base that
 *   changed it; an `.unreadable` file in it marks it incomplete),
 *   `--main-report` (a folder
 *   with `main`'s latest green release `verdict.json` and `manifest.json`;
 *   missing or unreadable reads as no report), `--base-config` (the base's
 *   `visual-gate.config.json`; `prBlocksOwnChanges: true` makes an own change
 *   block), `--capture-outcome` (the capture step's outcome), `--out`,
 *   `--summary-output`.
 * @output `blocking.json` (see lib/blocking.mjs), the summary, and the
 *   `blocks` and `reason` step outputs: blocks is true, while the base turns
 *   blocking on, when the pull request's own run is incomplete or, with
 *   `main`'s side readable, an own change moves.
 *   The `test` join fails on it; this step exits 0.
 * @position pr-visual, after the visual check writes its verdict.
 */

import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

import {
  baselineUpdates,
  blockingSummary,
  blocksWith,
  decideBlocking,
  readFailures,
} from './lib/blocking.mjs';

const readJson = file => {
  if (!file || !fs.existsSync(file)) return null;
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

/**
 * The base's blocking switch. A config the run could not download or parse
 * reads as unreadable, with the reason, never as "blocking is off".
 * @param {string | undefined} file
 * @returns {{enforced: boolean, unreadable: string | null}}
 */
export function readBlockingSwitch(file) {
  if (!file || !fs.existsSync(file))
    return {
      enforced: false,
      unreadable:
        "curl failed: the base's visual-gate.config.json could not be downloaded",
    };
  const notOneObject = {
    enforced: false,
    unreadable:
      "parse failed: the base's visual-gate.config.json is not one JSON object",
  };
  let config;
  try {
    config = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch {
    return notOneObject;
  }
  if (config == null || typeof config !== 'object' || Array.isArray(config))
    return notOneObject;
  return {enforced: config.prBlocksOwnChanges === true, unreadable: null};
}

/** @param {string[]} argv @param {NodeJS.ProcessEnv} env */
export function main(argv = process.argv.slice(2), env = process.env) {
  const arg = name => {
    const index = argv.indexOf(`--${name}`);
    return index === -1 ? undefined : argv[index + 1];
  };
  const verdictPath = arg('verdict');
  const verdictPresent = Boolean(verdictPath && fs.existsSync(verdictPath));
  const verdict = readJson(verdictPath);
  const captureOutcome = arg('capture-outcome') ?? null;
  // A capture that succeeded and planned no shots leaves no verdict: nothing
  // to decide. Any other missing verdict is the pull request's own failure.
  if (
    !verdictPresent &&
    (captureOutcome == null || captureOutcome === 'success')
  ) {
    console.log('No visual verdict: nothing to decide.');
    if (env.GITHUB_OUTPUT)
      fs.appendFileSync(env.GITHUB_OUTPUT, 'blocks=false\nreason=none\n');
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
  const headBaseline = readJson(arg('head-baseline'));
  const manifest = readJson(arg('manifest'));
  const mainBaseline = readJson(arg('main-baseline'));
  const historyDir = arg('main-history');
  const mainHistory =
    historyDir && fs.existsSync(historyDir)
      ? fs
          .readdirSync(historyDir)
          .filter(name => name.endsWith('.json'))
          .map(name => readJson(path.join(historyDir, name)))
          .filter(Boolean)
      : [];
  const mainHistoryUnreadable = Boolean(
    historyDir && fs.existsSync(path.join(historyDir, '.unreadable')),
  );
  const decision = decideBlocking({
    verdict,
    manifest,
    updatedBaselines: baselineUpdates(baseBaseline, headBaseline),
    mainReport,
    mainBaseline,
    baseBaseline,
    mainHistory,
  });
  const failures = readFailures({
    captureOutcome,
    verdictPresent,
    verdict,
    manifest,
    headBaseline,
    baseBaseline,
    mainBaseline,
    mainReport,
    mainHistoryUnreadable,
  });
  const {enforced, unreadable: switchUnreadable} = readBlockingSwitch(
    arg('base-config'),
  );
  // The switch is a main-side read: unreadable, the run reports only.
  if (switchUnreadable)
    console.log(
      `::warning title=Visual blocking state unreadable::Blocking state unreadable (${switchUnreadable}); this run reports only.`,
    );
  const blocks = blocksWith(decision, failures);
  if (failures.main.length && !failures.own.length)
    console.log(
      `::warning title=Visual check report only::The gate could not read ${failures.main.join(', ')}; this run blocks nothing.`,
    );
  // Why it blocks, for the test job's message: an incomplete own run, or an
  // own screenshot change.
  const reason = failures.own.length
    ? 'incomplete'
    : blocks
      ? 'own-change'
      : 'none';
  if (env.GITHUB_OUTPUT)
    fs.appendFileSync(
      env.GITHUB_OUTPUT,
      `blocks=${blocks && enforced}\nreason=${reason}\n`,
    );
  const out = arg('out');
  // A capture that never started leaves no .visual-run folder.
  if (out) fs.mkdirSync(path.dirname(out), {recursive: true});
  if (out)
    fs.writeFileSync(
      out,
      `${JSON.stringify({...decision, blocks, reason, failures, enforced, switchUnreadable}, null, 2)}\n`,
    );
  const summary = blockingSummary(decision, {
    enforced,
    baseUnreadable: baseBaseline == null,
    failures,
    switchUnreadable,
  });
  process.stdout.write(summary);
  const summaryOutput = arg('summary-output');
  if (summaryOutput) fs.appendFileSync(summaryOutput, summary);
  return 0;
}

if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  process.exit(main());
}
