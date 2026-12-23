// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Which of a pull request's changed visual shots block it.
 * @input This run's verdict and raw manifest, the base and head baseline
 *   manifests, and `main`'s latest green release report (verdict and
 *   manifest), when one was read.
 * @output The shots that fail as the pull request's own change, the shots
 *   reported as drift already on `main`, the shots whose baseline the pull
 *   request updates, and the plan cap for a wide pull request.
 * @position pr-visual, after the visual check writes its verdict
 *   (`blocking.mjs`), and `gate.mjs check --shot-cap` for the cap.
 */

import {changedImages} from '../inherited-shots.mjs';

/** A wide pull request is checked within this many shots, most affected first. */
export const WIDE_SHOT_CAP = 120;

/**
 * The first `cap` shots in the order of `rankedComponents` (most affected
 * first; a shot of an unranked component goes last), and the keys beyond the
 * cap, which the report names as reported only. Shots of one component keep
 * their plan order.
 * @param {Array<{key: string, component?: string}>} shots
 * @param {string[]} rankedComponents
 * @param {number} cap
 */
export function capShots(shots, rankedComponents, cap) {
  if (!Number.isInteger(cap) || cap < 1)
    throw new Error(
      `The shot cap must be a positive whole number (got ${cap}).`,
    );
  const rank = new Map(rankedComponents.map((name, index) => [name, index]));
  const ordered = shots
    .map((shot, index) => ({
      shot,
      index,
      rank: rank.get(shot.component) ?? rankedComponents.length,
    }))
    .sort((a, b) => a.rank - b.rank || a.index - b.index)
    .map(entry => entry.shot);
  return {
    shots: ordered.slice(0, cap),
    beyondCap: ordered.slice(cap).map(shot => shot.key),
  };
}

/**
 * The ranked components that have a stable visual representative, in rank
 * order, and the ones left out. A wide check covers its touched components,
 * or every Core folder with a baseline story for a shared-style change, and some (Stack, drawn from Layout's story) have no story of their
 * own; the check leaves them out instead of stopping.
 * @param {string[]} ranked
 * @param {Set<string> | Map<string, unknown>} representatives plan.mjs representativeStories
 */
export function representedComponents(ranked, representatives) {
  return {
    components: ranked.filter(name => representatives.has(name)),
    dropped: ranked.filter(name => !representatives.has(name)),
  };
}

/**
 * The shots whose reviewed baseline the pull request adds or changes: a key
 * whose head baseline image differs from the base's, or that only the head has.
 * @param {any} baseManifest
 * @param {any} headManifest
 * @returns {Set<string>}
 */
export function baselineUpdates(baseManifest, headManifest) {
  // An unknown base baseline credits nothing, rather than every head shot.
  if (baseManifest == null) return new Set();
  const base = baseManifest?.shots ?? {};
  const updated = new Set();
  for (const [key, shot] of Object.entries(headManifest?.shots ?? {})) {
    if (base[key]?.sha256 !== shot?.sha256) updated.add(key);
  }
  return updated;
}

/**
 * Sorts each changed shot of this run (spec:AST-030 FR12):
 
 * - `mainDrift`: the pull request leaves the shot's baseline alone and `main`'s
 *   latest green release report lists it as changed with the same new image,
 *   so the change is already on `main`;
 * - `mainBaselined`: the pull request leaves the shot's baseline alone, `main`
 *   updated that baseline after the branch point, and the captured image equals
 *   an image `main` accepted for it after the branch point (its current one, or
 *   one a later update replaced), so the change is `main`'s;
  * - `own`: every other changed shot, the pull request's own change, which fails
 *   unless the run reports only (`readFailures`, `blocksWith`).
 * The check compares against the baseline the pull request ships, so a shot whose
 * baseline the pull request updates and that matches it is not changed at all; one
 * that still differs is `own`. `baselineUpdated` lists, for the report only, the
 * shots whose baseline the pull request adds or changes. A shot `main` drifted
 * that this run shows with a different image is `own`, unless that image is
 * one `main` accepted for it after the branch point (`mainBaselined`).
 * Without a release report no shot is `mainDrift`; `mainBaselined` still
 * applies, and every other changed shot is `own`.
 * @param {object} options
 * @param {any} options.verdict this run's verdict
 * @param {any} options.manifest this run's raw manifest
 * @param {Set<string>} options.updatedBaselines keys from {@link baselineUpdates}
 * @param {{verdict: any, manifest: any} | null} options.mainReport
 * @param {any} [options.mainBaseline] `main`'s current baseline manifest
 * @param {any} [options.baseBaseline] the merge base's baseline manifest
 * @param {any[]} [options.mainHistory] the baseline manifests of `main`'s
 *   commits after the branch point that changed it
 */
