// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file manifest.mjs
 * @description Declares each lab graduation candidate and the readiness checks
 *   that cannot be proven from the repo — the ones that live in an RFC, a code
 *   review, or a person's judgement. Everything derivable from the source tree
 *   is computed in `automated.mjs` and overrides whatever is claimed here.
 * @input none — static data, hand-maintained alongside the RFC and PRs
 * @output CANDIDATES
 * @position Read by `audit.mjs`. This file is the honest boundary of the
 *   tooling: a claim here is a citation, not a proof.
 *
 * Declaring a check `passed` requires an `evidence` link a reviewer can open.
 * `audit.mjs` demotes any evidence-free `passed` claim to `in_progress`, so an
 * optimistic manifest cannot inflate the score.
 *
 * SYNC: When a tracking issue closes or a PR merges, update the state and the
 * evidence link here in the same change.
 */

/** @typedef {{label: string, url: string}} Evidence */

const issue = n => ({
  label: `Issue #${n}`,
  url: `https://github.com/meta/astryx/issues/${n}`,
});
const pr = n => ({
  label: `PR #${n}`,
  url: `https://github.com/meta/astryx/pull/${n}`,
});
const issueComment = (n, id, label) => ({
  label,
  url: `https://github.com/meta/astryx/issues/${n}#issuecomment-${id}`,
});

/**
 * The lab components currently queued for promotion into core.
 *
 * `stateProps` lists the states the public API advertises. The automated audit
 * requires each one to appear in both a story (so a reviewer can see it) and a
 * test (so it cannot silently regress).
 */
export const CANDIDATES = [];
