// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it, vi} from 'vitest';
import YAML from 'yaml';

// The raw file host is offline here, so the job reads its helper through the API.
vi.stubGlobal('fetch', async () => {
  throw new Error('offline');
});

const root = path.resolve(import.meta.dirname, '../..');
const workflowSource = fs.readFileSync(
  path.join(root, '.github/workflows/review-clear.yml'),
  'utf8',
);
const helperSource = fs.readFileSync(
  path.join(root, '.github/scripts/review-signal-decision.cjs'),
  'utf8',
);
const script = YAML.parse(workflowSource).jobs.clear.steps.find(
  step => step.name === 'Reconcile the exact-head code gate',
).with.script;
const execute = new Function(
  'github',
  'context',
  'core',
  'process',
  'Buffer',
  'exec',
  `return (async () => {\n${script}\n})();`,
);

// The workflow's own commit (the default branch's head), and a PR base older
// than the decision helper.
const trustedSha = 'cccccccccccccccccccccccccccccccccccccccc';
const oldBaseSha = 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa';
// Each head was pushed at PUSHED_AT (its first check suite); reviews come after.
const PUSHED_AT = '2026-11-20T10:00:00Z';
const REVIEWED_AT = '2026-11-20T11:00:00Z';
const helperPath = '.github/scripts/review-signal-decision.cjs';
const head1 = '1111111111111111111111111111111111111111';
const head2 = '2222222222222222222222222222222222222222';
const head3 = '3333333333333333333333333333333333333333';
const review = (state, commitId = head2) => ({
  user: {login: 'engineer'},
  state,
  commit_id: commitId,
  submitted_at: REVIEWED_AT,
});
const gateStatus = (state, description) => ({
  context: 'review-required',
  creator: {login: 'github-actions[bot]'},
  description,
  state,
});
const pendingGate = gateStatus(
  'pending',
  'Waiting on code review: core runtime change',
);
const clearedGate = gateStatus('success', 'Cleared by code-owner approval.');
const APP = 'review-app[bot]';
const APP_CLEARED = 'Cleared by review-app approval for a write-access author.';
const appClearedGate = gateStatus('success', APP_CLEARED);
const appReview = (state, commitId = head2) => ({
  user: {login: APP, type: 'Bot'},
  state,
  commit_id: commitId,
  submitted_at: REVIEWED_AT,
});
const ungatedSuccess = gateStatus('success', 'No code review required.');
// The spec-owner job's decision for a PR that changes no spec record.
const specOk = {
  context: 'spec-owner-approval',
  state: 'success',
  description: 'Mirrors review-required · spec ok',
  creator: {login: 'github-actions[bot]'},
};