export function decideBlocking({
  verdict,
  manifest,
  updatedBaselines,
  mainReport,
  mainBaseline = null,
  baseBaseline = null,
  mainHistory = [],
}) {
  const drifted = mainReport ? changedImages(mainReport) : new Map();
  const acceptedOnMain = key =>
    new Set(
      [mainBaseline, ...mainHistory]
        .map(baseline => baseline?.shots?.[key]?.sha256)
        .filter(Boolean),
    );
  // Without the merge base's baseline, no change counts as main's re-baseline.
  const branchShots = baseBaseline?.shots ?? null;
  const own = [];
  const mainDrift = [];
  const mainBaselined = [];
  const baselineUpdated = [];
  for (const change of verdict?.changes ?? []) {
    const key = change?.key;
    if (typeof key !== 'string') continue;
    const entry = {
      key,
      component: change.component ?? null,
      diffPixels: change.diffPixels ?? null,
    };
    const image = manifest?.shots?.[key]?.sha256;
    // A shot the pull request re-baselines and still differs from is its own,
    // whatever main shows.
    if (
      !updatedBaselines.has(key) &&
      drifted.has(key) &&
      drifted.get(key) === image
    )
      mainDrift.push(entry);
    else if (
      image &&
      branchShots &&
      !updatedBaselines.has(key) &&
      acceptedOnMain(key).has(image) &&
      branchShots[key]?.sha256 !== image
    )
      mainBaselined.push(entry);
    else own.push(entry);
  }
  for (const key of [...updatedBaselines].sort())
    baselineUpdated.push({key, component: null, diffPixels: null});
  return {
    blocks: own.length > 0,
    own,
    mainDrift,
    mainBaselined,
    baselineUpdated,
    beyondCap: [...(verdict?.context?.beyondCap ?? [])],
    mainReportRead: mainReport != null,
  };
}

/**
 * The inputs the gate could not read, by side (spec:AST-030 FR12). The pull
 * request's own side fails closed: a capture that did not succeed, or a
 * verdict, run manifest or head baseline that cannot be read, fails the check,
 * so a pull request cannot escape it by breaking its own capture. `main`'s side
 * fails open: an unreadable merge-base baseline, base branch tip baseline,
 * baseline history after the branch point or latest green release report
 * makes the run report only, because the gate can
 * no longer tell which change is the pull request's own.
 * @param {{
 *   captureOutcome?: string | null,
 *   verdictPresent: boolean,
 *   verdict: any,
 *   manifest: any,
 *   headBaseline: any,
 *   baseBaseline: any,
 *   mainBaseline: any,
 *   mainReport: any,
 *   mainHistoryUnreadable?: boolean,
 * }} reads
 * @returns {{own: string[], main: string[]}}
 */
export function readFailures(reads) {
  const own = [];
  if (reads.captureOutcome === 'skipped')
    own.push(
      'the visual capture never started (an earlier pr-visual step failed)',
    );
  else if (reads.captureOutcome && reads.captureOutcome !== 'success')
    own.push(`the visual capture (${reads.captureOutcome})`);
  if (reads.verdictPresent && reads.verdict == null)
    own.push('the run verdict');
  if (reads.verdict?.status === 'failed')
    own.push('a shot that failed to render');
  if (reads.verdict != null && reads.manifest == null)
    own.push('the run manifest');
  if (reads.verdict != null && reads.headBaseline == null)
    own.push("the pull request's baseline");
  const main = [];
  if (reads.baseBaseline == null) main.push('the merge-base baseline');
  if (reads.mainBaseline == null) main.push("the base branch tip's baseline");
  if (reads.mainReport == null)
    main.push("`main`'s latest green release report");
  if (reads.mainHistoryUnreadable)
    main.push("`main`'s baseline history after the branch point");
  return {own, main};
}

