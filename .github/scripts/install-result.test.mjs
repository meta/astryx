// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file install-result.test.mjs
 * @input .github/scripts/install-result.mjs over installed-tree fixtures, and
 *   .github/workflows/install-result.yml
 * @output Proof that the install-result check fails on a package that links a
 *   command and that the pull request does not name, and on a lockfile that
 *   lost a package's hasBin, and passes otherwise
 * @position Node coverage for the install-result check
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {afterEach, describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {
  changesDependencies,
  compareInstalls,
  installedBinPackages,
  lockfileHasBin,
  named,
  report,
} from './install-result.mjs';

const root = path.resolve(import.meta.dirname, '../..');
const workflow = yaml.parse(
  fs.readFileSync(
    path.join(root, '.github/workflows/install-result.yml'),
    'utf8',
  ),
);

const trees = [];
afterEach(() => {
  for (const tree of trees.splice(0))
    fs.rmSync(tree, {recursive: true, force: true});
});

/**
 * An installed tree: `packages` are {name, version, bin}; `hasBin` names the
 * lockfile entries marked hasBin. Each package also links one dependency, as
 * pnpm does, which must not count as the package itself.
 */
function tree({packages, hasBin}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'install-result-'));
  trees.push(dir);
  const store = path.join(dir, 'node_modules', '.pnpm');
  for (const {name, version, bin} of packages) {
    const entry = path.join(
      store,
      `${name.replace('/', '+')}@${version}`,
      'node_modules',
    );
    const own = path.join(entry, name);
    fs.mkdirSync(own, {recursive: true});
    fs.writeFileSync(
      path.join(own, 'package.json'),
      JSON.stringify({name, version, ...(bin ? {bin} : {})}),
    );
    const dependency = path.join(store, 'dep@1.0.0', 'node_modules', 'dep');
    fs.mkdirSync(dependency, {recursive: true});
    fs.writeFileSync(
      path.join(dependency, 'package.json'),
      JSON.stringify({name: 'dep', version: '1.0.0', bin: 'dep.js'}),
    );
    fs.symlinkSync(dependency, path.join(entry, 'dep'));
  }
  const lock = [
    "lockfileVersion: '9.0'",
    '',
    'packages:',
    '',
    ...packages.flatMap(({name, version}) => [
      `  '${name}@${version}':`,
      '    resolution: {integrity: sha512-x}',
      ...(hasBin.includes(`${name}@${version}`) ? ['    hasBin: true'] : []),
      '',
    ]),
    "  'dep@1.0.0':",
    '    resolution: {integrity: sha512-y}',
    '    hasBin: true',
    '',
    'snapshots:',
    '',
    "  'dep@1.0.0': {}",
  ].join('\n');
  fs.writeFileSync(path.join(dir, 'pnpm-lock.yaml'), lock);
  return dir;
}

const read = dir => ({
  bins: installedBinPackages(dir),
  hasBin: lockfileHasBin(
    fs.readFileSync(path.join(dir, 'pnpm-lock.yaml'), 'utf8'),
  ),
});
const base = () =>
  tree({
    packages: [
      {name: 'tool-a', version: '1.0.0', bin: 'a.js'},
      {name: '@scope/lib', version: '2.0.0'},
    ],
    hasBin: ['tool-a@1.0.0'],
  });

