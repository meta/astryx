// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Review signal workflow contracts, including executable helper loading.
 * @input The actual privileged script, trusted helper bytes, and stub GitHub APIs.
 * @output Ref-provenance, fail-closed, and unchanged review-routing assertions.
 * @position Node regression coverage for review-signal.yml.
 */

import {Buffer} from 'node:buffer';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import path from 'node:path';
import {describe, expect, it, vi} from 'vitest';
import YAML from 'yaml';

const {TRAINER_WAITING_TEXT} = createRequire(import.meta.url)(
  './review-signal-decision.cjs',
);

// The raw file host is offline here, so jobs read their helpers through the API.
vi.stubGlobal('fetch', async () => {
  throw new Error('offline');
});

const root = path.resolve(import.meta.dirname, '../..');
const workflow = fs.readFileSync(
  path.join(root, '.github/workflows/review-signal.yml'),
  'utf8',
);
const parsed = YAML.parse(workflow);
const script = parsed.jobs.flag.steps.find(
  step => step.name === 'Detect signals and route',
).with.script;
const HELPER_PATH = '.github/scripts/review-signal-decision.cjs';
const BACKOFF_PATH = '.github/scripts/lib/rate-limit-backoff.cjs';
const FILES_HELPER_PATH = '.github/scripts/review-signal-files.cjs';
const WORKFLOW_SHA = '1'.repeat(40);
const OLD_BASE = '2'.repeat(40);
// Each head was pushed at PUSHED_AT (its first check suite); reviews come after.
const PUSHED_AT = '2026-11-20T10:00:00Z';
const REVIEWED_AT = '2026-11-20T11:00:00Z';
const HEAD = '3'.repeat(40);

async function runSignal({
  eventName = 'workflow_dispatch',
  // A pull_request_target event's action (opened, synchronize, …).
  action,
  baseSha = OLD_BASE,
  backfill = false,
  helperMissing = false,
  reviews = [],
  reviewApp = '',
  permission = 'write',
  rateRemaining = 5000,
  batch = '',
  draft = false,
  commenter = 'engineer',
  engOwners = '@engineer',
  commentBody = `/approve-spec ${HEAD}`,
  // The pull request's timeline, oldest first; an Error makes the read fail.
  timeline = [],
  author = {login: 'contributor', type: 'User'},
  // More files than a compare names, and the head the pull request points at
  // when its live file list has been read.
  changedFiles = 1,
  liveHead = HEAD,
  // The pull request's changed files, as both the compare and the file list
  // name them.
  files = [{filename: 'README.md', status: 'modified'}],
  // What `git diff --name-status -z` prints for a pull request read from git.
  gitOutput = '',
  // The error a failing git fetch throws, as @actions/exec does on a nonzero
  // exit (null: every git call succeeds).
  gitFetchError = null,
  // The pull request's comments, oldest first.
  comments = [],
  // An Error deleteComment throws (a comment another run removed first).
  deleteCommentError = null,
  // Errors the comment read and the comment create throw.
  listCommentsError = null,
  createCommentError = null,
  // The compare diff text, and each file's bytes at the base and the head.
  diff = '',
  sources = {},
  // The spec-owner job's decision for a PR that changes no spec record.
  specStatuses = [
    {
      context: 'spec-owner-approval',
      state: 'success',
      description: 'Mirrors review-required · spec ok',
      creator: {login: 'github-actions[bot]'},
    },
  ],
} = {}) {
  const pr = {
    number: 42,
    user: author,
    base: {sha: baseSha, ref: 'main', repo: {full_name: 'meta/astryx'}},
    head: {sha: HEAD, ref: 'feature', repo: {full_name: 'meta/astryx'}},
    changed_files: changedFiles,
    draft,
    labels: [{name: 'needs:code-review'}, {name: 'community'}],
  };
  const mutations = {
    createCommitStatus: vi.fn(),
    addLabels: vi.fn(),
    removeLabel: vi.fn(),
    requestReviewers: vi.fn(),
    updateCheck: vi.fn(),
    graphql: vi.fn(),
    createComment: vi.fn(),
    updateComment: vi.fn(),
    deleteComment: vi.fn(),
  };
  const getContent = vi.fn(async ({path: filePath, ref}) => {
    if (filePath === BACKOFF_PATH) {
      if (ref !== WORKFLOW_SHA) {
        throw new Error(`Unexpected content read: ${ref}:${filePath}`);
      }
    } else if (filePath === FILES_HELPER_PATH) {
      if (ref !== WORKFLOW_SHA) {
        throw new Error(`Unexpected content read: ${ref}:${filePath}`);
      }
    } else if (filePath === HELPER_PATH) {
      if (ref !== WORKFLOW_SHA || helperMissing) {
        throw Object.assign(new Error('Not Found'), {status: 404});
      }
    } else if (sources[filePath] && (ref === baseSha || ref === HEAD)) {
      const text = sources[filePath][ref === baseSha ? 'base' : 'head'];
      return {
        data: {type: 'file', content: Buffer.from(text).toString('base64')},
      };
    } else if (
      filePath !== '.github/scripts/lib/classify-visual.js' ||
      ref !== baseSha
    ) {
      throw new Error(`Unexpected content read: ${ref}:${filePath}`);
    }
    return {
      data: {
        type: 'file',
        content: Buffer.from(
          fs.readFileSync(path.join(root, filePath)),
        ).toString('base64'),
      },
    };
  });
  const github = {
    paginate: async (method, options) => (await method(options)).data,
    request: vi.fn(async () => ({data: diff})),
    graphql: mutations.graphql,
    rest: {
      pulls: {
        get: vi.fn(async () => ({
          data: {...pr, head: {...pr.head, sha: liveHead}},
        })),
        // Like GitHub's list endpoint, the listed PR omits changed_files.
        list: vi.fn(async () => ({data: [{...pr, changed_files: undefined}]})),
        listFiles: vi.fn(async () => ({data: files})),
        listReviews: async () => ({data: reviews}),
        requestReviewers: mutations.requestReviewers,
      },
      repos: {
        getCommit: async () => ({
          data: {commit: {committer: {date: '2026-11-19T08:00:00Z'}}},
        }),
        getContent,
        compareCommitsWithBasehead: vi.fn(async () => ({
          data: {files, merge_base_commit: {sha: baseSha}},
        })),
        createCommitStatus: mutations.createCommitStatus,
        listCommitStatusesForRef: vi.fn(async () => ({
          data:
            typeof specStatuses === 'function' ? specStatuses() : specStatuses,
        })),
        getCollaboratorPermissionLevel: vi.fn(async () => {
          if (permission instanceof Error) throw permission;
          return {data: {permission}};
        }),
      },
      issues: {
        addLabels: mutations.addLabels,
        removeLabel: mutations.removeLabel,
        listComments: vi.fn(async () => {
          if (listCommentsError) throw listCommentsError;
          return {data: comments};
        }),
        createComment: vi.fn(async input => {
          mutations.createComment(input);
          if (createCommentError) throw createCommentError;
        }),
        updateComment: mutations.updateComment,
        deleteComment: vi.fn(async input => {
          mutations.deleteComment(input);
          if (deleteCommentError) throw deleteCommentError;
        }),
        listEventsForTimeline: vi.fn(async () => {
          if (timeline instanceof Error) throw timeline;
          return {data: timeline};
        }),
      },
      rateLimit: {
        get: vi.fn(async () => ({
          data: {
            resources: {
              core: {remaining: rateRemaining, limit: 5000, reset: 1793412000},
            },
          },
        })),
      },
      checks: {
        listSuitesForRef: async () => ({
          data: {check_suites: [{created_at: PUSHED_AT}]},
        }),
        listForRef: async () => ({data: {check_runs: []}}),
        update: mutations.updateCheck,
      },
    },
  };
  const summaryLines = [];
  const summary = {
    addRaw: vi.fn(text => {
      summaryLines.push(text);
      return summary;
    }),
    write: vi.fn(async () => summary),
  };
  const core = {info: vi.fn(), warning: vi.fn(), setFailed: vi.fn(), summary};
  const exec = {
    getExecOutput: vi.fn(async (command, args) => {
      if (gitFetchError !== null && args.includes('fetch')) {
        return {exitCode: 128, stdout: '', stderr: `${gitFetchError}\n`};
      }
      return {
        exitCode: 0,
        stdout: args.includes('diff') ? gitOutput : '',
        stderr: '',
      };
    }),
  };
  const execute = new Function(
    'github',
    'context',
    'core',
    'process',
    'Buffer',
    'exec',
    `return (async () => {\n${script}\n})();`,
  );
  await execute(
    github,
    {
      repo: {owner: 'meta', repo: 'astryx'},
      sha: WORKFLOW_SHA,
      eventName,
      payload:
        eventName === 'workflow_dispatch'
          ? {inputs: {pr: backfill ? '' : '42', batch}}
          : eventName === 'issue_comment'
            ? {
                issue: {number: 42, pull_request: {}},
                comment: {user: {login: commenter}, body: commentBody},
              }
            : {action, pull_request: pr},
    },
    core,
    {
      env: {
        ...parsed.env,
        ENG_OWNERS: engOwners,
        DESIGN_OWNERS: '@designer',
        REVIEW_APP: reviewApp,
      },
    },
    Buffer,
    exec,
  );
  return {github, core, mutations, getContent, exec, summaryLines};
}

