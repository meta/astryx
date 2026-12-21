// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file heavy-turn.mjs
 * @input A pull request, its head's review gate status, and its newest CI run
 * @output Whether that run deferred its heavy suites at a head whose review
 *   now passes, and the re-run that runs them, or one note on the pull request
 *   when the run is too old to start again
 * @position Read by ci-review-pass.yml (spec:AST-030/DEC-32, FR20)
 *
 * A pull-request push runs only the fast checks in its run's first attempt
 * and defers the heavy suites (the `heavy-ci` job). They run at a head that
 * passes the heavy turn (`heavyReviewPasses`): an engineering or design owner
 * approved that exact head, or the spec half of the review gate passes and
 * the review app approved it. The app's approval counts for a write-access
 * author and for a fork a
 * maintainer admitted with `ci:run`. In React Native lab, the review app's
 * approval does not start them for a write-access author who is not an
 * engineering owner, unless a maintainer admitted the fork with `ci:run`.
 * The heavy turn clears no gate: merging reads `review-required` (DEC-11,
 * unchanged). Then the deferred run is run again
 * in full, and a later attempt runs every suite. merge-guard's pre-merge
 * re-run is such a later attempt too.
 */

import {createRequire} from 'node:module';
import {workflowRunPullCandidates} from './workflow-run-pulls.mjs';

const reviewDecision = createRequire(import.meta.url)(
  '../review-signal-decision.cjs',
);

/** The commit status the review gate writes (both halves: DEC-14). */
export const REVIEW_STATUS = 'review-required';

/** The CI workflow whose deferred runs start again. */
export const CI_WORKFLOW = 'ci.yml';

/** The step every required check runs when its run deferred the heavy suites. */
export const DEFERRED_STEP = 'Heavy CI deferred';

/** The name `test` reports under when the per-author caps held its run. */
export const HELD_TEST = 'test (held by the heavy-suite cap)';

/**
 * Whether the per-author caps (spec:AST-030 FR16) held a run's heavy suites:
 * its `test` job reports under the held name.
 * @param {Array<{name?: string}>} jobs
 */
export function held(jobs) {
  return jobs.some(job => job.name === HELD_TEST);
}

/**
 * The oldest deferred run the heavy turn starts again. A re-run replays the
 * run's own merge commit, so an older run merges the head with a main that has
 * moved on: it can fail on a contract main has since changed, and finish after
 * a fresh run. The schedule's sweep looks back as far.
 */
export const RERUN_MAX_AGE_MS = 6 * 60 * 60_000;

/** Opens the one comment that says a pull request's newest run is too old. */
export const STALE_NOTE_MARKER = '<!-- astryx:heavy-turn-stale';

/**
 * The note for a run too old to start again. This workflow runs on
 * GITHUB_TOKEN, and GitHub starts no workflow run for an event that token
 * causes, so the note names the action that starts a fresh run. It holds
 * fixed text and the run's id and time only: nothing from the pull request.
 * @param {{id: number, created_at: string}} run
 */
export function staleNote(run) {
  const hours = Math.floor(
    (Date.now() - Date.parse(run.created_at)) / 3_600_000,
  );
  return [
    `${STALE_NOTE_MARKER} run=${run.id} -->`,
    `**The heavy suites have not run.** This head's review passes, but its newest CI run (${run.id}, ${hours} hours old) is from ${run.created_at}, more than ${RERUN_MAX_AGE_MS / 3_600_000} hours ago. Its merge with main is stale, so the review cannot start it again.`,
    '',
    "To start a fresh run on today's main, mark this pull request as a draft, then ready for review. The head stays the same, so its review still holds. A fork head needs its `ci:run` label first. A push or a merge of main also starts a fresh run.",
  ].join('\n');
}

/**
 * Leaves the stale-run note once: the review-pass bot's own comment with the
 * marker is kept for the same run and updated for a newer one. Returns what
 * it did, in words. A failed read or write (a fork's read-only token) only
 * says so.
 */
async function leaveStaleNote({github, owner, repo, number, run}) {
  try {
    const comments = await github.paginate(github.rest.issues.listComments, {
      owner,
      repo,
      issue_number: number,
      per_page: 100,
    });
    const body = staleNote(run);
    const mine = comments.find(
      comment =>
        comment.user?.login === 'github-actions[bot]' &&
        (comment.body ?? '').startsWith(STALE_NOTE_MARKER),
    );
    if (mine?.body?.startsWith(`${STALE_NOTE_MARKER} run=${run.id} -->`))
      return 'its note is already on the pull request';
    if (mine) {
      await github.rest.issues.updateComment({
        owner,
        repo,
        comment_id: mine.id,
        body,
      });
    } else {
      await github.rest.issues.createComment({
        owner,
        repo,
        issue_number: number,
        body,
      });
    }
    return 'left a note on the pull request';
  } catch (error) {
    return `could not leave a note (${error.message})`;
  }
}

