// Copyright (c) Meta Platforms, Inc. and affiliates.

import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {describe, expect, it} from 'vitest';

const require = createRequire(import.meta.url);
const {
  SURFACES,
  classifyChanges,
  parseNameStatus,
} = require('./change-scope.cjs');

describe('spec-only change scope', () => {
  it('accepts system, family, design, theme, component, and plan records', () => {
    const result = classifyChanges([
      {filename: 'docs/specs/AST-001-overlay-policy/spec.md'},
      {filename: 'docs/specs/AST-001-overlay-policy/plan.md'},
      {filename: 'docs/families/input-fields.md'},
      {filename: 'docs/design/selection-inputs.md'},
      {filename: 'packages/themes/neutral/neutral.spec.md'},
      {filename: 'docs/specs/components/Selector/Selector.spec.md'},
      {
        filename:
          'docs/specs/components/Table/plugins/rowStatus/useTableRowStatus.spec.md',
      },
      {filename: 'docs/specs/components/FutureInput/FutureInput.spec.md'},
      {filename: 'docs/specs/components/Chart/Chart.spec.md'},
      {filename: 'docs/specs/components/RichTextView/RichTextView.spec.md'},
      {filename: 'docs/specs/components/VegaChart/VegaChart.spec.md'},
    ]);
    expect(result.specOnly).toBe(true);
  });

  it.each([
    'docs/specs/components/TextInput/TextInput.swift.spec.md',
    'docs/specs/components/NavigationStack/NavigationStack.react-native.spec.md',
  ])('treats platform record %s as a component record', filename => {
    const result = classifyChanges([{filename}]);
    expect(result.touchesKnowledgeRecords).toBe(true);
    expect(result.specOnly).toBe(true);
    expect(result.surfaces).toEqual([SURFACES.KNOWLEDGE]);
  });

  it('owner-gates a platform record changed with its Swift view', () => {
    const result = classifyChanges([
      {filename: 'docs/specs/components/Button/Button.swift.spec.md'},
      {filename: 'packages/native/apple/Sources/Astryx/Button/Button.swift'},
    ]);
    expect(result.touchesKnowledgeRecords).toBe(true);
    expect(result.specOnly).toBe(false);
  });

  it('does not owner-gate a Swift view change that leaves its platform record alone', () => {
    const result = classifyChanges([
      {filename: 'packages/native/apple/Sources/Astryx/Button/Button.swift'},
    ]);
    expect(result.touchesKnowledgeRecords).toBe(false);
  });

  it('does not treat an unsupported language or a misplaced platform file as a record', () => {
    for (const filename of [
      'docs/specs/components/Button/Button.kotlin.spec.md',
      'docs/specs/components/Button/modules/Button.swift.spec.md',
    ]) {
      expect(classifyChanges([{filename}]).specOnly).toBe(false);
    }
  });

  it('owner-gates a package architecture record like docs/architecture/', () => {
    const result = classifyChanges([
      {filename: 'packages/native/specs/swift/slots.spec.md'},
    ]);
    expect(result.touchesKnowledgeRecords).toBe(true);
    expect(result.specOnly).toBe(false);
    // Every Markdown file under a package's specs/ is owner-gated, a README
    // too, though only records count toward a spec-only change.
    const readme = classifyChanges([
      {filename: 'packages/native/specs/README.md'},
    ]);
    expect(readme.touchesKnowledgeRecords).toBe(true);
    expect(readme.specOnly).toBe(false);
  });

  it('gives a change only to the recorded Node test times the knowledge lane: the leg plan check and the tests that read the times', () => {
    for (const files of [
      ['scripts/vitest-node-durations.json'],
      [
        'scripts/vitest-node-durations.json',
        'scripts/vitest-node-durations.min-node.json',
      ],
      // The recorded UI and interaction test times: planning data the same
      // way, alone and beside the Node record.
      ['scripts/vitest-ui-durations.json'],
      [
        'scripts/vitest-node-durations.json',
        'scripts/vitest-ui-durations.json',
      ],
      ['.github/playwright-leg-durations.json'],
      [
        '.github/playwright-leg-durations.json',
        'scripts/vitest-node-durations.json',
      ],
    ]) {
      const result = classifyChanges(
        files.map(filename => ({filename, status: 'M'})),
      );
      expect(result.surfaces).toEqual(['node-times']);
      expect(result.specOnly).toBe(true);
      // Named apart, so the test join still requires every owner's outcome.
      expect(result.timesOnly).toBe(true);
      expect(result.fullSuite).toBe(false);
      expect(result.vitestFullSuite).toBe(false);
      expect(result.touchesKnowledgeRecords).toBe(false);
    }
  });

  it.each(
    [
      'packages/core/src/Button/Button.tsx',
      'docs/specs/AST-030/spec.md',
      'scripts/vitest-node-legs.mjs',
      '.github/workflows/ci.yml',
    ].flatMap(other => [
      ['scripts/vitest-node-durations.json', other],
      ['scripts/vitest-ui-durations.json', other],
    ]),
  )('runs %s beside %s as today: the full suite', (record, other) => {
    const result = classifyChanges([
      {filename: record, status: 'M'},
      {filename: other, status: 'M'},
    ]);
    expect(result.specOnly).toBe(false);
    expect(result.timesOnly).toBe(false);
    expect(result.fullSuite).toBe(true);
    expect(result.vitestFullSuite).toBe(true);
  });

  it.each([
    'packages/core/src/Button/Button.tsx',
    'docs/specs/AST-030/spec.md',
    '.github/scripts/playwright-legs.mjs',
  ])(
    'runs the recorded interaction test times beside %s as test configuration: the full suite',
    other => {
      const result = classifyChanges([
        {filename: '.github/playwright-leg-durations.json', status: 'M'},
        {filename: other, status: 'M'},
      ]);
      expect(result.timesOnly).toBe(false);
      expect(result.fullSuite).toBe(true);
      expect(result.vitestFullSuite).toBe(true);
    },
  );

  it('owner-gates architecture records, which take the docs-only lane, not the spec-only fast path', () => {
    const result = classifyChanges([
      {filename: 'docs/architecture/knowledge-contracts.md'},
    ]);
    expect(result.touchesKnowledgeRecords).toBe(true);
    expect(result.specOnly).toBe(false);
    expect(result.docsOnly).toBe(true);
    expect(result.specLane).toBe(true);
  });

  it('owner-gates normative design assets without granting the spec-only fast path', () => {
    const result = classifyChanges([
      {filename: 'docs/design/assets/selector/alignment.png'},
    ]);
    expect(result.touchesDesignAssets).toBe(true);
    expect(result.touchesKnowledgeRecords).toBe(true);
    expect(result.specOnly).toBe(false);
  });

  it('rejects Changesets attached only to spec records', () => {
    const result = classifyChanges([
      {filename: 'docs/families/input-fields.md'},
      {filename: '.changeset/input-fields-docs.md'},
    ]);
    expect(result.specOnly).toBe(false);
    expect(result.specChangesetConflict).toBe(true);
  });

  it('allows an existing Changeset reclassification beside its governing spec', () => {
    const result = classifyChanges([
      {status: 'M', filename: 'docs/specs/AST-017/spec.md'},
      {status: 'M', filename: '.changeset/existing-release.md'},
    ]);
    expect(result.specChangesetConflict).toBe(false);
  });

  it.each([
    ['added', {status: 'A', filename: '.changeset/new-release.md'}],
    ['deleted', {status: 'D', filename: '.changeset/old-release.md'}],
    [
      'renamed in',
      {
        status: 'R100',
        filename: '.changeset/new-release.md',
        previous_filename: 'notes/release.md',
      },
    ],
    [
      'renamed out',
      {
        status: 'R100',
        filename: 'notes/release.md',
        previous_filename: '.changeset/old-release.md',
      },
    ],
    ['missing status', {filename: '.changeset/unknown-release.md'}],
    [
      'worktree/index status',
      {status: 'MM', filename: '.changeset/mixed-release.md'},
    ],
    [
      'rename-like M status',
      {status: 'M087', filename: '.changeset/odd-release.md'},
    ],
  ])('rejects a %s Changeset beside spec records', (_label, changeset) => {
    const result = classifyChanges([
      {status: 'M', filename: 'docs/specs/AST-017/spec.md'},
      changeset,
    ]);
    expect(result.specChangesetConflict).toBe(true);
  });

  it('does not let an unrelated file hide a spec-only Changeset', () => {
    const result = classifyChanges([
      {filename: 'docs/families/input-fields.md'},
      {filename: '.changeset/input-fields-docs.md'},
      {filename: 'docs/README.md'},
    ]);
    expect(result.specChangesetConflict).toBe(true);
  });

  it.each([
    'packages/core/src/Selector/Selector.test.tsx',
    'packages/core/src/Selector/Selector.audit.json',
    'packages/core/test/selector-fixture.ts',
    'packages/core/src/Selector/__fixtures__/options.ts',
    'packages/core/src/__tests__/TestIcon.tsx',
  ])(
    'does not let non-release package file %s hide a spec-only Changeset',
    filename => {
      const result = classifyChanges([
        {filename: 'docs/families/input-fields.md'},
        {filename: '.changeset/input-fields-docs.md'},
        {filename},
      ]);
      expect(result.specChangesetConflict).toBe(true);
    },
  );

  it('allows a Changeset when a package release surface also changes', () => {
    const result = classifyChanges([
      {filename: 'docs/families/input-fields.md'},
      {filename: 'packages/core/src/Selector/Selector.tsx'},
      {filename: '.changeset/selector-behavior.md'},
    ]);
    expect(result.specChangesetConflict).toBe(false);
  });

  it.each([
    'packages/core/src/Selector/Selector.tsx',
    'packages/core/src/Selector/Selector.audit.json',
    'packages/core/src/Table/__fixtures__/fake.spec.md',
    'packages/core/src/Table/generated/fake.spec.md',
    'packages/core/src/Table/plugins/fake.generated.spec.md',
    'docs/templates/knowledge/component-spec.md',
    'docs/templates/knowledge/theme-spec.md',
    'docs/schemas/knowledge/v2.json',
    'packages/themes/neutral/Theme.spec.md',
    'docs/architecture/component-import-boundaries.md',
    '.github/workflows/ci.yml',
  ])('keeps %s out of the spec-only lane', filename => {
    const result = classifyChanges([{filename}]);
    expect(result.specOnly).toBe(false);
    expect(result.specLane).toBe(false);
  });

  it.each([
    'docs/architecture/layers.md',
    'docs/themes/neutral.md',
    'docs/themes/README.md',
    'docs/README.md',
    'docs/specs/README.md',
  ])(
    'sends %s to the docs-only lane, not the spec-only fast path',
    filename => {
      const result = classifyChanges([{filename}]);
      expect(result.specOnly).toBe(false);
      expect(result.docsOnly).toBe(true);
      expect(result.specLane).toBe(true);
    },
  );

  it.each([
    'docs/themes/neutral.md',
    'packages/themes/neutral/Theme.spec.md',
    'packages/themes/neutral/subdir/neutral.spec.md',
  ])('treats misplaced theme candidate %s as unsafe knowledge', filename => {
    const result = classifyChanges([{filename}]);
    expect(result.touchesKnowledgeRecords).toBe(true);
    expect(result.specOnly).toBe(false);
  });

  it.each([
    'docs/specs/components/__tests__/TopLevel.spec.md',
    'docs/specs/components/Selector/__fixtures__/fixture.spec.md',
    'docs/specs/components/Selector/.hidden/Hidden.spec.md',
    'docs/specs/components/Selector/.Hidden.spec.md',
    'docs/specs/components/Selector/generated/fake.spec.md',
    'docs/specs/components/Selector/plugins/fake.generated.spec.md',
  ])('ignores non-record component spec path %s consistently', filename => {
    const result = classifyChanges([{filename}]);
    expect(result.specOnly).toBe(false);
    expect(result.touchesKnowledgeRecords).toBe(false);
  });

  it.each([
    ['packages/core/src/Selector/Selector.spec.md', ['runtime:core']],
    [
      'packages/core/src/Table/plugins/rowStatus/useTableRowStatus.spec.md',
      ['runtime:core'],
    ],
    ['packages/charts/src/ChartAxis.spec.md', ['runtime:charts']],
    [
      'packages/native/apple/Sources/Astryx/Button/Button.spec.md',
      ['shared-or-unknown'],
    ],
  ])(
    'owner-gates a spec left at its old path, %s, without the spec-only fast path',
    (filename, surfaces) => {
      const result = classifyChanges([{filename}]);
      expect(result.specOnly).toBe(false);
      expect(result.touchesKnowledgeRecords).toBe(true);
      expect(result.surfaces).toEqual(surfaces);
    },
  );

  it.each([
    'packages/core/src/__tests__/TopLevel.spec.md',
    'packages/core/src/Selector/__fixtures__/fixture.spec.md',
    'packages/core/src/Selector/plugins/fake.generated.spec.md',
    'packages/cli/src/Prompt.spec.md',
    'packages/core/src/Button/Button.a11y.chromium.spec.ts',
  ])('does not owner-gate %s as an old-path record', filename => {
    expect(classifyChanges([{filename}]).touchesKnowledgeRecords).toBe(false);
  });

  it('fails closed for an empty change set', () => {
    expect(classifyChanges([]).specOnly).toBe(false);
  });

  it('fails closed when the API file list is incomplete', () => {
    const result = classifyChanges(
      [{filename: 'docs/specs/AST-001-x/spec.md'}],
      {expectedCount: 3001},
    );
    expect(result.complete).toBe(false);
    expect(result.specOnly).toBe(false);
    expect(result.touchesKnowledgeRecords).toBe(true);
  });

  it('fails closed when an expected API file list is empty', () => {
    const result = classifyChanges([], {expectedCount: 1});
    expect(result.complete).toBe(false);
    expect(result.specOnly).toBe(false);
    expect(result.touchesKnowledgeRecords).toBe(true);
  });

  it('checks both sides of a rename', () => {
    expect(
      classifyChanges([
        {
          filename: 'docs/specs/components/Selector/Selector.spec.md',
          previous_filename: 'packages/core/src/Selector/Selector.tsx',
        },
      ]).specOnly,
    ).toBe(false);
  });

  it('parses name-status renames without losing the previous path', () => {
    expect(
      parseNameStatus(
        'A\tdocs/specs/AST-001-x/spec.md\nR100\told.ts\tpackages/core/src/X/X.spec.md\n',
      ),
    ).toEqual([
      {filename: 'docs/specs/AST-001-x/spec.md', status: 'A'},
      {
        filename: 'packages/core/src/X/X.spec.md',
        previous_filename: 'old.ts',
        status: 'R100',
      },
    ]);
  });
});

