// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * build-storybook builds the merge base when main kept no API surface of it.
 * A package of that base builds when the API report counts it as changed:
 * its directory or any shared report input differs between the merge base
 * and the head. A package the base leaves unbuilt while its inputs changed is
 * reported as unknown, which fails breaking-changeset closed. The step names
 * the shared inputs itself (it runs no head script, which a stale branch may
 * lack), so these cases hold its list to the report's SHARED_INPUTS and run
 * its own loops in a scratch repository with real git and a stub pnpm that
 * records which packages build.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterAll, describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {
  SHARED_INPUTS,
  chooseBase,
  inputsUnchanged,
} from '../../scripts/api-report/cli.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const ci = yaml.parse(
  fs.readFileSync(path.join(root, '.github/workflows/ci.yml'), 'utf8'),
);
const baseBuild = ci.jobs['build-storybook'].steps.find(
  step => step.id === 'base-build',
);

/** The lines from `for <var> in <list>; do` through its `done`. */
function loop(script, head) {
  const lines = script.split('\n');
  const start = lines.findIndex(line => line.trim().startsWith(head));
  if (start < 0) return '';
  const end = lines.findIndex((line, i) => i > start && line.trim() === 'done');
  return lines.slice(start, end + 1).join('\n');
}
const packageLoop = loop(baseBuild.run, 'for pkg in lab charts richtext vega');
const themeLoop = loop(baseBuild.run, 'for dir in packages/themes/*/');

/** The step's `shared_inputs=( … )` array, as written. */
const sharedBlock = (() => {
  const lines = baseBuild.run.split('\n');
  const start = lines.findIndex(line => line.trim() === 'shared_inputs=(');
  if (start < 0) return [];
  const end = lines.findIndex((line, i) => i > start && line.trim() === ')');
  return lines.slice(start, end + 1);
})();
const sharedInputs = sharedBlock.slice(1, -1).map(line => line.trim());

const PACKAGES = ['core', 'cli', 'lab', 'charts', 'richtext', 'vega'];
const THEMES = ['butter', 'chocolate', 'probe'];
const temps = [];
afterAll(() => {
  for (const dir of temps) fs.rmSync(dir, {recursive: true, force: true});
});

