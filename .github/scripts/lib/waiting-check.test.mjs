// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file waiting-check.test.mjs
 * Tests for the pending presentation of a waiting required context
 * (spec:AST-030 FR33): it creates an unfinished run of the context's own name,
 * and the run that does the work settles only those runs, with its result.
 */

import {createRequire} from 'node:module';
import {describe, expect, it} from 'vitest';

const require = createRequire(import.meta.url);
const {
  conclusionFor,
  externalId,
  reportWaiting,
  settleWaiting,
  titleFor,
} = require('./waiting-check.cjs');

function fakeGithub(existing = []) {
  const calls = {create: [], update: []};
  const github = {
    rest: {
      checks: {
        create: async params => {
          calls.create.push(params);
          return {data: {id: 101}};
        },
        update: async params => {
          calls.update.push(params);
          return {data: {}};
        },
        listForRef: Symbol('listForRef'),
      },
    },
    paginate: async (method, params) => {
      expect(method).toBe(github.rest.checks.listForRef);
      return existing.filter(run => run.name === params.check_name);
    },
  };
  return {github, calls};
}

const repo = {owner: 'meta', repo: 'astryx', headSha: 'abc123'};

describe('reportWaiting', () => {
  it('creates an unfinished run of the context name, so the gate reads it as pending', async () => {
    const {github, calls} = fakeGithub();
    const id = await reportWaiting({
      github,
      ...repo,
      name: 'build',
      reason:
        'Waiting for review approval: heavy CI runs once the review app approves this head',
    });
    expect(id).toBe(101);
    expect(calls.create).toHaveLength(1);
    const [run] = calls.create;
    expect(run).toMatchObject({
      name: 'build',
      head_sha: 'abc123',
      status: 'in_progress',
      external_id: externalId('build'),
    });
    // Never completed, never neutral or skipped: either would pass the required check.
    expect(run.conclusion).toBeUndefined();
    expect(run.output.title).toMatch(/^Waiting for review approval/);
  });

  it('refuses an empty reason', async () => {
    const {github} = fakeGithub();
    await expect(
      reportWaiting({github, ...repo, name: 'test', reason: ' '}),
    ).rejects.toThrow(/reason/);
  });

  it('keeps a title within the API cap', () => {
    expect(titleFor('x'.repeat(1200))).toHaveLength(1000);
  });
});

describe('settleWaiting', () => {
  const existing = [
    {
      id: 1,
      name: 'build',
      status: 'in_progress',
      external_id: externalId('build'),
    },
    {
      id: 2,
      name: 'build',
      status: 'completed',
      conclusion: 'success',
      external_id: null,
    },
    {id: 3, name: 'build', status: 'in_progress', external_id: 'someone-else'},
    {
      id: 4,
      name: 'test',
      status: 'in_progress',
      external_id: externalId('test'),
    },
  ];

  it('completes only its own unfinished runs of that name, with the job result', async () => {
    const {github, calls} = fakeGithub(existing);
    const settled = await settleWaiting({
      github,
      ...repo,
      name: 'build',
      jobStatus: 'success',
    });
    expect(settled).toEqual([1]);
    expect(calls.update).toEqual([
      expect.objectContaining({
        check_run_id: 1,
        status: 'completed',
        conclusion: 'success',
      }),
    ]);
  });

  it('settles a real failure as a failure: red still means something needs fixing', async () => {
    const {github, calls} = fakeGithub(existing);
    await settleWaiting({github, ...repo, name: 'test', jobStatus: 'failure'});
    expect(calls.update[0]).toMatchObject({
      check_run_id: 4,
      conclusion: 'failure',
    });
  });

  it('maps every job result to a conclusion that never passes by accident', () => {
    expect(conclusionFor('success')).toBe('success');
    expect(conclusionFor('cancelled')).toBe('cancelled');
    expect(conclusionFor('failure')).toBe('failure');
    expect(conclusionFor(undefined)).toBe('failure');
  });
});