describe('docs-only changes: no package or docsite code', () => {
  it('gives a root README change the docs-only lane, not the broad check set', () => {
    // #13732's file set.
    const result = classifyChanges([{filename: 'README.md', status: 'M'}]);
    expect(result.docsOnly).toBe(true);
    expect(result.specOnly).toBe(false);
    // One field names CI's spec-only lane for every reader.
    expect(result.specLane).toBe(true);
    expect(result.fullSuite).toBe(false);
    expect(result.vitestFullSuite).toBe(false);
    expect(result.surfaces).toEqual([SURFACES.DOCS]);
    expect(result.reason).toBe('no package or docsite code changed');
  });

  it.each([
    ['root Markdown', ['CONTRIBUTING.md', 'AGENTS.md', 'SECURITY.md']],
    ['the license', ['LICENSE']],
    ['guidance under docs/', ['docs/contributing/pull-requests.md']],
    ['an architecture record', ['docs/architecture/knowledge-contracts.md']],
    ['a design asset', ['docs/design/assets/selector/alignment.png']],
    ['a Changeset alone', ['.changeset/quiet-owls.md']],
    ['docs beside a spec record', ['README.md', 'docs/specs/AST-030/spec.md']],
  ])('admits %s', (_, files) => {
    const result = classifyChanges(files.map(filename => ({filename})));
    expect(result.docsOnly).toBe(true);
    expect(result.fullSuite).toBe(false);
  });

  it.each([
    [
      'a knowledge schema',
      ['README.md', 'docs/schemas/knowledge/record.schema.json'],
    ],
    ['a knowledge template', ['docs/templates/knowledge/spec.md']],
    // Lint's boundary check reads it against the build.
    [
      'the component import-boundaries record',
      ['docs/architecture/component-import-boundaries.md'],
    ],
    ['Core source', ['README.md', 'packages/core/src/Button/Button.tsx']],
    ['docsite source', ['README.md', 'apps/docsite/src/app/page.tsx']],
    ['a root config file', ['README.md', 'package.json']],
    // Recorded times beside anything but themselves keep the broad set.
    [
      'recorded test times',
      ['README.md', 'scripts/vitest-node-durations.json'],
    ],
    ['a package README', ['packages/cli/README.md']],
    ['Markdown in a nested folder', ['internal/vibe-tests/README.md']],
  ])('keeps %s out of the docs-only lane', (_, files) => {
    expect(classifyChanges(files.map(filename => ({filename}))).docsOnly).toBe(
      false,
    );
  });

  it('keeps spec records alone in the spec-only lane', () => {
    const result = classifyChanges([{filename: 'docs/specs/AST-030/spec.md'}]);
    expect(result.specOnly).toBe(true);
    expect(result.docsOnly).toBe(false);
    expect(result.specLane).toBe(true);
  });

  it('narrows a docs change beside package code rather than widening it', () => {
    const result = classifyChanges([
      {filename: 'README.md'},
      {filename: 'packages/cli/clients/cli/commands/help.mjs'},
    ]);
    expect(result.docsOnly).toBe(false);
    expect(result.specLane).toBe(false);
    expect(result.fullSuite).toBe(false);
    expect(result.surfaces).toEqual([SURFACES.DOCS, 'runtime:cli']);
  });

  it('takes a docsite-only change with a document out of the docsite lane, into scoped broad CI', () => {
    const result = classifyChanges([
      {filename: 'README.md'},
      {filename: 'apps/docsite/src/app/page.tsx'},
    ]);
    expect(result.docsiteOnly).toBe(false);
    expect(result.specLane).toBe(false);
    expect(result.fullSuite).toBe(false);
  });

  it('puts a docs-only change in the CI spec lane through --github-output, and names it', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'change-scope-'));
    const out = path.join(dir, 'output');
    fs.writeFileSync(out, '');
    const run = spawnSync(
      process.execPath,
      [path.join(import.meta.dirname, 'change-scope.cjs'), '--github-output'],
      {
        input: 'M\tREADME.md\n',
        encoding: 'utf8',
        env: {...process.env, GITHUB_OUTPUT: out},
      },
    );
    expect(run.status, run.stderr).toBe(0);
    const outputs = Object.fromEntries(
      fs
        .readFileSync(out, 'utf8')
        .split('\n')
        .filter(Boolean)
        .map(line => line.split('=')),
    );
    expect(outputs.spec_only).toBe('true');
    expect(outputs.docs_only).toBe('true');
    expect(outputs.full_suite).toBe('false');
  });
});

