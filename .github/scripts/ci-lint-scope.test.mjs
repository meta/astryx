// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Contract: required lint takes its documentation and spec fast paths.
 *
 * lint.yml classifies a pull request's files with the trusted classifier from
 * the base branch and skips full ESLint for a spec-only or docsite-only change;
 * a tooling-only change still runs it (spec:AST-030 FR8). The docs lane lints
 * and format-checks only the docsite files that the change adds, changes or
 * renames. Its checkout was
 * depth 1, where the merge commit never reaches its merge base with the base
 * branch, so the classifier was never fed and every pull request ran full lint.
 * These cases run the real step script
 * and the real classifier with real git, checked out the way the workflow
 * checks out. They also pin the heap that the Lint job and the root lint
 * scripts give ESLint.
 */

import {execFileSync, spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {withoutReportGate} from './ci-pr-gate.mjs';

import {canSkipBaselineCheck} from './provenance-baseline-scope.mjs';

import {
  createRepository,
  importCommits,
} from '../../scripts/lib/git-fixture.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const lint = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/lint.yml'), 'utf8'),
);
const steps = lint.jobs.lint.steps;
const checkout = steps.find(step => step.uses?.startsWith('actions/checkout'));
const classify = steps.find(step => step.name === 'Classify changed files');
const CLASSIFIER_FILES = [
  '.github/scripts/change-scope.cjs',
  '.github/scripts/knowledge-paths.cjs',
  'scripts/component-packages.cjs',
];

const scratch = [];
afterAll(() => {
  for (const dir of scratch) fs.rmSync(dir, {recursive: true, force: true});
});

function git(cwd, ...args) {
  return execFileSync('git', args, {
    cwd,
    encoding: 'utf8',
    env: {
      ...process.env,
      GIT_AUTHOR_NAME: 'ci',
      GIT_AUTHOR_EMAIL: 'ci@example.com',
      GIT_COMMITTER_NAME: 'ci',
      GIT_COMMITTER_EMAIL: 'ci@example.com',
    },
  }).trim();
}

function write(dir, file, text) {
  fs.mkdirSync(path.dirname(path.join(dir, file)), {recursive: true});
  fs.writeFileSync(path.join(dir, file), text);
}

// The base repository: the trusted classifier on main, and main moving on
// after the pull requests below branch. Each pull request adds its own commit
// and the merge commit GitHub builds for it. fast-import writes them, so a
// pull request costs one git launch, not one per step.
let origin = '';
let base = '';
let mainTip = '';
let pullRequests = 0;
beforeAll(() => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-scope-'));
  scratch.push(dir);
  origin = path.join(dir, 'origin.git');
  const classifier = Object.fromEntries(
    CLASSIFIER_FILES.map(file => [
      file,
      fs.readFileSync(path.join(root, file), 'utf8'),
    ]),
  );
  const hashes = createRepository(
    origin,
    [
      {
        ref: 'refs/heads/main',
        name: 'base',
        message: 'base',
        files: {
          ...classifier,
          'docs/specs/AST-999-example/spec.md': '# Example\n',
          'packages/core/src/Example/Example.tsx': 'export {};\n',
        },
      },
      ...[0, 1, 2].map(i => ({
        ref: 'refs/heads/main',
        name: `main ${i}`,
        message: `main ${i}`,
        files: {'README.md': `${i}\n`},
      })),
    ],
    {bare: true},
  );
  base = hashes.base;
  mainTip = hashes['main 2'];
});

/**
 * A pull request that changes `prFiles`, branched from main's base before main
 * moved on. Returns the scope outputs the lint step writes when checked out
 * the way lint.yml checks out.
 */
