// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Post-release pull request preparation contracts.
 * @input Synthetic git repositories with a tagged release branch.
 * @output Merge-back projection, next-plan bump and Pages asset assertions.
 * @position Regression tests for scripts/release/post-release-prs.mjs.
 */

import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import {
  bumpFixedGroup,
  projectMergeBack,
  refreshPagesAssets,
  validateStagedMergeBack,
} from './post-release-prs.mjs';

const git = (root, ...args) =>
  execFileSync('git', args, {cwd: root, encoding: 'utf8'}).trim();
const write = (root, file, text) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), {recursive: true});
  fs.writeFileSync(path.join(root, file), text);
};
const manifest = (name, version, deps = {}) =>
  `${JSON.stringify({name, version, dependencies: deps}, null, 2)}\n`;

function repo() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'post-release-'));
  git(root, 'init', '-q', '-b', 'main');
  git(root, 'config', 'user.email', 't@example.com');
  git(root, 'config', 'user.name', 't');
  write(
    root,
    'pnpm-workspace.yaml',
    'packages:\n  - packages/*\n  - packages/themes/*\n',
  );
  write(
    root,
    '.changeset/config.json',
    JSON.stringify({fixed: [['@x/core', '@x/theme']]}),
  );
  write(root, '.changeset/fix.md', '---\n---\nfix\n');
  write(root, 'packages/core/package.json', manifest('@x/core', '1.2.3'));
  write(root, 'packages/core/CHANGELOG.md', '# 1.2.2\n');
  write(
    root,
    'packages/themes/a/package.json',
    manifest('@x/theme', '1.2.3', {'@x/core': '1.2.3'}),
  );
  write(
    root,
    'packages/lab/package.json',
    manifest('@x/lab', '0.0.0', {'@x/core': '1.2.3'}),
  );
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'cut');
  const cut = git(root, 'rev-parse', 'HEAD');
  // The release branch: marker, consumed Changeset, changelog.
  git(root, 'switch', '-qc', 'release/v1.2.3');
  write(root, '.release/active.json', JSON.stringify({cutSha: cut}));
  fs.rmSync(path.join(root, '.changeset/fix.md'));
  write(
    root,
    'packages/core/CHANGELOG.md',
    '# 1.2.3\n\nfix\n\n---\n\n# 1.2.2\n',
  );
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'version packages');
  git(root, 'tag', 'v1.2.3');
  // Main moves on after the cut.
  git(root, 'switch', '-q', 'main');
  write(root, '.changeset/later.md', '---\n---\nlater\n');
  write(root, 'README.md', 'post-cut work\n');
  git(root, 'add', '-A');
  git(root, 'commit', '-qm', 'post-cut');
  return root;
}

describe('merge-back projection', () => {
  it("applies the tag's outputs, keeps post-cut work and leaves .release out", () => {
    const root = repo();
    projectMergeBack(root, '1.2.3');
    const staged = git(root, 'diff', '--cached', '--name-status');
    expect(staged.split('\n').sort()).toEqual([
      'D\t.changeset/fix.md',
      'M\tpackages/core/CHANGELOG.md',
    ]);
    expect(fs.existsSync(path.join(root, '.changeset/later.md'))).toBe(true);
    expect(fs.existsSync(path.join(root, '.release/active.json'))).toBe(false);
  });

  it('validates the staged change the way CI does, then leaves it staged', () => {
    const root = repo();
    // A stand-in validator that records what CI's validator would compare.
    write(
      root,
      'scripts/release/active-release.mjs',
      `import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
const [command, ...args] = process.argv.slice(2);
if (command === 'list-active') { console.log('release/v1.2.3'); process.exit(0); }
const diff = execFileSync('git', ['diff', '--name-only', args[args.indexOf('--base') + 1], 'HEAD'], {encoding: 'utf8'});
fs.writeFileSync('seen.txt', JSON.stringify({args, diff}));
if (diff.includes('stray.js')) { console.error('non-release path'); process.exit(1); }
`,
    );
    git(root, 'add', 'scripts');
    git(root, 'commit', '-qm', 'validator');
    const head = git(root, 'rev-parse', 'HEAD');
    projectMergeBack(root, '1.2.3');
    validateStagedMergeBack(root, 'v1.2.3');
    const seen = JSON.parse(
      fs.readFileSync(path.join(root, 'seen.txt'), 'utf8'),
    );
    expect(seen.diff.split('\n').filter(Boolean).sort()).toEqual([
      '.changeset/fix.md',
      'packages/core/CHANGELOG.md',
    ]);
    expect(seen.args).toEqual(
      expect.arrayContaining([
        '--base',
        'HEAD^1',
        '--active-branches',
        'release/v1.2.3',
      ]),
    );
    expect(git(root, 'rev-parse', 'HEAD')).toBe(head);
    expect(git(root, 'diff', '--cached', '--name-only')).toContain(
      'packages/core/CHANGELOG.md',
    );
    // A stray file in the staged merge-back fails, and HEAD still returns.
    write(root, 'stray.js', 'x\n');
    git(root, 'add', 'stray.js');
    expect(() => validateStagedMergeBack(root, 'v1.2.3')).toThrow();
    expect(git(root, 'rev-parse', 'HEAD')).toBe(head);
  });

  it('refuses a tag without a release marker', () => {
    const root = repo();
    git(root, 'tag', 'v9.9.9', 'main');
    expect(() => projectMergeBack(root, '9.9.9')).toThrow();
  });
});

