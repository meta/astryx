// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file promotedComponents.test.ts
 * @input The Lab package entry
 * @output Tests that a component promoted to Core under the same name has no
 *   Lab export
 * @position Testing; validates index.ts
 */

import {describe, expect, expectTypeOf, it} from 'vitest';
import * as lab from './index';
import type * as LabEntry from './index';

// The type checker fails this line if the Lab entry exports the type.
// @ts-expect-error Lab exports no CommentPinProps; Core owns it.
type LabCommentPinProps = LabEntry.CommentPinProps;

describe('Lab entry', () => {
  it('exports no CommentPin, which Core owns', () => {
    expect(Object.keys(lab)).not.toContain('CommentPin');
  });

  it('exports no CommentPin types', () => {
    expectTypeOf<LabCommentPinProps>().toBeAny();
  });
});
