// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file ci-tooling-routing.test.mjs
 * @description Pins the first positive CI surface lane: admitted score-ledger
 *   tooling runs Node and lint owners while unrelated UI/browser/build work skips.
 * @input CI and lint workflow YAML.
 * @output Mutation-sensitive assertions for trusted classification, owned work,
 *   fail-closed fallbacks, and historical join jobs.
 * @position Workflow contract for spec:AST-030's first implementation slice.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {describe, expect, it} from 'vitest';
import yaml from 'yaml';

import {ungated, withoutReportGate} from './ci-pr-gate.mjs';
import {isCheckoutRetry} from './lib/checkout-retries.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const load = relative => yaml.parse(read(relative));
const ci = load('.github/workflows/ci.yml');
const lint = load('.github/workflows/lint.yml');
const prComment = load('.github/workflows/pr-comment.yml');
const scopeAction = read('.github/actions/test-scope/action.yml');
const TOOLING_FALSE = "steps.scope.outputs.tooling_only != 'true'";
const TOOLING_TRUE = "steps.scope.outputs.tooling_only == 'true'";
const BROAD_ONLY =
  "steps.scope.outputs.docsite_only != 'true' && steps.scope.outputs.spec_only != 'true' && steps.scope.outputs.tooling_only != 'true'";
// The Build package's contracts skip a Lab-only change too (spec:AST-030
// FR26); the Node lane runs its scoped share and guards.
const BROAD_NOT_LAB = `${BROAD_ONLY} && steps.scope.outputs.lab_only != 'true' && steps.scope.outputs.rn_only != 'true'`;

// The Build package's test directory: an opt-in test there (one that runs only
// with an `ASTRYX_*=1` switch) must run in test-build, with its switch set.
const BUILD_TESTS = 'packages/build/src';
const PLUGIN_BUILD = 'pnpm -F @astryxdesign/build build';
const CASCADE_GUARD = 'node .github/scripts/theme-layer-cascade.js';
const PACKED_CONSUMER =
  'vitest run packages/build/src/packed-consumer.test.mjs --project node --maxWorkers=1';
const VITEST_COMMAND =
  /^(?:(ASTRYX_[A-Z0-9_]+)=1 )?vitest run (\S+\.test\.(?:mjs|ts|tsx)) --project node --maxWorkers=1$/;
// A file opts in on a switch when it compares it to '1' anywhere, inline in a
// runIf or hoisted into a constant.
const OPT_IN = /process\.env\.(ASTRYX_[A-Z0-9_]+) === '1'/;
const TEST_FILE = /\.test\.(?:mjs|ts|tsx)$/;
// A Build package script the list calls, and a Vitest command inside one (its
// paths are relative to the package).
const PACKAGE_SCRIPT = /^pnpm -F @astryxdesign\/build (\S+)$/;
const PACKAGE_VITEST =
  /^(?:(ASTRYX_[A-Z0-9_]+)=1 )?(?:pnpm exec |npx )?vitest run (\S+\.test\.(?:mjs|ts|tsx)) --project node --maxWorkers=1$/;

/**
 * What is wrong with the Build owner's `test:build` command list, or [] when
 * nothing is. The list must build the plugin before the cascade guard imports
 * it; every Vitest command runs one existing test file serially on the Node
 * project, with the switch the file opts in on (and none for a file that
 * needs none); every opt-in test of the Build package runs; and nothing else
 * is in the list.
 */
function buildContractProblems({
  commands,
  readFile,
  buildTests,
  packageScripts = {},
}) {
  if (commands.every(command => !command.trim()))
    return ['test:build lists no commands'];
  const problems = [];
  if (!commands.includes(PACKED_CONSUMER))
    problems.push(`missing: ${PACKED_CONSUMER}`);
  const build = commands.indexOf(PLUGIN_BUILD);
  const cascade = commands.indexOf(CASCADE_GUARD);
  if (build === -1) problems.push(`missing: ${PLUGIN_BUILD}`);
  if (cascade === -1) problems.push(`missing: ${CASCADE_GUARD}`);
  if (build !== -1 && cascade !== -1 && cascade < build)
    problems.push('the cascade guard runs before the plugin is built');
  const ran = new Map();
  const checkRun = (file, flag) => {
    const source = readFile(file);
    if (source === null) {
      problems.push(`no such test: ${file}`);
      return;
    }
    const optIn = OPT_IN.exec(source)?.[1] ?? null;
    if (optIn !== flag)
      problems.push(
        `${file} opts in on ${optIn ?? 'nothing'}, but runs with ${flag ?? 'nothing'}`,
      );
    ran.set(file, flag);
  };
  for (const command of commands) {
    if (command === PLUGIN_BUILD || command === CASCADE_GUARD) continue;
    // A Build package script (for example its browser fixtures): the package
    // owns its commands, and every test it runs counts as run.
    const script = PACKAGE_SCRIPT.exec(command)?.[1];
    if (script) {
      const body = packageScripts[script];
      if (typeof body !== 'string') {
        problems.push(`@astryxdesign/build has no script ${script}`);
        continue;
      }
      // Its other steps (a browser install, say) are the package's own; each
      // Vitest step is held to the same serial Node-project rule.
      for (const part of body.split(' && ').map(item => item.trim())) {
        if (!/\bvitest\b/.test(part)) continue;
        const inner = PACKAGE_VITEST.exec(part);
        if (!inner) {
          problems.push(
            `@astryxdesign/build ${script}: not a Build contract: ${part}`,
          );
          continue;
        }
        checkRun(path.posix.join('packages/build', inner[2]), inner[1] ?? null);
      }
      continue;
    }
    const match = VITEST_COMMAND.exec(command);
    if (!match) {
      problems.push(`not a Build contract: ${command}`);
      continue;
    }
    checkRun(match[2], match[1] ?? null);
  }
  for (const file of buildTests) {
    const optIn = OPT_IN.exec(readFile(file) ?? '')?.[1];
    if (optIn && !ran.has(file))
      problems.push(`opt-in Build test never runs: ${file} (${optIn}=1)`);
  }
  return problems;
}

