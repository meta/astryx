// Copyright (c) Meta Platforms, Inc. and affiliates.

'use strict';
/* global module */

// Trusted-base helper for review-signal.yml. Keep dependency-free CommonJS.

function isSafeSpace(filePath) {
  return (
    /^packages\/lab\//.test(filePath) ||
    /^apps\/(sandbox|storybook)\//.test(filePath)
  );
}

/**
 * Whether a path is in React Native lab: `packages/react-native/` or
 * `packages/react-native-expo/`. In React Native lab only an engineering
 * owner's approval clears a change; the review app's approval does not.
 */
function isReactNativeLabPath(filePath) {
  return /^packages\/react-native(?:-expo)?\//.test(filePath);
}

/**
 * Whether any of `paths` (both sides of every rename included) is in React
 * Native lab.
 * @param {string[]} paths
 */
function touchesReactNativeLab(paths) {
  return paths.some(
    filePath => typeof filePath === 'string' && isReactNativeLabPath(filePath),
  );
}

// Docs, text, images and fonts, matched by extension; a license or changelog
// only by its exact file name.
const NOT_CODE =
  /(?:\.(?:md|mdx|markdown|txt|png|jpe?g|gif|webp|avif|ico|svg|woff2?|ttf|otf)|\.doc\.mjs|(?:^|\/)(?:LICENSE|CHANGELOG))$/;

/**
 * Whether a design owner's change needs an engineering owner, so the review
 * app's approval does not clear it (spec:AST-030 DEC-36): code in a package
 * other than Core, Lab and the themes, in any language (docs, text files,
 * images, fonts, license and changelog files and templates under
 * `packages/cli/assets/templates/` are not code there), or a file that defines
 * tokens (Core's token files and the syntax token vocabulary,
 * `architecture:theme-tokens`). Any edit to a token file counts, so an added,
 * removed or renamed token never reaches the review app alone.
 * @param {string[]} paths
 */
function designOwnerNeedsEngineer(paths) {
  return paths.some(filePath => {
    if (typeof filePath !== 'string') return false;
    if (
      /^packages\/core\/src\/theme\/(?:data)?[tT]okens\.stylex\.ts$/.test(
        filePath,
      ) ||
      filePath === 'packages/core/src/theme/syntax/tokens.ts'
    )
      return true;
    const pkg = /^packages\/([^/]+)\//.exec(filePath)?.[1];
    return (
      pkg != null &&
      !['core', 'lab', 'themes'].includes(pkg) &&
      !isReactNativeLabPath(filePath) &&
      !filePath.startsWith('packages/cli/assets/templates/') &&
      !NOT_CODE.test(filePath)
    );
  });
}

function classifyReviewSignalPaths(changedFiles) {
  let hasSafeBoundaryRename = false;
  const files = changedFiles.filter(file => {
    if (
      typeof file.previous_filename === 'string' &&
      isSafeSpace(file.filename) !== isSafeSpace(file.previous_filename)
    ) {
      hasSafeBoundaryRename = true;
    }
    const sides = [file.filename, file.previous_filename].filter(
      value => typeof value === 'string' && value.length > 0,
    );
    return sides.length === 0 || !sides.every(isSafeSpace);
  });
  const paths = [
    ...new Set(
      files.flatMap(file =>
        [file.filename, file.previous_filename].filter(
          value => typeof value === 'string' && value.length > 0,
        ),
      ),
    ),
  ];
  return {files, hasSafeBoundaryRename, paths};
}

// GitHub's collaborator-permission API reports `admin`, `write`, `read`, or
// `none`; maintain and custom write-based roles report `write`. Anything else,
// including a missing or malformed response, is not write access.
function hasWritePermission(permissionResponse) {
  const permission = permissionResponse?.permission;
  return permission === 'admin' || permission === 'write';
}

// The review app is configured by its exact GitHub login (for example
// `name[bot]`). An unset or malformed value disables the review-app path.
function normalizeReviewApp(value) {
  const login = String(value ?? '')
    .trim()
    .toLowerCase();
  return /^[a-z0-9][a-z0-9-]*\[bot\]$/.test(login) ? login : '';
}