describe('next plan', () => {
  it('bumps only the fixed group, and only the version field', () => {
    const root = repo();
    expect(bumpFixedGroup(root, '1.2.3', '1.2.4')).toEqual([
      '@x/core',
      '@x/theme',
    ]);
    const theme = JSON.parse(
      fs.readFileSync(
        path.join(root, 'packages/themes/a/package.json'),
        'utf8',
      ),
    );
    expect(theme.version).toBe('1.2.4');
    // The pin is sync-internal-deps' job, not the bump's.
    expect(theme.dependencies['@x/core']).toBe('1.2.3');
    expect(
      JSON.parse(
        fs.readFileSync(path.join(root, 'packages/lab/package.json'), 'utf8'),
      ).version,
    ).toBe('0.0.0');
  });

  it('refuses a group member that does not declare the released version', () => {
    const root = repo();
    write(root, 'packages/core/package.json', manifest('@x/core', '1.2.5'));
    expect(() => bumpFixedGroup(root, '1.2.3', '1.2.4')).toThrow(
      '@x/core does not declare 1.2.3',
    );
  });

  it('rewrites the Pages assets and their manifest for the next plan', () => {
    const root = repo();
    write(root, 'packages/core/dist/astryx.css', '.a{}\n');
    write(root, 'packages/themes/neutral/dist/theme.css', ':root{}\n');
    write(
      root,
      '.github/pages/assets/manifest.json',
      JSON.stringify({
        sources: {},
        files: {'astryx.css': {sha256: ''}, 'theme.css': {sha256: ''}},
      }),
    );
    write(root, '.github/pages/assets/astryx.css', '');
    write(root, '.github/pages/assets/theme.css', '');
    refreshPagesAssets(root, '1.2.4');
    const assets = path.join(root, '.github/pages/assets');
    expect(fs.readFileSync(path.join(assets, 'astryx.css'), 'utf8')).toBe(
      '/* Copyright (c) Meta Platforms, Inc. and affiliates. */\n\n.a{}\n',
    );
    const m = JSON.parse(
      fs.readFileSync(path.join(assets, 'manifest.json'), 'utf8'),
    );
    expect(m.sources).toEqual({
      '@astryxdesign/core': '1.2.4',
      '@astryxdesign/theme-neutral': '1.2.4',
    });
    expect(m.files['theme.css'].sha256).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe('the workflow stays dispatch-only (owner decision pending)', () => {
  it('has no release, push, schedule or pull_request trigger', () => {
    const text = fs.readFileSync(
      new URL('../../.github/workflows/post-release-prs.yml', import.meta.url),
      'utf8',
    );
    const on = text.slice(
      text.indexOf('\non:'),
      text.indexOf('\npermissions:'),
    );
    expect(on).toContain('workflow_dispatch:');
    expect(on).not.toMatch(
      /^\s{2}(release|push|schedule|pull_request\w*|workflow_run):/m,
    );
    // A dry run is the default, and only a real run asks for the identity.
    expect(text).toMatch(/dry-run:[\s\S]*?default: true/);
    expect(text).toContain('if: ${{ !inputs.dry-run }}');
  });
});