function harness(
  reviews,
  {
    helperAt = [trustedSha],
    labels = ['needs:code-review'],
    moveAfterFirstRead = false,
    statusFailure = false,
    statuses = [pendingGate],
    reviewApp = '',
    permission = 'write',
    author = {login: 'author', type: 'User'},
    // The pull request's changed files; an Error makes the list read fail.
    files = [{filename: 'README.md', status: 'modified'}],
    changedFiles = files instanceof Error ? 1 : files.length,
    // The head's names as `git diff --name-status -z` prints them, for a pull
    // request whose list GitHub cannot give in full; null makes git fail.
    gitNameStatus = null,
    // The pull request's comments.
    comments = [],
  } = {},
) {
  const calls = [];
  let pullReads = 0;
  const full = {
    number: 17,
    head: {sha: head2},
    base: {sha: oldBaseSha},
    user: author,
    labels: labels.map(name => ({name})),
    changed_files: changedFiles,
  };
  const methods = {
    listCommitStatusesForRef: async () => ({data: [...statuses, specOk]}),
    listReviews: async () => ({data: reviews}),
  };
  const github = {
    paginate: async (method, options) => (await method(options)).data,
    rest: {
      pulls: {
        get: async () => {
          pullReads += 1;
          return {
            data:
              moveAfterFirstRead && pullReads > 1
                ? {...full, head: {sha: head3}}
                : full,
          };
        },
        list: async () => ({data: []}),
        listFiles: async () => {
          calls.push('files');
          if (files instanceof Error) throw files;
          return {data: files};
        },
        listReviews: methods.listReviews,
        dismissReview: async input => calls.push({type: 'dismiss', input}),
      },
      repos: {
        getCommit: async () => ({
          data: {commit: {committer: {date: '2026-11-19T08:00:00Z'}}},
        }),
        compareCommitsWithBasehead: async () => ({
          data: {merge_base_commit: {sha: oldBaseSha}},
        }),
        getContent: async ({ref, path: filePath}) => {
          // The shared rate-limit wait, read before anything else, and the
          // shared changed-files reader.
          if (
            filePath === '.github/scripts/lib/rate-limit-backoff.cjs' ||
            filePath === '.github/scripts/review-signal-files.cjs'
          ) {
            return {
              data: {
                type: 'file',
                content: fs
                  .readFileSync(path.join(root, filePath))
                  .toString('base64'),
              },
            };
          }
          calls.push(`read:${ref}:${filePath}`);
          if (!helperAt.includes(ref)) {
            throw Object.assign(new Error('Not Found'), {status: 404});
          }
          return {
            data: {
              type: 'file',
              content: Buffer.from(helperSource).toString('base64'),
            },
          };
        },
        listCommitStatusesForRef: methods.listCommitStatusesForRef,
        getCollaboratorPermissionLevel: async ({username}) => {
          calls.push(`permission:${username}`);
          if (permission instanceof Error) throw permission;
          return {data: {permission}};
        },
        createCommitStatus: async input => {
          calls.push({type: 'status-attempt', input});
          if (statusFailure) throw new Error('persistent status failure');
          calls.push({type: 'status', input});
        },
      },
      issues: {
        addLabels: async input => calls.push({type: 'add-label', input}),
        removeLabel: async input => calls.push({type: 'remove-label', input}),
        listComments: async () => ({data: comments}),
        deleteComment: async input =>
          calls.push({type: 'delete-comment', input}),
      },
      checks: {
        listSuitesForRef: async () => ({
          data: {check_suites: [{created_at: PUSHED_AT}]},
        }),
        listForRef: async () => ({data: {check_runs: []}}),
        update: async input => calls.push({type: 'check-update', input}),
      },
    },
  };
  const context = {
    repo: {owner: 'meta', repo: 'astryx'},
    sha: trustedSha,
    payload: {
      workflow_run: {
        pull_requests: [{number: 17}],
      },
    },
  };
  const core = {
    info: message => calls.push(`info:${message}`),
    setFailed: message => calls.push(`failed:${message}`),
    warning: message => calls.push(`warning:${message}`),
  };
  const processValue = {
    env: {
      ENG_OWNERS: '@engineer',
      DESIGN_OWNERS: '@designer',
      REVIEW_APP: reviewApp,
      RUNNER_TEMP: '/tmp',
    },
  };
  const exec = {
    getExecOutput: async (command, args) => {
      if (args.includes('diff')) {
        calls.push('git-diff');
        if (gitNameStatus === null) throw new Error('git diff failed');
        return {stdout: gitNameStatus, stderr: '', exitCode: 0};
      }
      return {stdout: '', stderr: '', exitCode: 0};
    },
  };
  return {calls, context, core, exec, github, processValue};
}

async function run(h) {
  await execute(h.github, h.context, h.core, h.processValue, Buffer, h.exec);
}

function mutations(calls) {
  return calls.filter(call =>
    ['add-label', 'remove-label', 'status'].includes(call?.type),
  );
}