/**
 * When a head was pushed: the later of its commit's committer date and the
 * creation of its first check suite, as GitHub reports them; null when either
 * cannot be read. GitHub re-binds older reviews to a new head (their
 * `commit_id` names the new head), so only a review submitted at or after
 * this time reviewed the head.
 * @param {{github: any, owner: string, repo: string, sha: string}} input
 * @returns {Promise<string | null>}
 */
async function readHeadPushedAt({github, owner, repo, sha}) {
  try {
    const {data: commit} = await github.rest.repos.getCommit({
      owner,
      repo,
      ref: sha,
    });
    const committed = commit?.commit?.committer?.date;
    if (!committed || !Number.isFinite(Date.parse(committed))) return null;
    const {data: suites} = await github.rest.checks.listSuitesForRef({
      owner,
      repo,
      ref: sha,
      per_page: 100,
    });
    const created = (suites?.check_suites ?? [])
      .map(suite => suite.created_at)
      .filter(at => Number.isFinite(Date.parse(at ?? '')))
      .sort((a, b) => Date.parse(a) - Date.parse(b))[0];
    return created && Date.parse(created) > Date.parse(committed)
      ? created
      : committed;
  } catch {
    return null;
  }
}

/**
 * The code and design review state of a head from its reviews. A review
 * counts only when it names the head and was submitted at or after
 * `headPushedAt` (readHeadPushedAt); without a push time no review counts.
 * `engineeringOwnerOnly` marks a change only an engineering owner clears (a
 * change in React Native lab, touchesReactNativeLab): the review app's verdict
 * then has no effect.
 */
function resolveReviewApprovals({
  reviews,
  headSha,
  headPushedAt,
  engOwners,
  designOwners,
  reviewApp = '',
  authorHasWrite = false,
  engineeringOwnerOnly = false,
}) {
  const app = normalizeReviewApp(reviewApp);
  const pushedAt = Date.parse(headPushedAt ?? '');
  const latestByUser = new Map();
  let appState = null;
  for (const review of reviews) {
    const login = review.user?.login?.toLowerCase();
    if (
      !login ||
      review.commit_id !== headSha ||
      // A review submitted before the head was pushed is a re-bound review
      // of an older head.
      !Number.isFinite(pushedAt) ||
      !(Date.parse(review.submitted_at ?? '') >= pushedAt) ||
      review.state === 'COMMENTED' ||
      !['APPROVED', 'CHANGES_REQUESTED', 'DISMISSED'].includes(review.state)
    ) {
      continue;
    }
    if (app && login === app) {
      // Only the app itself can author a review under its `[bot]` login, but
      // also require GitHub's Bot account type so a lookalike never counts.
      if (review.user?.type === 'Bot') appState = review.state;
      continue;
    }
    latestByUser.set(login, review.state);
  }

  let ownerApproved = false;
  let designApproved = false;
  let ownerWithdrawn = false;
  let ownerRejecter = null;
  for (const [login, state] of latestByUser) {
    if (state === 'APPROVED') {
      if (engOwners.includes(login)) ownerApproved = true;
      if (designOwners.includes(login)) designApproved = true;
      continue;
    }
    if (
      (state === 'CHANGES_REQUESTED' || state === 'DISMISSED') &&
      engOwners.includes(login)
    ) {
      ownerWithdrawn = true;
      if (state === 'CHANGES_REQUESTED') ownerRejecter ??= login;
    }
  }

  // The review app decides the engineering gate only for a write-access
  // author, only by its latest exact-head verdict, never over an engineering
  // owner's exact-head request for changes, and never in React Native lab,
  // where only an engineering owner clears a change.
  const appCounts =
    Boolean(app) && authorHasWrite === true && engineeringOwnerOnly !== true;
  const appApproved = appCounts && appState === 'APPROVED' && !ownerWithdrawn;
  const appWithdrawn =
    appCounts && (appState === 'CHANGES_REQUESTED' || appState === 'DISMISSED');
  const codeApproved = ownerApproved || appApproved;
  let codeApprovedBy = null;
  if (ownerApproved) codeApprovedBy = 'owner';
  else if (appApproved) codeApprovedBy = 'review-app';
  // A request for changes at this head rejects it until an approval that
  // counts outranks it; a dismissal only withdraws an approval.
  let codeRejectedBy = null;
  if (!codeApproved) {
    if (ownerRejecter) codeRejectedBy = `@${ownerRejecter}`;
    else if (appCounts && appState === 'CHANGES_REQUESTED')
      codeRejectedBy = 'the review app';
  }
  return {
    codeApproved,
    codeApprovedBy,
    codeWithdrawn: !codeApproved && (ownerWithdrawn || appWithdrawn),
    codeRejectedBy,
    designApproved,
  };
}

