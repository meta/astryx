// Copyright (c) Meta Platforms, Inc. and affiliates.

import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {docs, docsDense, docsZh} from './Carousel.doc.mjs';

const BLOCKS = join(
  import.meta.dirname,
  '../../../cli/assets/templates/blocks/components/Carousel',
);

// The carousel names its region from `label`, so the docs and the blocks
// people copy write no `aria-*` themselves.
describe('Carousel docs', () => {
  it('document label, not aria-label', () => {
    const names = docs.props.map(prop => prop.name);
    expect(names).toContain('label');
    expect(names).not.toContain('aria-label');
    for (const doc of [docsDense, docsZh]) {
      expect(Object.keys(doc.propDescriptions ?? {})).not.toContain(
        'aria-label',
      );
    }
  });

  it('ask for no aria-label, and show no aria attributes in the blocks', () => {
    expect(JSON.stringify([docs, docsDense, docsZh])).not.toMatch(
      /aria-label/u,
    );
    for (const file of readdirSync(BLOCKS).filter(name =>
      name.endsWith('.tsx'),
    )) {
      expect(readFileSync(join(BLOCKS, file), 'utf8'), file).not.toMatch(
        /aria-/u,
      );
    }
  });
});
