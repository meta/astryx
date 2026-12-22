// Copyright (c) Meta Platforms, Inc. and affiliates.

/** @file Mutation-sensitive scope/status matrix for the pull-request test join. */

import {execFileSync} from 'node:child_process';
import path from 'node:path';

import {describe, expect, it} from 'vitest';

const script = path.join(import.meta.dirname, 'ci-test-join.mjs');
const broad = {
  DOCSITE_ONLY: 'false',
  SPEC_ONLY: 'false',
  TOOLING_ONLY: 'false',
  LAB_ONLY: 'false',
  RN_ONLY: 'false',
  RELEASE_BUMP: 'false',
  RELEASE_BUMP_RESULT: 'skipped',
  TEST_UI_RESULT: 'success',
  REPO_CHECKS_RESULT: 'success',
  TEST_NODE_RESULT: 'success',
  NODE_BROWSER_CONTRACTS_RESULT: 'success',
  SWIZZLE_PROOF_SCOPE_RESULT: 'success',
  SWIZZLE_PROOF_MODE: 'none',
  SWIZZLE_PROOF_RESULT: 'skipped',
  TEST_BUILD_RESULT: 'success',
  TEST_NATIVE_SWIFT_RESULT: 'success',
  TEST_REACT_NATIVE_RESULT: 'success',
  TEST_REACT_NATIVE_IOS_RESULT: 'success',
  TEST_REACT_NATIVE_ANDROID_RESULT: 'success',
  PR_INTERACTION_RESULT: 'success',
  PR_INTERACTION_WEBKIT_RESULT: 'success',
  PR_COMPONENT_A11Y_CONTRACTS_RESULT: 'success',
  PR_A11Y_DEPENDENT_AUDITS_RESULT: 'success',
  A11Y_DEPENDENT_AUDITS_PLAN_RESULT: 'success',
  A11Y_DEPENDENT_AUDITS_COUNT: '2',
};