function expectTrustedHelperRead(getContent) {
  expect(
    getContent.mock.calls
      .map(([input]) => input)
      .filter(input => input.path === HELPER_PATH),
  ).toEqual([
    {
      owner: 'meta',
      repo: 'astryx',
      ref: WORKFLOW_SHA,
      path: HELPER_PATH,
    },
  ]);
}

describe('review-signal trusted helper ref', () => {
  it('only runs the helper-loading job in trusted execution contexts', () => {
    expect(parsed.jobs.flag.if.trim().replace(/\s+/g, ' ')).toBe(
      "github.event_name == 'pull_request_target' || github.event_name == 'workflow_dispatch' || (github.event_name == 'issue_comment' && github.event.issue.pull_request != null && (startsWith(github.event.comment.body, '/approve-spec') || startsWith(github.event.comment.body, '/revoke-spec')))",
    );
    expect(
      parsed.jobs.flag.steps.some(step =>
        step.uses?.startsWith('actions/checkout@'),
      ),
    ).toBe(false);
  });

  it.each([
    ['old-base dispatch', {eventName: 'workflow_dispatch'}],
    ['old-base backfill', {eventName: 'workflow_dispatch', backfill: true}],
    [
      'current-base dispatch',
      {eventName: 'workflow_dispatch', baseSha: WORKFLOW_SHA},
    ],
    ['old-base PR event', {eventName: 'pull_request_target'}],
    [
      'current-base PR event',
      {eventName: 'pull_request_target', baseSha: WORKFLOW_SHA},
    ],
  ])(
    'loads the helper from the workflow SHA for %s',
    async (_name, options) => {
      const h = await runSignal(options);
      expectTrustedHelperRead(h.getContent);
      expect(h.core.setFailed).not.toHaveBeenCalled();
      expect(h.core.warning).not.toHaveBeenCalled();
      expect(h.mutations.createCommitStatus).toHaveBeenCalledExactlyOnceWith({
        owner: 'meta',
        repo: 'astryx',
        sha: HEAD,
        context: 'review-required',
        state: 'pending',
        description: 'Waiting on code review: community contribution',
      });
      if (options.eventName === 'workflow_dispatch') {
        // A backfill lists the open PRs, then reads each in full.
        if (options.backfill) {
          expect(h.github.rest.pulls.list).toHaveBeenCalledOnce();
        }
        expect(h.github.rest.pulls.get).toHaveBeenCalledOnce();
      } else {
        expect(h.github.rest.pulls.get).not.toHaveBeenCalled();
      }
    },
  );

  it.each([
    ['its batch', {batch: '1/2'}, true],
    ['another batch', {batch: '2/2'}, false],
    ['a draft', {draft: true}, false],
  ])(
    'a backfill flags a PR in %s only when it should',
    async (_name, options, flagged) => {
      const h = await runSignal({
        eventName: 'workflow_dispatch',
        backfill: true,
        ...options,
      });
      expect(h.core.setFailed).not.toHaveBeenCalled();
      expect(h.mutations.createCommitStatus).toHaveBeenCalledTimes(
        flagged ? 1 : 0,
      );
    },
  );

  it('refuses a malformed batch before reading any PR', async () => {
    const h = await runSignal({
      eventName: 'workflow_dispatch',
      backfill: true,
      batch: '3/2',
    });
    expect(h.core.setFailed).toHaveBeenCalledExactlyOnceWith(
      'batch must be k/n with 1 <= k <= n; got "3/2".',
    );
    expect(h.github.rest.pulls.get).not.toHaveBeenCalled();
  });

  it('stops a backfill before the token runs low, and says so', async () => {
    const h = await runSignal({
      eventName: 'workflow_dispatch',
      backfill: true,
      rateRemaining: 1000,
    });
    expect(h.core.setFailed).toHaveBeenCalledExactlyOnceWith(
      expect.stringContaining(
        'Backfill stopped before PR #42 (1 left): 1000 of 5000',
      ),
    );
    expect(h.github.rest.pulls.get).not.toHaveBeenCalled();
    expect(h.mutations.createCommitStatus).not.toHaveBeenCalled();
  });

  it.each(['workflow_dispatch', 'pull_request_target'])(
    'fails closed if the helper is missing at the workflow SHA for %s',
    async eventName => {
      const h = await runSignal({eventName, helperMissing: true});
      expectTrustedHelperRead(h.getContent);
      expect(h.core.warning).toHaveBeenCalledWith(
        'Failed to flag PR #42: Not Found',
      );
      expect(h.core.setFailed).toHaveBeenCalledExactlyOnceWith(
        'One or more PRs failed to flag; see warnings.',
      );
      expect(h.github.rest.pulls.listFiles).not.toHaveBeenCalled();
      for (const mutation of Object.values(h.mutations)) {
        expect(mutation).not.toHaveBeenCalled();
      }
    },
  );

  it.each([
    [OLD_BASE, 'pending'],
    [HEAD, 'success'],
  ])(
    'keeps approval bound to the current PR head, not the helper ref (%s)',
    async (reviewedSha, state) => {
      const h = await runSignal({
        reviews: [
          {
            user: {login: 'engineer'},
            state: 'APPROVED',
            commit_id: reviewedSha,
            submitted_at: REVIEWED_AT,
          },
        ],
      });
      expectTrustedHelperRead(h.getContent);
      expect(h.core.setFailed).not.toHaveBeenCalled();
      expect(h.mutations.createCommitStatus).toHaveBeenCalledWith(
        expect.objectContaining({sha: HEAD, state}),
      );
    },
  );
});