/**
 * The review app's requests for changes that an engineering owner's approval
 * of the current head outranks, as review ids to dismiss. An approval counts
 * when it names the head, was submitted at or after `headPushedAt`
 * (readHeadPushedAt), and is not the author's. Nothing is named while an
 * engineering owner's request for changes is newer than that approval, or
 * without a review app or a push time. Only the app's own requests submitted
 * up to the approval are named; a person's review is never named.
 * @returns {number[]}
 */
function reviewAppRequestsToDismiss({
  reviews,
  headSha,
  headPushedAt,
  engOwners,
  author,
  reviewApp,
}) {
  const app = normalizeReviewApp(reviewApp);
  const pushedAt = Date.parse(headPushedAt ?? '');
  if (!app || !Number.isFinite(pushedAt)) return [];
  const owners = new Set(engOwners.map(login => login.toLowerCase()));
  const authorLogin = String(author ?? '').toLowerCase();
  const submittedAt = review => Date.parse(review.submitted_at ?? '');
  const byOwner = review => {
    const login = review.user?.login?.toLowerCase();
    return Boolean(login) && login !== authorLogin && owners.has(login);
  };
  const approvals = reviews
    .filter(
      review =>
        byOwner(review) &&
        review.state === 'APPROVED' &&
        review.commit_id === headSha &&
        submittedAt(review) >= pushedAt,
    )
    .map(submittedAt);
  if (approvals.length === 0) return [];
  const approvedAt = Math.max(...approvals);
  if (
    reviews.some(
      review =>
        byOwner(review) &&
        review.state === 'CHANGES_REQUESTED' &&
        submittedAt(review) > approvedAt,
    )
  ) {
    return [];
  }
  return reviews
    .filter(
      review =>
        review.user?.login?.toLowerCase() === app &&
        review.user?.type === 'Bot' &&
        review.state === 'CHANGES_REQUESTED' &&
        submittedAt(review) <= approvedAt,
    )
    .map(review => review.id);
}

/**
 * Whether an owner removed an advisory label at the current head: since the
 * head reached the pull request, the last add or removal of `label` is a
 * removal by an engineering or design owner. A pushed commit carries its
 * committer date, not its push time, so the head's arrival is the earliest
 * trusted `review-required` status on it, which review-signal writes for every
 * new head, or a later force push that names it. With no such status the
 * head's arrival is unknown, and the removal does not count. Then the owner
 * has seen this head, and the label is not added back to it. A later head is
 * judged again from its own arrival. A head another pull request already gated
 * has an earlier status than its arrival here, so it relies on the run that
 * brings it adding the label (see the label step in review-signal.yml).
 * @param {object} options
 * @param {Array<{event?: string, actor?: {login?: string}, label?: {name?: string}, created_at?: string}>} options.events
 *   the pull request's timeline
 * @param {Array<{context?: string, creator?: {login?: string}, created_at?: string}>} options.headStatuses
 *   the commit statuses on the current head
 * @param {string} options.label
 * @param {string[]} options.owners lowercase logins
 * @param {string} options.headSha the current head commit
 * @returns {{removedAtHead: boolean, by: string | null}}
 */