describe('install-result', () => {
  it('reads the installed packages that declare bin, and the lockfile hasBin entries', () => {
    const side = read(base());
    expect([...side.bins].sort()).toEqual(['dep@1.0.0', 'tool-a@1.0.0']);
    expect([...side.hasBin].sort()).toEqual(['dep@1.0.0', 'tool-a@1.0.0']);
  });

  it('passes when nothing that links a command changed', () => {
    const result = compareInstalls({
      base: read(base()),
      head: read(base()),
      text: '',
    });
    expect(result.ok).toBe(true);
    expect(report(result).at(-1)).toBe(
      'install-result: no package that links a command changed',
    );
  });

  it('fails on a new package that links a command, until the body names it', () => {
    const head = tree({
      packages: [
        {name: 'tool-a', version: '1.0.0', bin: 'a.js'},
        {name: '@scope/lib', version: '2.0.0'},
        {name: '@scope/new-cli', version: '0.1.0', bin: {nc: 'nc.js'}},
      ],
      hasBin: ['tool-a@1.0.0', '@scope/new-cli@0.1.0'],
    });
    const unnamed = compareInstalls({
      base: read(base()),
      head: read(head),
      text: 'deps: bump things',
    });
    expect(unnamed.ok).toBe(false);
    expect(
      unnamed.undisclosed.map(change => `${change.key} ${change.kind}`),
    ).toEqual([
      '@scope/new-cli@0.1.0 declares bin',
      '@scope/new-cli@0.1.0 hasBin',
    ]);
    const lines = report(unnamed).join('\n');
    expect(lines).toContain(
      '+ @scope/new-cli@0.1.0 (declares bin)  NOT NAMED in the title or body',
    );
    expect(
      compareInstalls({
        base: read(base()),
        head: read(head),
        text: 'Adds @scope/new-cli for the docs build.',
      }).ok,
    ).toBe(true);
  });

  it('needs a new version of a package that links a command named too', () => {
    const head = tree({
      packages: [
        {name: 'tool-a', version: '1.1.0', bin: 'a.js'},
        {name: '@scope/lib', version: '2.0.0'},
      ],
      hasBin: ['tool-a@1.1.0'],
    });
    expect(
      compareInstalls({base: read(base()), head: read(head), text: ''}).ok,
    ).toBe(false);
    expect(
      compareInstalls({
        base: read(base()),
        head: read(head),
        text: 'tool-a 1.0.0 -> 1.1.0',
      }).ok,
    ).toBe(true);
  });

  it("fails when the head's lockfile lost a package's hasBin, whatever the body says (#15278 at 728c77d2)", () => {
    const head = tree({
      packages: [
        {name: 'tool-a', version: '1.0.0', bin: 'a.js'},
        {name: '@scope/lib', version: '2.0.0'},
      ],
      hasBin: [],
    });
    const result = compareInstalls({
      base: read(base()),
      head: read(head),
      text: 'tool-a',
    });
    expect(result.missingHasBin).toEqual(['tool-a@1.0.0']);
    expect(result.ok).toBe(false);
    expect(report(result).join('\n')).toContain(
      "the head's lockfile has no hasBin for 1 installed package(s)",
    );
  });

  it('names a package only as a whole word', () => {
    expect(named('react', 'Bumps react-dom.')).toBe(false);
    expect(named('react', 'Bumps react to 19.')).toBe(true);
    expect(named('@babel/types', 'Bumps @babel/parser.')).toBe(false);
    expect(named('@babel/types', 'Bumps @babel/types.')).toBe(true);
  });

  it('runs only when the pull request changes its dependencies', () => {
    expect(changesDependencies(['README.md', 'packages/core/src/A.tsx'])).toBe(
      false,
    );
    expect(changesDependencies(['pnpm-lock.yaml'])).toBe(true);
    expect(changesDependencies(['pnpm-workspace.yaml'])).toBe(true);
    expect(changesDependencies(['packages/core/package.json'])).toBe(true);
  });
});

describe('the install-result workflow', () => {
  const job = workflow.jobs['install-result'];
  const script = job.steps.map(step => step.run ?? '').join('\n');

  it('runs on pull_request with a read-only token and no secret', () => {
    expect(workflow.on).toEqual({
      pull_request: {
        branches: ['main'],
        types: ['opened', 'synchronize', 'reopened', 'ready_for_review'],
      },
    });
    expect(workflow.permissions).toEqual({});
    expect(job.permissions).toEqual({contents: 'read'});
    expect(JSON.stringify(workflow)).not.toContain('secrets.');
    // An unlabelled fork's run reports under a waiting name, so the required
    // check waits instead of passing on a skip.
    expect(job.name).toContain(
      "'install-result (waiting for the ci:run label)' || 'install-result'",
    );
    expect(job.steps[0]).toMatchObject({if: "env.WITHHELD != ''"});
    for (const step of job.steps.slice(1)) {
      expect(String(step.if), step.name ?? step.uses).toMatch(
        /^env\.WITHHELD == ''/,
      );
    }
  });

  it('passes at once without a dependency change, and installs the safe way otherwise', () => {
    expect(script).toContain('echo "install-result: no dependency change"');
    expect(script).toContain(
      '(^|/)(pnpm-lock\\.yaml|pnpm-workspace\\.yaml|package\\.json)$',
    );
    expect(script).toContain(
      'pnpm install --frozen-lockfile --ignore-scripts --ignore-pnpmfile',
    );
    expect(script).toContain(
      'node .github/scripts/install-result.mjs --base .install-result/base --head .install-result/head',
    );
    // The title and body are read when it runs, so a re-run sees an edit.
    expect(script).toContain('gh api "repos/$REPO/pulls/$PR"');
    expect(JSON.stringify(workflow)).not.toContain(
      'github.event.pull_request.body',
    );
  });
});