describe('review-clear exact-head workflow', () => {
  const statusesOf = calls =>
    calls.filter(call => call?.type === 'status').map(call => call.input);

  it('does not let an H1 approval mutate the H2 gate', async () => {
    const h = harness([review('APPROVED', head1)]);

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
    expect(h.calls).toContain(`read:${trustedSha}:${helperPath}`);
  });

  it('resolves the gate when the PR base predates the decision helper', async () => {
    // The helper exists only at the workflow's own commit, as for a PR
    // whose base is older than the helper.
    const h = harness([review('APPROVED')], {helperAt: [trustedSha]});

    await run(h);

    expect(h.calls).not.toContain(`read:${oldBaseSha}:${helperPath}`);
    expect(h.calls).toContainEqual(
      expect.objectContaining({type: 'remove-label'}),
    );
    expect(h.calls).toContainEqual({
      type: 'status',
      input: expect.objectContaining({
        sha: head2,
        state: 'success',
        description: 'Cleared by code-owner approval.',
      }),
    });
  });

  it('fails clearly, without touching the gate, when the decision helper is missing', async () => {
    const h = harness([review('APPROVED')], {helperAt: []});

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
    expect(h.calls).toContain(
      `failed:Cannot resolve the code gate for PR #17: ${helperPath} could not be loaded at ${trustedSha} (not found).`,
    );
  });

  it('does not create a gate for a head that review-signal marked ungated', async () => {
    const h = harness([review('APPROVED')], {
      labels: [],
      statuses: [ungatedSuccess],
    });

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
  });

  it('does not trust an unowned green review-required status', async () => {
    const h = harness([review('CHANGES_REQUESTED')], {
      labels: [],
      statuses: [
        {
          ...clearedGate,
          creator: {login: 'untrusted-user'},
        },
      ],
    });

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
  });

  it('clears an owned gate for an entitled approval on the exact head', async () => {
    const h = harness([review('APPROVED')]);

    await run(h);

    expect(h.calls).toContainEqual(
      expect.objectContaining({type: 'remove-label'}),
    );
    expect(h.calls).toContainEqual({
      type: 'status',
      input: expect.objectContaining({
        sha: head2,
        context: 'review-required',
        state: 'success',
        description: 'Cleared by code-owner approval.',
      }),
    });
  });

  it('fails a previously green owned gate after an exact-head request for changes', async () => {
    const h = harness([review('APPROVED'), review('CHANGES_REQUESTED')], {
      labels: [],
      statuses: [clearedGate],
    });

    await run(h);

    const failureIndex = h.calls.findIndex(
      call => call?.type === 'status' && call.input.state === 'failure',
    );
    const labelIndex = h.calls.findIndex(call => call?.type === 'add-label');
    expect(failureIndex).toBeGreaterThan(-1);
    expect(labelIndex).toBeGreaterThan(failureIndex);
    expect(h.calls).toContainEqual(
      expect.objectContaining({type: 'add-label'}),
    );
    expect(h.calls).toContainEqual({
      type: 'status',
      input: expect.objectContaining({
        sha: head2,
        context: 'review-required',
        state: 'failure',
        description: 'Changes requested by @engineer at this version.',
      }),
    });
  });

  it('fails a waiting gate on an exact-head request for changes with no approval before it', async () => {
    const h = harness([review('CHANGES_REQUESTED')]);

    await run(h);

    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({
        state: 'failure',
        description: 'Changes requested by @engineer at this version.',
      }),
    ]);
  });

  it('keeps the gate waiting, not failing, when the request for changes is dismissed', async () => {
    const h = harness([review('CHANGES_REQUESTED'), review('DISMISSED')]);

    await run(h);

    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({
        state: 'pending',
        description: 'Waiting on code review after approval withdrawal.',
      }),
    ]);
  });

  it('clears a failed gate when that owner later approves the same head', async () => {
    const h = harness([review('CHANGES_REQUESTED'), review('APPROVED')], {
      statuses: [
        gateStatus(
          'failure',
          'Changes requested by @engineer at this version.',
        ),
      ],
    });

    await run(h);

    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({
        state: 'success',
        description: 'Cleared by code-owner approval.',
      }),
    ]);
  });

  it('restores a gate cleared under a spec wait and then spec-approved, on changes requested', async () => {
    const specWait = gateStatus(
      'pending',
      '⏳ Waiting for human spec approval: an eng owner can reply /approve-spec <sha>',
    );
    const h = harness([review('APPROVED'), review('CHANGES_REQUESTED')], {
      labels: [],
      // Newest first: /approve-spec, review-clear's clear, the code wait.
      statuses: [
        gateStatus(
          'success',
          '✅ Spec approved by @cixzhang · Review complete.',
        ),
        specWait,
        gateStatus(
          'pending',
          'Waiting on code review: core runtime change (+ spec approval)',
        ),
      ],
    });

    await run(h);

    expect(h.calls).toContainEqual({
      type: 'status',
      input: expect.objectContaining({
        state: 'failure',
        description: 'Changes requested by @engineer at this version.',
      }),
    });
  });

  it('does not mutate the label when the failing status persistently fails', async () => {
    const h = harness([review('APPROVED'), review('CHANGES_REQUESTED')], {
      labels: [],
      statusFailure: true,
      statuses: [clearedGate],
    });

    await expect(run(h)).rejects.toThrow('persistent status failure');

    expect(h.calls).toContainEqual(
      expect.objectContaining({
        type: 'status-attempt',
        input: expect.objectContaining({state: 'failure'}),
      }),
    );
    expect(h.calls.some(call => call?.type === 'status')).toBe(false);
    expect(h.calls.some(call => call?.type === 'add-label')).toBe(false);
  });

  it('restores a previously green owned gate after exact-head dismissal', async () => {
    const h = harness([review('APPROVED'), review('DISMISSED')], {
      labels: [],
      statuses: [clearedGate],
    });

    await run(h);

    expect(h.calls).toContainEqual(
      expect.objectContaining({type: 'add-label'}),
    );
    expect(h.calls).toContainEqual(
      expect.objectContaining({
        type: 'status',
        input: expect.objectContaining({state: 'pending'}),
      }),
    );
  });

  it.each([
    {
      name: 'approval',
      reviews: [review('APPROVED')],
      options: {moveAfterFirstRead: true},
    },
    {
      name: 'withdrawal',
      reviews: [review('APPROVED'), review('CHANGES_REQUESTED')],
      options: {
        labels: [],
        moveAfterFirstRead: true,
        statuses: [clearedGate],
      },
    },
    {
      name: 'dismissal',
      reviews: [review('APPROVED'), review('DISMISSED')],
      options: {
        labels: [],
        moveAfterFirstRead: true,
        statuses: [clearedGate],
      },
    },
  ])(
    'does not mutate after a moved-head $name race',
    async ({reviews, options}) => {
      const h = harness(reviews, options);

      await run(h);

      expect(mutations(h.calls)).toEqual([]);
    },
  );
});

