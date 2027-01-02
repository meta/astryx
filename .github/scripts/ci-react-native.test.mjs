// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Routing contract for the React Native lane.
 *
 * `test` requires the three React Native jobs. react-native-runner, a
 * seconds-long job on ubuntu-latest (4-core-ubuntu on a release merge-back),
 * decides which legs a change needs;
 * each leg then always reports, the way test-native-swift does: it fails when
 * the runner could not be decided, takes its real runner only when its leg
 * applies, and otherwise passes on ubuntu-latest without work. A path-skipped
 * leg therefore counts as passing, and a failing leg fails the join.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {ungated} from './ci-pr-gate.mjs';
import {withoutCheckoutRetries} from './lib/checkout-retries.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const ci = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
);
const runner = ci.jobs['react-native-runner'];
const step = (job, name) =>
  job.steps.find(candidate => candidate.name === name);
const LEGS = [
  ['test-react-native', 'js', 'ubuntu-latest', 'TEST_REACT_NATIVE_RESULT'],
  ['test-react-native-ios', 'ios', 'macos-15', 'TEST_REACT_NATIVE_IOS_RESULT'],
  [
    'test-react-native-android',
    'android',
    'ubuntu-latest',
    'TEST_REACT_NATIVE_ANDROID_RESULT',
  ],
];
const GUARDS = [
  'Stop when CI admission refused the run',
  'Require a decided React Native runner',
];
// test-react-native also checks out and sets up for a core or lab change outside
// React Native, which runs the web-snapshot check alone.
const JS_WORK =
  "needs.react-native-runner.outputs.js == 'true' || needs.react-native-runner.outputs.web_snapshots == 'true'";
const WEB_SNAPSHOTS_ALONE =
  "needs.react-native-runner.outputs.js != 'true' && needs.react-native-runner.outputs.web_snapshots == 'true'";

