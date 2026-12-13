// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CI gate: the colocated CLI docs must stay in sync with their sources of
 * truth (parse, command↔function refs, and the two enums vs their real sets).
 */

import {describe, it, expect} from 'vitest';
import {requireNatively} from '../../test-utils/native-require.mjs';

const require = requireNatively(import.meta.url);
/** @type {typeof import('./docs-drift.mjs')} */
const {runDrift, docParseProblem} = require('./docs-drift.mjs');

/** A guide with one image block. */
const GUIDE_WITH_IMAGE = {
  type: 'generic',
  name: 'pics-guide',
  title: 'Pictures',
  description: 'A guide with a picture.',
  sections: [
    {
      title: 'Read the chart',
      content: [{type: 'image', src: 'pics-guide/bars.png', alt: 'Four bars.'}],
    },
  ],
};

describe('a doc with an image', () => {
  it('parses when the CLI ships it, as its readers parse it', () => {
    expect(
      docParseProblem(
        'packages/cli/assets/docs/pics-guide.doc.mjs',
        GUIDE_WITH_IMAGE,
      ),
    ).toBeNull();
  });

  it('fails anywhere else, where docs hold no images', () => {
    expect(
      docParseProblem('packages/core/src/Pics/Pics.doc.mjs', GUIDE_WITH_IMAGE),
    ).toMatch(/parse failed/);
  });
});

describe('production authored-doc drift', () => {
  it('every doc parses and stays in sync with its source of truth', async () => {
    const {count, errors} = await runDrift();
    expect(count).toBeGreaterThan(1000);
    if (errors.length) {
      throw new Error(
        `docs drift detected (${errors.length}):\n  ${errors.join('\n  ')}`,
      );
    }
    expect(errors).toEqual([]);
  }, 60_000);
});
