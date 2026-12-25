// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file core-internal-entries.test.mjs
 * @input The repository's ESLint config
 * @output Pins who may import Core's internal entries
 *   (`@astryxdesign/core/internal/*`, spec:AST-017 FR21,
 *   architecture:react-component-runtime INV13): Core and Lab, and Charts
 *   only its calendar, shared-context, committed-ref, text-direction,
 *   line-clamp, characters, component-translator, outside-press and
 *   flat-tree entries, through the shared
 *   `@astryx/no-core-internal-import` rule
 * @position Node test over the lint config, so it needs no build; the rule's
 *   own cases live beside it in internal/eslint-plugin-astryx
 */

import {createRequire} from 'node:module';
import path from 'node:path';
import {describe, expect, it} from 'vitest';
import astryxEslintPlugin from '../internal/eslint-plugin-astryx/index.js';

const REPO = path.resolve(import.meta.dirname, '..');
const require = createRequire(path.join(REPO, 'package.json'));
const {ESLint, Linter} = require('eslint');
const tseslint = require('typescript-eslint');

const eslint = new ESLint({cwd: REPO});
const RULE = '@astryx/no-core-internal-import';
const CALENDAR = '@astryxdesign/core/internal/calendar-system';
const SHARED_CONTEXT = '@astryxdesign/core/internal/shared-context';
const COMMITTED_REF = '@astryxdesign/core/internal/committed-ref';
const TEXT_DIRECTION = '@astryxdesign/core/internal/text-direction';
const LINE_CLAMP = '@astryxdesign/core/internal/line-clamp';
const CHARACTERS = '@astryxdesign/core/internal/characters';
const COMPONENT_TRANSLATOR = '@astryxdesign/core/internal/component-translator';
const OUTSIDE_PRESS = '@astryxdesign/core/internal/outside-press';
const FLAT_TREE = '@astryxdesign/core/internal/flat-tree';

/** The rule's setting as the repository's config resolves it for `file`. */
async function settingAt(file) {
  const config = await eslint.calculateConfigForFile(path.join(REPO, file));
  return config.rules?.[RULE];
}

/** The rule's severity as the repository's config resolves it for `file`. */
async function severityAt(file) {
  const setting = await settingAt(file);
  const level = Array.isArray(setting) ? setting[0] : setting;
  return level === 2 || level === 'error'
    ? 'error'
    : level === 1 || level === 'warn'
      ? 'warn'
      : 'off';
}

/** The specifiers this rule reports in `code`, with `file`'s setting. */
async function reportedAt(file, code) {
  const linter = new Linter({configType: 'flat'});
  const messages = linter.verify(
    code,
    {
      files: ['**/*.tsx'],
      languageOptions: {parser: tseslint.parser},
      plugins: {'@astryx': astryxEslintPlugin},
      rules: {[RULE]: await settingAt(file)},
    },
    {filename: file},
  );
  return messages.map(m => m.message.match(/^'([^']+)'/)?.[1] ?? m.message);
}

describe('core internal entries in lint', () => {
  it('are refused outside Core, Lab and Charts', async () => {
    expect(await severityAt('apps/docsite/src/Example.tsx')).toBe('error');
    expect(await settingAt('apps/docsite/src/Example.tsx')).toEqual([2]);
  });

  it('are refused in Charts, except its calendar, shared-context, committed-ref, text-direction, line-clamp, characters, component-translator, outside-press and flat-tree entries', async () => {
    const file = 'packages/charts/src/Example.tsx';
    expect(await settingAt(file)).toEqual([
      2,
      {
        allow: [
          CALENDAR,
          SHARED_CONTEXT,
          COMMITTED_REF,
          TEXT_DIRECTION,
          LINE_CLAMP,
          CHARACTERS,
          COMPONENT_TRANSLATOR,
          OUTSIDE_PRESS,
          FLAT_TREE,
        ],
      },
    ]);
    const reported = await reportedAt(
      file,
      [
        `import {useCalendarSystem} from '${CALENDAR}';`,
        `import {createSharedContext} from '${SHARED_CONTEXT}';`,
        `import {useCommittedRef} from '${COMMITTED_REF}';`,
        `import {cutTextDirection} from '${TEXT_DIRECTION}';`,
        `import {TruncationTooltip} from '${LINE_CLAMP}';`,
        `import {splitCharacters} from '${CHARACTERS}';`,
        `import {useComponentTranslator} from '${COMPONENT_TRANSLATOR}';`,
        `import {watchOutsidePress} from '${OUTSIDE_PRESS}';`,
        `import {containsAlongFlatTree} from '${FLAT_TREE}';`,
        `import {useReorderSession} from '@astryxdesign/core/internal/reorder';`,
        `import {touch} from '@astryxdesign/core/internal/touch';`,
        `import {spring} from '@astryxdesign/core/motion';`,
        `import {GestureArena} from '@astryxdesign/core/gestures';`,
        `import {x} from '../../core/src/internal/calendar-system';`,
      ].join('\n'),
    );
    expect(reported).toEqual([
      '@astryxdesign/core/internal/reorder',
      '@astryxdesign/core/internal/touch',
      '@astryxdesign/core/motion',
      '@astryxdesign/core/gestures',
      '../../core/src/internal/calendar-system',
    ]);
  });

  it('are allowed in Core and Lab', async () => {
    for (const file of [
      'packages/lab/src/Example/Example.tsx',
      'packages/core/src/Example/Example.tsx',
    ]) {
      expect(await severityAt(file), file).toBe('off');
    }
  });
});