// An override of `null` removes the variable, as a missing `needs` result would.
function run(overrides = {}) {
  const env = {...process.env, ...broad, ...overrides};
  for (const [name, value] of Object.entries(env)) {
    if (value === null) delete env[name];
  }
  try {
    const stdout = execFileSync(process.execPath, [script], {
      encoding: 'utf8',
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    return {status: 0, output: stdout};
  } catch (error) {
    return {
      status: error.status ?? 1,
      output: `${error.stdout ?? ''}${error.stderr ?? ''}`,
    };
  }
}

describe('pull-request test join', () => {
  it('requires every owner on broad scope', () => {
    expect(run()).toMatchObject({status: 0});
    for (const [name, value] of [
      ['TEST_UI_RESULT', 'failure'],
      // A failing, skipped or missing repository check blocks the merge.
      ['REPO_CHECKS_RESULT', 'failure'],
      ['REPO_CHECKS_RESULT', 'skipped'],
      ['REPO_CHECKS_RESULT', 'cancelled'],
      ['REPO_CHECKS_RESULT', null],
      ['TEST_NODE_RESULT', 'cancelled'],
      ['NODE_BROWSER_CONTRACTS_RESULT', 'failure'],
      ['NODE_BROWSER_CONTRACTS_RESULT', 'skipped'],
      ['NODE_BROWSER_CONTRACTS_RESULT', null],
      ['SWIZZLE_PROOF_SCOPE_RESULT', 'failure'],
      ['SWIZZLE_PROOF_SCOPE_RESULT', 'skipped'],
      ['SWIZZLE_PROOF_SCOPE_RESULT', null],
      ['TEST_BUILD_RESULT', 'skipped'],
      ['TEST_NATIVE_SWIFT_RESULT', 'failure'],
      ['TEST_NATIVE_SWIFT_RESULT', 'skipped'],
      // A failing, skipped or missing React Native leg blocks the merge.
      ['TEST_REACT_NATIVE_RESULT', 'failure'],
      ['TEST_REACT_NATIVE_RESULT', 'skipped'],
      ['TEST_REACT_NATIVE_RESULT', null],
      ['TEST_REACT_NATIVE_IOS_RESULT', 'failure'],
      ['TEST_REACT_NATIVE_IOS_RESULT', 'skipped'],
      ['TEST_REACT_NATIVE_IOS_RESULT', 'cancelled'],
      ['TEST_REACT_NATIVE_ANDROID_RESULT', 'failure'],
      ['TEST_REACT_NATIVE_ANDROID_RESULT', 'skipped'],
      ['TEST_REACT_NATIVE_ANDROID_RESULT', null],
      ['RN_ONLY', null],
      ['RN_ONLY', ''],
      ['PR_INTERACTION_RESULT', 'failure'],
      ['PR_INTERACTION_RESULT', 'skipped'],
      ['PR_INTERACTION_RESULT', 'cancelled'],
      ['PR_INTERACTION_RESULT', null],
      ['PR_INTERACTION_WEBKIT_RESULT', 'failure'],
      ['PR_INTERACTION_WEBKIT_RESULT', 'skipped'],
      ['PR_INTERACTION_WEBKIT_RESULT', 'cancelled'],
      ['PR_INTERACTION_WEBKIT_RESULT', null],
      // A failing component accessibility contract blocks the merge.
      ['PR_COMPONENT_A11Y_CONTRACTS_RESULT', 'failure'],
      ['PR_COMPONENT_A11Y_CONTRACTS_RESULT', 'skipped'],
      ['PR_COMPONENT_A11Y_CONTRACTS_RESULT', 'cancelled'],
      ['PR_COMPONENT_A11Y_CONTRACTS_RESULT', null],
      ['PR_A11Y_DEPENDENT_AUDITS_RESULT', 'failure'],
      ['PR_A11Y_DEPENDENT_AUDITS_RESULT', 'skipped'],
      ['PR_A11Y_DEPENDENT_AUDITS_RESULT', 'cancelled'],
      ['PR_A11Y_DEPENDENT_AUDITS_RESULT', null],
    ]) {
      expect(run({[name]: value}), name).toMatchObject({status: 1});
    }
  });

  it('requires the dependent-audit legs exactly when the plan owes an audit, and a plan that ran', () => {
    // A plan that owes nothing starts no leg: skipped legs pass, run legs do not.
    expect(
      run({
        A11Y_DEPENDENT_AUDITS_COUNT: '0',
        PR_A11Y_DEPENDENT_AUDITS_RESULT: 'skipped',
      }),
    ).toMatchObject({status: 0});
    for (const result of ['success', 'failure', 'cancelled', null]) {
      expect(
        run({
          A11Y_DEPENDENT_AUDITS_COUNT: '0',
          PR_A11Y_DEPENDENT_AUDITS_RESULT: result,
        }),
        `count 0, legs ${result}`,
      ).toMatchObject({status: 1});
    }
    // Planned legs must succeed.
    expect(run({A11Y_DEPENDENT_AUDITS_COUNT: '1'})).toMatchObject({status: 0});
    // A plan that did not succeed fails the join, whatever its one leg did,
    // and the message says to re-run.
    for (const plan of ['failure', 'cancelled', 'skipped', null]) {
      for (const [legs, count] of [
        ['failure', ''],
        ['success', '2'],
        ['skipped', '0'],
        ['failure', '3'],
      ]) {
        const outcome = run({
          A11Y_DEPENDENT_AUDITS_PLAN_RESULT: plan,
          A11Y_DEPENDENT_AUDITS_COUNT: count,
          PR_A11Y_DEPENDENT_AUDITS_RESULT: legs,
        });
        expect(outcome, `plan ${plan}, legs ${legs}`).toMatchObject({
          status: 1,
        });
        expect(outcome.output).toContain('re-run all jobs');
      }
    }
    // A plan that succeeded without a readable count fails closed.
    for (const count of ['', 'x', null]) {
      expect(
        run({A11Y_DEPENDENT_AUDITS_COUNT: count}),
        `count ${count}`,
      ).toMatchObject({status: 1});
    }
  });

  it('requires the swizzle-proof legs exactly when the proof scope proves a target', () => {
    for (const mode of ['affected', 'all']) {
      expect(
        run({SWIZZLE_PROOF_MODE: mode, SWIZZLE_PROOF_RESULT: 'success'}),
        mode,
      ).toMatchObject({status: 0});
      for (const result of ['skipped', 'failure', 'cancelled', null]) {
        expect(
          run({SWIZZLE_PROOF_MODE: mode, SWIZZLE_PROOF_RESULT: result}),
          `${mode} ${result}`,
        ).toMatchObject({status: 1});
      }
    }
    // A scope that proves no target must not have run the legs.
    for (const result of ['success', 'failure', 'cancelled', null]) {
      expect(
        run({SWIZZLE_PROOF_RESULT: result}),
        `none ${result}`,
      ).toMatchObject({status: 1});
    }
    // An undecided scope fails closed.
    for (const mode of ['', 'unknown', null]) {
      expect(run({SWIZZLE_PROOF_MODE: mode}), `mode ${mode}`).toMatchObject({
        status: 1,
      });
    }
  });

  it.each(['DOCSITE_ONLY', 'SPEC_ONLY', 'TOOLING_ONLY', 'LAB_ONLY'])(
    'still requires every owner to report success for %s, since each skips its own work',
    scope => {
      expect(run({[scope]: 'true'})).toMatchObject({status: 0});
      expect(
        run({[scope]: 'true', TEST_BUILD_RESULT: 'skipped'}),
      ).toMatchObject({status: 1});
    },
  );

  it('requires the release bump only on a release-branch pull request', () => {
    const release = {
      RELEASE_BUMP: 'true',
      SPEC_ONLY: 'true',
      TOOLING_ONLY: 'true',
    };
    expect(run({...release, RELEASE_BUMP_RESULT: 'success'})).toMatchObject({
      status: 0,
    });
    for (const result of ['failure', 'skipped', 'cancelled', null]) {
      expect(
        run({...release, RELEASE_BUMP_RESULT: result}),
        String(result),
      ).toMatchObject({status: 1});
    }
    expect(run({RELEASE_BUMP_RESULT: 'success'})).toMatchObject({status: 1});
  });

  it('rejects missing or invalid scope decisions', () => {
    expect(run({SPEC_ONLY: ''})).toMatchObject({status: 1});
    expect(run({TOOLING_ONLY: 'unknown'})).toMatchObject({status: 1});
    // A Lab-only decision is required too (spec:AST-030 FR26).
    expect(run({LAB_ONLY: null})).toMatchObject({status: 1});
    expect(run({LAB_ONLY: 'maybe'})).toMatchObject({status: 1});
  });
});