describe('positive CI surfaces', () => {
  const scoreLedger = 'scripts/score-ledger.mjs';
  const scoreLedgerTest = 'scripts/score-ledger.test.mjs';

  it('admits only the complete score-ledger tooling group', () => {
    const result = classifyChanges([
      {filename: scoreLedger},
      {filename: scoreLedgerTest},
    ]);
    expect(result.toolingOnly).toBe(true);
    expect(result.surfaces).toEqual([SURFACES.NODE_TOOLING]);
  });

  it('admits internal scripts and their upload workflow', () => {
    const result = classifyChanges([
      {filename: '.github/workflows/crowdin-upload.yml'},
      {filename: 'internal/scripts/lib/a-future-strategy.mjs'},
    ]);
    expect(result.toolingOnly).toBe(true);
  });

  it('keeps root scripts on broad CI', () => {
    expect(
      classifyChanges([{filename: 'scripts/build-css.mjs'}]).toolingOnly,
    ).toBe(false);
  });

  it('keeps pure specification records in the knowledge singleton', () => {
    const result = classifyChanges([
      {filename: 'docs/specs/components/Button/Button.spec.md'},
    ]);
    expect(result.specOnly).toBe(true);
    expect(result.toolingOnly).toBe(false);
    expect(result.surfaces).toEqual([SURFACES.KNOWLEDGE]);
  });

  it.each([
    {
      name: 'component spec plus component code',
      files: [
        'docs/specs/components/Button/Button.spec.md',
        'packages/core/src/Button/Button.tsx',
      ],
      surfaces: [SURFACES.KNOWLEDGE, 'runtime:core'],
    },
    {
      name: 'module spec plus Table plugin code',
      files: [
        'docs/specs/components/Table/plugins/rowStatus/useTableRowStatus.spec.md',
        'packages/core/src/Table/plugins/rowStatus/useTableRowStatus.tsx',
      ],
      surfaces: [SURFACES.KNOWLEDGE, 'runtime:core'],
    },
    {
      name: 'tooling plus component code',
      files: [scoreLedger, 'packages/core/src/Button/Button.tsx'],
      surfaces: [SURFACES.NODE_TOOLING, 'runtime:core'],
    },
    {
      name: 'workflow self-change',
      files: ['.github/workflows/ci.yml'],
    },
    {
      name: 'classifier self-change',
      files: ['.github/scripts/change-scope.cjs'],
    },
    {
      name: 'unknown path',
      files: ['new-surface/unknown.file'],
    },
    {
      name: 'shared infrastructure',
      files: ['pnpm-lock.yaml'],
    },
  ])('fails closed for $name', ({files, surfaces}) => {
    const result = classifyChanges(files.map(filename => ({filename})));
    expect(result.toolingOnly).toBe(false);
    if (surfaces) {
      expect(result.surfaces).toEqual(surfaces);
    } else {
      expect(result.surfaces).toContain(SURFACES.SHARED_OR_UNKNOWN);
    }
  });

  it.each([
    ['packages/core/src/Button/Button.tsx', ['runtime:core']],
    ['packages/lab/src/TransferList/TransferList.tsx', ['runtime:lab']],
    ['packages/charts/src/Chart.tsx', ['runtime:charts']],
    ['packages/richtext/src/RichTextView.tsx', ['runtime:richtext']],
    ['packages/vega/src/VegaChart.tsx', ['runtime:vega']],
    ['packages/cli/api/build/build.mjs', ['runtime:cli']],
    ['packages/build/src/vite.ts', ['runtime:build', 'theme-build']],
    ['packages/themes/neutral/src/neutralTheme.ts', ['theme-build']],
    ['apps/storybook/stories/Button.stories.tsx', ['storybook-visual']],
  ])('routes public surface %s through broad CI', (filename, surfaces) => {
    const result = classifyChanges([{filename}]);
    expect(result.toolingOnly).toBe(false);
    expect(result.surfaces).toEqual(surfaces);
  });

  it('fails closed when a tooling path was renamed from an unknown path', () => {
    const result = classifyChanges([
      {
        filename: scoreLedger,
        previous_filename: 'scripts/legacy-score-tool.mjs',
      },
    ]);
    expect(result.toolingOnly).toBe(false);
    expect(result.surfaces).toEqual([
      SURFACES.NODE_TOOLING,
      SURFACES.SHARED_OR_UNKNOWN,
    ]);
  });

  it('fails every specialized lane when the changed-file list is incomplete', () => {
    for (const filename of [
      scoreLedger,
      'apps/docsite/src/app/page.tsx',
      'docs/specs/AST-030/spec.md',
    ]) {
      const result = classifyChanges([{filename}], {expectedCount: 2});
      expect(result.complete).toBe(false);
      expect(result.toolingOnly).toBe(false);
      expect(result.docsiteOnly).toBe(false);
      expect(result.specOnly).toBe(false);
      expect(result.surfaces).toContain(SURFACES.SHARED_OR_UNKNOWN);
    }
  });
});