describe('review-clear review-app approval for write-access authors', () => {
  const statusesOf = calls =>
    calls.filter(call => call?.type === 'status').map(call => call.input);

  it('clears the gate when the app approves a write-access author on the exact head', async () => {
    const h = harness([appReview('APPROVED')], {reviewApp: APP});

    await run(h);

    expect(h.calls).toContain('permission:author');
    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({
        sha: head2,
        context: 'review-required',
        state: 'success',
        description: APP_CLEARED,
      }),
    ]);
    expect(h.calls).toContainEqual(
      expect.objectContaining({type: 'remove-label'}),
    );
  });

  it('blocks again when the app later requests changes on the exact head', async () => {
    const h = harness([appReview('APPROVED'), appReview('CHANGES_REQUESTED')], {
      reviewApp: APP,
      labels: [],
      statuses: [appClearedGate],
    });

    await run(h);

    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({
        state: 'failure',
        description: 'Changes requested by the review app at this version.',
      }),
    ]);
    expect(h.calls).toContainEqual(
      expect.objectContaining({type: 'add-label'}),
    );
  });

  it.each(['read', 'triage', 'none'])(
    'leaves a %s-permission author waiting on an engineering owner',
    async permission => {
      const h = harness([appReview('APPROVED')], {reviewApp: APP, permission});

      await run(h);

      expect(mutations(h.calls)).toEqual([]);
    },
  );

  it('still clears a no-write author through an engineering-owner approval', async () => {
    const h = harness([appReview('APPROVED'), review('APPROVED')], {
      reviewApp: APP,
      permission: 'read',
    });

    await run(h);

    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({
        state: 'success',
        description: 'Cleared by code-owner approval.',
      }),
    ]);
  });

  it('does not let an app approval of an earlier head clear the new head', async () => {
    const h = harness([appReview('APPROVED', head1)], {reviewApp: APP});

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
  });

  it('fails closed when the author permission cannot be read', async () => {
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      permission: new Error('503'),
    });

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
    expect(h.calls).toContainEqual(
      expect.stringContaining('warning:Could not read author permission'),
    );
  });

  it('restores an app-cleared gate when the app path no longer applies', async () => {
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      permission: new Error('503'),
      labels: [],
      statuses: [appClearedGate],
    });

    await run(h);

    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({state: 'pending'}),
    ]);
  });

  it('restores an app clear hidden under a spec wait when the app path no longer applies', async () => {
    const h = harness([appReview('APPROVED')], {
      labels: [],
      // REVIEW_APP is unset; newest first: the spec wait over the app's clear.
      statuses: [
        gateStatus(
          'pending',
          '⏳ Waiting for human spec approval: an eng owner can reply /approve-spec <sha>',
        ),
        gateStatus(
          'pending',
          'Waiting on code review: core runtime change (+ spec approval)',
        ),
      ],
    });

    await run(h);

    expect(statusesOf(h.calls).at(-1)).toMatchObject({
      state: 'pending',
      description: expect.stringContaining('withdrawal'),
    });
  });

  it('ignores app reviews when REVIEW_APP is unset', async () => {
    const h = harness([appReview('APPROVED')]);

    await run(h);

    expect(h.calls).not.toContain('permission:author');
    expect(mutations(h.calls)).toEqual([]);
  });

  it("keeps an engineering owner's exact-head request for changes over an app approval", async () => {
    const h = harness([review('CHANGES_REQUESTED'), appReview('APPROVED')], {
      reviewApp: APP,
    });

    await run(h);

    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({
        state: 'failure',
        description: 'Changes requested by @engineer at this version.',
      }),
    ]);
  });
});

