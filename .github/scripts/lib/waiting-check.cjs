// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file waiting-check.cjs
 * @input An Octokit client, the repository, the pull request's head commit, a
 *   required context's name, and either the waiting reason (reportWaiting) or
 *   the job's own result (settleWaiting)
 * @output The id of the pending check run it created, or the ids it settled
 * @position Red means something needs fixing, not just waiting (spec:AST-030
 *   FR33). A required context of a pull request from this repository that is
 *   only waiting (heavy CI deferred until review passes, CI full, a superseded
 *   head) reports PENDING: a check run of the context's own name, `in_progress`,
 *   which keeps the merge gate shut because branch protection never reads an
 *   unfinished run as passing. A skipped or neutral result would open the gate,
 *   so the job itself ends without failing and this run carries the wait. The
 *   run that does the work settles each such run with its own result.
 */

'use strict';

/** Marks the check runs this module owns, so a settle never touches another. */
const MARKER = 'astryx-waiting';

const externalId = name => `${MARKER}:${name}`;

/** One line for the checks list, at most the API's 1,000-character title cap. */
function titleFor(reason) {
  const text = String(reason || '').trim();
  if (!text) throw new Error('reportWaiting needs a reason to show');
  return text.length <= 1000 ? text : `${text.slice(0, 999)}…`;
}

/**
 * Creates the pending check run for `name` at `headSha`.
 */
async function reportWaiting({
  github,
  owner,
  repo,
  headSha,
  name,
  reason,
  detail,
}) {
  const title = titleFor(reason);
  const {data} = await github.rest.checks.create({
    owner,
    repo,
    name,
    head_sha: headSha,
    status: 'in_progress',
    external_id: externalId(name),
    output: {
      title,
      summary:
        detail ||
        `${title}. This check stays pending while it waits and turns red only for a defect (spec:AST-030 FR33).`,
    },
  });
  return data.id;
}

/** The job result (`job.status`) as a check-run conclusion. */
function conclusionFor(jobStatus) {
  if (jobStatus === 'success') return 'success';
  if (jobStatus === 'cancelled') return 'cancelled';
  return 'failure';
}

/**
 * Completes every unfinished pending run this module made for `name` at
 * `headSha`, with the result of the run that did the work.
 */
async function settleWaiting({
  github,
  owner,
  repo,
  headSha,
  name,
  jobStatus,
  runUrl,
}) {
  const runs = await github.paginate(github.rest.checks.listForRef, {
    owner,
    repo,
    ref: headSha,
    check_name: name,
    filter: 'all',
    per_page: 100,
  });
  const waiting = runs.filter(
    run => run.status !== 'completed' && run.external_id === externalId(name),
  );
  const conclusion = conclusionFor(jobStatus);
  for (const run of waiting) {
    await github.rest.checks.update({
      owner,
      repo,
      check_run_id: run.id,
      status: 'completed',
      conclusion,
      output: {
        title: `Reported by the run that did the work: ${conclusion}`,
        summary: runUrl ? `See ${runUrl}.` : 'See the CI run at this head.',
      },
    });
  }
  return waiting.map(run => run.id);
}

module.exports = {
  MARKER,
  conclusionFor,
  externalId,
  reportWaiting,
  settleWaiting,
  titleFor,
};