describe('full-suite scope', () => {
  const full = files =>
    classifyChanges(files.map(filename => ({filename}))).fullSuite;

  it('scopes component, shared-module, docs and spec changes to the import graph', () => {
    expect(full(['packages/core/src/Button/Button.tsx'])).toBe(false);
    expect(full(['packages/core/src/motion/animator.ts'])).toBe(false);
    expect(full(['packages/lab/src/Sketch/Sketch.tsx'])).toBe(false);
    expect(full(['apps/docsite/src/app/page.tsx'])).toBe(false);
    expect(full(['docs/specs/AST-001-overlay-policy/spec.md'])).toBe(false);
    expect(full(['apps/storybook/stories/Button.stories.tsx'])).toBe(false);
    // A Changeset beside the change is release notes, not infrastructure.
    expect(
      full([
        'packages/core/src/Layer/useLayer.tsx',
        '.changeset/layer-slot-second-render.md',
      ]),
    ).toBe(false);
  });

  it('runs everything for shared infrastructure', () => {
    for (const file of [
      'package.json',
      'pnpm-lock.yaml',
      'vitest.config.mts',
      '.github/workflows/ci.yml',
      '.github/scripts/change-scope.cjs',
      'internal/interaction-harness/src/busy.ts',
      'scripts/build-css.mjs',
      'packages/themes/neutral/src/index.ts',
      'packages/build/src/index.ts',
      'packages/core/src/theme/tokens.stylex.ts',
      'packages/core/package.json',
      'packages/core/tsconfig.json',
      'packages/core/vite.config.ts',
      'packages/core/src/test-utils/render.tsx',
      'packages/core/src/testing/fixtures.ts',
      'packages/core/src/__mocks__/matchMedia.ts',
      'packages/core/src/setupTests.ts',
      'packages/lab/src/vitest.setup.ts',
      'packages/core/babel-plugin-add-extensions.cjs',
      'packages/lab/babel-plugin-add-extensions.cjs',
      'apps/storybook/.storybook/preview.tsx',
      // Node tooling keeps its whole Node project (FR8), internal/ included.
      'internal/scripts/lib/a-future-strategy.mjs',
      'scripts/score-ledger.mjs',
    ]) {
      expect(full(['packages/core/src/Button/Button.tsx', file]), file).toBe(
        true,
      );
    }
  });

  it('runs everything when the changed-file list is incomplete', () => {
    expect(
      classifyChanges([{filename: 'packages/core/src/Button/Button.tsx'}], {
        expectedCount: 2,
      }).fullSuite,
    ).toBe(true);
    expect(classifyChanges([], {expectedCount: 1}).fullSuite).toBe(true);
  });

  it('runs everything when there are no paths to scope from', () => {
    expect(classifyChanges([]).fullSuite).toBe(true);
    expect(classifyChanges([], {expectedCount: 0}).fullSuite).toBe(true);
  });
});