describe("an engineering owner's owner command re-evaluates the code half (spec:AST-030 FR15)", () => {
  const approved = [
    {
      user: {login: 'engineer'},
      state: 'APPROVED',
      commit_id: HEAD,
      submitted_at: REVIEWED_AT,
    },
  ];

  it("clears a fork's code-only gate when the owner approved the exact head and then comments", async () => {
    const h = await runSignal({eventName: 'issue_comment', reviews: approved});
    expectTrustedHelperRead(h.getContent);
    expect(h.core.setFailed).not.toHaveBeenCalled();
    expect(h.github.rest.pulls.get).toHaveBeenCalledExactlyOnceWith({
      owner: 'meta',
      repo: 'astryx',
      pull_number: 42,
    });
    expect(h.mutations.createCommitStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        sha: HEAD,
        context: 'review-required',
        state: 'success',
      }),
    );
    expect(h.mutations.removeLabel).toHaveBeenCalledWith(
      expect.objectContaining({name: 'needs:code-review'}),
    );
  });

  it('keeps the gate pending when the approval is on an older head', async () => {
    const h = await runSignal({
      eventName: 'issue_comment',
      reviews: [{...approved[0], commit_id: OLD_BASE}],
    });
    expect(h.mutations.createCommitStatus).toHaveBeenCalledWith(
      expect.objectContaining({sha: HEAD, state: 'pending'}),
    );
  });

  it("changes nothing for a command from someone who isn't an engineering owner", async () => {
    const h = await runSignal({
      eventName: 'issue_comment',
      commenter: 'contributor',
      reviews: approved,
    });
    expect(h.github.rest.pulls.get).not.toHaveBeenCalled();
    for (const mutation of Object.values(h.mutations)) {
      expect(mutation).not.toHaveBeenCalled();
    }
  });

  it('fails closed when the engineering owner list is unset, never a silent no-op', async () => {
    await expect(
      runSignal({eventName: 'issue_comment', engOwners: '', reviews: approved}),
    ).rejects.toThrow(/Owner variable ENG_OWNERS is empty or unset/);
  });

  it("never cancels a pull request event's run: a command run has its own group", () => {
    const group = parsed.jobs.flag.concurrency.group;
    expect(group).toContain(
      "github.event_name == 'issue_comment' && format('command-{0}', github.run_id)",
    );
    expect(group).not.toContain('github.event.issue.number');
    expect(parsed.jobs.flag.concurrency['cancel-in-progress']).toBe(true);
  });

  it('starts no runner for a comment that is not an owner command, and runs no pull-request code', () => {
    const condition = parsed.jobs.flag.if;
    expect(condition).toContain('github.event.issue.pull_request != null');
    expect(condition).toContain(
      "startsWith(github.event.comment.body, '/approve-spec')",
    );
    expect(condition).toContain(
      "startsWith(github.event.comment.body, '/revoke-spec')",
    );
    // The job token can write; nothing from the pull request runs with it.
    expect(
      parsed.jobs.flag.steps.some(
        step => step.uses?.startsWith('actions/checkout@') || step.run,
      ),
    ).toBe(false);
  });
});

describe("a comment's run, which reports on main's head, never turns it red for a pull request above GitHub's 3,000-file limit", () => {
  // GitHub lists at most 3,000 files of a pull request.
  const listed = Array.from({length: 3000}, (_, i) => ({
    filename: `packages/core/src/F${i}.tsx`,
    status: 'modified',
  }));
  // Git cannot name the files either: the fetch fails.
  const huge = {
    changedFiles: 5118,
    files: listed,
    gitFetchError:
      'fatal: unable to access the remote: the connection was reset',
  };
  const ownerApproval = [
    {
      user: {login: 'engineer'},
      state: 'APPROVED',
      commit_id: HEAD,
      submitted_at: REVIEWED_AT,
    },
  ];
  const gates = h =>
    h.mutations.createCommitStatus.mock.calls
      .map(([status]) => status)
      .filter(status => status.context === 'review-required');
  const bot = {type: 'Bot', login: 'github-actions[bot]'};

  it("still re-evaluates a draft's code half, so an owner's exact-head approval plus the command clears it (spec:AST-030 FR15)", async () => {
    const h = await runSignal({
      eventName: 'issue_comment',
      draft: true,
      reviews: ownerApproval,
    });
    expect(h.core.setFailed).not.toHaveBeenCalled();
    expect(gates(h).at(-1)).toMatchObject({sha: HEAD, state: 'success'});
  });

  it("is neutral on main above the limit, while that pull request's gate stays pending, a draft's included", async () => {
    for (const draft of [false, true]) {
      const h = await runSignal({eventName: 'issue_comment', draft, ...huge});
      expect(h.core.setFailed).not.toHaveBeenCalled();
      expect(gates(h).length).toBeGreaterThan(0);
      for (const gate of gates(h)) {
        expect(gate).toMatchObject({sha: HEAD, state: 'pending'});
      }
      expect(gates(h)[0].description).toMatch(
        /^Waiting on code review: above GitHub's 3,000-file limit; not classified\./,
      );
      expect(h.mutations.removeLabel).not.toHaveBeenCalledWith(
        expect.objectContaining({name: 'needs:code-review'}),
      );
      expect(h.mutations.createComment).toHaveBeenCalledOnce();
      const marker = h.mutations.createComment.mock.calls[0][0].body;
      expect(marker).toContain(
        'git could not name the files of its 5118 changes',
      );
      expect(marker).toContain(
        'git fetch exited 128: fatal: unable to access the remote: the connection was reset',
      );
      expect(marker).toContain('The next owner command reads the files again.');
      expect(marker).not.toMatch(/split/);
      expect(h.summaryLines.join('')).toMatch(
        /PR #42: git could not name the files of its 5118 changes/,
      );
    }
  });

  it("clears the code half above the limit on an engineering owner's exact-head approval, and only the code half", async () => {
    const cleared = await runSignal({
      eventName: 'issue_comment',
      reviews: ownerApproval,
      ...huge,
    });
    expect(cleared.core.setFailed).not.toHaveBeenCalled();
    expect(gates(cleared).at(-1)).toMatchObject({sha: HEAD, state: 'success'});
    expect(cleared.mutations.removeLabel).toHaveBeenCalledWith(
      expect.objectContaining({name: 'needs:code-review'}),
    );
    expect(cleared.mutations.createComment).not.toHaveBeenCalled();
    // The spec half is still waiting (no exact-head /approve-spec): the gate stays pending.
    const specWaiting = await runSignal({
      eventName: 'issue_comment',
      reviews: ownerApproval,
      ...huge,
      specStatuses: [
        {
          context: 'spec-owner-approval',
          state: 'pending',
          description: 'Mirrors review-required · spec waiting (eng)',
          creator: {login: 'github-actions[bot]'},
        },
      ],
    });
    for (const gate of gates(specWaiting)) {
      expect(gate).toMatchObject({sha: HEAD, state: 'pending'});
    }
    // An approval of an older head clears nothing.
    const older = await runSignal({
      eventName: 'issue_comment',
      reviews: [{...ownerApproval[0], commit_id: OLD_BASE}],
      ...huge,
    });
    expect(gates(older).at(-1)).toMatchObject({state: 'pending'});
  });

  it("clears an engineering owner's own pull request, and gives the review app no effect above the limit", async () => {
    const own = await runSignal({
      eventName: 'issue_comment',
      author: {login: 'engineer', type: 'User'},
      ...huge,
    });
    expect(gates(own).at(-1)).toMatchObject({sha: HEAD, state: 'success'});
    const app = await runSignal({
      eventName: 'issue_comment',
      reviewApp: 'review-app[bot]',
      permission: 'write',
      reviews: [
        {
          user: {login: 'review-app[bot]', type: 'Bot'},
          state: 'APPROVED',
          commit_id: HEAD,
          submitted_at: REVIEWED_AT,
        },
      ],
      ...huge,
    });
    for (const gate of gates(app)) {
      expect(gate).toMatchObject({state: 'pending'});
    }
  });

  it('keeps one marker comment: refreshes it in place, and removes a second one two racing commands posted', async () => {
    const first = await runSignal({eventName: 'issue_comment', ...huge});
    const body = first.mutations.createComment.mock.calls[0][0].body;
    const raced = await runSignal({
      eventName: 'issue_comment',
      ...huge,
      changedFiles: 5200,
      comments: [
        {id: 7, user: bot, body},
        {id: 8, user: {login: 'someone', type: 'User'}, body},
        {id: 9, user: bot, body},
      ],
    });
    expect(raced.mutations.createComment).not.toHaveBeenCalled();
    expect(raced.mutations.updateComment).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({
        comment_id: 7,
        body: expect.stringContaining('the files of its 5200 changes'),
      }),
    );
    expect(raced.mutations.deleteComment).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({comment_id: 9}),
    );
    // Another run removed the second marker first: its 404 is done, and the run does not fail.
    const late = await runSignal({
      eventName: 'issue_comment',
      ...huge,
      comments: [
        {id: 7, user: bot, body},
        {id: 9, user: bot, body},
      ],
      deleteCommentError: Object.assign(new Error('Not Found'), {status: 404}),
    });
    expect(late.core.setFailed).not.toHaveBeenCalled();
    expect(late.core.warning).not.toHaveBeenCalledWith(
      expect.stringContaining('second marker'),
    );
    const same = await runSignal({
      eventName: 'issue_comment',
      ...huge,
      comments: [{id: 7, user: bot, body}],
    });
    expect(same.mutations.createComment).not.toHaveBeenCalled();
    expect(same.mutations.updateComment).not.toHaveBeenCalled();
    expect(same.mutations.deleteComment).not.toHaveBeenCalled();
  });

  it('removes the marker once a later run reads every file from git', async () => {
    const failed = await runSignal({eventName: 'issue_comment', ...huge});
    const body = failed.mutations.createComment.mock.calls[0][0].body;
    const read = await runSignal({
      eventName: 'issue_comment',
      changedFiles: 3001,
      files: listed,
      gitOutput: Array.from(
        {length: 3001},
        (_, i) => `M\0packages/core/src/F${i}.tsx\0`,
      ).join(''),
      comments: [
        {id: 7, user: bot, body},
        {id: 8, user: {login: 'someone', type: 'User'}, body},
      ],
    });
    expect(read.core.setFailed).not.toHaveBeenCalled();
    expect(read.mutations.createComment).not.toHaveBeenCalled();
    expect(read.mutations.deleteComment).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({comment_id: 7}),
    );
    expect(gates(read).at(-1).description).not.toMatch(/not classified/);
  });

  it('removes the marker once the pull request drops to 300 files or fewer and is classified', async () => {
    const failed = await runSignal({eventName: 'issue_comment', ...huge});
    const body = failed.mutations.createComment.mock.calls[0][0].body;
    const small = await runSignal({
      eventName: 'pull_request',
      comments: [{id: 7, user: bot, body}],
    });
    expect(small.core.setFailed).not.toHaveBeenCalled();
    expect(small.mutations.deleteComment).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({comment_id: 7}),
    );
  });

  it('never fails the run on main for the comment: a failed post or a failed read warns, and the gate is still pending', async () => {
    for (const fault of [
      {
        createCommentError: Object.assign(new Error('Server Error'), {
          status: 502,
        }),
      },
      {
        listCommentsError: Object.assign(new Error('Server Error'), {
          status: 502,
        }),
      },
    ]) {
      const h = await runSignal({
        eventName: 'issue_comment',
        ...huge,
        ...fault,
      });
      expect(h.core.setFailed).not.toHaveBeenCalled();
      expect(h.core.warning).toHaveBeenCalledWith(
        expect.stringMatching(/marker comment/),
      );
      expect(gates(h).at(-1)).toMatchObject({sha: HEAD, state: 'pending'});
    }
  });

  it('keeps every other path as it was: a pull request event above the limit, and a short list at or below it, still fail closed', async () => {
    const event = await runSignal({
      eventName: 'pull_request_target',
      action: 'synchronize',
      ...huge,
    });
    expect(event.core.setFailed).toHaveBeenCalled();
    expect(event.mutations.createCommitStatus).not.toHaveBeenCalled();
    const short = await runSignal({
      eventName: 'issue_comment',
      changedFiles: 400,
      files: listed.slice(0, 399),
    });
    expect(short.core.setFailed).toHaveBeenCalled();
    expect(short.mutations.createComment).not.toHaveBeenCalled();
  });
});