function ownerRemovedLabelAtHead({
  events,
  headStatuses,
  label,
  owners,
  headSha,
}) {
  const arrivals = trustedStatuses(headStatuses, REVIEW_GATE_CONTEXT)
    .map(status => Date.parse(status.created_at ?? ''))
    .filter(Number.isFinite);
  if (arrivals.length === 0) return {removedAtHead: false, by: null};
  // A head that left and came back (A, then B, then A again) arrived again
  // when it came back; its first status is from its first time. A force push
  // to this head says when. When the newest force push since that status
  // names another commit, the head came back by a plain push, which leaves no
  // event, so its arrival is unknown and the removal does not count.
  const firstArrival = Math.min(...arrivals);
  const forcePushes = events
    .filter(event => event.event === 'head_ref_force_pushed')
    .map(event => ({
      at: Date.parse(event.created_at ?? ''),
      sha: event.commit_id,
    }))
    .filter(({at}) => Number.isFinite(at) && at > firstArrival)
    .sort((a, b) => a.at - b.at);
  const lastForcePush = forcePushes.at(-1);
  if (lastForcePush && lastForcePush.sha !== headSha) {
    return {removedAtHead: false, by: null};
  }
  const arrived = lastForcePush?.at ?? firstArrival;
  // The last add or removal of the label since the head arrived decides: an
  // owner's removal holds it off; any later add, an owner's included, ends
  // that, so a later removal by someone who is not an owner adds it again.
  const changes = events
    .filter(
      event =>
        (event.event === 'labeled' || event.event === 'unlabeled') &&
        event.label?.name === label,
    )
    .map(event => ({event, at: Date.parse(event.created_at ?? '')}))
    .filter(({at}) => Number.isFinite(at) && at > arrived)
    .sort((a, b) => a.at - b.at);
  let removedAtHead = false;
  let by = null;
  for (const {event} of changes) {
    const login = event.actor?.login?.toLowerCase();
    if (event.event === 'labeled') {
      removedAtHead = false;
      by = null;
    } else if (login && owners.includes(login)) {
      removedAtHead = true;
      by = login;
    }
  }
  return {removedAtHead, by};
}

// A pull request the review app opens is the app's own work, which it cannot
// approve: its code review is a trainer pass, an engineering owner's approval
// of its exact head. Other bots stay exempt.
// The success text an engineering owner's exact-head approval leaves. It is
// review-clear's own, so review-clear re-gates it when that approval is
// withdrawn or dismissed.
const OWNER_CLEARED_TEXT = 'Cleared by code-owner approval.';
const TRAINER_WAITING_TEXT =
  "Waiting on code review: a trainer pass, an engineering owner's approval of this exact head.";

/** Whether a pull request's author is the review app named in `REVIEW_APP`. */
function needsTrainerPass({author, reviewApp}) {
  const app = normalizeReviewApp(reviewApp);
  return app !== '' && String(author ?? '').toLowerCase() === app;
}

/** Whether an engineering owner's latest exact-head review approves. */
function trainerPassed({reviews, headSha, headPushedAt, engOwners}) {
  return resolveReviewApprovals({
    reviews,
    headSha,
    headPushedAt,
    engOwners,
    designOwners: [],
  }).codeApproved;
}

// One review gate (architecture:knowledge-contracts DEC-14, spec:AST-030
// FR15): every writer of `review-required` composes code review and the spec
// half that `spec-owner-approval` mirrors.

const REVIEW_GATE_CONTEXT = 'review-required';
const SPEC_GATE_CONTEXT = 'spec-owner-approval';
const TRUSTED_STATUS_CREATOR = 'github-actions[bot]';
const SPEC_WAITING_PREFIX = '⏳ Waiting for human spec approval: ';
const SPEC_WAITING_TEXT = {
  eng: `${SPEC_WAITING_PREFIX}an eng owner can reply /approve-spec <sha>`,
  design: `${SPEC_WAITING_PREFIX}a design or eng owner can reply /approve-spec <sha>`,
  // An owner's request for changes on the current content holds the gate.
  held: login =>
    `${SPEC_WAITING_PREFIX}@${login} requested changes and can reply /approve-spec <sha>`,
};
const SPEC_MIRROR_PREFIX = 'Mirrors review-required · spec ';
const SPEC_RECONCILING_PREFIX = 'Reconciling exact head ';
const SPEC_CHECKING_TEXT = '⏳ Checking for spec changes…';
// An owner approval on this head that a running reconcile checks again.
const SPEC_CARRIED_TEXT = '⏳ Spec approval carried (verifying)';
// What a code wait adds for a spec half that is not satisfied.
const SPEC_SUFFIX = {
  waiting: ' (+ spec approval)',
  checking: ' (+ spec check)',
  carried: ' · spec approval carried (verifying)',
};
// A run over the spec-owner job's request budget decides nothing; a
// maintainer's dispatch decides (spec:AST-030 FR15).
const SPEC_TOO_LARGE_TEXT =
  '⏳ Too large to reconcile automatically: a maintainer can run the Review signal workflow for this PR';