describe('shared infrastructure only the Vitest module graph reaches (spec:AST-030 FR13)', () => {
  const scope = files => classifyChanges(files.map(filename => ({filename})));

  it('narrows only the Vitest lanes for the interaction harness and the lint plugin', () => {
    for (const file of [
      'internal/interaction-harness/src/busy.ts',
      'internal/eslint-plugin-astryx/rules/no-internal-barrel-import.js',
    ]) {
      const result = scope(['packages/core/src/Button/Button.tsx', file]);
      // Every other owner still runs as for shared infrastructure.
      expect(result.fullSuite, file).toBe(true);
      expect(result.vitestFullSuite, file).toBe(false);
    }
  });

  it('keeps every other shared path, and a mix with one, on every Vitest test', () => {
    for (const file of [
      'internal/a11y-spec/src/index.ts',
      'internal/test-utils/src/setup.ts',
      'eslint.config.mjs',
      'package.json',
      'vitest.config.mts',
      '.github/workflows/ci.yml',
      // Scripts stay shared: generators run by package scripts, and
      // CommonJS files Vitest's graph does not follow.
      'scripts/generate-i18n-runtime.mjs',
      'scripts/build-css.mjs',
      '.github/scripts/run-labels.cjs',
      '.github/scripts/fs-guard-tests.mjs',
      'apps/sandbox/scripts/check-sandbox.mjs',
      'scripts/score-ledger.mjs',
      'internal/scripts/lib/a-future-strategy.mjs',
    ]) {
      expect(scope([file]).vitestFullSuite, file).toBe(true);
      expect(
        scope(['internal/interaction-harness/src/busy.ts', file])
          .vitestFullSuite,
        file,
      ).toBe(true);
    }
  });

  it('agrees with the full suite when nothing is shared or the list is incomplete', () => {
    expect(scope(['packages/core/src/Button/Button.tsx']).vitestFullSuite).toBe(
      false,
    );
    expect(
      classifyChanges(
        [{filename: 'internal/interaction-harness/src/busy.ts'}],
        {expectedCount: 2},
      ).vitestFullSuite,
    ).toBe(true);
    expect(classifyChanges([]).vitestFullSuite).toBe(true);
  });

  it('reports vitest_full_suite to the workflow', () => {
    const out = path.join(
      fs.mkdtempSync(path.join(os.tmpdir(), 'scope-')),
      'out',
    );
    const result = spawnSync(
      'node',
      [
        fileURLToPath(new URL('./change-scope.cjs', import.meta.url)),
        '--github-output',
      ],
      {
        input:
          'M\tpackages/core/src/Button/Button.tsx\nM\tinternal/interaction-harness/src/busy.ts\n',
        env: {...process.env, GITHUB_OUTPUT: out},
        encoding: 'utf8',
      },
    );
    expect(result.status).toBe(0);
    const text = fs.readFileSync(out, 'utf8');
    expect(text).toContain('full_suite=true\n');
    expect(text).toContain('vitest_full_suite=false\n');
  });
});