function classifyPullRequest(prFiles) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-scope-'));
  scratch.push(dir);
  pullRequests += 1;
  const merge = `refs/pull/${pullRequests}/merge`;
  importCommits(origin, [
    {
      ref: `refs/heads/pr-${pullRequests}`,
      name: 'pr',
      parent: base,
      message: 'the pull request',
      files: prFiles,
    },
    {
      ref: merge,
      parent: mainTip,
      merges: ['pr'],
      message: 'Merge the pull request',
      files: prFiles,
    },
  ]);

  const workspace = path.join(dir, 'ws');
  fs.mkdirSync(workspace);
  git(workspace, 'init', '-q');
  git(workspace, 'remote', 'add', 'origin', `file://${origin}`);
  const depth = checkout.with?.['fetch-depth'] ?? 1;
  git(workspace, 'fetch', '-q', `--depth=${depth}`, 'origin', merge);
  git(workspace, 'checkout', '-q', '--detach', 'FETCH_HEAD');
  const output = path.join(dir, 'output');
  fs.writeFileSync(output, '');
  const result = spawnSync(
    'bash',
    [
      '--noprofile',
      '--norc',
      '-eo',
      'pipefail',
      '-c',
      classify.run.replaceAll('${{ github.base_ref }}', 'main'),
    ],
    {
      cwd: workspace,
      encoding: 'utf8',
      env: {...process.env, GITHUB_OUTPUT: output, RUNNER_TEMP: dir},
    },
  );
  expect(result.status, result.stderr).toBe(0);
  return Object.fromEntries(
    fs
      .readFileSync(output, 'utf8')
      .trim()
      .split('\n')
      .map(line => line.split('=')),
  );
}

