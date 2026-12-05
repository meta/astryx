// Copyright (c) Meta Platforms, Inc. and affiliates.

import {readFileSync, readdirSync} from 'node:fs';
import {join} from 'node:path';
import {describe, expect, it} from 'vitest';

const BLOCKS = join(
  import.meta.dirname,
  '../../../cli/assets/templates/blocks/components/VisuallyHidden',
);

// VisuallyHidden adds no role or live region of its own. The blocks people
// copy write no aria-* or role themselves.
describe('VisuallyHidden blocks', () => {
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
