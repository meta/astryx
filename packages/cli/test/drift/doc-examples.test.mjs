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

/**
 * Chart libraries the workspace installs, which the visualization recipes
 * import: Recharts in the CLI package, Vega and Vega-Lite in the Vega
 * package, and the D3 modules in the Charts package.
 */
const INSTALLED_CHART_LIBRARIES = [
  'recharts',
  'vega',
  'vega-lite',
  'd3-scale',
  'd3-shape',
];

/** Recipes that import a library the workspace does not install, each with why. */
const KNOWN_SKIPPED = {
  'packages/cli/assets/docs/tree/data-colors-in-renderers.doc.mjs D3 bars that use the CSS classes':
    'imports d3-selection, which no workspace package installs',
};

/** @type {ReturnType<typeof exampleDiagnostics> | undefined} */
let compiled;
/** Both checks read one compile of every example. */
const compileOnce = () => (compiled ??= exampleDiagnostics());

describe('doc examples', () => {
  it('compile under strict TypeScript', async () => {
    const {items, diagnostics} = await compileOnce();
    expect(items).toBeGreaterThan(300);
    const unexpected = diagnostics
      .filter(d => !Object.hasOwn(KNOWN, `${d.file} ${d.label}`))
      .map(d => `${d.file} "${d.label}" TS${d.code}: ${d.text} (${d.source})`);
    expect(
      unexpected,
      'Fix these examples: import or declare the types they name, and type state and callbacks TypeScript cannot infer.',
    ).toEqual([]);
  }, 300_000);

  it('compile every recipe that imports an installed chart library', async () => {
    const {skipped} = await compileOnce();
    const unexpected = skipped
      .filter(s => s.imports.some(m => INSTALLED_CHART_LIBRARIES.includes(m)))
      .filter(s => !Object.hasOwn(KNOWN_SKIPPED, `${s.file} ${s.label}`))
      .map(s => `${s.file} "${s.label}": missing ${s.modules.join(', ')}`);
    expect(
      unexpected,
      'Make each missing library resolvable in doc-examples.mjs (LIBRARY_TYPES), so these recipes compile.',
    ).toEqual([]);
  }, 300_000);
});
