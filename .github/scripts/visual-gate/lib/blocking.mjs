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
 *   `main`'s new image, so a main merge picks it up;
  * - `own`: every other changed shot, the pull request's own change, which fails.
 * The check compares against the baseline the pull request ships, so a shot whose
 * baseline the pull request updates and that matches it is not changed at all; one
 * that still differs is `own`. `baselineUpdated` lists, for the report only, the
 * shots whose baseline the pull request adds or changes. A shot `main` drifted
 * that this run shows with a different image is `own`, unless that image is
 * the baseline `main` updated it to after the branch point (`mainBaselined`).
 * Without a release report no shot is `mainDrift`; `mainBaselined` still
 * applies, and every other changed shot is `own`.
 * @param {object} options
 * @param {any} options.verdict this run's verdict
 * @param {any} options.manifest this run's raw manifest
 * @param {Set<string>} options.updatedBaselines keys from {@link baselineUpdates}
 * @param {{verdict: any, manifest: any} | null} options.mainReport
 * @param {any} [options.mainBaseline] `main`'s current baseline manifest
 * @param {any} [options.baseBaseline] the merge base's baseline manifest
 */
export function decideBlocking({
  verdict,
  manifest,
  updatedBaselines,
  mainReport,
  mainBaseline = null,
  baseBaseline = null,
}) {
  const drifted = mainReport ? changedImages(mainReport) : new Map();
  const mainShots = mainBaseline?.shots ?? {};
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
      mainShots[key]?.sha256 === image &&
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

/** The step summary for a decision; `enforced` says whether it fails the job. */
export function blockingSummary(decision, {enforced, baseUnreadable = false}) {
  const list = entries =>
    entries
      .map(
        entry =>
          `- \`${entry.key}\`${entry.diffPixels != null ? ` (${entry.diffPixels} px)` : ''}`,
      )
      .join('\n');
  const lines = ['## Visual check: own changes', ''];
  if (baseUnreadable) {
    lines.push(
      '**Base baseline unreadable:** no baseline this pull request adds or changes is listed.',
      '',
    );
  }
  if (decision.own.length) {
    lines.push(
      enforced
        ? `**${decision.own.length} screenshot(s) this pull request changes fail the visual check.** Update each one's reviewed baseline in this pull request if the change is intended.`
        : `${decision.own.length} screenshot(s) this pull request changes would fail the visual check once it blocks.`,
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
      `Reported only, \`main\` has already updated these baselines to this image; merge \`main\` to pick them up (${decision.mainBaselined.length}):`,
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
      "**main report unreadable:** `main`'s latest green release report could not be read, so no changed screenshot counts as drift on `main`: each one counts as this pull request's own unless `main` re-baselined it to this image after the branch point.",
      '',
    );
  }
  return `${lines.join('\n')}\n`;
}