describe("review-clear dismisses the review app's requests for changes after an engineering owner's exact-head approval", () => {
  const LATER = '2026-11-20T12:00:00Z';
  const dismissals = calls => calls.filter(call => call?.type === 'dismiss');

  it("dismisses the app's requests for changes, and clears the gate on the owner's approval", async () => {
    const h = harness(
      [
        {id: 41, ...appReview('CHANGES_REQUESTED', head1)},
        {id: 42, ...appReview('CHANGES_REQUESTED')},
        {id: 43, ...review('APPROVED'), submitted_at: LATER},
      ],
      {reviewApp: APP},
    );

    await run(h);

    expect(dismissals(h.calls).map(call => call.input)).toEqual(
      [41, 42].map(review_id => ({
        owner: 'meta',
        repo: 'astryx',
        pull_number: 17,
        review_id,
        message: 'Dismissed: an engineering owner approved this version.',
      })),
    );
    expect(h.calls).toContainEqual({
      type: 'status',
      input: expect.objectContaining({
        context: 'review-required',
        state: 'success',
      }),
    });
  });

  it("dismisses nothing while the owner's newer request for changes stands", async () => {
    const h = harness(
      [
        {id: 41, ...appReview('CHANGES_REQUESTED')},
        {id: 43, ...review('APPROVED')},
        {id: 44, ...review('CHANGES_REQUESTED'), submitted_at: LATER},
      ],
      {reviewApp: APP},
    );

    await run(h);

    expect(dismissals(h.calls)).toEqual([]);
  });

  it('dismisses nothing once the head moves', async () => {
    const h = harness(
      [
        {id: 41, ...appReview('CHANGES_REQUESTED')},
        {id: 43, ...review('APPROVED'), submitted_at: LATER},
      ],
      {reviewApp: APP, moveAfterFirstRead: true},
    );

    await run(h);

    expect(dismissals(h.calls)).toEqual([]);
  });
});