describe('required lint routing', () => {
  it('checks out enough history for the merge commit to reach its merge base, as check-scope does', () => {
    expect(checkout.with?.['fetch-depth']).toBe(50);
  });

  it('takes the spec fast path for a spec-only pull request', () => {
    expect(
      classifyPullRequest({
        'docs/specs/AST-999-example/spec.md': '# Changed\n',
      }),
    ).toMatchObject({spec_only: 'true', docsite_only: 'false'});
  });

  it('runs full lint when a component file changes beside the spec', () => {
    expect(
      classifyPullRequest({
        'docs/specs/AST-999-example/spec.md': '# Changed\n',
        'packages/core/src/Example/Example.tsx': 'export const a = 1;\n',
      }),
    ).toMatchObject({
      spec_only: 'false',
      docsite_only: 'false',
      tooling_only: 'false',
      // Only the classifier writes full_suite, so the classifier answered.
      full_suite: 'false',
    });
  });

  it('gives the full ESLint pass a 6 GB heap, and the baseline check the same', () => {
    // The type-aware pass outgrew 4 GB on main; 6 GB stays well inside the
    // 16 GB runner.
    const eslint = steps.find(step => step.name === 'Run ESLint');
    expect(lint.jobs.lint['runs-on']).toBe('ubuntu-24.04-arm');
    expect(eslint.env.NODE_OPTIONS).toMatch(/^--max-old-space-size=6144( |$)/);
    expect(
      steps.find(step => step.name === 'Check the comment-provenance baseline')
        .env.NODE_OPTIONS,
    ).toBe(eslint.env.NODE_OPTIONS);
  });

  it("gives the root lint scripts the Lint job's heap, as a node flag", () => {
    // A local `pnpm lint` has no workflow env, so the script itself names the
    // heap. A shell `NODE_OPTIONS=` prefix would not run on Windows.
    const heap = steps
      .find(step => step.name === 'Run ESLint')
      .env.NODE_OPTIONS.match(/--max-old-space-size=(\d+)/)[1];
    const {scripts} = JSON.parse(
      fs.readFileSync(path.join(root, 'package.json'), 'utf8'),
    );
    for (const name of ['lint', 'lint:strict']) {
      const script = scripts[name];
      // The heap goes to the Node process that runs ESLint, as a flag.
      expect(script).toMatch(/\bnode --max-old-space-size=\d+ \S*eslint\S*/);
      expect(script.match(/--max-old-space-size=(\d+)/)?.[1]).toBe(heap);
      expect(script).not.toContain('NODE_OPTIONS=');
    }
  });

  it('checks the comment-provenance baseline in full lint, and a baseline-only change runs it', () => {
    const check = steps.find(
      step => step.name === 'Check the comment-provenance baseline',
    );
    expect(check.run).toContain(
      'node internal/eslint-plugin-astryx/no-comment-provenance.baseline.mjs --check',
    );
    expect(check.run).toContain(
      'node .github/scripts/provenance-baseline-scope.mjs "$RUNNER_TEMP/changed-files"',
    );
    expect(check.env.NODE_OPTIONS).toBe(
      steps.find(step => step.name === 'Run ESLint').env.NODE_OPTIONS,
    );
    // The same lanes as ESLint: everything but the docs and spec fast paths.
    expect(check.if).toBe(steps.find(step => step.name === 'Run ESLint').if);
    expect(steps.indexOf(check)).toBeGreaterThan(
      steps.findIndex(step => step.uses === './.github/actions/setup'),
    );
    expect(
      classifyPullRequest({
        'internal/eslint-plugin-astryx/no-comment-provenance.baseline.json':
          '{}\n',
      }),
    ).toMatchObject({spec_only: 'false', docsite_only: 'false'});
  });

  it('skips the baseline check only for a known change that cannot make the baseline stale', () => {
    const baseline = {'packages/core/src/Button/Button.tsx': []};
    for (const file of [
      'packages/core/src/Button/Button.tsx',
      'internal/eslint-plugin-astryx/no-comment-provenance.baseline.json',
      'internal/eslint-plugin-astryx/no-comment-provenance.js',
      'internal/eslint-plugin-astryx/no-comment-provenance.baseline.mjs',
      'internal/eslint-plugin-astryx/rule-baseline.mjs',
      'eslint.config.mjs',
    ]) {
      expect(canSkipBaselineCheck([file], baseline), file).toBe(false);
    }
    expect(
      canSkipBaselineCheck(['packages/core/src/Badge/Badge.tsx'], baseline),
    ).toBe(true);
    // A rename lists both paths, so moving a baselined file runs the check.
    expect(
      canSkipBaselineCheck(
        [
          'packages/core/src/Button/Button.tsx',
          'packages/core/src/Button/BaseButton.tsx',
        ],
        baseline,
      ),
    ).toBe(false);
    // An empty list is not a known change.
    expect(canSkipBaselineCheck([], baseline)).toBe(false);
    // ESLint skips what an ignore file names, and reads the rule from the
    // plugin entry.
    for (const file of [
      '.gitignore',
      'packages/core/.gitignore',
      'internal/eslint-plugin-astryx/index.js',
    ]) {
      expect(canSkipBaselineCheck([file], baseline), file).toBe(false);
    }
  });

  // Runs the step's own script in a scratch repository whose merge commit
  // changes `files`, with a stub baseline script that prints a marker.
  function runBaselineStep({event = 'pull_request', files, baseline = '{}'}) {
    const check = steps.find(
      step => step.name === 'Check the comment-provenance baseline',
    );
    const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'provenance-step-'));
    scratch.push(repo);
    const write = (file, text) => {
      fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true});
      fs.writeFileSync(path.join(repo, file), text);
    };
    write(
      '.github/scripts/provenance-baseline-scope.mjs',
      fs.readFileSync(
        path.join(root, '.github/scripts/provenance-baseline-scope.mjs'),
        'utf8',
      ),
    );
    write(
      'internal/eslint-plugin-astryx/no-comment-provenance.baseline.json',
      baseline,
    );
    write(
      'internal/eslint-plugin-astryx/no-comment-provenance.baseline.mjs',
      "console.log('BASELINE CHECK RAN');\n",
    );
    write('docs/README.md', 'base\n');
    write('packages/core/src/Button/Button.tsx', 'base\n');
    const g = (...args) =>
      execFileSync(
        'git',
        ['-C', repo, '-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
        {
          encoding: 'utf8',
        },
      );
    g('init', '-q');
    g('add', '-A');
    g('commit', '-qm', 'base', '--no-verify');
    for (const file of files) write(file, 'changed\n');
    g('add', '-A');
    g('commit', '-qm', 'change', '--allow-empty', '--no-verify');
    const merge = g('rev-parse', 'HEAD').trim();
    const runnerTemp = fs.mkdtempSync(
      path.join(os.tmpdir(), 'provenance-tmp-'),
    );
    scratch.push(runnerTemp);
    return execFileSync('bash', ['-e', '-c', check.run], {
      cwd: repo,
      encoding: 'utf8',
      env: {
        ...process.env,
        EVENT_NAME: event,
        MERGE_SHA: merge,
        RUNNER_TEMP: runnerTemp,
      },
    });
  }

  it('runs the baseline check for a push, a baselined change, a helper failure and an empty list, and skips an unrelated change', () => {
    const baseline = JSON.stringify({
      'packages/core/src/Button/Button.tsx': [],
    });
    const ran = options =>
      runBaselineStep(options).includes('BASELINE CHECK RAN');
    expect(ran({event: 'push', files: ['docs/README.md'], baseline})).toBe(
      true,
    );
    expect(
      ran({files: ['packages/core/src/Button/Button.tsx'], baseline}),
    ).toBe(true);
    expect(ran({files: ['.gitignore'], baseline})).toBe(true);
    // A baseline the helper cannot parse: the helper fails, the check runs.
    expect(ran({files: ['docs/README.md'], baseline: '{not json'})).toBe(true);
    // A merge commit that changes nothing: an empty list runs the check.
    expect(ran({files: [], baseline})).toBe(true);
    expect(ran({files: ['docs/README.md'], baseline})).toBe(false);
  });

  it('runs the baseline check when the helper fails or the file list is empty', () => {
    const check = steps.find(
      step => step.name === 'Check the comment-provenance baseline',
    );
    expect(check.run).toContain('git diff --name-only --no-renames');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'provenance-scope-'));
    scratch.push(dir);
    const helper = path.join(
      root,
      '.github/scripts/provenance-baseline-scope.mjs',
    );
    const exitOf = (list, baseline) => {
      fs.writeFileSync(path.join(dir, 'changed'), list);
      fs.writeFileSync(path.join(dir, 'baseline.json'), baseline);
      return spawnSync(
        'node',
        [
          helper,
          path.join(dir, 'changed'),
          '--baseline',
          path.join(dir, 'baseline.json'),
        ],
        {encoding: 'utf8'},
      ).status;
    };
    // Exit 0, the only answer that skips: a known list that touches nothing.
    expect(exitOf('docs/README.md\n', '{}')).toBe(0);
    expect(exitOf('', '{}')).not.toBe(0);
    expect(exitOf('docs/README.md\n', '{not json')).not.toBe(0);
    expect(
      spawnSync('node', [helper, path.join(dir, 'missing')], {
        encoding: 'utf8',
      }).status,
    ).not.toBe(0);
  });
});