describe('Lab-only change scope (spec:AST-030 FR26)', () => {
  const lab = [
    'packages/lab/src/Tour/Tour.tsx',
    'packages/lab/src/Tour/__tests__/Tour.test.tsx',
    'packages/lab/src/Tour/Tour.doc.mjs',
  ];

  it('is Lab-only when every changed path is in the Lab package', () => {
    const result = classifyChanges(lab.map(filename => ({filename})));
    expect(result).toMatchObject({
      labOnly: true,
      specOnly: false,
      docsiteOnly: false,
      toolingOnly: false,
    });
    expect(result.reason).toBe('only the Lab package changed');
    // Its manifest and build configuration are the Lab package's too.
    expect(
      classifyChanges([{filename: 'packages/lab/package.json'}]).labOnly,
    ).toBe(true);
  });

  it('stays Lab-only beside its release notes, but a Changeset alone is not Lab', () => {
    expect(
      classifyChanges(
        [...lab, '.changeset/tour-steps.md'].map(filename => ({filename})),
      ).labOnly,
    ).toBe(true);
    expect(
      classifyChanges([{filename: '.changeset/tour-steps.md'}]).labOnly,
    ).toBe(false);
  });

  it('runs full CI for any other path beside a Lab change', () => {
    for (const other of [
      'packages/core/src/Button/Button.tsx',
      'packages/core/src/internal/touch.ts',
      'packages/cli/api/search/search.mjs',
      'scripts/sync-exports.js',
      'tsconfig.json',
      'packages/charts/src/index.ts',
      'apps/storybook/stories/Tour.stories.tsx',
      'apps/docsite/src/app/page.tsx',
      'apps/sandbox/src/main.tsx',
      '.github/workflows/ci.yml',
      'pnpm-lock.yaml',
      'package.json',
      'vitest.config.mts',
      'internal/lab-readiness/audit.mjs',
      'docs/specs/AST-030/spec.md',
      'packages/labels/src/index.ts',
    ]) {
      expect(
        classifyChanges([...lab, other].map(filename => ({filename}))).labOnly,
        other,
      ).toBe(false);
    }
  });

  it('checks both sides of a rename into or out of the Lab package', () => {
    const graduated = classifyChanges([
      {
        filename: 'packages/core/src/Tour/Tour.tsx',
        previous_filename: 'packages/lab/src/Tour/Tour.tsx',
        status: 'R100',
      },
    ]);
    expect(graduated.labOnly).toBe(false);
    const parked = classifyChanges([
      {
        filename: 'packages/lab/src/Tour/Tour.tsx',
        previous_filename: 'packages/core/src/Tour/Tour.tsx',
        status: 'R100',
      },
    ]);
    expect(parked.labOnly).toBe(false);
  });

  it('is never Lab-only for an incomplete or empty file list', () => {
    expect(
      classifyChanges(
        lab.map(filename => ({filename})),
        {expectedCount: 4},
      ).labOnly,
    ).toBe(false);
    expect(classifyChanges([]).labOnly).toBe(false);
  });
});