describe('the Build contract check', () => {
  const files = {
    'packages/build/src/packed-consumer.test.mjs': "describe('x', () => {});",
    'packages/build/src/next.turbopack.test.mjs':
      "describe.runIf(process.env.ASTRYX_TURBOPACK_E2E === '1')('x', () => {});",
    'scripts/stylex-module-resolution.browser.test.mjs':
      "describe.runIf(process.env.ASTRYX_STYLEX_BROWSER === '1')('x', () => {});",
  };
  const good = [
    'vitest run packages/build/src/packed-consumer.test.mjs --project node --maxWorkers=1',
    PLUGIN_BUILD,
    CASCADE_GUARD,
    'ASTRYX_STYLEX_BROWSER=1 vitest run scripts/stylex-module-resolution.browser.test.mjs --project node --maxWorkers=1',
    'ASTRYX_TURBOPACK_E2E=1 vitest run packages/build/src/next.turbopack.test.mjs --project node --maxWorkers=1',
  ];
  const check = (commands, packageScripts = {}) =>
    buildContractProblems({
      commands,
      readFile: file => files[file] ?? null,
      buildTests: Object.keys(files).filter(file =>
        file.startsWith(BUILD_TESTS),
      ),
      packageScripts,
    });
  const browserScript = {
    'test:browser':
      'npx playwright install chromium && ASTRYX_TURBOPACK_E2E=1 vitest run src/next.turbopack.test.mjs --project node --maxWorkers=1',
  };
  const withPackageScript = [
    ...good.slice(0, 4),
    'pnpm -F @astryxdesign/build test:browser',
  ];

  it('accepts the opt-in fixture run through a Build package script', () => {
    expect(check(withPackageScript, browserScript)).toEqual([]);
  });

  it('fails a package script that runs the fixture without its switch, or is missing', () => {
    expect(
      check(withPackageScript, {
        'test:browser':
          'vitest run src/next.turbopack.test.mjs --project node --maxWorkers=1',
      }),
    ).toContain(
      'packages/build/src/next.turbopack.test.mjs opts in on ASTRYX_TURBOPACK_E2E, but runs with nothing',
    );
    expect(check(withPackageScript, {})).toContain(
      '@astryxdesign/build has no script test:browser',
    );
    expect(
      check(withPackageScript, {
        'test:browser':
          'ASTRYX_TURBOPACK_E2E=1 vitest run src/next.turbopack.test.mjs --project node',
      }),
    ).toContain(
      '@astryxdesign/build test:browser: not a Build contract: ASTRYX_TURBOPACK_E2E=1 vitest run src/next.turbopack.test.mjs --project node',
    );
  });

  it('requires an opt-in test however it is written or nested', () => {
    const nested = 'packages/build/src/turbopack/dev.test.ts';
    expect(
      buildContractProblems({
        commands: good,
        readFile: file =>
          file === nested
            ? "const RUN = process.env.ASTRYX_TURBOPACK_DEV === '1';\ndescribe.runIf(RUN)('x', () => {});"
            : (files[file] ?? null),
        buildTests: [...Object.keys(files), nested].filter(file =>
          file.startsWith(BUILD_TESTS),
        ),
      }),
    ).toContain(
      `opt-in Build test never runs: ${nested} (ASTRYX_TURBOPACK_DEV=1)`,
    );
  });

  it('fails an empty list', () => {
    expect(check([''])).toEqual(['test:build lists no commands']);
  });

  it('accepts a list that runs every Build contract, a new opt-in fixture included', () => {
    expect(check(good)).toEqual([]);
  });

  it.each([
    [
      'drops an opt-in Build test',
      good.slice(0, 4),
      'opt-in Build test never runs: packages/build/src/next.turbopack.test.mjs (ASTRYX_TURBOPACK_E2E=1)',
    ],
    [
      'runs an opt-in test without its switch',
      [
        ...good.slice(0, 4),
        'vitest run packages/build/src/next.turbopack.test.mjs --project node --maxWorkers=1',
      ],
      'packages/build/src/next.turbopack.test.mjs opts in on ASTRYX_TURBOPACK_E2E, but runs with nothing',
    ],
    [
      'guards the cascade before the plugin is built',
      [good[0], CASCADE_GUARD, PLUGIN_BUILD, ...good.slice(3)],
      'the cascade guard runs before the plugin is built',
    ],
    [
      'drops the packed consumer',
      good.filter(command => command !== PACKED_CONSUMER),
      `missing: ${PACKED_CONSUMER}`,
    ],
    [
      'drops the plugin build',
      good.filter(command => command !== PLUGIN_BUILD),
      `missing: ${PLUGIN_BUILD}`,
    ],
    [
      'drops the cascade guard',
      good.filter(command => command !== CASCADE_GUARD),
      `missing: ${CASCADE_GUARD}`,
    ],
    [
      'runs a test in parallel',
      [good[0].replace(' --maxWorkers=1', ''), ...good.slice(1)],
      `not a Build contract: ${good[0].replace(' --maxWorkers=1', '')}`,
    ],
    [
      'names a missing file',
      [
        ...good,
        'vitest run packages/build/src/gone.test.mjs --project node --maxWorkers=1',
      ],
      'no such test: packages/build/src/gone.test.mjs',
    ],
    [
      'adds an unrelated command',
      [...good, 'pnpm build'],
      'not a Build contract: pnpm build',
    ],
  ])('fails a list that %s', (_, commands, problem) => {
    expect(check(commands)).toContain(problem);
  });
});