describe('formatting of changed files', () => {
  const format = steps.find(
    step => step.name === 'Check formatting of changed files',
  );
  // The repository's own Prettier package folder, which the stand-in npm
  // links where the step installs Prettier.
  const prettierPackage = fs.realpathSync(
    path.join(root, 'node_modules/prettier'),
  );
  const lockedPrettier = fs
    .readFileSync(path.join(root, 'pnpm-lock.yaml'), 'utf8')
    .match(
      /^ {2}\.:\n[\s\S]*?^ {6}prettier:\n {8}specifier: .*\n {8}version: ([^\s(]+)/m,
    )[1];

  /**
   * Runs the step on a one-file change. By default the checkout has no
   * installed dependencies, as the spec lane has: a stand-in `npm` records
   * what the step installs and links the repository's own Prettier in its
   * place. With `installed`, the checkout has that Prettier installed, as the
   * docs lane has after setup.
   * @param {string} text the changed file's text
   * @param {{file?: string, npmFails?: boolean, installed?: boolean}} [options]
   *   the changed file, whether the stand-in npm fails as a failed download
   *   does, and whether Prettier is installed
   */
  function runFormatStep(
    text,
    {
      file = 'docs/specs/AST-999-example/spec.md',
      npmFails = false,
      installed = false,
    } = {},
  ) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-format-'));
    scratch.push(dir);
    const workspace = path.join(dir, 'ws');
    for (const file of [
      '.prettierrc.json',
      '.prettierignore',
      'pnpm-lock.yaml',
    ])
      write(workspace, file, fs.readFileSync(path.join(root, file), 'utf8'));
    git(workspace, 'init', '-q');
    git(workspace, 'add', '-A');
    git(workspace, 'commit', '-q', '-m', 'base');
    write(workspace, file, text);
    git(workspace, 'add', '-A');
    git(workspace, 'commit', '-q', '-m', 'the pull request');
    if (installed) {
      const modules = path.join(workspace, 'node_modules');
      fs.mkdirSync(path.join(modules, '.bin'), {recursive: true});
      fs.symlinkSync(prettierPackage, path.join(modules, 'prettier'));
      fs.symlinkSync(
        '../prettier/bin/prettier.cjs',
        path.join(modules, '.bin/prettier'),
      );
    }
    const bin = path.join(dir, 'bin');
    write(
      bin,
      'npm',
      [
        '#!/bin/bash',
        `echo "$*" > ${JSON.stringify(path.join(dir, 'npm-args'))}`,
        ...(npmFails ? ['exit 1'] : []),
        'while [ $# -gt 0 ]; do [ "$1" = --prefix ] && prefix=$2; shift; done',
        'mkdir -p "$prefix/node_modules/.bin"',
        `ln -s ${JSON.stringify(prettierPackage)} "$prefix/node_modules/prettier"`,
        'ln -s ../prettier/bin/prettier.cjs "$prefix/node_modules/.bin/prettier"',
      ].join('\n'),
    );
    fs.chmodSync(path.join(bin, 'npm'), 0o755);
    const result = spawnSync(
      'bash',
      ['--noprofile', '--norc', '-eo', 'pipefail', '-c', format.run],
      {
        cwd: workspace,
        encoding: 'utf8',
        env: {
          ...process.env,
          PATH: `${bin}:${process.env.PATH}`,
          MERGE_SHA: git(workspace, 'rev-parse', 'HEAD'),
          RUNNER_TEMP: dir,
        },
      },
    );
    const npmArgs = fs.existsSync(path.join(dir, 'npm-args'))
      ? fs.readFileSync(path.join(dir, 'npm-args'), 'utf8').trim()
      : '';
    return {...result, npmArgs};
  }

  /**
   * Whether the step runs for an event and a merge-back detection result.
   * The detection step's id has hyphens, so the expression reads it whole.
   */
  function formatRuns({event = 'pull_request', mergeBack = false} = {}) {
    const expression = format.if.replaceAll(
      'steps.release-merge-back-scope.outputs.required',
      'required',
    );
    return Function(
      'github',
      'required',
      'env',
      `return Boolean(${expression});`,
    )({event_name: event}, String(mergeBack), {WITHHELD: ''});
  }

  it('runs on every pull-request lane, the docs and spec lanes included', () => {
    expect(formatRuns()).toBe(true);
    expect(formatRuns({event: 'push'})).toBe(false);
  });

  it('leaves a release merge-back to the byte-equality validator, which still runs', () => {
    const validate = steps.find(
      step => step.name === 'Validate release merge-back in required lint',
    );
    const names = steps.map(step => step.name);
    expect(formatRuns({mergeBack: true})).toBe(false);
    expect(withoutReportGate(validate.if)).toBe(
      "github.event_name == 'pull_request' && steps.release-merge-back-scope.outputs.required == 'true'",
    );
    expect(
      names.indexOf('Detect the release merge-back branch contract'),
    ).toBeLessThan(names.indexOf('Check formatting of changed files'));
  });

  it('finds the installed Prettier on the docs lane, because setup installs dependencies before the step', () => {
    const setup = steps.find(step => step.uses === './.github/actions/setup');
    const action = yaml.parse(
      fs.readFileSync(
        path.join(root, '.github/actions/setup/action.yml'),
        'utf8',
      ),
    );
    // Only a spec-only change skips setup, and setup installs unless the
    // workflow turns `install` off. Without that install, the docs lane would
    // fetch Prettier on every run, as a spec-only change does. A docs-only
    // change (spec_only is true for it) also installs, for the repository
    // guardrails.
    expect(withoutReportGate(setup.if)).toBe(
      "steps.scope.outputs.spec_only != 'true' || (steps.scope.outputs.docsite_only != 'true' && steps.scope.outputs.docs_only == 'true')",
    );
    expect(setup.with?.install ?? action.inputs.install.default).toBe('true');
    expect(steps.indexOf(setup)).toBeLessThan(steps.indexOf(format));
  });

  it('fails a docsite-only pull request whose file Prettier would reformat, with the installed Prettier', () => {
    const result = runFormatStep('export const a   =  1\n', {
      file: 'apps/docsite/src/FormatLaneFixture.tsx',
      installed: true,
    });
    expect(result.status, result.stdout + result.stderr).toBe(1);
    expect(result.stdout).toContain('apps/docsite/src/FormatLaneFixture.tsx');
    expect(result.npmArgs).toBe('');
  });

  it('passes a docsite-only pull request whose file is formatted', () => {
    const result = runFormatStep('export const a = 1;\n', {
      file: 'apps/docsite/src/FormatLaneFixture.tsx',
      installed: true,
    });
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('Every changed file is formatted.');
    expect(result.npmArgs).toBe('');
  });

  it('fails a spec-only pull request whose record Prettier would reformat', () => {
    const result = runFormatStep(
      '# Example\n\n| a | b |\n|---|---|\n| a longer cell | x |\n',
    );
    expect(result.status, result.stdout + result.stderr).toBe(1);
    expect(result.stdout).toContain('docs/specs/AST-999-example/spec.md');
    expect(result.npmArgs).toContain(`prettier@${lockedPrettier}`);
  });

  it('passes a spec-only pull request whose record is formatted', () => {
    const result = runFormatStep('# Example\n\nA formatted record.\n');
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('Every changed file is formatted.');
  });

  it('installs nothing when no TypeScript or Markdown file changed', () => {
    const result = runFormatStep('{"a": 1}\n', {
      file: 'scripts/vitest-node-durations.json',
    });
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.npmArgs).toBe('');
    expect(result.stdout).toContain('No changed TypeScript or Markdown files.');
  });

  it('names a failed Prettier install with an error annotation', () => {
    const result = runFormatStep('# Example\n\nA formatted record.\n', {
      npmFails: true,
    });
    expect(result.status).toBe(1);
    expect(result.stdout).toContain(
      `::error title=Prettier install::Prettier ${lockedPrettier} could not be installed`,
    );
  });
});

