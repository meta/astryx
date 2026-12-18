// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file When a pull request runs CI (spec:AST-030 FR17). A draft runs
 * nothing. A pull request runs CI when its branch lives in this repository
 * (pushing one needs write access) or a maintainer has labelled it `ci:run`.
 * Every other event (a push to main, a merge-group entry, a dispatch) passes.
 *
 * Jobs that report a required context keep only the draft skip: for a pull
 * request CI does not run, they report under a waiting name and their first
 * step says why, because a skipped required check counts as passing.
 */

const TRUSTED =
  '(github.event.pull_request.head.repo.full_name == github.repository || ' +
  "contains(github.event.pull_request.labels.*.name, 'ci:run'))";

/** Every job that can start on a pull request begins with this. */
export const PR_CI_GATE = `(github.event_name != 'pull_request' || !github.event.pull_request.draft && ${TRUSTED})`;

/** A job that reports a required context begins with this instead. */
export const PR_REPORT_GATE =
  "(github.event_name != 'pull_request' || !github.event.pull_request.draft)";

/** A pull request CI does not run: its required jobs report under a waiting name. */
export const PR_HELD = `github.event_name == 'pull_request' && !${TRUSTED}`;

/**
 * The gate on each step of a required context's job after its notice: the
 * step runs only in a run that reports the required check under its own
 * name (the job's `WITHHELD` env is empty).
 */
export const REPORTED = "env.WITHHELD == ''";

/** A step condition without the REPORTED gate in front. */
export function withoutReportGate(condition) {
  const expression = String(condition ?? '');
  if (expression === REPORTED) return '';
  const prefix = `${REPORTED} && (`;
  return expression.startsWith(prefix) && expression.endsWith(')')
    ? expression.slice(prefix.length, -1)
    : expression;
}

/** A job condition with a gate in front: `${{ GATE && (condition) }}`. */
export function gated(condition, gate = PR_CI_GATE) {
  if (condition == null || condition === '') return gate;
  const expression = condition.replace(/^\$\{\{\s*|\s*\}\}$/g, '');
  const wrapped = `${gate} && (${expression})`;
  return condition.startsWith('${{') ? `\${{ ${wrapped} }}` : wrapped;
}

/**
 * The job's own condition, without the gate in front, nor the heavy-suite
 * deferral a heavy job adds after it (spec:AST-030 FR20).
 */
export function ungated(condition) {
  let expression = condition.replace(/^\$\{\{\s*|\s*\}\}$/g, '');
  for (const gate of [PR_CI_GATE, PR_REPORT_GATE]) {
    const prefix = `${gate} && (`;
    if (expression.startsWith(prefix)) {
      expression = expression.slice(prefix.length, -1);
      break;
    }
  }
  const notHeld = `${HEAVY_RUNS} && ${HEAVY_NOT_HELD} && (`;
  if (expression.startsWith(notHeld))
    expression = expression.slice(notHeld.length, -1);
  else if (expression.startsWith(`${HEAVY_RUNS} && (`))
    expression = expression.slice(HEAVY_RUNS.length + 5, -1);
  if (expression.startsWith(`${HEAVY_ADMITTED} && (`))
    expression = expression.slice(HEAVY_ADMITTED.length + 5, -1);
  return expression;
}

/**
 * A run that defers the heavy suites (spec:AST-030 FR20, DEC-32): a
 * pull-request run into `main`, from any author, in its first attempt (a push,
 * or the pull request opened, reopened or marked ready). A release merge-back
 * is never deferred. The `heavy-ci` job runs only then, and defers unless the
 * change is spec-only or Lab-only, or a release-critical label that someone
 * with write access applied last counts (DEC-30).
 * The heavy suites run when review passes (ci-review-pass.yml re-runs the
 * run in full) and in merge-guard's pre-merge re-run.
 */
/**
 * The shared agent logins. The heavy-suite caps
 * (.github/actions/heavy-caps) list the same logins, and a test holds the two
 * lists equal.
 */
export const SHARED_AGENT_LOGINS = ['cixzhang'];

export const HEAVY_CANDIDATE =
  "(github.event_name == 'pull_request' && github.run_attempt == '1' && " +
  "github.base_ref == 'main' && !startsWith(github.head_ref, 'chore/merge-v'))";

/**
 * A review-pass run: a later attempt the workflow token started
 * (ci-review-pass.yml). `heavy-ci` runs for it only to apply the per-author
 * caps (.github/actions/heavy-caps); a later attempt never defers.
 */
export const REVIEW_PASS_RUN =
  "(github.event_name == 'pull_request' && github.run_attempt != '1' && " +
  "github.triggering_actor == 'github-actions[bot]' && " +
  "github.base_ref == 'main' && !startsWith(github.head_ref, 'chore/merge-v'))";

/** The per-author caps hold this run's heavy suites. */
export const HEAVY_HELD = "needs.heavy-ci.outputs.held == 'true'";

/**
 * A capped heavy job's guard after HEAVY_RUNS (pr-interaction,
 * pr-interaction-webkit, test-build): it skips while the caps hold the run.
 */
export const HEAVY_NOT_HELD = "needs.heavy-ci.outputs.held != 'true'";

/** `heavy-ci` decided to defer this push's heavy suites. */
export const HEAVY_DEFERRED = "needs.heavy-ci.outputs.deferred == 'true'";

/**
 * A heavy job's condition after the gate. `heavy-ci` skips for every push it
 * does not decide, so the job runs then too (`!cancelled()`, not success()).
 */
export const HEAVY_RUNS =
  "!cancelled() && needs.heavy-ci.outputs.deferred != 'true'";

/**
 * `!cancelled()` above also drops Actions' implicit success check, so a heavy
 * job that needs admission and had no status check of its own checks
 * admission itself: when CI is full admission fails, and the job must stop
 * (spec:AST-030 FR16).
 */
export const HEAVY_ADMITTED = "needs.admission.result == 'success'";

/** What a deferred required check and the PR report say. */
export const HEAVY_DEFERRED_MESSAGE =
  'Heavy CI deferred: runs when review passes and before merge';