describe('Lab entry files (spec:AST-030 FR26)', () => {
  const {
    isLabEntryChange,
    labRouteSlug,
    ROUTES_LOCK,
    classifyChanges,
  } = require('./change-scope.cjs');
  const names = new Set(['CommentPin']);
  const route = lines => `@@ -556,6 +556,11 @@\n${lines.join('\n')}`;
  const ownRoute = [
    '+    {',
    '+      "name": "component-lab-comment-pin",',
    '+      "path": "components/lab/comment-pin",',
    '+      "aliases": []',
    '+    },',
  ];
  const routes = patch => ({
    change: {filename: ROUTES_LOCK, status: 'M'},
    patches: {[ROUTES_LOCK]: patch},
  });
  const entry = ({change, patches}) =>
    isLabEntryChange(change, {names, patches});

  it('accepts a carried component route', () => {
    expect(entry(routes(route(ownRoute)))).toBe(true);
  });

  it('refuses a renamed route lock, even with the right lines', () => {
    expect(
      entry({
        change: {
          filename: ROUTES_LOCK,
          previous_filename: 'packages/lab/routes.lock.json',
          status: 'R100',
        },
        patches: {[ROUTES_LOCK]: route(ownRoute)},
      }),
    ).toBe(false);
  });

  it("refuses a route item named for another component, though its path is the carried one's", () => {
    const lines = ownRoute.map(line =>
      line.replace('component-lab-comment-pin', 'component-lab-drawer'),
    );
    expect(entry(routes(route(lines)))).toBe(false);
  });

  it("refuses a route path for another component, though its name is the carried one's", () => {
    const lines = ownRoute.map(line =>
      line.replace('components/lab/comment-pin', 'components/lab/drawer'),
    );
    expect(entry(routes(route(lines)))).toBe(false);
  });

  it('refuses an example or showcase name for a component the change does not carry', () => {
    for (const name of ['example-button-basic', 'showcase-button-tour']) {
      expect(entry(routes(route([`+      "name": "${name}",`]))), name).toBe(
        false,
      );
    }
  });

  it('matches a route name and path exactly, not by prefix', () => {
    const swap = (from, to) => ownRoute.map(line => line.replace(from, to));
    expect(
      entry(
        routes(
          route(
            swap('component-lab-comment-pin"', 'component-lab-comment-pin-x"'),
          ),
        ),
      ),
    ).toBe(false);
    expect(
      entry(
        routes(
          route(
            swap('components/lab/comment-pin"', 'components/lab/comment-pinx"'),
          ),
        ),
      ),
    ).toBe(false);
  });

  it("matches an example or showcase path only under the component's own folder", () => {
    for (const prefix of ['examples', 'showcases']) {
      const item = [
        '+    {',
        `+      "name": "${prefix === 'examples' ? 'example' : 'showcase'}-comment-pin-basic",`,
        `+      "path": "${prefix}/comment-pinx/basic",`,
        '+      "aliases": []',
        '+    },',
      ];
      expect(entry(routes(route(item))), prefix).toBe(false);
    }
  });

  it('refuses an alias outside the Lab components, and a Lab alias for another component', () => {
    const withAlias = alias => [
      '+    {',
      '+      "name": "component-lab-comment-pin",',
      '+      "path": "components/lab/comment-pin",',
      '+      "aliases": [',
      `+        "${alias}"`,
      '+      ]',
      '+    },',
    ];
    expect(entry(routes(route(withAlias('components/lab/comment-pin'))))).toBe(
      true,
    );
    expect(entry(routes(route(withAlias('components/comment-pin'))))).toBe(
      false,
    );
    expect(entry(routes(route(withAlias('components/lab/drawer'))))).toBe(
      false,
    );
    // A new component has no old route to alias, so only a Lab path counts,
    // even one under the component's own example prefix.
    expect(
      entry(routes(route(withAlias('examples/comment-pin/old-name')))),
    ).toBe(false);
  });

  // The CLI derives its official package list when it is packed, so a Lab
  // component no longer edits it. A branch cut while the list was committed
  // may still carry an edit to it.
  const OLD_OFFICIAL_LIST =
    'packages/cli/assets/discover/official-packages.json';
  const oldListEdit = [
    '+        {',
    '+          "kind": "component",',
    '+          "name": "CommentPin"',
    '+        },',
  ];
  const component = [
    'packages/lab/src/CommentPin/CommentPin.tsx',
    'packages/lab/src/CommentPin/CommentPin.doc.mjs',
  ];

  it('counts no edit to the old official list as a Lab entry', () => {
    expect(
      entry({
        change: {filename: OLD_OFFICIAL_LIST, status: 'M'},
        patches: {
          [OLD_OFFICIAL_LIST]: `@@ -15,2 +15,6 @@\n${oldListEdit.join('\n')}`,
        },
      }),
    ).toBe(false);
  });

  it('keeps a new Lab component with its route Lab-only, with no CLI file', () => {
    const changes = [
      ...component.map(filename => ({filename, status: 'A'})),
      {filename: ROUTES_LOCK, status: 'M'},
    ];
    expect(
      classifyChanges(changes, {
        patches: {[ROUTES_LOCK]: route(ownRoute)},
      }).labOnly,
    ).toBe(true);
  });

  it('runs full CI for a branch that still edits the old official list', () => {
    const changes = [
      ...component.map(filename => ({filename, status: 'A'})),
      {filename: ROUTES_LOCK, status: 'M'},
      {filename: OLD_OFFICIAL_LIST, status: 'M'},
    ];
    expect(
      classifyChanges(changes, {
        patches: {
          [ROUTES_LOCK]: route(ownRoute),
          [OLD_OFFICIAL_LIST]: `@@ -15,2 +15,6 @@\n${oldListEdit.join('\n')}`,
        },
      }).labOnly,
    ).toBe(false);
  });

  it('runs full CI for a CLI change beside a new Lab component', () => {
    expect(
      classifyChanges([
        ...component.map(filename => ({filename, status: 'A'})),
        {filename: 'packages/cli/api/discover/_adapter.mjs', status: 'M'},
      ]).labOnly,
    ).toBe(false);
  });

  it('derives the same route slug as the registry for every Lab folder', async () => {
    const fs = await import('node:fs');
    const path = await import('node:path');
    const {slugifyRegistryName} =
      await import('../../apps/docsite/src/lib/shadcnRegistry.mjs');
    const root = path.resolve(import.meta.dirname, '../..');
    const folders = fs
      .readdirSync(path.join(root, 'packages/lab/src'), {withFileTypes: true})
      .filter(entry => entry.isDirectory() && /^[A-Z]/.test(entry.name))
      .map(entry => entry.name);
    expect(folders.length).toBeGreaterThan(0);
    for (const name of [...folders, 'SVGIcon', 'ThreeDBar', 'CommentPin']) {
      expect(labRouteSlug(name), name).toBe(slugifyRegistryName(name));
    }
    expect(labRouteSlug('SVGIcon')).toBe('svg-icon');
  });
});

