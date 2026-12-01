// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file tap.test.ts
 * @input Uses vitest and node:fs over the core sources
 * @output The tap's allowable movement has one source: the constants table's
 *   entry reads tap.ts, and the gesture counter imports tap.ts, not the
 *   whole gestures table
 * @position Unit tests of packages/core/src/motion/uikit/tap.ts
 */

import fs from 'node:fs';
import path from 'node:path';
import {describe, expect, it} from 'vitest';

import {UIKIT_TAP} from './gestures';
import {TAP_ALLOWABLE_MOVEMENT_PX} from './tap';

const CORE = path.resolve(__dirname, '../..');

describe('the tap allowable movement', () => {
  it('is the constants table entry', () => {
    expect(UIKIT_TAP.allowableMovement.value).toBe(TAP_ALLOWABLE_MOVEMENT_PX);
  });

  it('reaches the gesture counter without the gestures table', () => {
    const source = fs.readFileSync(
      path.join(CORE, 'Layer/gestureCounter.ts'),
      'utf8',
    );
    expect(source).toContain("from '../motion/uikit/tap'");
    expect(source).not.toContain("from '../motion/uikit/gestures'");
  });
});