describe('review-signal appearance-only contract', () => {
  it('keeps the embedded privileged script syntactically valid', () => {
    const parsed = YAML.parse(workflow);
    const script = parsed.jobs.flag.steps.find(
      step => step.name === 'Detect signals and route',
    ).with.script;
    expect(
      () =>
        new Function(
          'github',
          'context',
          'core',
          'process',
          'Buffer',
          `return (async () => {\n${script}\n})();`,
        ),
    ).not.toThrow();
  });

  it('loads the dependency-free classifier and trusted base/head source bytes', () => {
    expect(workflow).not.toContain('ref: pr.base.ref');
    expect(workflow).toContain('ref: pr.base.sha');
    expect(workflow).toContain(
      "path: '.github/scripts/lib/classify-visual.js'",
    );
    expect(workflow).toContain('pr.base.repo.full_name');
    expect(workflow).toContain('pr.base.sha');
    expect(workflow).toContain('pr.head.repo.full_name');
    expect(workflow).toContain('pr.head.sha');
    expect(workflow).toContain(
      'sources[file.filename] = {base: baseSource, head: headSource}',
    );
    expect(workflow).toContain('(coreChange || designReasons.length === 0) &&');
    expect(workflow).toContain('pr.changed_files <= COMPARE_FILES');
    expect(workflow).toContain(
      "throw new Error('classify-visual.js must stay dependency-free')",
    );
  });

  it('resolves engineering and design approvals only for the current head', () => {
    expect(workflow).toContain(
      "path: '.github/scripts/review-signal-decision.cjs'",
    );
    expect(workflow).toContain('headSha: pr.head.sha');
    expect(workflow).toContain('codeHighRisk && codeApproved');
    expect(workflow).toContain("'Cleared by code-owner approval.'");
    expect(workflow).toContain(
      "throw new Error('review-signal-decision.cjs must stay dependency-free')",
    );
  });

  it('routes safe-space changes using both current and previous paths', () => {
    expect(workflow).toContain(
      'reviewDecision.classifyReviewSignalPaths(allFiles)',
    );
    expect(workflow).toContain('hasSafeBoundaryRename');
    expect(workflow).toContain(
      "codeReasons.push('safe-space boundary rename')",
    );
    expect(workflow).toContain(
      'const isSafeSpace = reviewDecision.isSafeSpace',
    );
    expect(workflow).not.toContain('!isLab(f.filename)');
  });

  it('anchors approval, changes-requested, and dismissal review events', () => {
    expect(workflow).toContain('types: [submitted, dismissed]');
    expect(workflow).toContain(
      'contains(fromJSON(\'["approved","changes_requested","dismissed"]\'), github.event.review.state)',
    );
  });

  it('limits self-service to a DESIGNOWNER with only the proven Core visual reason', () => {
    expect(workflow).toContain(
      'const appearanceOnly = visualClassification?.appearanceOnly === true',
    );
    expect(workflow).toContain(
      "codeReasons.length === 1 && codeReasons[0] === 'core visual change'",
    );
    expect(workflow).toContain(
      'authorIsDesign && appearanceOnly && tokenOnly && onlyCoreVisualChange',
    );
    expect(workflow).toContain('!designOwnerAppearanceSelfServe');
  });

  it("limits a design owner's self-serve to token picks, failing closed on an older classifier", () => {
    expect(workflow).toContain(
      'const tokenOnly = visualClassification?.tokenOnly === true',
    );
  });

  it('never self-serves a semantic token definition', () => {
    expect(workflow).toContain(
      "codeReasons.unshift('semantic token definition')",
    );
    expect(workflow).toContain("'packages/core/src/theme/tokens.stylex.ts'");
    expect(workflow).toContain(
      "'packages/core/src/theme/dataTokens.stylex.ts'",
    );
    expect(workflow).toContain(
      'visualClassification?.semanticTokenDefinition === true',
    );
    // A second code reason ends the self-serve: only "core visual change"
    // alone may self-serve.
    const reason = workflow.indexOf(
      "codeReasons.unshift('semantic token definition')",
    );
    const narrow = workflow.indexOf(
      "codeReasons.length === 1 && codeReasons[0] === 'core visual change'",
    );
    expect(reason).toBeGreaterThan(-1);
    expect(narrow).toBeGreaterThan(reason);
  });

  it('keeps contributors and classifier failures on the engineering gate', () => {
    const communityReason = workflow.indexOf(
      "codeReasons.push('community contribution')",
    );
    const narrowReasonCheck = workflow.indexOf(
      "codeReasons.length === 1 && codeReasons[0] === 'core visual change'",
    );
    expect(communityReason).toBeGreaterThan(-1);
    expect(narrowReasonCheck).toBeGreaterThan(communityReason);
    expect(workflow).toContain('let visualClassification = null');
    expect(workflow).toContain(
      'Content-based visual classification failed closed',
    );
  });
});