const CODE_WAITING_PREFIX = 'Waiting on code review';
// A request for changes at the head fails the gate (spec:AST-030 FR15).
const CODE_REJECTED_PREFIX = 'Changes requested by ';

/** The code half's text while a request for changes rejects the head. */
function rejectedDescription(by) {
  return `${CODE_REJECTED_PREFIX}${by} at this version.`.slice(0, 140);
}
const REVIEW_COMPLETE = 'Review complete.';

// GitHub lists a ref's statuses newest first.
function trustedStatuses(statuses, contextName) {
  return (statuses ?? []).filter(
    status =>
      status.context === contextName &&
      status.creator?.login === TRUSTED_STATUS_CREATOR,
  );
}

function isOwnerApproval(status) {
  const description = status.description ?? '';
  return (
    status.state === 'success' &&
    description.startsWith(SPEC_MIRROR_PREFIX) &&
    /^ok \(.+\)$/.test(description.slice(SPEC_MIRROR_PREFIX.length))
  );
}

/**
 * The spec half, from the newest trusted `spec-owner-approval`. With none yet
 * (or a failed read) it fails closed; the spec-owner job composes on publish.
 * While a run decides a head again, an owner approval of that head shows as
 * carried, but the half stays unsatisfied until the run decides.
 */
function readSpecGate(statuses) {
  const specStatuses = trustedStatuses(statuses, SPEC_GATE_CONTEXT);
  const status = specStatuses[0];
  if (!status)
    return {known: false, satisfied: false, text: SPEC_CHECKING_TEXT};
  if ((status.description ?? '').startsWith(SPEC_RECONCILING_PREFIX)) {
    const decided = specStatuses.find(earlier =>
      (earlier.description ?? '').startsWith(SPEC_MIRROR_PREFIX),
    );
    if (decided && isOwnerApproval(decided)) {
      return {
        known: true,
        satisfied: false,
        carried: true,
        text: SPEC_CARRIED_TEXT,
        url: status.target_url,
      };
    }
    // No decision yet, or one that needed no owner approval: ask nothing.
    if (!decided || decided.state === 'success') {
      return {
        known: false,
        satisfied: false,
        text: SPEC_CHECKING_TEXT,
        url: status.target_url,
      };
    }
  }
  return {...readSpecStatus(status), url: status.target_url};
}

function readSpecStatus(status) {
  const description = status.description ?? '';
  if (description.startsWith(SPEC_MIRROR_PREFIX)) {
    const rest = description.slice(SPEC_MIRROR_PREFIX.length);
    const holder = rest.match(/^waiting \(changes @([\w-]+)\)/)?.[1];
    if (holder) {
      return {
        known: true,
        satisfied: false,
        text: SPEC_WAITING_TEXT.held(holder),
      };
    }
    if (rest.startsWith('too large')) {
      return {known: true, satisfied: false, text: SPEC_TOO_LARGE_TEXT};
    }
    if (rest.startsWith('waiting (design)')) {
      return {known: true, satisfied: false, text: SPEC_WAITING_TEXT.design};
    }
    if (rest.startsWith('waiting')) {
      return {known: true, satisfied: false, text: SPEC_WAITING_TEXT.eng};
    }
    const approvers = rest.match(/^ok \((.+)\)$/)?.[1];
    if (approvers && status.state === 'success') {
      return {
        known: true,
        satisfied: true,
        text: `✅ Spec approved by ${approvers}`,
      };
    }
  }
  // An earlier gate's status: success counts; anything else is re-read.
  return status.state === 'success'
    ? {known: true, satisfied: true, text: null}
    : {known: true, satisfied: false, text: SPEC_CHECKING_TEXT};
}