describe('ESLint on the docs lane', () => {
  const setup = steps.find(step => step.uses === './.github/actions/setup');
  const fullPass = steps.find(step => step.name === 'Run ESLint');
  const docsite = steps.find(
    step => step.name === 'Run ESLint on changed docsite files',
  );

  /**
   * Runs the step's own script in a scratch repository whose last commit makes
   * `change`. A stand-in `pnpm` records its arguments, one per line, and exits
   * with `exitCode`, as ESLint exits.
   * @param {Record<string, string | null>} change each changed file's new
   *   text, or `null` to delete it
   * @param {{exitCode?: number}} [options]
   */
  function runDocsiteStep(change, {exitCode = 0} = {}) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lint-docsite-'));
    scratch.push(dir);
    const workspace = path.join(dir, 'ws');
    write(workspace, 'apps/docsite/src/Kept.tsx', 'export const kept = 1;\n');
    write(workspace, 'apps/docsite/src/Gone.tsx', 'export const gone = 1;\n');
    write(workspace, 'apps/docsite/src/Old.ts', 'export const moved = 1;\n');
    git(workspace, 'init', '-q');
    git(workspace, 'add', '-A');
    git(workspace, 'commit', '-q', '-m', 'base');
    for (const [file, text] of Object.entries(change)) {
      if (text === null) fs.rmSync(path.join(workspace, file));
      else write(workspace, file, text);
    }
    git(workspace, 'add', '-A');
    git(workspace, 'commit', '-q', '-m', 'the pull request');
    const bin = path.join(dir, 'bin');
    const calls = path.join(dir, 'pnpm-args');
    write(
      bin,
      'pnpm',
      [
        '#!/bin/bash',
        `printf '%s\\n' "$@" >> ${JSON.stringify(calls)}`,
        `exit ${exitCode}`,
      ].join('\n'),
    );
    fs.chmodSync(path.join(bin, 'pnpm'), 0o755);
    const result = spawnSync(
      'bash',
      ['--noprofile', '--norc', '-eo', 'pipefail', '-c', docsite.run],
      {
        cwd: workspace,
        encoding: 'utf8',
        env: {
          ...process.env,
          PATH: `${bin}:${process.env.PATH}`,
          MERGE_SHA: git(workspace, 'rev-parse', 'HEAD'),
          RUNNER_TEMP: dir,
        },
      },
    );
    const args = fs.existsSync(calls)
      ? fs.readFileSync(calls, 'utf8').trim().split('\n')
      : [];
    return {...result, args};
  }

  it('routes a pull request that changes only docsite files to the docs lane', () => {
    expect(
      classifyPullRequest({
        'apps/docsite/src/Example.tsx': 'export const a = 1;\n',
      }),
    ).toMatchObject({docsite_only: 'true', spec_only: 'false'});
  });

  it('installs dependencies on the docs lane, and only the spec lane skips setup', () => {
    // A docs-only change (spec_only is true for it) also installs, for the
    // repository guardrails.
    expect(withoutReportGate(setup.if)).toBe(
      "steps.scope.outputs.spec_only != 'true' || (steps.scope.outputs.docsite_only != 'true' && steps.scope.outputs.docs_only == 'true')",
    );
  });

  it('lints on the docs lane after setup, with the heap of the full pass', () => {
    expect(withoutReportGate(docsite.if)).toBe(
      "steps.scope.outputs.docsite_only == 'true'",
    );
    // The full pass keeps its lanes.
    expect(withoutReportGate(fullPass.if)).toBe(
      "steps.scope.outputs.docsite_only != 'true' && steps.scope.outputs.spec_only != 'true'",
    );
    expect(docsite.env.NODE_OPTIONS).toBe(fullPass.env.NODE_OPTIONS);
    expect(docsite.env.LINT_HEAP_PEAK_FILE).toBe(
      fullPass.env.LINT_HEAP_PEAK_FILE,
    );
    expect(steps.indexOf(docsite)).toBeGreaterThan(steps.indexOf(setup));
  });

  it('lints each docsite file that the pull request adds, changes or renames, and no other file', () => {
    const result = runDocsiteStep({
      'apps/docsite/src/Kept.tsx': 'export const kept = 2;\n',
      'apps/docsite/src/Gone.tsx': null,
      'apps/docsite/src/Old.ts': null,
      'apps/docsite/src/New.ts': 'export const moved = 1;\n',
      'apps/docsite/src/added.mjs': 'export const added = 1;\n',
      'apps/docsite/content/page.md': '# Page\n',
      'apps/docsite/public/data.json': '{}\n',
    });
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.args.slice(0, 4)).toEqual([
      'exec',
      'eslint',
      '--max-warnings=-1',
      '--no-warn-ignored',
    ]);
    expect(result.args.slice(4).sort()).toEqual([
      'apps/docsite/src/Kept.tsx',
      'apps/docsite/src/New.ts',
      'apps/docsite/src/added.mjs',
    ]);
  });

  it('fails when ESLint reports an error', () => {
    const result = runDocsiteStep(
      {'apps/docsite/src/Kept.tsx': 'export const kept = 2;\n'},
      {exitCode: 1},
    );
    expect(result.args.slice(0, 2)).toEqual(['exec', 'eslint']);
    expect(result.status).not.toBe(0);
  });

  it('runs no ESLint when the pull request changes no file that ESLint lints', () => {
    const result = runDocsiteStep({'apps/docsite/content/page.md': '# Page\n'});
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.args).toEqual([]);
    expect(result.stdout).toContain(
      'No changed docsite file that ESLint lints.',
    );
  });

  it("errors in the root config's strict tier on a docsite file, as the full pass does", async () => {
    const {ESLint} = await import('eslint');
    const previous = process.env.ASTRYX_STRICT_LINT;
    process.env.ASTRYX_STRICT_LINT = '1';
    try {
      const eslint = new ESLint({cwd: root});
      const filePath = path.join(root, 'apps/docsite/src/LintLaneFixture.tsx');
      const lint = async code =>
        (await eslint.lintText(code, {filePath}))[0].messages
          .filter(message => message.severity === 2)
          .map(message => message.ruleId);
      expect(
        await lint(
          'export function Preview() {\n  return <iframe src="/preview" title="Preview" />;\n}\n',
        ),
      ).toContain('@eslint-react/dom-no-missing-iframe-sandbox');
      expect(
        await lint(
          'export function Preview() {\n  return <iframe sandbox="" src="/preview" title="Preview" />;\n}\n',
        ),
      ).not.toContain('@eslint-react/dom-no-missing-iframe-sandbox');
    } finally {
      if (previous === undefined) delete process.env.ASTRYX_STRICT_LINT;
      else process.env.ASTRYX_STRICT_LINT = previous;
    }
  });
});