describe("a design owner's Core token picks and token defaults (Cindy, 2026-12-21)", () => {
  const APP = 'review-app[bot]';
  const designer = {login: 'designer', type: 'User'};
  const appApproval = {
    user: {login: APP, type: 'Bot'},
    state: 'APPROVED',
    commit_id: HEAD,
    submitted_at: REVIEWED_AT,
  };
  const engineerApproval = {
    user: {login: 'engineer', type: 'User'},
    state: 'APPROVED',
    commit_id: HEAD,
    submitted_at: REVIEWED_AT,
  };
  // One modified file whose base lines [from, from + count) become `lines`.
  function changeFile(file, baseLines, from, count, lines) {
    const headLines = [
      ...baseLines.slice(0, from),
      ...lines,
      ...baseLines.slice(from + count),
    ];
    return {
      files: [{filename: file, status: 'modified'}],
      sources: {
        [file]: {base: baseLines.join('\n'), head: headLines.join('\n')},
      },
      diff: [
        `diff --git a/${file} b/${file}`,
        'index 1111111..2222222 100644',
        `--- a/${file}`,
        `+++ b/${file}`,
        `@@ -1,${baseLines.length} +1,${headLines.length} @@`,
        ...baseLines.slice(0, from).map(line => ` ${line}`),
        ...baseLines.slice(from, from + count).map(line => `-${line}`),
        ...lines.map(line => `+${line}`),
        ...baseLines.slice(from + count).map(line => ` ${line}`),
      ].join('\n'),
    };
  }
  const stylexFile = 'packages/core/src/Text/Text.stylex.ts';
  const stylexLines = [
    "import * as stylex from '@stylexjs/stylex';",
    "import {colorVars} from '../theme/tokens.stylex';",
    'export const styles = stylex.create({',
    '  secondary: {',
    '    color: colorVars.textSecondary,',
    '  },',
    '});',
  ];
  const tokenFile = 'packages/core/src/theme/tokens.stylex.ts';
  const tokenLines = [
    "import * as stylex from '@stylexjs/stylex';",
    'export const colorDefaults = {',
    "  '--color-accent': 'light-dark(#0064E0, #0171E3)',",
    "  '--color-on-accent': 'light-dark(#FFFFFF, #FFFFFF)',",
    '} as const;',
    'export const colorVars = stylex.defineVars(colorDefaults);',
  ];
  const lastGate = mutations =>
    mutations.createCommitStatus.mock.calls
      .map(([input]) => input)
      .filter(input => input.context === 'review-required')
      .at(-1);
  const run = (change, extra = {}) =>
    runSignal({
      eventName: 'pull_request_target',
      action: 'synchronize',
      author: designer,
      reviewApp: APP,
      ...change,
      ...extra,
    });

  it('(a) self-serves a swap of one safe token for another', async () => {
    const {mutations} = await run(
      changeFile(stylexFile, stylexLines, 4, 1, [
        '    color: colorVars.textTertiary,',
      ]),
    );
    expect(lastGate(mutations).state).toBe('success');
  });

  it.each([["'#666'"], ['12px']])(
    '(b) does not self-serve the same swap to the raw value %s',
    async value => {
      const {mutations} = await run(
        changeFile(stylexFile, stylexLines, 4, 1, [`    color: ${value},`]),
      );
      expect(lastGate(mutations).state).toBe('pending');
      expect(lastGate(mutations).description).toContain('core visual change');
    },
  );

  it("self-serves a raw value's move to a token, and not the move back", async () => {
    const rawLines = [...stylexLines];
    rawLines[4] = "    color: '#666',";
    const toToken = await run(
      changeFile(stylexFile, rawLines, 4, 1, [
        '    color: colorVars.textSecondary,',
      ]),
    );
    expect(lastGate(toToken.mutations).state).toBe('success');
    const toRaw = await run(
      changeFile(stylexFile, stylexLines, 4, 1, ["    color: '#666',"]),
    );
    expect(lastGate(toRaw.mutations).state).toBe('pending');
  });

  it('(c) keeps a new token key for an engineering owner, even after the app approves', async () => {
    const change = changeFile(tokenFile, tokenLines, 4, 0, [
      "  '--color-accent-strong': 'light-dark(#004BB5, #3D8BFF)',",
    ]);
    const withApp = await run(change, {reviews: [appApproval]});
    expect(lastGate(withApp.mutations).state).toBe('pending');
    expect(lastGate(withApp.mutations).description).toContain(
      'Waiting on code review: semantic token definition',
    );
    const withEngineer = await run(change, {
      reviews: [appApproval, engineerApproval],
    });
    expect(lastGate(withEngineer.mutations).state).toBe('success');
  });

  it("clears a default value change of an existing key with the app's exact-head approval", async () => {
    const change = changeFile(tokenFile, tokenLines, 2, 1, [
      "  '--color-accent': 'light-dark(#0055CC, #0171E3)',",
    ]);
    const withApp = await run(change, {reviews: [appApproval]});
    expect(lastGate(withApp.mutations).state).toBe('success');
    const without = await run(change);
    expect(lastGate(without.mutations).state).toBe('pending');
    expect(lastGate(without.mutations).description).not.toContain(
      'semantic token definition',
    );
  });

  it('(e) leaves an engineering owner and a contributor where they were', async () => {
    const newKey = changeFile(tokenFile, tokenLines, 4, 0, [
      "  '--color-accent-strong': 'light-dark(#004BB5, #3D8BFF)',",
    ]);
    const engineer = await run(newKey, {
      author: {login: 'engineer', type: 'User'},
    });
    expect(lastGate(engineer.mutations).state).toBe('success');
    const swap = changeFile(stylexFile, stylexLines, 4, 1, [
      '    color: colorVars.textTertiary,',
    ]);
    const contributor = await run(swap, {
      author: {login: 'contributor', type: 'User'},
    });
    expect(lastGate(contributor.mutations).state).toBe('pending');
    expect(lastGate(contributor.mutations).description).toContain(
      'community contribution',
    );
  });
});