/**
 * Whether a run's jobs show that it deferred its heavy suites: a required
 * check ran its notice step, which succeeds. A run from before that change
 * failed the same step.
 * @param {Array<{steps?: Array<{name: string, conclusion: string | null}>}>} jobs
 */
export function deferred(jobs) {
  return jobs.some(job =>
    (job.steps ?? []).some(
      step =>
        step.name === DEFERRED_STEP &&
        (step.conclusion === 'success' || step.conclusion === 'failure'),
    ),
  );
}

/**
 * The newest REVIEW_STATUS on a commit, or null.
 * @param {{github: any, owner: string, repo: string, sha: string}} input
 */
export async function reviewStatus({github, owner, repo, sha}) {
  const {data} = await github.rest.repos.listCommitStatusesForRef({
    owner,
    repo,
    ref: sha,
    per_page: 100,
  });
  // GitHub lists a commit's statuses newest first.
  return data.find(status => status.context === REVIEW_STATUS) ?? null;
}

/**
 * The commit status a maintainer tool sets on a head that a push is about to
 * replace. Heavy suites at that head would be thrown away, so they wait for
 * the new head. The status is per commit, so the new head starts without it.
 */
export const PUSH_PENDING_STATUS = 'astryx/push-pending';

/** A push-pending status older than this no longer holds the heavy suites back. */
export const PUSH_PENDING_TTL_MS = 30 * 60_000;

/**
 * The newest PUSH_PENDING_STATUS on a commit when it is `pending` and younger
 * than PUSH_PENDING_TTL_MS, or null. A status that cannot be read is null, so
 * the heavy suites start as before.
 * @param {{github: any, owner: string, repo: string, sha: string}} input
 */
export async function pushPending({github, owner, repo, sha}) {
  try {
    const {data} = await github.rest.repos.listCommitStatusesForRef({
      owner,
      repo,
      ref: sha,
      per_page: 100,
    });
    // GitHub lists a commit's statuses newest first.
    const status = data.find(s => s.context === PUSH_PENDING_STATUS);
    if (status?.state !== 'pending') return null;
    const at = Date.parse(status.created_at ?? status.updated_at ?? '');
    if (!Number.isFinite(at) || Date.now() - at > PUSH_PENDING_TTL_MS)
      return null;
    return status;
  } catch {
    return null;
  }
}

/**
 * The pull requests a CI run belongs to, by the shared lookup. A fork's run
 * names none, so a fork's open pull request is taken by the run's head
 * repository and branch, and only at the run's head.
 * @param {{github: any, owner: string, repo: string, run: any}} input
 * @returns {Promise<number[]>}
 */
export async function pullsForRun({github, owner, repo, run}) {
  const candidates =
    (await workflowRunPullCandidates({github, owner, repo, run})) ?? [];
  const named = (run.pull_requests ?? []).length > 0;
  return candidates
    .filter(pull => named || pull.head?.sha === run.head_sha)
    .map(pull => pull.number);
}

/**
 * A checked-in roster's names as one line: `#` comments out the rest of a line,
 * as the spec-owner gate reads `.github/ENGOWNERS`.
 * @param {string | undefined} text
 * @returns {string}
 */