describe('review-clear: only an engineering owner clears a change in React Native lab', () => {
  const statusesOf = calls =>
    calls.filter(call => call?.type === 'status').map(call => call.input);
  const nativeFile = {
    filename: 'packages/react-native/src/Button/Button.tsx',
    status: 'modified',
  };

  it("does not clear a write-access author's pull request on the review app's approval", async () => {
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      files: [nativeFile],
    });

    await run(h);

    expect(h.calls).toContain('files');
    expect(mutations(h.calls)).toEqual([]);
  });

  it("does not clear a mixed-path pull request on the review app's approval", async () => {
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      files: [{filename: 'README.md', status: 'modified'}, nativeFile],
    });

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
  });

  it('reads a rename out of React Native lab as a change there', async () => {
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      files: [
        {
          filename: 'packages/core/src/Toast/Toast.tsx',
          previous_filename: 'packages/react-native/src/Toast/Toast.tsx',
          status: 'renamed',
        },
      ],
    });

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
  });

  it("clears it on an engineering owner's exact-head approval", async () => {
    const h = harness([appReview('APPROVED'), review('APPROVED')], {
      reviewApp: APP,
      files: [nativeFile],
    });

    await run(h);

    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({
        state: 'success',
        description: 'Cleared by code-owner approval.',
      }),
    ]);
  });

  it('fails closed when the file list cannot be read', async () => {
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      files: new Error('503'),
    });

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
    expect(h.calls).toContainEqual(
      expect.stringContaining('warning:Could not read the changed files'),
    );
  });

  it('fails closed when GitHub returns only part of the file list and git cannot name the rest', async () => {
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      changedFiles: 2,
    });

    await run(h);

    expect(h.calls).toContain('git-diff');
    expect(mutations(h.calls)).toEqual([]);
    expect(h.calls).toContainEqual(
      expect.stringContaining('warning:Could not read the changed files'),
    );
  });

  const nameStatus = paths => paths.map(name => `M\0${name}\0`).join('');
  const manyOutside = count =>
    Array.from({length: count}, (_, i) => `docs/page-${i}.md`);

  it("reads a pull request over GitHub's 3,000-file list from git, and the app's approval counts outside React Native lab", async () => {
    const paths = manyOutside(3001);
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      changedFiles: paths.length,
      gitNameStatus: nameStatus(paths),
    });

    await run(h);

    expect(h.calls).not.toContain('files');
    expect(h.calls).toContain('git-diff');
    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({state: 'success', description: APP_CLEARED}),
    ]);
  });

  it("removes review-signal's not-classified marker when it clears a held gate", async () => {
    const paths = manyOutside(3001);
    const marker = '<!-- review-signal:above-file-limit -->\nNot classified.';
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      changedFiles: paths.length,
      gitNameStatus: nameStatus(paths),
      comments: [
        {
          id: 7,
          user: {login: 'github-actions[bot]', type: 'Bot'},
          body: marker,
        },
        {id: 8, user: {login: 'someone', type: 'User'}, body: marker},
      ],
    });

    await run(h);

    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({state: 'success', description: APP_CLEARED}),
    ]);
    expect(h.calls.filter(call => call?.type === 'delete-comment')).toEqual([
      {type: 'delete-comment', input: expect.objectContaining({comment_id: 7})},
    ]);
  });

  it("does not count the app's approval on a pull request over 3,000 files that changes React Native lab", async () => {
    const paths = [...manyOutside(3000), nativeFile.filename];
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      changedFiles: paths.length,
      gitNameStatus: nameStatus(paths),
    });

    await run(h);

    expect(h.calls).toContain('git-diff');
    expect(mutations(h.calls)).toEqual([]);
  });

  it('fails closed when git names a different number of files than the pull request', async () => {
    const paths = manyOutside(3001);
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      changedFiles: paths.length + 1,
      gitNameStatus: nameStatus(paths),
    });

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
    expect(h.calls).toContainEqual(
      expect.stringContaining('git named 3001 of 3002 changed files'),
    );
  });

  it('restores an app-cleared gate once the pull request changes React Native lab', async () => {
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      files: [nativeFile],
      labels: [],
      statuses: [appClearedGate],
    });

    await run(h);

    expect(statusesOf(h.calls)).toEqual([
      expect.objectContaining({state: 'pending'}),
    ]);
  });
});