describe('a pull request the review app opens waits for a trainer pass (spec:AST-030 FR15)', () => {
  const APP = 'review-app[bot]';
  const bot = {login: APP, type: 'Bot'};
  const review = (login, state, commitId = HEAD) => ({
    user: {login, type: 'User'},
    state,
    commit_id: commitId,
    submitted_at: REVIEWED_AT,
  });
  const gate = async options => {
    const {mutations, github} = await runSignal({
      eventName: 'pull_request_target',
      author: bot,
      reviewApp: APP,
      ...options,
    });
    const calls = mutations.createCommitStatus.mock.calls.map(
      ([input]) => input,
    );
    expect(calls.every(call => call.context === 'review-required')).toBe(true);
    return {last: calls.at(-1), github};
  };

  it('keeps review-required pending with no trainer pass at the head', async () => {
    const {last} = await gate({reviews: []});
    expect(last).toMatchObject({
      state: 'pending',
      description: TRAINER_WAITING_TEXT,
    });
  });

  it("keeps it pending when the trainer's approval is for an older head, or was withdrawn", async () => {
    expect(
      (await gate({reviews: [review('engineer', 'APPROVED', OLD_BASE)]})).last
        .state,
    ).toBe('pending');
    expect(
      (
        await gate({
          reviews: [
            review('engineer', 'APPROVED'),
            review('engineer', 'CHANGES_REQUESTED'),
          ],
        })
      ).last.state,
    ).toBe('pending');
  });

  it('keeps it pending when only someone who is not an engineering owner approves', async () => {
    expect(
      (await gate({reviews: [review('someone', 'APPROVED')]})).last.state,
    ).toBe('pending');
  });

  it('passes once an engineering owner approves the exact head', async () => {
    const {last} = await gate({reviews: [review('engineer', 'APPROVED')]});
    expect(last.state).toBe('success');
    // review-clear's own text, so it re-gates a later withdrawal.
    expect(last.description).toContain('Cleared by code-owner approval.');
  });

  it('still exempts other bots, and every bot when no review app is set', async () => {
    const other = await gate({
      author: {login: 'dependabot[bot]', type: 'Bot'},
    });
    expect(other.last.state).toBe('success');
    expect(other.last.description).toContain('exempt from code review');
    const unset = await gate({reviewApp: ''});
    expect(unset.last.state).toBe('success');
    expect(unset.last.description).toContain('exempt from code review');
  });
});

describe('review-signal review-app approval for write-access authors', () => {
  const APP = 'review-app[bot]';
  const appReview = (state, commitId = HEAD) => ({
    user: {login: APP, type: 'Bot'},
    state,
    commit_id: commitId,
    submitted_at: REVIEWED_AT,
  });
  const gateStatus = mutations =>
    mutations.createCommitStatus.mock.calls.map(([input]) => ({
      state: input.state,
      description: input.description,
    }));

  it('clears a write-access author whose exact head the app approved', async () => {
    const {mutations, github} = await runSignal({
      eventName: 'pull_request_target',
      reviews: [appReview('APPROVED')],
      reviewApp: APP,
    });

    expect(
      github.rest.repos.getCollaboratorPermissionLevel,
    ).toHaveBeenCalledWith({
      owner: 'meta',
      repo: 'astryx',
      username: 'contributor',
    });
    expect(gateStatus(mutations)).toEqual([
      {
        state: 'success',
        description:
          'Cleared by review-app approval for a write-access author.',
      },
    ]);
  });

  it('keeps the gate pending when the latest exact-head app verdict requests changes', async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      reviews: [appReview('APPROVED'), appReview('CHANGES_REQUESTED')],
      reviewApp: APP,
    });

    expect(gateStatus(mutations)).toEqual([
      expect.objectContaining({state: 'pending'}),
    ]);
  });

  it('keeps a no-write author (including a fork author) waiting on an engineering owner', async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      reviews: [appReview('APPROVED')],
      reviewApp: APP,
      permission: 'read',
    });

    expect(gateStatus(mutations)).toEqual([
      expect.objectContaining({state: 'pending'}),
    ]);
  });

  it('gates a pushed head until the app approves that head', async () => {
    const OLD_HEAD = '4'.repeat(40);
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      reviews: [appReview('APPROVED', OLD_HEAD)],
      reviewApp: APP,
    });

    expect(gateStatus(mutations)).toEqual([
      expect.objectContaining({state: 'pending'}),
    ]);
  });

  it('fails closed to the engineering-owner path when permission cannot be read', async () => {
    const {mutations, core} = await runSignal({
      eventName: 'pull_request_target',
      reviews: [appReview('APPROVED')],
      reviewApp: APP,
      permission: new Error('503'),
    });

    expect(gateStatus(mutations)).toEqual([
      expect.objectContaining({state: 'pending'}),
    ]);
    expect(core.warning).toHaveBeenCalledWith(
      expect.stringContaining('Could not read author permission'),
    );
  });

  it('does not read permission or count the app when REVIEW_APP is unset', async () => {
    const {mutations, github} = await runSignal({
      eventName: 'pull_request_target',
      reviews: [appReview('APPROVED')],
    });

    expect(
      github.rest.repos.getCollaboratorPermissionLevel,
    ).not.toHaveBeenCalled();
    expect(gateStatus(mutations)).toEqual([
      expect.objectContaining({state: 'pending'}),
    ]);
  });
});

describe('review-signal: only an engineering owner clears a change in React Native lab', () => {
  const APP = 'review-app[bot]';
  const appApproval = {
    user: {login: APP, type: 'Bot'},
    state: 'APPROVED',
    commit_id: HEAD,
    submitted_at: REVIEWED_AT,
  };
  const ownerApproval = {
    user: {login: 'engineer'},
    state: 'APPROVED',
    commit_id: HEAD,
    submitted_at: REVIEWED_AT,
  };
  const nativeFile = {
    filename: 'packages/react-native/src/Button/Button.tsx',
    status: 'modified',
  };
  const gateStatus = mutations =>
    mutations.createCommitStatus.mock.calls.map(([input]) => ({
      state: input.state,
      description: input.description,
    }));

  it("lets an engineering owner's pull request self-serve", async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      author: {login: 'engineer', type: 'User'},
      files: [nativeFile],
      reviewApp: APP,
    });

    expect(gateStatus(mutations)).toEqual([
      {state: 'success', description: 'No code review required.'},
    ]);
  });

  it("keeps a write-access author's pull request pending when only the review app approves", async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      files: [nativeFile],
      reviews: [appApproval],
      reviewApp: APP,
    });

    expect(gateStatus(mutations)).toEqual([
      {
        state: 'pending',
        description: expect.stringContaining('React Native lab'),
      },
    ]);
  });

  it("gates a design owner's change there, which elsewhere self-serves", async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      author: {login: 'designer', type: 'User'},
      files: [nativeFile],
    });

    expect(gateStatus(mutations)).toEqual([
      {
        state: 'pending',
        description: 'Waiting on code review: React Native lab',
      },
    ]);
  });

  it('keeps a mixed-path pull request pending when only the review app approves', async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      changedFiles: 2,
      files: [{filename: 'README.md', status: 'modified'}, nativeFile],
      reviews: [appApproval],
      reviewApp: APP,
    });

    expect(gateStatus(mutations)).toEqual([
      expect.objectContaining({state: 'pending'}),
    ]);
  });

  it("gates a bot's change there, which elsewhere is exempt", async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      author: {login: 'dependabot[bot]', type: 'Bot'},
      files: [
        {filename: 'packages/react-native/package.json', status: 'modified'},
      ],
      reviewApp: APP,
    });

    expect(gateStatus(mutations)).toEqual([
      {
        state: 'pending',
        description:
          'Waiting on code review: public API surface change, React Native lab',
      },
    ]);
    expect(mutations.removeLabel).not.toHaveBeenCalledWith(
      expect.objectContaining({name: 'needs:code-review'}),
    );
  });

  it("clears a bot's change there on an engineering owner's approval", async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      author: {login: 'dependabot[bot]', type: 'Bot'},
      files: [
        {filename: 'packages/react-native/package.json', status: 'modified'},
      ],
      reviews: [ownerApproval],
    });

    expect(gateStatus(mutations)).toEqual([
      {state: 'success', description: 'Cleared by code-owner approval.'},
    ]);
  });

  it("clears with an engineering owner's exact-head approval", async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      files: [nativeFile],
      reviews: [appApproval, ownerApproval],
      reviewApp: APP,
    });

    expect(gateStatus(mutations)).toEqual([
      {state: 'success', description: 'Cleared by code-owner approval.'},
    ]);
  });
});