function step(job, name) {
  return job.steps.find(candidate => candidate.name === name);
}

describe('Node-tooling CI routing', () => {
  it('publishes the tooling output from the trusted-base classifier', () => {
    // ci.yml jobs each run the scope action, which reads the classifier and
    // both dependencies from the PR's base commit, in one GraphQL query.
    expect(scopeAction).toContain('`${pr.base.sha}:${file}`');
    for (const file of [
      '.github/scripts/change-scope.cjs',
      '.github/scripts/knowledge-paths.cjs',
      'scripts/component-packages.cjs',
    ]) {
      expect(scopeAction).toContain(`'${file}'`);
    }
    expect(read('.github/workflows/ci.yml')).not.toContain(
      'node .github/scripts/change-scope.cjs',
    );
    for (const workflow of ['.github/workflows/lint.yml']) {
      const source = read(workflow);
      expect(source).toContain(
        'git show "origin/${{ github.base_ref }}:.github/scripts/change-scope.cjs"',
      );
      expect(source).toContain(
        'git show "origin/${{ github.base_ref }}:.github/scripts/knowledge-paths.cjs"',
      );
      expect(source).toContain(
        'git show "origin/${{ github.base_ref }}:scripts/component-packages.cjs"',
      );
      expect(source).toContain('| node "$CLASSIFIER" --github-output');
      expect(source).not.toContain(
        '| node .github/scripts/change-scope.cjs --github-output',
      );
    }
  });

  it('grants no specialized lane without a merge base or trusted dependency', () => {
    for (const key of ['spec_only', 'docsite_only', 'tooling_only']) {
      expect(scopeAction).toContain(`${key}: 'false',`);
    }
    expect(scopeAction).toContain("full_suite: 'true',");
    for (const workflow of ['.github/workflows/lint.yml']) {
      const source = read(workflow);
      expect(source).toContain(
        'docsite_only=false\\nspec_only=false\\ntooling_only=false',
      );
      expect(source).not.toContain('NON_DOCSITE=');
    }
  });

  it('runs the Node project and required lint owners for tooling', () => {
    const nodeSuite = ci.jobs['test-node'].steps.find(candidate =>
      /\bpnpm test:node\b/.test(candidate.run ?? ''),
    );
    expect(nodeSuite.if).not.toContain('tooling_only');
    expect(
      ci.jobs['test-node'].steps.find(candidate =>
        candidate.uses?.includes('.github/actions/setup'),
      ).if,
    ).not.toContain('tooling_only');

    for (const name of ['Check repository guardrails', 'Run ESLint']) {
      expect(step(lint.jobs.lint, name).if).not.toContain('tooling_only');
    }
  });

  it('skips UI/browser owners but keeps an explicit component N/A reporter', () => {
    const uiSuite = ci.jobs['test-ui'].steps.find(candidate =>
      /^pnpm test:ui\b/.test(candidate.run ?? ''),
    );
    expect(uiSuite.if).toContain(TOOLING_FALSE);
    expect(ungated(ci.jobs['test-build'].if)).toBe(
      "github.event_name != 'workflow_dispatch'",
    );
    // Two parts, each inside ten minutes on its runner: the Build package's
    // contracts, and the vibe-tests fixtures that share its Playwright setup.
    expect(ci.jobs['test-build'].strategy).toEqual({
      'fail-fast': false,
      matrix: {part: ['contracts', 'fixtures']},
    });
    expect(
      step(ci.jobs['test-build'], 'Run Build package contracts'),
    ).toMatchObject({
      if: `${BROAD_NOT_LAB} && steps.part.outputs.run == 'true' && matrix.part == 'contracts'`,
      run: 'pnpm test:build',
    });
    // The Build package's owner keeps its contracts. The list lives once, in
    // the root `test:build` script CI runs; this checks it against the Build
    // package's own tests rather than restating it (buildContractProblems).
    const rootScripts = JSON.parse(
      fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
    ).scripts;
    expect(
      buildContractProblems({
        commands: rootScripts['test:build'].split(' && '),
        readFile: relative =>
          fs.existsSync(path.join(root, relative)) ? read(relative) : null,
        buildTests: fs
          .readdirSync(path.join(root, BUILD_TESTS), {recursive: true})
          .map(name => String(name).split(path.sep).join('/'))
          .filter(name => TEST_FILE.test(name))
          .map(name => `${BUILD_TESTS}/${name}`),
        packageScripts: JSON.parse(read('packages/build/package.json')).scripts,
      }),
    ).toEqual([]);
    // The vibe-tests fixtures run in test-build's fixtures part.
    for (const name of [
      'Verify canonical setup compositions',
      'Verify guest fixture contrast',
    ]) {
      expect(step(ci.jobs['test-build'], name).if).toBe(
        `${BROAD_NOT_LAB} && steps.part.outputs.run == 'true' && matrix.part == 'fixtures'`,
      );
    }
    // No size-base job: Main keeps the merge base's sizes, and build-storybook
    // builds the base only when Main kept no record.
    expect(ci.jobs['size-base']).toBeUndefined();
    // The contract reuses the Core build the job made in an earlier step: it
    // builds Core only when that build is missing or older than its sources.
    expect(rootScripts['test:theme-family'].split(' && ')).toEqual([
      'node scripts/core-build-if-stale.mjs',
      'pnpm -F @astryxdesign/sandbox generate:theme-family',
      'node .github/scripts/theme-family-cascade.js',
    ]);
    expect(rootScripts['test:theme-family']).not.toMatch(
      /@astryxdesign\/core build|clean-dist/,
    );
    expect(read('scripts/core-build-if-stale.mjs')).toContain(
      'await ensureCoreBuiltForRun();',
    );
    const contractSteps = ci.jobs['node-browser-contracts'].steps.map(
      each => each.name,
    );
    expect(contractSteps.indexOf('Build core package')).toBeGreaterThan(-1);
    expect(contractSteps.indexOf('Build core package')).toBeLessThan(
      contractSteps.indexOf('Run the theme-family contract'),
    );
    const familyCommands = new Map([
      [
        'Install Playwright for theme-family contract',
        'npx playwright install chromium',
      ],
      [
        'Run the theme-family contract',
        // Bounded by the time the job's limit leaves, less a minute.
        'timeout "$left" pnpm test:theme-family',
      ],
    ]);
    for (const [name, command] of familyCommands) {
      const ownerStep = step(ci.jobs['node-browser-contracts'], name);
      // The Node browser contracts job owns the theme-family contract.
      expect(ownerStep.if).toBe(BROAD_ONLY);
      if (command.startsWith('timeout'))
        expect(ownerStep.run).toContain(command);
      else expect(ownerStep.run).toBe(command);
      expect(step(ci.jobs['test-build'], name)).toBeUndefined();
    }
  });

  it('keeps required build and docsite contexts green without their heavy work', () => {
    expect(
      step(ci.jobs['docsite-build'], 'Skip docsite work for Node tooling').if,
    ).toContain(TOOLING_TRUE);
    expect(
      step(ci.jobs['docsite-data'], 'Skip docsite work for Node tooling').if,
    ).toContain(TOOLING_TRUE);
    for (const name of [
      'Build docsite workspace dependencies',
      'Build the docsite',
    ]) {
      expect(step(ci.jobs['docsite-build'], name).if).toContain(TOOLING_FALSE);
    }
    for (const name of [
      'Build docsite workspace dependencies',
      'Generate the docsite data',
      "Write the docsite's API surface",
      'test-docsite (data tests)',
    ]) {
      expect(step(ci.jobs['docsite-data'], name).if).toContain(TOOLING_FALSE);
    }
    // The browser contracts run only when the build found them in scope,
    // which a tooling-only change never is.
    expect(
      step(
        ci.jobs['docsite-build'],
        'Decide whether the browser contracts apply',
      ).run,
    ).toContain(TOOLING_FALSE);

    for (const candidate of [
      ...ci.jobs['build-storybook'].steps,
      ...ci.jobs.typecheck.steps,
    ]) {
      if (
        candidate.id === 'scope' ||
        candidate.with?.path === '.test-scope' ||
        candidate.name === 'Skip heavy work for a specialized lane' ||
        candidate.name === 'Skip typechecks for a specialized lane' ||
        candidate.name === 'Lab-only: Lab tests + Storybook build' ||
        candidate.name === 'Lab-only: typecheck Lab and its stories' ||
        // A checkout's second try and stop carry its own condition
        // (ci-checkout-timeout.test.mjs).
        isCheckoutRetry(candidate)
      ) {
        continue;
      }
      if (candidate.run || candidate.uses) {
        expect(candidate.if, candidate.name ?? candidate.run).toContain(
          TOOLING_FALSE,
        );
      }
    }
  });

  it('preserves the historical joins and fails them on owned-lane failure', () => {
    // room and admission only tell test when CI is full (ci-admission.test.mjs).
    expect(ci.jobs.test.needs).toEqual([
      'room',
      'admission',
      'heavy-ci',
      'release-bump',
      'test-ui',
      'repo-checks',
      'test-node',
      'node-browser-contracts',
      'swizzle-proof-scope',
      'swizzle-proof',
      'test-build',
      'test-native-swift',
      'test-react-native',
      'test-react-native-ios',
      'test-react-native-android',
      'pr-interaction',
      'pr-interaction-webkit',
      'pr-component-a11y-contracts',
      'a11y-dependent-audits-plan',
      'pr-a11y-dependent-audits',
      // Read for its visual_blocks and visual_block_reason outputs and its
      // result when it ends undecided (spec:AST-030 FR12).
      'pr-visual',
      'no-new-effects',
      // A removed or newly required public API needs a [breaking] Changeset; a
      // skip passes (changeset-coverage.test.mjs).
      'breaking-changeset',
    ]);
    expect(ci.jobs.build.needs).toEqual([
      'room',
      'admission',
      'heavy-ci',
      'build-storybook',
      'typecheck',
    ]);
    const testJoin = step(ci.jobs.test, 'Require expected test-owner outcomes');
    expect(testJoin.run).toBe('node .github/scripts/ci-test-join.mjs');
    expect(ci.jobs.test.permissions).toEqual({
      contents: 'read',
      'pull-requests': 'read',
    });
    // A release-branch pull request is spec-only, but its join still runs to
    // require the release bump's own validation; so does a change only to the
    // recorded Node test times, which the Node leg plan's check gates.
    expect(withoutReportGate(testJoin.if)).toBe(
      "steps.scope.outputs.spec_only != 'true' || steps.scope.outputs.release_bump == 'true' || steps.scope.outputs.times_only == 'true' || steps.scope.outputs.docs_only == 'true'",
    );
    expect(testJoin.env).toMatchObject({
      RELEASE_BUMP: '${{ steps.scope.outputs.release_bump }}',
      RELEASE_BUMP_RESULT: '${{ needs.release-bump.result }}',
      DOCSITE_ONLY: '${{ steps.scope.outputs.docsite_only }}',
      SPEC_ONLY: '${{ steps.scope.outputs.spec_only }}',
      TOOLING_ONLY: '${{ steps.scope.outputs.tooling_only }}',
      TEST_UI_RESULT: '${{ needs.test-ui.result }}',
      REPO_CHECKS_RESULT: '${{ needs.repo-checks.result }}',
      TEST_NODE_RESULT: '${{ needs.test-node.result }}',
      NODE_BROWSER_CONTRACTS_RESULT:
        '${{ needs.node-browser-contracts.result }}',
      SWIZZLE_PROOF_SCOPE_RESULT: '${{ needs.swizzle-proof-scope.result }}',
      SWIZZLE_PROOF_MODE: '${{ needs.swizzle-proof-scope.outputs.mode }}',
      SWIZZLE_PROOF_RESULT: '${{ needs.swizzle-proof.result }}',
      TEST_BUILD_RESULT: '${{ needs.test-build.result }}',
      TEST_NATIVE_SWIFT_RESULT: '${{ needs.test-native-swift.result }}',
      TEST_REACT_NATIVE_RESULT: '${{ needs.test-react-native.result }}',
      TEST_REACT_NATIVE_IOS_RESULT: '${{ needs.test-react-native-ios.result }}',
      TEST_REACT_NATIVE_ANDROID_RESULT:
        '${{ needs.test-react-native-android.result }}',
      PR_INTERACTION_RESULT: '${{ needs.pr-interaction.result }}',
      PR_INTERACTION_WEBKIT_RESULT: '${{ needs.pr-interaction-webkit.result }}',
      PR_COMPONENT_A11Y_CONTRACTS_RESULT:
        '${{ needs.pr-component-a11y-contracts.result }}',
    });
    const buildJoin = step(
      ci.jobs.build,
      'Assert parallel builds succeeded',
    ).run;
    expect(buildJoin).toContain(
      '[ "${{ needs.build-storybook.result }}" = "success" ] || exit 1',
    );
    expect(buildJoin).not.toContain('build-sandbox');
    expect(buildJoin).toContain(
      '[ "${{ needs.typecheck.result }}" = "success" ] || exit 1',
    );
  });

  it("reads the merge base's sizes from main's kept records, building the base only without one", () => {
    const main = load('.github/workflows/deploy.yml');
    expect(step(main.jobs.typecheck, 'Record component sizes').run).toBe(
      'node .github/scripts/analyze-pr.js --main-record --output component-size.json',
    );
    expect(
      step(
        main.jobs.typecheck,
        "Keep this commit's component sizes for PR size reports",
      ).with.name,
    ).toBe('component-size-main-${{ needs.main-commit.outputs.sha }}');
    // Main no longer keeps whole package builds for pull requests.
    expect(
      step(
        main.jobs.typecheck,
        "Keep this commit's package builds for PR size reports",
      ),
    ).toBeUndefined();
    const job = ci.jobs['build-storybook'];
    expect(job.permissions.actions).toBe('read');
    const find = step(job, "Find main's size records for the merge base");
    expect(find['continue-on-error']).toBe(true);
    const download = step(
      job,
      "Download main's component sizes for the merge base",
    );
    expect(download['continue-on-error']).toBe(true);
    expect(download.with.name).toBe(
      'component-size-main-${{ steps.merge-base.outputs.sha }}',
    );
    // The analysis reads the record only when it was downloaded.
    const analyze = step(job, 'Analyze components').run;
    expect(analyze).toContain(
      'if [ -f .component-size-base/component-size.json ]',
    );
    expect(analyze).toContain(
      '--base-record .component-size-base/component-size.json',
    );
    // Only Main's own run on main for the merge-base commit counts, through
    // the shared lookup helper (main-artifact.test.mjs).
    expect(find.with.script).toContain('.github/scripts/lib/main-artifact.cjs');
    expect(find.with.script).toContain('sha: process.env.BASE_SHA');
    // The lookup and download come before the analysis that reads them.
    const names = job.steps.map(entry => entry.name);
    expect(
      names.indexOf("Download main's component sizes for the merge base"),
    ).toBeLessThan(names.indexOf('Analyze components'));
    // Without a record the merge base builds beside the Storybook build, and
    // the analysis waits for it, so every changed component keeps a before
    // size (AST-080 FR8).
    const start = step(job, 'Start building the merge base without a record');
    // Main kept no record, or its download failed: either way the base builds.
    expect(start.if).toContain("steps.component-download.outcome != 'success'");
    expect(download.id).toBe('component-download');
    expect(start.run).toContain(
      'node ../.github/scripts/analyze-pr.js --main-record --output ../.component-size-base/component-size.json',
    );
    expect(start.run).toMatch(/\|\| touch base-build\.failed &$/m);
    expect(
      names.indexOf("Find main's size records for the merge base"),
    ).toBeLessThan(
      names.indexOf('Start building the merge base without a record'),
    );
    expect(
      names.indexOf('Start building the merge base without a record'),
    ).toBeLessThan(names.indexOf('Build packages and Storybook'));
    const wait = step(job, "Wait for the merge base's sizes");
    expect(wait.if).toContain("steps.base-build.outputs.started == 'true'");
    expect(names.indexOf("Wait for the merge base's sizes")).toBeLessThan(
      names.indexOf('Analyze components'),
    );
  });

  it.each([
    [
      'built',
      'base-build.done',
      'true',
      true,
      '::notice title=Merge base built::',
    ],
    [
      'failed',
      'base-build.failed',
      'true',
      false,
      '::warning title=Merge base not built::Building the merge base failed or timed out; Before and Delta stay empty.',
    ],
    [
      "failed while building only for its API surface, keeping Main's size record,",
      'base-build.failed',
      'false',
      true,
      '::warning title=Merge base not built::Building the merge base failed or timed out; the API changes are not compared.',
    ],
  ])(
    'collects a merge base that %s',
    (_label, marker, needSizes, kept, message) => {
      const wait = step(
        ci.jobs['build-storybook'],
        "Wait for the merge base's sizes",
      );
      expect(wait.env.NEED_SIZES).toBe(
        "${{ steps.component-download.outcome != 'success' }}",
      );
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'base-build-'));
      try {
        fs.mkdirSync(path.join(root, '.component-size-base'));
        fs.writeFileSync(
          path.join(root, '.component-size-base/component-size.json'),
          '{}',
        );
        fs.writeFileSync(path.join(root, 'base-build.log'), 'log\n');
        fs.writeFileSync(path.join(root, marker), '');
        const out = execFileSync('bash', ['-e', '-c', wait.run], {
          cwd: root,
          encoding: 'utf8',
          env: {...process.env, NEED_SIZES: needSizes},
        });
        expect(out).toContain(message);
        expect(
          fs.existsSync(
            path.join(root, '.component-size-base/component-size.json'),
          ),
        ).toBe(kept);
      } finally {
        fs.rmSync(root, {recursive: true, force: true});
      }
    },
  );

  it("compares the merge base's API surface from main's kept record, or from a base built for its sizes", () => {
    const main = load('.github/workflows/deploy.yml');
    const record = step(
      main.jobs.typecheck,
      'Record the published API surface',
    );
    expect(record.run).toBe(
      'node scripts/api-report/cli.mjs --surface api-surface',
    );
    // Evidence only (INV24): neither step can fail main's validation.
    expect(record['continue-on-error']).toBe(true);
    const keep = step(
      main.jobs.typecheck,
      "Keep this commit's API surface for PR API changes",
    );
    expect(keep['continue-on-error']).toBe(true);
    expect(keep.with).toMatchObject({
      name: 'api-surface-main-${{ needs.main-commit.outputs.sha }}',
      path: 'api-surface/',
      // breaking-changeset reads the latest release's cut commit too.
      'retention-days': 90,
    });
    const mainNames = main.jobs.typecheck.steps.map(entry => entry.name);
    expect(
      mainNames.indexOf('Record the published API surface'),
    ).toBeGreaterThan(
      main.jobs.typecheck.steps.findIndex(entry => entry.run === 'pnpm build'),
    );

    const job = ci.jobs['build-storybook'];
    const find = step(job, "Find main's size records for the merge base");
    expect(find.with.script).toContain("['api_run_id', 'api-surface-main'");
    const download = step(
      job,
      "Download main's API surface for the merge base",
    );
    expect(download.id).toBe('api-download');
    expect(download['continue-on-error']).toBe(true);
    expect(download.with).toMatchObject({
      name: 'api-surface-main-${{ steps.merge-base.outputs.sha }}',
      'run-id': '${{ steps.size-records.outputs.api_run_id }}',
      path: '.api-surface-base',
    });
    const start = step(job, 'Start building the merge base without a record');
    // A missing API surface alone also starts the build when the pull
    // request can change a published package: without a surface of the
    // merge base, no API changes are compared.
    expect(start.if).toContain(
      "(steps.component-download.outcome != 'success' || (steps.api-download.outcome != 'success' && (steps.scope.outputs.touches == 'true' || steps.scope.outputs.full_suite != 'false')))",
    );
    expect(start.env.NEED_SIZES).toBe(
      "${{ steps.component-download.outcome != 'success' }}",
    );
    // The head's API report script runs only in the step guarded for it.
    expect(start.run).not.toContain('scripts/api-report/cli.mjs');
    expect(start.env.NEED_API).toBe(
      "${{ steps.api-download.outcome != 'success' }}",
    );
    expect(start.run).toContain('pnpm -F @astryxdesign/cli sync:api-types');
    const names = job.steps.map(entry => entry.name);
    const at = name => names.indexOf(name);
    expect(at("Download main's API surface for the merge base")).toBeLessThan(
      at('Start building the merge base without a record'),
    );
    expect(at("Wait for the merge base's sizes")).toBeLessThan(
      at('Report API changes'),
    );
    expect(step(job, 'Report API changes')['continue-on-error']).toBe(true);
  });

  // The merge base's background build, run with stub git, pnpm and node:
  // git reports which paths the pull request changes, and pnpm records each
  // build it is asked for.
  const runBaseBuild = ({needApi, changed, needSizes = true}) => {
    const start = step(
      ci.jobs['build-storybook'],
      'Start building the merge base without a record',
    );
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'base-build-'));
    const bin = path.join(root, '.bin');
    try {
      fs.mkdirSync(bin);
      const stub = (name, body) => {
        fs.writeFileSync(path.join(bin, name), `#!/bin/bash\n${body}\n`);
        fs.chmodSync(path.join(bin, name), 0o755);
      };
      stub(
        'git',
        [
          'if [ "$1" = worktree ]; then mkdir -p "$4"; exit 0; fi',
          'if [ "$1" = diff ]; then',
          '  for p in "${@:6}"; do',
          `    case " ${changed.join(' ')} " in *" \${p%/} "*) exit 1;; esac`,
          '  done',
          '  exit 0',
          'fi',
        ].join('\n'),
      );
      stub('pnpm', `echo "$*" >> "${root}/pnpm.log"`);
      stub('node', `echo "$*" >> "${root}/node.log"`);
      // The step's script runs in the merge base's worktree.
      fs.mkdirSync(path.join(root, '.size-base/packages/themes/neutral'), {
        recursive: true,
      });
      execFileSync('bash', ['-e', '-c', start.run], {
        cwd: root,
        env: {
          ...process.env,
          PATH: `${bin}:${process.env.PATH}`,
          GITHUB_OUTPUT: path.join(root, 'output'),
          BASE_SHA: 'base',
          HEAD_SHA: 'head',
          NEED_API: String(needApi),
          NEED_SIZES: String(needSizes),
        },
      });
      const deadline = Date.now() + 20_000;
      while (
        !fs.existsSync(path.join(root, 'base-build.done')) &&
        !fs.existsSync(path.join(root, 'base-build.failed'))
      ) {
        if (Date.now() > deadline)
          throw new Error('the base build did not finish');
        execFileSync('sleep', ['0.1']);
      }
      expect(fs.existsSync(path.join(root, 'base-build.done'))).toBe(true);
      const lines = name => {
        const log = path.join(root, name);
        return fs.existsSync(log)
          ? fs.readFileSync(log, 'utf8').trim().split('\n')
          : [];
      };
      return {builds: lines('pnpm.log'), scripts: lines('node.log')};
    } finally {
      fs.rmSync(root, {recursive: true, force: true});
    }
  };

  it.each([
    ['changes only Core', ['packages/core']],
    ['changes only a theme', ['packages/themes/neutral']],
    ['changes the CLI', ['packages/cli']],
  ])(
    "writes the CLI's API declarations for a merge base without Main's surface when a pull request %s",
    (_label, changed) => {
      // The head build always writes them, so the base must too: without
      // them the API changes report the CLI as unknown.
      const {builds} = runBaseBuild({needApi: true, changed});
      expect(builds).toContain('-F @astryxdesign/cli sync:api-types');
      // A theme builds when its own directory or a shared report input
      // (Core and the CLI among them) changes, as the API report counts it.
      expect(builds).toContain('-F ./packages/themes/neutral/ build');
    },
  );

  it("builds no published package's API for a merge base whose surface Main kept", () => {
    const {builds, scripts} = runBaseBuild({
      needApi: false,
      changed: ['packages/cli'],
    });
    expect(builds).not.toContain('-F @astryxdesign/cli sync:api-types');
    expect(builds).toContain('-F @astryxdesign/core build');
    expect(scripts.some(s => s.includes('analyze-pr.js --main-record'))).toBe(
      true,
    );
  });

  it("builds only the published packages' API for a merge base whose sizes Main kept", () => {
    const {builds, scripts} = runBaseBuild({
      needApi: true,
      needSizes: false,
      changed: ['packages/core'],
    });
    expect(builds).toContain('-F @astryxdesign/core build');
    expect(builds).toContain('-F @astryxdesign/cli sync:api-types');
    // Main's downloaded size record stays: the analyzer does not rewrite it.
    expect(scripts.some(s => s.includes('analyze-pr.js'))).toBe(false);
  });

  // The stub CLI writes a surface when asked for one (or fails to, for a
  // base whose surface cannot be written) and prints the --changes call.
  const stubCli = ({supported, surfaceWrites = true}) =>
    `${supported ? "// '--base-surface'\n" : ''}import fs from 'node:fs';
const args = process.argv.slice(2);
if (args[0] === '--surface') {
  if (!${surfaceWrites}) process.exit(1);
  fs.mkdirSync(args[1], {recursive: true});
  fs.writeFileSync(args[1] + '/surface.json', JSON.stringify(args));
} else console.log(JSON.stringify(args));
`;

  it.each([
    [
      'main kept',
      {main: true},
      ['--base-surface', '.api-surface-base', '--base-record', 'main'],
    ],
    [
      'of the base this run built for its sizes',
      {built: true},
      ['--base-surface', '.api-surface-build', '--base-record', 'build'],
    ],
    ['nobody kept or built', {}, []],
    [
      'of a built base whose surface cannot be written',
      {built: true, surfaceWrites: false},
      [],
    ],
    ['main kept, for a head predating it,', {main: true, supported: false}, []],
  ])(
    'compares the API changes with the surface %s',
    (
      _label,
      {main = false, built = false, supported = true, surfaceWrites = true},
      extra,
    ) => {
      const report = step(ci.jobs['build-storybook'], 'Report API changes');
      const root = fs.mkdtempSync(path.join(os.tmpdir(), 'api-changes-'));
      try {
        fs.mkdirSync(path.join(root, 'scripts/api-report'), {recursive: true});
        fs.writeFileSync(
          path.join(root, 'scripts/api-report/cli.mjs'),
          stubCli({supported, surfaceWrites}),
        );
        if (main) {
          fs.mkdirSync(path.join(root, '.api-surface-base'));
          fs.writeFileSync(
            path.join(root, '.api-surface-base/surface.json'),
            '{}',
          );
        }
        if (built) {
          fs.mkdirSync(path.join(root, '.size-base'));
          fs.writeFileSync(path.join(root, 'base-build.done'), '');
        }
        const out = execFileSync('bash', ['-e', '-c', report.run], {
          cwd: root,
          encoding: 'utf8',
          // The merge base build-storybook's own step found.
          env: {...process.env, BASE_SHA: 'abc123'},
        });
        expect(JSON.parse(out.trim().split('\n').at(-1))).toEqual([
          '--changes',
          '--base',
          'abc123',
          ...extra,
        ]);
        if (built && surfaceWrites && supported)
          expect(
            JSON.parse(
              fs.readFileSync(
                path.join(root, '.api-surface-build/surface.json'),
                'utf8',
              ),
            ),
          ).toEqual([
            '--surface',
            '.api-surface-build',
            '--root',
            '.size-base',
          ]);
      } finally {
        fs.rmSync(root, {recursive: true, force: true});
      }
    },
  );

  it('builds no Sandbox and builds Storybook once per pull-request run', () => {
    // Vercel builds the Sandbox preview; nothing downloaded CI's copy.
    expect(ci.jobs['build-sandbox']).toBeUndefined();
    expect(ci.jobs['build-storybook'].outputs).not.toHaveProperty(
      'sandbox_url',
    );
    const storybookBuilders = Object.entries(ci.jobs).flatMap(([name, job]) =>
      (job.steps ?? [])
        .filter(s =>
          /storybook build|build-packages-and-storybook/.test(s.run ?? ''),
        )
        .filter(
          s => !/^github\.event_name == 'workflow_dispatch'/.test(s.if ?? ''),
        )
        .map(() => name),
    );
    expect(storybookBuilders).toEqual(['build-storybook']);
  });

  it('keeps removed preview publication out of the tooling lane', () => {
    expect(prComment.jobs.resolve.outputs.tooling_only).toContain(
      'steps.identity.outputs.tooling_only',
    );
    expect(prComment.jobs['deploy-preview']).toBeUndefined();
    expect(prComment.jobs.comment.if).toContain(
      "needs.resolve.outputs.tooling_only != 'true'",
    );
    expect(prComment.jobs['spec-only-reconcile'].if).toContain(
      "needs.resolve.outputs.tooling_only == 'true'",
    );
    expect(
      step(prComment.jobs['spec-only-reconcile'], 'Report no visual scope').run,
    ).toContain('canonical visual checks are not applicable');
    expect(prComment.jobs.invalidate).toBeUndefined();
  });
});