describe("review-clear re-gates a trainer pass on the review app's own pull request (spec:AST-030 FR15)", () => {
  it.each([
    ['a request for changes', 'CHANGES_REQUESTED'],
    ['a dismissal', 'DISMISSED'],
  ])(
    'gates review-required again after %s of the trainer pass',
    async (_name, state) => {
      const h = harness([review('APPROVED'), review(state)], {
        labels: [],
        statuses: [clearedGate],
        reviewApp: APP,
        author: {login: APP, type: 'Bot'},
      });

      await run(h);

      // A request for changes fails the gate; a dismissal leaves it waiting.
      expect(h.calls).toContainEqual({
        type: 'status',
        input: expect.objectContaining({
          sha: head2,
          context: 'review-required',
          ...(state === 'CHANGES_REQUESTED'
            ? {
                state: 'failure',
                description: 'Changes requested by @engineer at this version.',
              }
            : {
                state: 'pending',
                description:
                  'Waiting on code review after approval withdrawal.',
              }),
        }),
      });
    },
  );
});

describe("review-clear: a design owner's engineer-only change waits for an engineer (spec:AST-030 DEC-36)", () => {
  const designer = {login: 'designer', type: 'User'};
  const statusesOf = calls =>
    calls.filter(call => call?.type === 'status').map(call => call.input);

  it.each([
    'packages/cli/api/doctor/doctor.mjs',
    'packages/core/src/theme/tokens.stylex.ts',
    'packages/core/src/theme/syntax/tokens.ts',
    'packages/native/apple/Sources/Astryx/Avatar/Avatar.swift',
    'packages/richtext/src/ChangelogView.tsx',
  ])(
    "neither clears nor fails %s on the review app's verdict",
    async filename => {
      for (const state of ['APPROVED', 'CHANGES_REQUESTED']) {
        const h = harness([appReview(state)], {
          reviewApp: APP,
          author: designer,
          files: [{filename, status: 'modified'}],
        });

        await run(h);

        expect(h.calls).toContain('files');
        expect(mutations(h.calls), state).toEqual([]);
      }
    },
  );

  it("clears a design owner's engineer-only change on an engineering owner's approval", async () => {
    const h = harness([review('APPROVED')], {
      reviewApp: APP,
      author: designer,
      files: [
        {filename: 'packages/cli/api/doctor/doctor.mjs', status: 'modified'},
      ],
    });

    await run(h);

    expect(statusesOf(h.calls)).toContainEqual(
      expect.objectContaining({
        state: 'success',
        description: 'Cleared by code-owner approval.',
      }),
    );
  });

  it("leaves the review app's verdict without effect when the design-owner list is empty", async () => {
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      author: designer,
      files: [
        {filename: 'packages/themes/neutral/src/theme.ts', status: 'modified'},
      ],
    });
    h.processValue.env.DESIGN_OWNERS = '';

    await run(h);

    expect(mutations(h.calls)).toEqual([]);
  });

  it("clears a design owner's theme change on the review app's approval", async () => {
    const h = harness([appReview('APPROVED')], {
      reviewApp: APP,
      author: designer,
      files: [
        {filename: 'packages/themes/neutral/src/theme.ts', status: 'modified'},
      ],
    });

    await run(h);

    expect(statusesOf(h.calls)).toContainEqual(
      expect.objectContaining({state: 'success', description: APP_CLEARED}),
    );
  });
});