describe("a fork's held review run blocks nothing the owner command and a dispatch do not repeat (spec:AST-030 FR15)", () => {
  // GitHub can hold a fork's pull_request_review run for approval, and its
  // approve endpoint refuses that run. So every review-signal writer of the
  // gate also runs on the owner command and on a dispatch, which GitHub does
  // not hold, and review-clear's writer, which runs after a review run, is
  // repeated by them.
  const writers = Object.entries(parsed.jobs).filter(
    ([, job]) => job.permissions?.statuses === 'write',
  );

  it('has gate writers, and each runs on the owner command and on a dispatch', () => {
    expect(writers.map(([name]) => name).sort()).toEqual([
      'flag',
      'spec-owner',
    ]);
    expect(parsed.on.issue_comment).toBeDefined();
    expect(parsed.on.workflow_dispatch.inputs.pr).toBeDefined();
    for (const [, job] of writers) {
      const condition = job.if.replace(/\s+/g, ' ');
      expect(condition).toContain(
        "startsWith(github.event.comment.body, '/approve-spec')",
      );
      // Neither writer requires a review event to run.
      expect(condition).not.toMatch(
        /^github\.event_name == 'pull_request_review'/,
      );
    }
    expect(parsed.jobs.flag.if).toContain(
      "github.event_name == 'workflow_dispatch'",
    );
    // spec-owner runs on a dispatch that names a pull request.
    expect(parsed.jobs['spec-owner'].if).toContain(
      "(github.event_name != 'workflow_dispatch' || github.event.inputs.pr != '')",
    );
  });

  it("skips a fork's review event in every writer, so a held run blocks no write", () => {
    const flag = parsed.jobs.flag.if.replace(/\s+/g, ' ');
    expect(flag).not.toContain("'pull_request_review'");
    expect(parsed.jobs['spec-owner'].if.replace(/\s+/g, ' ')).toContain(
      "(github.event_name != 'pull_request_review' || github.event.pull_request.head.repo.full_name == github.repository)",
    );
  });

  it('gives the review-event job no token, so nothing waits on its run but the code-half reconcile the command repeats', () => {
    const reviewJobs = Object.entries(parsed.jobs).filter(([, job]) =>
      String(job.if ?? '').includes(
        "github.event_name == 'pull_request_review'",
      ),
    );
    expect(reviewJobs.map(([name]) => name)).toEqual(['review-anchor']);
    expect(parsed.jobs['review-anchor'].permissions).toEqual({});
  });

  it("pins review-clear's writer, the only one that waits on a review run, to that run's completion", () => {
    const clear = YAML.parse(
      fs.readFileSync(
        path.join(root, '.github/workflows/review-clear.yml'),
        'utf8',
      ),
    );
    expect(clear.on).toEqual({
      workflow_run: {workflows: ['Review signal'], types: ['completed']},
    });
    const clearWriters = Object.entries(clear.jobs).filter(
      ([, job]) => job.permissions?.statuses === 'write',
    );
    expect(clearWriters.map(([name]) => name)).toEqual(['clear']);
    // It reconciles only after a review event's run, which the owner command
    // (flag on issue_comment) and a dispatch (flag on workflow_dispatch) repeat
    // from the same reviews.
    expect(clear.jobs.clear.if).toBe(
      "github.event.workflow_run.event == 'pull_request_review'",
    );
  });

  it('tells owners that only the review-clear reconcile waits on a held review run, and names the dispatch fallback', () => {
    // One line per sentence, whatever the guide's wrapping.
    const gate = fs
      .readFileSync(path.join(root, '.github/REVIEW_GATE.md'), 'utf8')
      .replace(/\s+/g, ' ');
    expect(gate).toContain(
      'Only the review-clear reconcile waits on the held review run',
    );
    expect(gate).toContain('run the "Review signal" workflow by hand');
  });
});

describe('the advisory design label at a head an owner already cleared', () => {
  const THEME = [
    {filename: 'packages/themes/acme/src/tokens.ts', status: 'modified'},
  ];
  const at = minute => `2026-11-14T17:${String(minute).padStart(2, '0')}:00Z`;
  const arrived = minute => [
    {
      context: 'review-required',
      state: 'pending',
      description: 'Waiting on code review',
      creator: {login: 'github-actions[bot]'},
      created_at: at(minute),
    },
    {
      context: 'spec-owner-approval',
      state: 'success',
      description: 'Mirrors review-required · spec ok',
      creator: {login: 'github-actions[bot]'},
      created_at: at(minute),
    },
  ];
  const removed = (login, minute) => ({
    event: 'unlabeled',
    actor: {login},
    label: {name: 'needs:design-review'},
    created_at: at(minute),
  });
  const designAdded = mutations =>
    mutations.addLabels.mock.calls.some(([input]) =>
      input.labels.includes('needs:design-review'),
    );

  it('adds the label to a design-affecting change as before', async () => {
    const {mutations} = await runSignal({files: THEME});
    expect(designAdded(mutations)).toBe(true);
  });

  it('does not add it back when a design owner removed it at this head, and says so', async () => {
    const {mutations, core} = await runSignal({
      files: THEME,
      specStatuses: arrived(20),
      timeline: [removed('designer', 30)],
    });
    expect(designAdded(mutations)).toBe(false);
    expect(core.info).toHaveBeenCalledWith(
      expect.stringContaining(
        'needs:design-review not added back: @designer removed it at this head',
      ),
    );
  });

  it('adds it again on a head that arrived after the removal', async () => {
    const {mutations} = await runSignal({
      files: THEME,
      specStatuses: arrived(19),
      timeline: [
        {event: 'committed', committer: {date: at(5)}},
        removed('designer', 14),
      ],
    });
    expect(designAdded(mutations)).toBe(true);
  });

  it('adds it on the run that brings a head another pull request already gated', async () => {
    // The head commit was gated at 17:10 on another pull request; an owner
    // removed the label here at 17:30, at the old head; this branch was then
    // fast-forwarded to that commit.
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      action: 'synchronize',
      files: THEME,
      specStatuses: arrived(10),
      timeline: [removed('designer', 30)],
    });
    expect(designAdded(mutations)).toBe(true);
  });

  it('keeps it after that run: a later event at that head reads its add', async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      action: 'ready_for_review',
      files: THEME,
      specStatuses: arrived(10),
      timeline: [
        removed('designer', 30),
        {
          event: 'labeled',
          actor: {login: 'github-actions[bot]'},
          label: {name: 'needs:design-review'},
          created_at: at(40),
        },
        removed('contributor', 45),
      ],
    });
    expect(designAdded(mutations)).toBe(true);
  });

  it('adds it when someone who is not an owner removed it', async () => {
    const {mutations} = await runSignal({
      files: THEME,
      specStatuses: arrived(20),
      timeline: [removed('contributor', 30)],
    });
    expect(designAdded(mutations)).toBe(true);
  });

  it('adds it, with a warning, when the timeline cannot be read', async () => {
    const {mutations, core} = await runSignal({
      files: THEME,
      specStatuses: arrived(20),
      timeline: new Error('HTTP 502'),
    });
    expect(designAdded(mutations)).toBe(true);
    expect(core.warning).toHaveBeenCalledWith(
      expect.stringContaining(
        "Could not read the timeline or the head's statuses; needs:design-review is added: HTTP 502",
      ),
    );
  });
});