describe('Lab component folders (spec:AST-030 FR26)', () => {
  it('reads a carried component only from a component folder, not a shared one', () => {
    const {ROUTES_LOCK} = require('./change-scope.cjs');
    const routePatch = [
      '@@ -556,6 +556,11 @@',
      '+    {',
      '+      "name": "component-lab-tests",',
      '+      "path": "components/lab/tests",',
      '+      "aliases": []',
      '+    },',
    ].join('\n');
    const result = classifyChanges(
      [
        {filename: 'packages/lab/src/__tests__/helpers.ts', status: 'M'},
        {filename: ROUTES_LOCK, status: 'M'},
      ],
      {patches: {[ROUTES_LOCK]: routePatch}},
    );
    expect(result.labOnly).toBe(false);
  });
});

describe('React Native-only change scope', () => {
  const rn = [
    'packages/react-native/src/Button/Button.tsx',
    'packages/react-native/platform/ios/controls/AstryxButtonView.mm',
    'packages/react-native/package.json',
    'packages/react-native/react-native.config.js',
    'packages/react-native-expo/plugin/index.js',
  ];

  it('is React Native-only when every changed path is in the React Native packages', () => {
    const result = classifyChanges(rn.map(filename => ({filename})));
    expect(result).toMatchObject({
      rnOnly: true,
      labOnly: false,
      specOnly: false,
      docsiteOnly: false,
      toolingOnly: false,
      fullSuite: false,
      vitestFullSuite: false,
    });
    expect(result.surfaces).toEqual([
      'runtime:react-native',
      'runtime:react-native-expo',
    ]);
    expect(result.reason).toBe('only the React Native packages changed');
  });

  it('stays React Native-only beside its release notes, but a Changeset alone is not', () => {
    expect(
      classifyChanges(
        [...rn, '.changeset/rn-button.md'].map(filename => ({filename})),
      ).rnOnly,
    ).toBe(true);
    expect(
      classifyChanges([{filename: '.changeset/rn-button.md'}]).rnOnly,
    ).toBe(false);
  });

  it('runs full CI for a React Native change beside Core', () => {
    const result = classifyChanges(
      [...rn, 'packages/core/src/Button/Button.tsx'].map(filename => ({
        filename,
      })),
    );
    expect(result.rnOnly).toBe(false);
    expect(result.fullSuite).toBe(true);
  });

  it('is neither Lab-only nor React Native-only for a Lab and React Native change', () => {
    const result = classifyChanges(
      [...rn, 'packages/lab/src/Tour/Tour.tsx'].map(filename => ({filename})),
    );
    expect(result.rnOnly).toBe(false);
    expect(result.labOnly).toBe(false);
  });

  it('is not React Native-only beside any other path', () => {
    for (const other of [
      '.github/scripts/react-native.sh',
      '.github/workflows/ci.yml',
      'pnpm-lock.yaml',
      'package.json',
      'eslint.config.mjs',
      'packages/native/src/index.ts',
      'packages/react-nativeish/index.ts',
      'docs/specs/AST-112/spec.md',
    ]) {
      expect(
        classifyChanges([...rn, other].map(filename => ({filename}))).rnOnly,
        other,
      ).toBe(false);
    }
  });

  it('checks both sides of a rename and is never React Native-only for an incomplete or empty list', () => {
    expect(
      classifyChanges([
        {
          filename: 'packages/react-native/src/Tour/Tour.tsx',
          previous_filename: 'packages/core/src/Tour/Tour.tsx',
          status: 'R100',
        },
      ]).rnOnly,
    ).toBe(false);
    expect(
      classifyChanges(
        rn.map(filename => ({filename})),
        {expectedCount: rn.length + 1},
      ).rnOnly,
    ).toBe(false);
    expect(classifyChanges([]).rnOnly).toBe(false);
  });
});
