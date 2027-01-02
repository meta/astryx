// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CommentLayout.test.tsx
 * @input Uses vitest, @testing-library/react, CommentLayout, CommentList,
 *   CommentComposer
 * @output Tests for CommentLayout: the docked composer
 * @position Testing; validates CommentLayout.tsx
 */

import {describe, it, expect, beforeAll} from 'vitest';
import {render, screen} from '@testing-library/react';
import {Comment} from './Comment';
import {CommentThread} from './CommentThread';
import {CommentList} from './CommentList';
import {CommentLayout} from './CommentLayout';
import {CommentComposer} from './CommentComposer';

const TIME = '2026-12-21T12:00:00Z';

beforeAll(() => {
  globalThis.ResizeObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
  globalThis.IntersectionObserver ??= class {
    observe() {}
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  } as unknown as typeof IntersectionObserver;
});

function thread(key: string) {
  return (
    <CommentThread key={key}>
      <Comment name="A" time={TIME}>
        {key}
      </Comment>
    </CommentThread>
  );
}

describe('CommentLayout', () => {
  it('docks the composer below the list', () => {
    render(
      <div style={{height: 400}}>
        <CommentLayout composer={<CommentComposer onSubmit={() => {}} />}>
          <CommentList>{thread('one')}</CommentList>
        </CommentLayout>
      </div>,
    );
    const log = screen.getByRole('log');
    const box = screen.getByRole('textbox', {name: 'Comment'});
    expect(
      log.compareDocumentPosition(box) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(log.contains(box)).toBe(false);
  });
});