describe('review-signal reads the event head, not the live pull request', () => {
  it("reads the files and the diff from a compare of the event's base and head", async () => {
    const h = await runSignal({eventName: 'pull_request'});
    expect(h.github.rest.repos.compareCommitsWithBasehead).toHaveBeenCalledWith(
      {owner: 'meta', repo: 'astryx', basehead: `${OLD_BASE}...${HEAD}`},
    );
    expect(h.github.rest.pulls.listFiles).not.toHaveBeenCalled();
    expect(h.github.request).toHaveBeenCalledWith(
      'GET /repos/{owner}/{repo}/compare/{basehead}',
      expect.objectContaining({
        basehead: `${OLD_BASE}...${HEAD}`,
        headers: {accept: 'application/vnd.github.diff'},
      }),
    );
    for (const [route] of h.github.request.mock.calls) {
      expect(route).not.toMatch(/\/pulls\/\{pull_number\}/);
    }
  });

  it("never asks for the pull request's live diff", () => {
    expect(script).not.toMatch(
      /['"]GET \/repos\/\{owner\}\/\{repo\}\/pulls\/\{pull_number\}['"]/,
    );
    expect(script.match(/application\/vnd\.github\.diff/g)).toHaveLength(1);
  });

  it('reads a larger pull request from its list, and leaves it to the newer run when the head moved', async () => {
    const files = Array.from({length: 301}, (_, i) => ({
      filename: `docs/page-${i}.md`,
      status: 'modified',
    }));
    const moved = await runSignal({
      eventName: 'pull_request',
      changedFiles: files.length,
      files,
      liveHead: '4'.repeat(40),
    });
    expect(moved.github.rest.pulls.listFiles).toHaveBeenCalled();
    expect(
      moved.github.rest.repos.compareCommitsWithBasehead,
    ).not.toHaveBeenCalled();
    expect(moved.mutations.createCommitStatus).not.toHaveBeenCalled();
    expect(moved.core.info).toHaveBeenCalledWith(
      expect.stringContaining('the run for the newer head decides'),
    );
  });

  it('names the files of a pull request over the list limit from git, and posts its status', async () => {
    const files = Array.from({length: 3001}, (_, i) => ({
      filename: `docs/page-${i}.md`,
      status: 'added',
    }));
    const h = await runSignal({
      eventName: 'pull_request',
      changedFiles: files.length,
      gitOutput: files.map(file => `A\0${file.filename}\0`).join(''),
    });
    expect(h.github.rest.pulls.listFiles).not.toHaveBeenCalled();
    const commands = h.exec.getExecOutput.mock.calls.map(([, args]) => args);
    expect(commands.find(args => args.includes('diff')).slice(-2)).toEqual([
      OLD_BASE,
      HEAD,
    ]);
    expect(h.core.setFailed).not.toHaveBeenCalled();
    expect(h.mutations.createCommitStatus).toHaveBeenCalledWith(
      expect.objectContaining({context: 'review-required', sha: HEAD}),
    );
  });

  it('posts no status when git names fewer files than the pull request', async () => {
    const h = await runSignal({
      eventName: 'pull_request',
      changedFiles: 3002,
      gitOutput: 'A\0docs/page.md\0',
    });
    expect(h.mutations.createCommitStatus).not.toHaveBeenCalled();
    expect(h.core.warning).toHaveBeenCalledWith(
      expect.stringContaining(
        'git named 1 of 3002 changed files; refusing to classify an incomplete PR.',
      ),
    );
    expect(h.core.setFailed).toHaveBeenCalled();
  });

  it('leaves a pull request read from git to the newer run when the head moved', async () => {
    const h = await runSignal({
      eventName: 'pull_request',
      changedFiles: 3002,
      gitOutput: 'A\0docs/page.md\0',
      liveHead: '4'.repeat(40),
    });
    expect(h.mutations.createCommitStatus).not.toHaveBeenCalled();
    expect(h.core.setFailed).not.toHaveBeenCalled();
    expect(h.core.info).toHaveBeenCalledWith(
      expect.stringContaining('the run for the newer head decides'),
    );
  });

  it('never classifies the diff of a pull request larger than a compare names, and still posts its status', async () => {
    const files = Array.from({length: 301}, (_, i) => ({
      filename: `docs/page-${i}.md`,
      status: 'modified',
    }));
    const h = await runSignal({
      eventName: 'pull_request',
      changedFiles: files.length,
      files,
    });
    expect(h.github.rest.pulls.listFiles).toHaveBeenCalled();
    expect(h.github.request).not.toHaveBeenCalled();
    expect(h.mutations.createCommitStatus).toHaveBeenCalled();
  });
});

describe('review-signal: tests, fixtures, stories and examples in Core are not a core change', () => {
  const descriptions = mutations =>
    mutations.createCommitStatus.mock.calls
      .filter(([input]) => input.context === 'review-required')
      .map(([input]) => input.description);
  const theme = {
    filename: 'packages/themes/neutral/src/neutralTheme.ts',
    status: 'modified',
  };

  it.each([
    'packages/core/src/Item/__tests__/NeutralSelectedLabels.a11y.chromium.spec.ts',
    'packages/core/src/Item/Item.a11y.chromium.spec.ts',
    'packages/core/src/Chat/__tests__/useChatStreamScroll.fixture.tsx',
    'packages/core/src/Item/__tests__/Item.a11y.states.ts',
    'packages/core/src/Item/Item.test.tsx',
    'packages/core/src/Item/Item.stories.tsx',
    'packages/core/src/Item/examples/Basic.tsx',
    'packages/core/src/Item/Item.doc.mjs',
    'packages/core/src/Item/Item.md',
    'packages/core/src/Field/fieldInputFamily.render-testing.tsx',
    'packages/core/src/Field/fieldInputFamily.testing.ts',
    'packages/core/src/Markdown/Markdown.fr23.bench.ts',
    'packages/core/src/Item/__snapshots__/Item.ts',
  ])("lets a design owner's theme change with %s self-serve", async file => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      author: {login: 'designer', type: 'User'},
      changedFiles: 2,
      files: [theme, {filename: file, status: 'added'}],
    });
    const gate = descriptions(mutations);
    expect(gate.length).toBeGreaterThan(0);
    for (const description of gate) {
      expect(description).not.toMatch(/core (?:visual )?change/);
    }
  });

  it('still gates a Core runtime file', async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      author: {login: 'designer', type: 'User'},
      changedFiles: 2,
      files: [
        theme,
        {
          filename: 'packages/core/src/DateRangeInput/DateRangePresetList.tsx',
          status: 'modified',
        },
      ],
    });
    expect(descriptions(mutations).at(-1)).toMatch(/core (?:visual )?change/);
  });

  it('still gates a Core runtime file in a folder whose name has .test-', async () => {
    const {mutations} = await runSignal({
      eventName: 'pull_request_target',
      author: {login: 'designer', type: 'User'},
      changedFiles: 2,
      files: [
        theme,
        {filename: 'packages/core/src/Foo.test-utils/Bar.tsx', status: 'added'},
      ],
    });
    expect(descriptions(mutations).at(-1)).toMatch(/core (?:visual )?change/);
  });
});
