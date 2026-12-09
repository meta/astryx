// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file The welcome box keeps its frame for every invocation length.
 */

import {describe, it, expect} from 'vitest';
import {welcomeBox} from './welcome-box.mjs';

describe('welcomeBox', () => {
  it.each(['astryx', 'npx astryx', 'pnpm exec astryx', 'yarn dlx @astryxdesign/cli'])(
    'draws every row inside the frame for %s',
    invocation => {
      const lines = welcomeBox(invocation).split('\n').filter(Boolean);
      const width = lines[0].length;
      for (const line of lines) expect(line.length, line).toBe(width);
      expect(lines.slice(1, -1).every(line => line.endsWith('│'))).toBe(true);
    },
  );

  it('lists each command once', () => {
    const box = welcomeBox('astryx');
    expect(box.match(/astryx init\b/g)).toHaveLength(1);
  });
});
