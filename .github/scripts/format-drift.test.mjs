// Copyright (c) Meta Platforms, Inc. and affiliates.

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import yaml from 'yaml';
import {memoryTree} from '../../scripts/release/changeset-coverage.mjs';
import {fixCommand, renderDrift, splitDrift} from './format-drift.mjs';

const workspace = 'packages:\n  - packages/*\n  - apps/*\n  - internal/*\n';
const tree = memoryTree({
  'pnpm-workspace.yaml': workspace,
  '.changeset/config.json': JSON.stringify({ignore: []}),
  'packages/core/package.json': JSON.stringify({
    name: '@astryxdesign/core',
    version: '1.0.0',
    files: ['src', 'dist'],
  }),
  'packages/core/src/naming.ts': 'export const x = 1;\n',
  'packages/core/src/List/List.test.tsx': 'test\n',
  'packages/lab/package.json': JSON.stringify({
    name: '@astryxdesign/lab',
    version: '1.0.0',
    private: true,
  }),
  'packages/lab/src/Chart/types.ts': 'export {};\n',
  'apps/sandbox/package.json': JSON.stringify({
    name: '@astryxdesign/sandbox',
    private: true,
  }),
  'apps/sandbox/src/app/(sandbox)/layout.tsx': 'x\n',
  'CODE_OF_CONDUCT.md': '# x\n',
  'docs/specs/components/AlertDialog/AlertDialog.spec.md': '# x\n',
});

describe('format drift', () => {
  it("fails a file that ships to no consumer and warns on a shipped one, by changeset-coverage's classifier", () => {
    const {fail, warn} = splitDrift(
      [
        'packages/core/src/naming.ts',
        'packages/core/src/List/List.test.tsx',
        'packages/lab/src/Chart/types.ts',
        'apps/sandbox/src/app/(sandbox)/layout.tsx',
        'CODE_OF_CONDUCT.md',
      ],
      {tree},
    );
    expect(warn).toEqual([
      {file: 'packages/core/src/naming.ts', package: '@astryxdesign/core'},
    ]);
    expect(fail.map(entry => entry.file)).toEqual([
      'packages/core/src/List/List.test.tsx',
      'packages/lab/src/Chart/types.ts',
      'apps/sandbox/src/app/(sandbox)/layout.tsx',
      'CODE_OF_CONDUCT.md',
    ]);
  });

  it("warns on a record, which needs its owner's approval to change, instead of failing", () => {
    expect(
      splitDrift(
        [
          'docs/specs/components/AlertDialog/AlertDialog.spec.md',
          'CODE_OF_CONDUCT.md',
        ],
        {tree},
      ),
    ).toEqual({
      fail: [{file: 'CODE_OF_CONDUCT.md'}],
      warn: [
        {
          file: 'docs/specs/components/AlertDialog/AlertDialog.spec.md',
          record: true,
        },
      ],
    });
    expect(
      renderDrift({
        fail: [],
        warn: [
          {
            file: 'docs/specs/components/AlertDialog/AlertDialog.spec.md',
            record: true,
          },
        ],
      }).summary,
    ).toContain(
      '`docs/specs/components/AlertDialog/AlertDialog.spec.md` (record)',
    );
  });

  it('names every failing file and the one command that fixes them, quoted for a shell', () => {
    const {summary, annotations} = renderDrift({
      fail: [
        {file: 'apps/sandbox/src/app/(sandbox)/layout.tsx'},
        {file: "it's.md"},
      ],
      warn: [],
    });
    const fix = fixCommand([
      'apps/sandbox/src/app/(sandbox)/layout.tsx',
      "it's.md",
    ]);
    expect(fix).toBe(
      "pnpm exec prettier --write 'apps/sandbox/src/app/(sandbox)/layout.tsx' 'it'\\''s.md'",
    );
    expect(summary).toContain('**2 file(s) are not formatted.**');
    expect(summary).toContain(fix);
    expect(annotations).toEqual([
      `::error title=Format drift::2 unformatted file(s) that ship to no consumer and are no record. Fix: ${fix}`,
    ]);
  });

  it('only warns on shipped files, naming each package', () => {
    const {summary, annotations} = renderDrift({
      fail: [],
      warn: [
        {file: 'packages/core/src/naming.ts', package: '@astryxdesign/core'},
      ],
    });
    expect(summary).toContain(
      '`packages/core/src/naming.ts` (@astryxdesign/core)',
    );
    expect(annotations).toEqual([
      '::warning title=Format drift (shipped or record)::1 unformatted shipped or record file(s): packages/core/src/naming.ts',
    ]);
  });

  it('says so when every file is formatted', () => {
    expect(renderDrift({fail: [], warn: []})).toEqual({
      summary:
        "## Format drift\n\nEvery TypeScript and Markdown file is formatted with the repository's Prettier settings.\n",
      annotations: [],
    });
  });
});

describe('format-drift.yml', () => {
  const read = name =>
    yaml.parse(
      fs.readFileSync(
        path.resolve(import.meta.dirname, '../workflows', name),
        'utf8',
      ),
    );

  it("runs weekly and on demand, outside ci.yml, on lint's patterns, and gates no pull request", () => {
    const drift = read('format-drift.yml');
    expect(Object.keys(drift.on).sort()).toEqual([
      'schedule',
      'workflow_dispatch',
    ]);
    expect(drift.permissions).toEqual({});
    expect(Object.keys(read('ci.yml').jobs)).not.toContain('format-drift');
    const job = drift.jobs.check;
    expect(job['runs-on']).toBe('ubuntu-slim');
    expect(job.permissions).toEqual({contents: 'read'});
    const list = job.steps.find(step => step.name === 'List unformatted files');
    expect(list.run).toContain("git ls-files -z -- '*.ts' '*.tsx' '*.md'");
    // A file Prettier cannot read fails the run even while others are listed.
    expect(list.run).toContain('[ "$s" -le 1 ] || exit 255');
    expect(list.run).toContain('if [ "$status" -ne 0 ]; then');
    expect(list.run).toContain('node .github/scripts/format-drift.mjs');
    // The same patterns lint's changed-file check reads.
    const lint = fs.readFileSync(
      path.resolve(import.meta.dirname, '../workflows/lint.yml'),
      'utf8',
    );
    expect(lint).toContain("-- '*.ts' '*.tsx' '*.md'");
    // No install: Prettier alone, at the lockfile's version.
    expect(job.steps.some(step => /pnpm install/.test(step.run ?? ''))).toBe(
      false,
    );
  });
});