/**
 * Whether the run blocks: a failed read on the pull request's own side always
 * does; otherwise a failed read on `main`'s side never does; otherwise an own
 * change does.
 * @param {{blocks: boolean} | null} decision
 * @param {{own: string[], main: string[]}} failures
 * @returns {boolean}
 */
export function blocksWith(decision, failures) {
  if (failures.own.length) return true;
  if (failures.main.length) return false;
  return Boolean(decision?.blocks);
}

/** The step summary for a decision; `enforced` says whether it fails the job. */
export function blockingSummary(
  decision,
  {enforced, baseUnreadable = false, failures = null, switchUnreadable = null},
) {
  // Without the base's switch the run cannot say whether it blocks.
  const later = switchUnreadable ? 'if blocking is on' : 'once it blocks';
  const list = entries =>
    entries
      .map(
        entry =>
          `- \`${entry.key}\`${entry.diffPixels != null ? ` (${entry.diffPixels} px)` : ''}`,
      )
      .join('\n');
  const lines = ['## Visual check: own changes', ''];
  if (switchUnreadable)
    lines.push(
      `**Blocking state unreadable** (${switchUnreadable}); this run reports only.`,
      '',
    );
  if (failures?.own.length) {
    lines.push(
      `**${enforced ? 'The check fails' : `The check would fail ${later}`}: this pull request's own visual run is incomplete** (${failures.own.join('; ')}). Fix the capture and push again.`,
      '',
    );
  } else if (failures?.main.length) {
    lines.push(
      `**Report only: the gate could not read \`main\`'s side** (${failures.main.join('; ')}), so it cannot tell which changes are this pull request's own. No screenshot fails this run; the next green release report catches anything it missed.`,
      '',
    );
  }
  // A run that reads main's side incompletely blocks nothing, so its own-change
  // list must not say those shots fail.
  const reportOnly = Boolean(failures?.main.length && !failures?.own.length);
  if (baseUnreadable) {
    lines.push(
      '**Base baseline unreadable:** no baseline this pull request adds or changes is listed.',
      '',
    );
  }
  if (decision.own.length) {
    lines.push(
      reportOnly
        ? `${decision.own.length} screenshot(s) this pull request changes would count as its own once the gate can read \`main\`'s side; this run fails none of them.`
        : enforced
          ? `**${decision.own.length} screenshot(s) this pull request changes fail the visual check.** Update each one's reviewed baseline in this pull request if the change is intended.`
          : `${decision.own.length} screenshot(s) this pull request changes would fail the visual check ${later}.`,
      '',
      list(decision.own),
      '',
    );
  } else {
    lines.push(
      'No screenshot this pull request changes moves without a baseline update.',
      '',
    );
  }
  if (decision.mainDrift.length) {
    lines.push(
      `Reported only, already changed on \`main\` with the same image (${decision.mainDrift.length}):`,
      '',
      list(decision.mainDrift),
      '',
    );
  }
  if (decision.mainBaselined?.length) {
    lines.push(
      `Reported only, \`main\` accepted this image for these shots after the branch point; merge \`main\` to pick up its current baselines (${decision.mainBaselined.length}):`,
      '',
      list(decision.mainBaselined),
      '',
    );
  }
  if (decision.baselineUpdated.length) {
    lines.push(
      `Baselines this pull request adds or changes (${decision.baselineUpdated.length}; a shot that still differs from its new baseline is listed above as its own):`,
      '',
      list(decision.baselineUpdated),
      '',
    );
  }
  if (decision.beyondCap.length) {
    lines.push(
      `Reported only, beyond the ${WIDE_SHOT_CAP}-screenshot cap for a wide pull request (${decision.beyondCap.length}, not captured):`,
      '',
      decision.beyondCap.map(key => `- \`${key}\``).join('\n'),
      '',
    );
  }
  if (!decision.mainReportRead) {
    lines.push(
      failures?.own.length
        ? enforced
          ? "**main report unreadable:** `main`'s latest green release report could not be read; the run still fails, because this pull request's own run is incomplete."
          : `**main report unreadable:** \`main\`'s latest green release report could not be read; this pull request's own run is incomplete, which fails the check ${later}.`
        : "**main report unreadable:** `main`'s latest green release report could not be read, so this run reports only and fails no screenshot (spec:AST-030 FR12).",
      '',
    );
  }
  return `${lines.join('\n')}\n`;
}
