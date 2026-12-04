// Copyright (c) Meta Platforms, Inc. and affiliates.

import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';
import {docs, docsDense, docsZh} from './VisuallyHidden.doc.mjs';

const BLOCKS = join(
  import.meta.dirname,
  '../../../cli/assets/templates/blocks/components/VisuallyHidden',
);

// VisuallyHidden adds no role or live region of its own. Its docs and the
// blocks people copy announce a change with useAnnounce, and write no
// aria-* or role themselves.
describe('VisuallyHidden docs', () => {
  it('send announcements to useAnnounce, not to a hand-written live region', () => {
    for (const doc of [docs, docsZh, docsDense]) {
      const text = JSON.stringify(doc.usage);
      expect(text).toContain('useAnnounce');
      expect(text).not.toMatch(/with aria-live|aria-live announcement/u);
    }
  });

  it('teach no hand-written live region in the component JSDoc', () => {
    const source = readFileSync(
      join(import.meta.dirname, 'VisuallyHidden.tsx'),
      'utf8',
    );
    expect(source).not.toMatch(/aria-live/u);
    expect(source).toContain('useAnnounce');
  });

  it('show no aria attributes or roles in the blocks', () => {
    for (const file of readdirSync(BLOCKS).filter(name =>
      name.endsWith('.tsx'),
    )) {
      expect(readFileSync(join(BLOCKS, file), 'utf8'), file).not.toMatch(
        /aria-|\brole=/u,
      );
    }
  });
});