describe('React Native routing', () => {
  it('joins every leg in test, which requires each to succeed', () => {
    const join = step(ci.jobs.test, 'Require expected test-owner outcomes');
    for (const [id, , , env] of LEGS) {
      expect(ci.jobs.test.needs, id).toContain(id);
      expect(join.env[env], id).toBe(`\${{ needs.${id}.result }}`);
    }
    expect(join.env.RN_ONLY).toBe('${{ steps.scope.outputs.rn_only }}');
  });

  it('fails the join when a leg fails, skips or is cancelled, and passes when every leg reports success', () => {
    const script = path.join(import.meta.dirname, 'ci-test-join.mjs');
    const broad = {
      DOCSITE_ONLY: 'false',
      SPEC_ONLY: 'false',
      TOOLING_ONLY: 'false',
      LAB_ONLY: 'false',
      RN_ONLY: 'true',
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
      PR_A11Y_DEPENDENT_AUDITS_RESULT: 'skipped',
      A11Y_DEPENDENT_AUDITS_PLAN_RESULT: 'success',
      A11Y_DEPENDENT_AUDITS_COUNT: '0',
    };
    const status = overrides => {
      const env = {...process.env, ...broad, ...overrides};
      for (const [name, value] of Object.entries(env))
        if (value === null) delete env[name];
      try {
        execFileSync(process.execPath, [script], {env, stdio: 'ignore'});
        return 0;
      } catch (error) {
        return error.status ?? 1;
      }
    };
    expect(status({})).toBe(0);
    for (const [id, , , env] of LEGS) {
      for (const result of ['failure', 'skipped', 'cancelled', null]) {
        expect(status({[env]: result}), `${id} ${result}`).toBe(1);
      }
    }
    for (const value of ['', 'maybe', null]) {
      expect(status({RN_ONLY: value}), `rn_only ${value}`).toBe(1);
    }
  });

  it('decides on Linux, with one output per leg', () => {
    expect(runner['runs-on']).toBe(
      "${{ (github.event.pull_request.head.repo.full_name == github.repository && startsWith(github.head_ref, 'chore/merge-v') && endsWith(github.head_ref, '-to-main')) && '4-core-ubuntu' || 'ubuntu-latest' }}",
    );
    for (const [, leg] of LEGS) {
      expect(runner.outputs[leg]).toBe(
        `\${{ steps.${leg}.outputs.applies == 'true' || steps.${leg}.outputs.rn_only == 'true' && steps.${leg}.outputs.touches == 'true' }}`,
      );
      expect(runner.steps.find(s => s.id === leg).uses).toBe(
        './.test-scope/.github/actions/test-scope',
      );
    }
  });

  it('compiles natively when the codegen or autolinking configuration changes, and only for native inputs', () => {
    const filter = leg =>
      new RegExp(runner.steps.find(s => s.id === leg).with.paths);
    const config = [
      'packages/react-native/package.json',
      'packages/react-native/react-native.config.js',
    ];
    for (const leg of ['ios', 'android']) {
      for (const file of config)
        expect(filter(leg).test(file), `${leg} ${file}`).toBe(true);
      for (const file of [
        'packages/react-native/src/Button/Button.tsx',
        'packages/react-native/package.json.orig',
        'packages/react-native/docs/react-native.config.js',
        'packages/react-native-expo/package.json',
      ]) {
        expect(filter(leg).test(file), `${leg} ${file}`).toBe(false);
      }
    }
    expect(
      filter('ios').test(
        'packages/react-native/platform/ios/AstryxPlatform.mm',
      ),
    ).toBe(true);
    expect(
      filter('ios').test('packages/react-native/AstryxPlatform.podspec'),
    ).toBe(true);
    expect(
      filter('android').test(
        'packages/react-native/platform/android/build.gradle',
      ),
    ).toBe(true);
    expect(
      filter('android').test(
        'packages/react-native/platform/ios/AstryxPlatform.mm',
      ),
    ).toBe(false);
  });

  it('runs the web-snapshot check alone for a core or lab source change, with the full leg for a React Native change', () => {
    expect(runner.outputs.web_snapshots).toBe(
      "${{ steps.web_snapshots.outputs.touches == 'true' }}",
    );
    const decide = runner.steps.find(s => s.id === 'web_snapshots');
    expect(decide.uses).toBe('./.test-scope/.github/actions/test-scope');
    const filter = new RegExp(decide.with.paths);
    for (const file of [
      'packages/core/src/Lightbox/Lightbox.tsx',
      'packages/core/src/index.ts',
      'packages/lab/src/Rating/Rating.tsx',
    ])
      expect(filter.test(file), file).toBe(true);
    for (const file of [
      'packages/core/package.json',
      'packages/react-native/src/Lightbox/Lightbox.tsx',
      'apps/storybook/stories/Table.stories.tsx',
      'docs/specs/components/Table/Table.spec.md',
    ])
      expect(filter.test(file), file).toBe(false);
    // A core or lab source change alone runs neither the whole JavaScript leg nor a compile.
    for (const [, leg] of LEGS) {
      const legFilter = new RegExp(
        runner.steps.find(s => s.id === leg).with.paths,
      );
      for (const file of [
        'packages/core/src/Lightbox/Lightbox.tsx',
        'packages/lab/src/Rating/Rating.tsx',
      ])
        expect(legFilter.test(file), `${leg} ${file}`).toBe(false);
    }
    const job = ci.jobs['test-react-native'];
    const alone = step(job, "Check React Native's copy of the web types");
    expect(alone.if).toBe(WEB_SNAPSHOTS_ALONE);
    expect(alone.run).toBe(
      'bash .github/scripts/react-native.sh web-snapshots',
    );
    const full = step(job, 'Run the React Native JavaScript checks');
    expect(full.if).toBe("needs.react-native-runner.outputs.js == 'true'");
    const script = fs.readFileSync(
      path.join(root, '.github/scripts/react-native.sh'),
      'utf8',
    );
    const leg = script.slice(
      script.indexOf('\n  web-snapshots)'),
      script.indexOf('\n  ios)'),
    );
    expect([...leg.matchAll(/^\s+rn (\S+)/gm)].map(m => m[1])).toEqual([
      'check:web-snapshots',
    ]);
    const {scripts} = JSON.parse(
      fs.readFileSync(
        path.join(root, 'packages/react-native/package.json'),
        'utf8',
      ),
    );
    const pattern =
      /^node --test --test-name-pattern="(.+)" scripts\/component-docs\.test\.mjs$/.exec(
        scripts['check:web-snapshots'],
      )?.[1];
    expect(pattern).toBeDefined();
    // node --test passes when its pattern selects no case, so the pattern must select exactly the two comparisons.
    const cases = [
      ...fs
        .readFileSync(
          path.join(
            root,
            'packages/react-native/scripts/component-docs.test.mjs',
          ),
          'utf8',
        )
        .matchAll(/^test\((['"])((?:\\.|(?!\1).)*)\1/gm),
    ].map(match => match[2].replace(/\\(.)/g, '$1'));
    expect(cases.length).toBeGreaterThan(10);
    expect(cases.filter(name => new RegExp(pattern).test(name))).toEqual([
      'a doc says "this library only" exactly where neither core nor lab exports the component',
      "every prop whose React Native type differs from the web's has a reviewed entry for its current types",
    ]);
    expect(scripts['check:generated']).toContain(
      'node --test scripts/component-docs.test.mjs',
    );
  });

  for (const [id, leg, runsOn] of LEGS) {
    const job = ci.jobs[id];
    const applies =
      leg === 'js'
        ? JS_WORK
        : `needs.react-native-runner.outputs.${leg} == 'true'`;
    // The conditions a leg's work step may take: in scope, or in scope after a
    // failed checkout try. Anything else (always(), none) fails.
    const scoped = condition =>
      condition === applies || String(condition).startsWith(`(${applies}) && `);

    it(`${id}: always reports behind the pull-request gate, on its runner only when its leg applies`, () => {
      expect(job.needs).toEqual([
        'room',
        'admission',
        'heavy-ci',
        'react-native-runner',
      ]);
      expect(job.if).toMatch(/^\$\{\{ \(github\.event_name != 'pull_request'/);
      expect(ungated(job.if)).toBe(
        "!cancelled() && (github.event_name != 'workflow_dispatch' && always() && !cancelled())",
      );
      expect(job['runs-on']).toBe(
        runsOn === 'ubuntu-latest'
          ? 'ubuntu-latest'
          : `\${{ ${applies} && '${runsOn}' || 'ubuntu-latest' }}`,
      );
      // The Linux branch stops at fifteen minutes, inside the job budget.
      const limit = job['timeout-minutes'];
      if (typeof limit === 'number') expect(limit).toBeLessThanOrEqual(15);
      else
        expect(limit).toMatch(
          new RegExp(
            `^\\$\\{\\{ ${applies.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} && \\d+ \\|\\| 15 \\}\\}$`,
          ),
        );
    });

    it(`${id}: fails closed when CI admission refused the run or the runner cannot be decided`, () => {
      expect(job.steps[0].name).toBe(GUARDS[0]);
      expect(job.steps[0].if).toBe("needs.admission.outputs.go != 'true'");
      expect(job.steps[0].run).toContain('exit 1');
      const decided = step(job, GUARDS[1]);
      expect(decided.if).toBe(
        "needs.admission.outputs.go == 'true' && needs.react-native-runner.result != 'success'",
      );
      expect(decided.run).toContain('exit 1');
      const evaluate = (condition, go, decidedRunner) =>
        Function(
          'needs',
          `return (${condition});`,
        )({
          admission: {outputs: {go}},
          'react-native-runner': {result: decidedRunner},
        });
      const asJs = condition =>
        condition.replace(
          /needs\.react-native-runner/g,
          "needs['react-native-runner']",
        );
      // The runner failed, was cancelled or skipped behind a stopped run: the
      // leg fails rather than skipping.
      for (const result of ['failure', 'cancelled', 'skipped'])
        expect(evaluate(asJs(decided.if), 'true', result), result).toBe(true);
      expect(evaluate(asJs(decided.if), 'true', 'success')).toBe(false);
      // Not admitted: the refusal step says why instead.
      expect(evaluate(asJs(decided.if), undefined, 'skipped')).toBe(false);
    });

    it(`${id}: skips its work inside the job when its leg does not apply`, () => {
      const skip = job.steps[2];
      expect(skip.if).toBe(
        leg === 'js'
          ? "needs.react-native-runner.outputs.js != 'true' && needs.react-native-runner.outputs.web_snapshots != 'true'"
          : `needs.react-native-runner.outputs.${leg} != 'true'`,
      );
      expect(skip.run).toMatch(/^echo "No .* change in this scope\."$/);
      // test-react-native's two last steps take their own conditions (the test above).
      const work = withoutCheckoutRetries(job.steps).slice(3);
      for (const candidate of leg === 'js' ? work.slice(0, -2) : work) {
        expect(
          scoped(candidate.if),
          `${candidate.name ?? candidate.uses}: ${candidate.if}`,
        ).toBe(true);
      }
      for (const candidate of job.steps.filter(
        s =>
          s.id === 'checkout_again' ||
          s.name === 'Stop when the checkout failed twice',
      )) {
        expect(scoped(candidate.if), candidate.name).toBe(true);
      }
      expect(job.steps.at(-1).run).toBe(
        `bash .github/scripts/react-native.sh ${leg}`,
      );
    });
  }

  it("runs the platform layer's typecheck and Jest config in the JavaScript leg, with package scripts that exist", () => {
    const script = fs.readFileSync(
      path.join(root, '.github/scripts/react-native.sh'),
      'utf8',
    );
    const js = script.slice(
      script.indexOf('\n  js)'),
      script.indexOf('\n  web-snapshots)'),
    );
    const steps = [...js.matchAll(/^\s+rn (\S+)/gm)].map(match => match[1]);
    const {scripts} = JSON.parse(
      fs.readFileSync(
        path.join(root, 'packages/react-native/package.json'),
        'utf8',
      ),
    );
    for (const name of steps) expect(scripts[name], name).toBeDefined();
    const required = [
      'typecheck',
      'test',
      'platform:typecheck',
      'platform:test',
    ];
    for (const name of required) expect(steps).toContain(name);
    expect(scripts['platform:test']).toContain('platform/jest.config.cjs');
  });

  it("validates the Android shell's Gradle wrapper before it runs it", () => {
    const script = fs.readFileSync(
      path.join(root, '.github/scripts/react-native.sh'),
      'utf8',
    );
    const android = script.slice(script.indexOf('  android)'));
    expect(android.indexOf('wrapper.jar.sha256')).toBeGreaterThan(-1);
    expect(android.indexOf('distributionSha256Sum')).toBeGreaterThan(-1);
    expect(android.indexOf('wrapper.jar.sha256')).toBeLessThan(
      android.indexOf('sh ./gradlew'),
    );
  });
});