export function rosterText(text) {
  return String(text ?? '')
    .split('\n')
    .map(line => line.replace(/#.*/, '').trim())
    .filter(Boolean)
    .join(' ');
}

/**
 * A checked-in roster (`.github/ENGOWNERS`, `.github/REVIEW_APP`) at a commit,
 * for a run without repository variables: a fork's pull-request run gets none.
 * Read on the pull request's base branch, the pull request cannot change it. A
 * file that cannot be read is empty, so nothing counts from it.
 * @param {{github: any, owner: string, repo: string, ref: string, path: string}} input
 * @returns {Promise<string>}
 */
export async function baseRoster({github, owner, repo, ref, path}) {
  try {
    const {data} = await github.rest.repos.getContent({owner, repo, path, ref});
    return rosterText(Buffer.from(data.content, 'base64').toString('utf8'));
  } catch {
    return '';
  }
}

/**
 * Whether a pull request comes from a fork. A head with no repository (a
 * deleted fork) is a fork too.
 * @param {{head?: {repo?: {full_name?: string} | null}}} pull
 * @param {string} owner
 * @param {string} repo
 * @returns {boolean}
 */
export function isForkPull(pull, owner, repo) {
  return (
    pull?.head?.repo?.full_name?.toLowerCase() !==
    `${owner}/${repo}`.toLowerCase()
  );
}

/**
 * The handles in an owner variable such as `vars.ENGOWNERS`, lower-cased.
 * @param {string | undefined} text
 * @returns {string[]}
 */
export function ownerHandles(text) {
  return (String(text ?? '').match(/@?[A-Za-z0-9-]+/g) ?? []).map(handle =>
    handle.replace(/^@/, '').toLowerCase(),
  );
}

/** Whether the pull request's author is in the engineering-owner list. */
function isEngineeringOwner(pull, engOwners) {
  const author = pull.user?.login?.toLowerCase();
  return (
    Boolean(author) && engOwners.some(handle => handle.toLowerCase() === author)
  );
}

/** GitHub lists at most this many files of a pull request. */
const LISTED_FILES_LIMIT = 3000;

/**
 * Whether a pull request changes a path in React Native lab
 * (`touchesReactNativeLab`). A file list that cannot be read in full counts as
 * such a change, so the review app's verdict never counts on a list it cannot
 * see.
 * @param {{
 *   github: any,
 *   owner: string,
 *   repo: string,
 *   pull: {number: number, changed_files?: number},
 * }} input
 */
export async function changesReactNativeLab({github, owner, repo, pull}) {
  try {
    const files = await github.paginate(github.rest.pulls.listFiles, {
      owner,
      repo,
      pull_number: pull.number,
      per_page: 100,
    });
    if (
      files.length >= LISTED_FILES_LIMIT ||
      (Number.isInteger(pull.changed_files) &&
        files.length !== pull.changed_files)
    )
      return true;
    return reviewDecision.touchesReactNativeLab(
      files.flatMap(file => [file.filename, file.previous_filename]),
    );
  } catch {
    return true;
  }
}

/**
 * Whether a pull request's review passes at its head, as
 * architecture:knowledge-contracts DEC-11 reads the gate: `review-required`
 * succeeds there (its spec half included), and a review of that exact head
 * cleared its code half: the review app's latest verdict for a write-access
 * author, or an engineering owner's approval. An author's own push never
 * clears it.
 * @param {{
 *   github: any,
 *   owner: string,
 *   repo: string,
 *   pull: {number: number, head: {sha: string}, user?: {login?: string}},
 *   engOwners: string[],
 *   reviewApp?: string,
 * }} input
 */
export async function reviewPasses({
  github,
  owner,
  repo,
  pull,
  engOwners,
  reviewApp = '',
}) {
  const sha = pull.head.sha;
  const status = await reviewStatus({github, owner, repo, sha});
  if (status?.state !== 'success') return false;
  const reviews = await github.paginate(github.rest.pulls.listReviews, {
    owner,
    repo,
    pull_number: pull.number,
    per_page: 100,
  });
  const app = reviewDecision.normalizeReviewApp(reviewApp);
  let authorHasWrite = false;
  if (app && pull.user?.login) {
    try {
      const {data} = await github.rest.repos.getCollaboratorPermissionLevel({
        owner,
        repo,
        username: pull.user.login,
      });
      authorHasWrite = reviewDecision.hasWritePermission(data);
    } catch {
      // An unreadable permission leaves the app's verdict without effect.
    }
  }
  const engineeringOwnerOnly =
    authorHasWrite &&
    !isEngineeringOwner(pull, engOwners) &&
    (await changesReactNativeLab({github, owner, repo, pull}));
  return reviewDecision.resolveReviewApprovals({
    reviews,
    headSha: sha,
    headPushedAt: await reviewDecision.readHeadPushedAt({
      github,
      owner,
      repo,
      sha,
    }),
    engOwners,
    designOwners: [],
    reviewApp: app,
    authorHasWrite,
    engineeringOwnerOnly,
  }).codeApproved;
}

/** The label a maintainer adds before a fork's pull request runs CI. */
export const CI_RUN_LABEL = 'ci:run';

/**
 * Whether a maintainer (write access or more) ever added `ci:run` to a pull
 * request. The label may be gone since: a run it admitted stays admitted
 * (spec:AST-030 FR29). A label from a bot or a reader does not count.
 * @param {{github: any, owner: string, repo: string, number: number}} input
 */
export async function maintainerAdmitted({github, owner, repo, number}) {
  const events = await github.paginate(github.rest.issues.listEvents, {
    owner,
    repo,
    issue_number: number,
    per_page: 100,
  });
  const actors = new Set(
    events
      .filter(
        event =>
          event.event === 'labeled' && event.label?.name === CI_RUN_LABEL,
      )
      .map(event => event.actor?.login)
      .filter(Boolean),
  );
  for (const username of actors) {
    try {
      const {data} = await github.rest.repos.getCollaboratorPermissionLevel({
        owner,
        repo,
        username,
      });
      if (reviewDecision.hasWritePermission(data)) return true;
    } catch {
      // An unreadable permission does not admit.
    }
  }
  return false;
}

/**
 * Whether a review-app value turns the app on: exactly one `name[bot]` login,
 * read the way the review decision reads it.
 * @param {string | undefined} value
 * @returns {boolean}
 */
export function reviewAppOn(value) {
  return reviewDecision.normalizeReviewApp(value) !== '';
}

/**
 * Whether a pull request's head may start its heavy suites (the heavy turn
 * only, spec:AST-030 FR20 and DEC-32). It clears no gate: merging still reads
 * `review-required`. An engineering or design owner's approval of that exact
 * head passes it whatever the spec gate says. Otherwise the spec half of the
 * review gate passes at the head, and the review app's latest verdict
 * approves it, when the author has write access or the pull request comes
 * from a fork a maintainer admitted with `ci:run`. In React Native lab the
 * review app's approval does not count for a write-access author who is not
 * an engineering owner, unless a maintainer admitted the fork.
 * The workflow
 * token cannot see a reader's access (a private organization member shows as
 * a contributor), so the maintainer's label is the access signal. The author's
 * own review never counts.
 * @param {{
 *   github: any,
 *   owner: string,
 *   repo: string,
 *   pull: {
 *     number: number,
 *     head: {sha: string, repo?: {full_name?: string} | null},
 *     user?: {login?: string},
 *   },
 *   engOwners: string[],
 *   designOwners?: string[],
 *   reviewApp?: string,
 *   onReason?: (text: string) => void,
 *   onOwnerApproval?: (approvedAt: string) => void,
 * }} input
 */
export async function heavyReviewPasses({
  github,
  owner,
  repo,
  pull,
  engOwners,
  designOwners = [],
  reviewApp = '',
  onReason = () => {},
  onOwnerApproval = () => {},
}) {
  const sha = pull.head.sha;
  const {data: statuses} = await github.rest.repos.listCommitStatusesForRef({
    owner,
    repo,
    ref: sha,
    per_page: 100,
  });
  const author = pull.user?.login?.toLowerCase() ?? '';
  const reviews = (
    await github.paginate(github.rest.pulls.listReviews, {
      owner,
      repo,
      pull_number: pull.number,
      per_page: 100,
    })
  ).filter(review => review.user?.login?.toLowerCase() !== author);
  const app = reviewDecision.normalizeReviewApp(reviewApp);
  let appCounts = false;
  let authorHasWrite = false;
  if (app && author) {
    try {
      const {data} = await github.rest.repos.getCollaboratorPermissionLevel({
        owner,
        repo,
        username: pull.user.login,
      });
      authorHasWrite = reviewDecision.hasWritePermission(data);
    } catch {
      // An unreadable permission leaves the app's verdict to the fork rule.
    }
    appCounts = authorHasWrite;
    if (!appCounts && isForkPull(pull, owner, repo))
      appCounts = await maintainerAdmitted({
        github,
        owner,
        repo,
        number: pull.number,
      });
  }
  // For a write-access author the app's verdict stands in for the code gate,
  // so in React Native lab it counts only when the author is an engineering
  // owner. An admitted fork keeps the app's route, whoever its author is: it
  // starts the suites and clears no gate.
  let engineeringOwnerOnly =
    authorHasWrite &&
    !isEngineeringOwner(pull, engOwners) &&
    (await changesReactNativeLab({github, owner, repo, pull}));
  if (engineeringOwnerOnly && isForkPull(pull, owner, repo))
    engineeringOwnerOnly = !(await maintainerAdmitted({
      github,
      owner,
      repo,
      number: pull.number,
    }));
  const headPushedAt = await reviewDecision.readHeadPushedAt({
    github,
    owner,
    repo,
    sha,
  });
  const approvals = reviewDecision.resolveReviewApprovals({
    reviews,
    headSha: sha,
    headPushedAt,
    engOwners,
    designOwners,
    reviewApp: app,
    authorHasWrite: appCounts,
    engineeringOwnerOnly,
  });
  // An engineering or design owner's approval of this head starts the full
  // suites whatever the spec gate says. The review app's verdict waits for
  // the spec gate.
  if (approvals.codeApprovedBy === 'owner' || approvals.designApproved) {
    onReason('an engineering or design owner approved this head');
    // When the newest owner approval of this head was submitted.
    const owners = new Set([...engOwners, ...designOwners]);
    const approvedAt = reviews
      .filter(
        review =>
          review.commit_id === sha &&
          review.state === 'APPROVED' &&
          owners.has(review.user?.login?.toLowerCase() ?? ''),
      )
      .map(review => review.submitted_at ?? '')
      .sort()
      .at(-1);
    onOwnerApproval(approvedAt ?? '');
    return true;
  }
  if (!reviewDecision.readSpecGate(statuses).satisfied) {
    onReason('the spec gate is not satisfied at this head');
    return false;
  }
  const approved = approvals.codeApproved;
  const appVerdict = engineeringOwnerOnly
    ? "the review app's verdict does not count in React Native lab for this author"
    : `the review app's verdict ${appCounts ? 'counts' : 'does not count'} for this author`;
  onReason(
    approved
      ? 'an approval of this head counts'
      : `no approval of this head since its push (${headPushedAt ?? 'unknown'}) counts; ${app ? appVerdict : 'the review app is off'}`,
  );
  return approved;
}

/**
 * Starts the heavy suites for a pull request whose review passes at its head:
 * re-runs its newest CI run there in full while that run's latest attempt
 * still defers them (a failed-jobs re-run keeps the deferral), unless a push
 * is about to replace that head (`pushPending`). Returns what it did, in
 * words.
 * @param {{
 *   github: any,
 *   owner: string,
 *   repo: string,
 *   pull: {number: number, base?: {ref?: string}, head: {sha: string}, user?: {login?: string}},
 *   engOwners: string[],
 *   designOwners?: string[],
 *   reviewApp?: string,
 * }} input
 */
export async function startHeavy({
  github,
  owner,
  repo,
  pull,
  engOwners,
  designOwners = [],
  reviewApp = '',
}) {
  const sha = pull.head.sha;
  const at = `#${pull.number} at ${sha.slice(0, 8)}`;
  let ownerApprovedAt = '';
  if (
    !(await heavyReviewPasses({
      github,
      owner,
      repo,
      pull,
      engOwners,
      designOwners,
      reviewApp,
      onOwnerApproval: at => (ownerApprovedAt = at),
    }))
  )
    return `${at}: review has not passed`;
  // A draft runs no CI until it is marked ready, which runs every suite.
  if (pull.draft) return `${at}: a draft runs no CI until it is marked ready`;
  const waiting = await pushPending({github, owner, repo, sha});
  if (waiting)
    return `${at}: a push is pending (${waiting.description || 'no reason given'}), so its heavy suites wait for the new head`;
  const {data} = await github.rest.actions.listWorkflowRuns({
    owner,
    repo,
    workflow_id: CI_WORKFLOW,
    event: 'pull_request',
    head_sha: sha,
    per_page: 10,
  });
  const run = [...data.workflow_runs].sort(
    (a, b) =>
      Date.parse(b.created_at) - Date.parse(a.created_at) || b.id - a.id,
  )[0];
  if (run == null) return `${at}: no CI run`;
  if (run.status !== 'completed') return `${at}: run ${run.id} still runs`;
  if (Date.now() - Date.parse(run.created_at) > RERUN_MAX_AGE_MS) {
    const noted = await leaveStaleNote({
      github,
      owner,
      repo,
      number: pull.number,
      run,
    });
    return `${at}: run ${run.id} is from ${run.created_at}, more than ${RERUN_MAX_AGE_MS / 3_600_000} hours ago, so its merge with main is stale. Mark the pull request draft, then ready, to start a fresh run on today's main (no new head, so no new review; a fork head needs its ci:run label first); a push or a main merge also works. It ${noted}.`;
  }
  const {
    data: {jobs},
  } = await github.rest.actions.listJobsForWorkflowRun({
    owner,
    repo,
    run_id: run.id,
    filter: 'latest',
    per_page: 100,
  });
  // An owner's approval also starts a run the per-author caps held: the caps
  // exempt a head an owner approved, so its re-run runs every suite. It does
  // so once per approval: only a held attempt that started before the
  // approval. The re-run's own start is the record that it started.
  const attemptStartedAt = Date.parse(run.run_started_at ?? run.created_at);
  const ownerStartsHeld =
    held(jobs) &&
    Number.isFinite(Date.parse(ownerApprovedAt)) &&
    attemptStartedAt < Date.parse(ownerApprovedAt);
  if (!deferred(jobs) && !ownerStartsHeld)
    return `${at}: run ${run.id} ran its heavy suites`;
  await github.rest.actions.reRunWorkflow({owner, repo, run_id: run.id});
  return `${at}: started run ${run.id} again in full`;
}
