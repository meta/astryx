// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file promotedComponents.test.ts
 * @input The Lab package entry
 * @output Tests that a component promoted to Core under the same name has no
 *   Lab export
 * @position Testing; validates index.ts
 */

import {describe, expect, it} from 'vitest';
import * as lab from './index';

describe('Lab entry', () => {
  it('exports no CommentPin, which Core owns', () => {
    expect(Object.keys(lab)).not.toContain('CommentPin');
  });
});