function parseCodeGate(status) {
  const description = status.description ?? '';
  if (
    status.state === 'failure' &&
    description.startsWith(CODE_REJECTED_PREFIX)
  ) {
    return {gated: true, rejected: true, description};
  }
  if (status.state === 'success') {
    // Drop a spec approval this gate already carries.
    const code = description.replace(/^✅ Spec approved by [^·]+ · /, '');
    return {gated: false, description: code};
  }
  if (description.startsWith(CODE_WAITING_PREFIX)) {
    const suffix = Object.values(SPEC_SUFFIX).find(text =>
      description.endsWith(text),
    );
    return {
      gated: true,
      description: suffix ? description.slice(0, -suffix.length) : description,
    };
  }
  return {gated: false, description: REVIEW_COMPLETE};
}

/**
 * The code half of `review-required`, from the newest status carrying one
 * (spec waits and the `Review complete.` placeholder carry none). A newer spec
 * wait means satisfied code review; `{latest: false}` skips that, for
 * review-clear's ownership check.
 */
function readCodeGate(statuses, {latest = true} = {}) {
  const gates = (statuses ?? []).filter(
    gate =>
      gate.context === REVIEW_GATE_CONTEXT &&
      gate.creator?.login === TRUSTED_STATUS_CREATOR,
  );
  if (gates.length === 0) return null;
  const coded = gates.find(gate => {
    const description = gate.description ?? '';
    return !(
      description.startsWith(SPEC_WAITING_PREFIX) ||
      description === SPEC_CHECKING_TEXT ||
      parseCodeGate(gate).description === REVIEW_COMPLETE
    );
  });
  const code = coded ? parseCodeGate(coded) : null;
  if (!latest || coded === gates[0]) {
    return code ?? {gated: false, description: REVIEW_COMPLETE};
  }
  return {
    gated: false,
    description: code && !code.gated ? code.description : REVIEW_COMPLETE,
  };
}

/**
 * The one review gate: code review leads; success needs both. It is red only
 * while a request for changes rejects the head.
 */
function composeReviewGate({codeGated, codeDescription, spec, codeRejected}) {
  if (codeGated && codeRejected) {
    return {state: 'failure', description: codeDescription.slice(0, 140)};
  }
  if (codeGated) {
    let suffix = '';
    // A spec half not decided yet asks nothing of the owners.
    if (spec && !spec.satisfied) {
      if (spec.carried) suffix = SPEC_SUFFIX.carried;
      else if (spec.known === false) suffix = SPEC_SUFFIX.checking;
      else suffix = SPEC_SUFFIX.waiting;
    }
    const withSpec = `${codeDescription}${suffix}`;
    return {
      state: 'pending',
      description: (withSpec.length <= 140 ? withSpec : codeDescription).slice(
        0,
        140,
      ),
    };
  }
  if (spec && !spec.satisfied) {
    // The spec decision's run is where the command to copy lives.
    return {state: 'pending', description: spec.text, target_url: spec.url};
  }
  const done = codeDescription || REVIEW_COMPLETE;
  const withSpec = spec?.text ? `${spec.text} · ${done}` : done;
  return {
    state: 'success',
    description: withSpec.length <= 140 ? withSpec : (spec?.text ?? done),
  };
}

module.exports = {
  designOwnerNeedsEngineer,
  CODE_REJECTED_PREFIX,
  rejectedDescription,
  REVIEW_GATE_CONTEXT,
  SPEC_GATE_CONTEXT,
  SPEC_MIRROR_PREFIX,
  SPEC_RECONCILING_PREFIX,
  SPEC_TOO_LARGE_TEXT,
  SPEC_WAITING_TEXT,
  OWNER_CLEARED_TEXT,
  TRAINER_WAITING_TEXT,
  classifyReviewSignalPaths,
  composeReviewGate,
  readCodeGate,
  readSpecGate,
  hasWritePermission,
  isReactNativeLabPath,
  isSafeSpace,
  needsTrainerPass,
  normalizeReviewApp,
  ownerRemovedLabelAtHead,
  readHeadPushedAt,
  resolveReviewApprovals,
  reviewAppRequestsToDismiss,
  touchesReactNativeLab,
  trainerPassed,
};