const git = (cwd, ...args) =>
  execFileSync(
    'git',
    [
      '-c',
      'user.name=Base Build Test',
      '-c',
      'user.email=base-build@example.com',
      '-c',
      'commit.gpgsign=false',
      '-c',
      'core.hooksPath=/dev/null',
      ...args,
    ],
    {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe']},
  ).trim();

const write = (repo, file, text) => {
  fs.mkdirSync(path.dirname(path.join(repo, file)), {recursive: true});
  fs.writeFileSync(path.join(repo, file), text);
};

/**
 * A repository with the published packages' layout at a merge base, and a
 * head commit that changes `files`. Runs the workflow's two base-build loops
 * from the base's worktree, as CI does, and returns what built.
 */
function runBaseBuild(files, {needApi = true} = {}) {
  const repo = fs.mkdtempSync(path.join(os.tmpdir(), 'base-build-'));
  temps.push(repo);
  git(repo, 'init', '-q', '-b', 'main');
  for (const pkg of PACKAGES) {
    write(repo, `packages/${pkg}/package.json`, '{"version": "1.0.0"}\n');
    write(repo, `packages/${pkg}/src/index.ts`, 'export {};\n');
  }
  for (const theme of THEMES)
    write(
      repo,
      `packages/themes/${theme}/package.json`,
      '{"version": "1.0.0"}\n',
    );
  write(repo, 'docs/guide.md', 'guide\n');
  write(repo, 'pnpm-lock.yaml', 'lockfileVersion: 9\n');
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'base');
  const base = git(repo, 'rev-parse', 'HEAD');
  for (const [file, text] of Object.entries(files)) write(repo, file, text);
  git(repo, 'add', '-A');
  git(repo, 'commit', '-q', '-m', 'head');
  const head = git(repo, 'rev-parse', 'HEAD');
  git(repo, 'worktree', 'add', '-q', '--detach', '.size-base', base);

  const bin = path.join(repo, '.bin');
  const built = path.join(repo, 'built.txt');
  fs.mkdirSync(bin);
  fs.writeFileSync(
    path.join(bin, 'pnpm'),
    `#!/bin/sh\necho "$2" >> "${built}"\n`,
    {mode: 0o755},
  );
  // The step runs the theme loop only without Main's API surface.
  const script = [
    sharedBlock.join('\n'),
    packageLoop,
    needApi ? themeLoop : '',
  ].join('\n');
  execFileSync('bash', ['-ec', script], {
    cwd: path.join(repo, '.size-base'),
    env: {
      ...process.env,
      BASE_SHA: base,
      HEAD_SHA: head,
      NEED_API: String(needApi),
      PATH: `${bin}${path.delimiter}${process.env.PATH}`,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const names = fs.existsSync(built)
    ? fs
        .readFileSync(built, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map(name =>
          name
            .replace(/^@astryxdesign\//, '')
            .replace(/^\.\/packages\/themes\/(.+)\/$/, 'theme-$1'),
        )
    : [];
  return {repo, base, head, built: new Set(names)};
}

describe('the merge base API build', () => {
  it('builds a package whose only change is its package.json', () => {
    const {built} = runBaseBuild({
      'packages/richtext/package.json': '{"version": "1.1.0"}\n',
    });
    expect([...built].sort()).toEqual(['richtext']);
  });

  it('builds every package and theme when a shared report input changes', () => {
    const {built} = runBaseBuild({
      'packages/core/src/index.ts': 'export const changed = 1;\n',
    });
    expect([...built].sort()).toEqual([
      'charts',
      'lab',
      'richtext',
      'theme-butter',
      'theme-chocolate',
      'theme-probe',
      'vega',
    ]);
  });

  it('keeps the source rule when Main kept the surface and the base builds only for sizes', () => {
    const core = runBaseBuild(
      {'packages/core/src/index.ts': 'export const changed = 1;\n'},
      {needApi: false},
    );
    expect(core.built.size).toBe(0);
    const richtext = runBaseBuild(
      {'packages/richtext/src/index.ts': 'export const changed = 1;\n'},
      {needApi: false},
    );
    expect([...richtext.built]).toEqual(['richtext']);
  });

  it('builds nothing for a change outside every report input', () => {
    const {built} = runBaseBuild({'docs/guide.md': 'guide, revised\n'});
    expect(built.size).toBe(0);
  });

  it('leaves no package unknown for a fixed-group version bump', () => {
    const files = {};
    for (const pkg of PACKAGES)
      files[`packages/${pkg}/package.json`] = '{"version": "1.1.0"}\n';
    for (const theme of THEMES)
      files[`packages/themes/${theme}/package.json`] = '{"version": "1.1.0"}\n';
    const {repo, base, built} = runBaseBuild(files);
    const reported = [
      ...['lab', 'charts', 'richtext', 'vega'].map(pkg => ({
        name: pkg,
        dir: `packages/${pkg}`,
      })),
      ...THEMES.map(theme => ({
        name: `theme-${theme}`,
        dir: `packages/themes/${theme}`,
      })),
    ];
    for (const {name, dir} of reported) {
      const unchanged = inputsUnchanged(base, dir, {cwd: repo});
      const choice = chooseBase({
        surface: built.has(name) ? `report of ${name}` : null,
        unchanged,
        listed: true,
        head: `head report of ${name}`,
      });
      expect({name, baseUnknown: choice.baseUnknown ?? false}).toEqual({
        name,
        baseUnknown: false,
      });
    }
  });
});

describe('the base build and the API report use one rule', () => {
  it("names the report's SHARED_INPUTS, path for path", () => {
    expect(sharedInputs).toEqual(SHARED_INPUTS);
  });

  it('diffs each package directory with every shared input', () => {
    expect(packageLoop).toContain(
      'inputs=("packages/$pkg" "${shared_inputs[@]}")',
    );
    expect(packageLoop).toContain(
      'git diff --quiet "$BASE_SHA" "$HEAD_SHA" -- "${inputs[@]}" ||',
    );
    expect(themeLoop).toContain(
      'git diff --quiet "$BASE_SHA" "$HEAD_SHA" -- "$dir" "${shared_inputs[@]}" ||',
    );
  });

  it('agrees with the report for every shared input', () => {
    for (const input of SHARED_INPUTS) {
      const file = input.includes('.') ? input : `${input}/index.ts`;
      const {repo, base, built} = runBaseBuild({[file]: 'changed\n'});
      for (const pkg of ['lab', 'charts', 'richtext', 'vega']) {
        const changed = !inputsUnchanged(base, `packages/${pkg}`, {cwd: repo});
        expect({input, pkg, changed, built: built.has(pkg)}).toEqual({
          input,
          pkg,
          changed: true,
          built: true,
        });
      }
    }
  });
});
