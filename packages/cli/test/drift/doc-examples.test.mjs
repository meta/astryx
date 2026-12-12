// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CI gate: every doc example compiles in a TypeScript app with
 * `strict: true` (see ./doc-examples.mjs).
 */

import {describe, expect, it} from 'vitest';
import {exampleDiagnostics} from './doc-examples.mjs';

/**
 * Examples that are not runnable as written, by design, each with why. A
 * listed example that compiles needs no change here.
 */
const KNOWN = {
  'packages/lab/src/Tour/Tour.doc.mjs Moving from TourStep children':
    'the "before" half of a migration shows the removed API',
  'packages/cli/assets/docs/author-a-theme.doc.mjs Using custom variants':
    "the variants exist once the reader's theme build adds them",
  'packages/cli/assets/docs/tree/field-reference.doc.mjs ReferenceContentBlock union':
    'a type listing whose member types the same page lists',
  'packages/cli/assets/docs/tree/layout-spacing.doc.mjs One content line, two inset owners':
    'placeholder children',
  'packages/cli/assets/docs/tree/layout.doc.mjs A three-region tool frame':
    'placeholder children',
  'packages/cli/assets/docs/tree/scaffold.doc.mjs A three-region tool frame':
    'placeholder children',
  'packages/cli/assets/docs/tree/structure.doc.mjs Section as the default unit':
    'placeholder children',
  'packages/cli/assets/docs/tree/styling-advanced.doc.mjs Dialog with individually styled parts':
    'its state setters come from the surrounding app',
};

describe('doc examples', () => {
  it('compile under strict TypeScript', async () => {
    const {items, diagnostics} = await exampleDiagnostics();
    expect(items).toBeGreaterThan(300);
    const unexpected = diagnostics
      .filter(d => !Object.hasOwn(KNOWN, `${d.file} ${d.label}`))
      .map(d => `${d.file} "${d.label}" TS${d.code}: ${d.text} (${d.source})`);
    expect(
      unexpected,
      'Fix these examples: import or declare the types they name, and type state and callbacks TypeScript cannot infer.',
    ).toEqual([]);
  }, 300_000);
});
