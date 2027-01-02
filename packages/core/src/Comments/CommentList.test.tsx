// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CommentList.test.tsx
 * @input Uses vitest, @testing-library/react, CommentList, CommentThread,
 *   Comment
 * @output Tests for CommentList: the log, the empty state, the load-older
 *   action
 * @position Testing; validates CommentList.tsx
 */

import {describe, it, expect, beforeAll, vi} from 'vitest';
import {act, render, screen} from '@testing-library/react';
import {Comment} from './Comment';
import {CommentThread} from './CommentThread';
import {CommentList} from './CommentList';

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

describe('CommentList', () => {
  it('is a polite log named "Comments", or by label', () => {
    const {rerender} = render(<CommentList>{thread('one')}</CommentList>);
    const log = screen.getByRole('log');
    expect(log).toHaveAccessibleName('Comments');
    expect(log).toHaveAttribute('aria-live', 'polite');
    rerender(
      <CommentList label="Review comments">{thread('one')}</CommentList>,
    );
    expect(screen.getByRole('log')).toHaveAccessibleName('Review comments');
  });

  it.each([
    ['nothing', undefined],
    ['null', null],
    ['false', false],
    ['an empty array', []],
  ])('shows the empty state for %s', (_label, children) => {
    render(<CommentList emptyState="No comments yet">{children}</CommentList>);
    expect(screen.getByText('No comments yet')).toBeTruthy();
  });

  it('hides the empty state when any child renders, a typing row included', () => {
    render(
      <CommentList emptyState="No comments yet">
        <div>Jo is typing</div>
      </CommentList>,
    );
    expect(screen.queryByText('No comments yet')).toBeNull();
  });

  it('runs onLoadOlder when the top of the list comes into view', async () => {
    const onLoadOlder = vi.fn(async () => {});
    let notify: IntersectionObserverCallback = () => {};
    class Observer {
      constructor(callback: IntersectionObserverCallback) {
        notify = callback;
      }
      observe = vi.fn();
      disconnect = vi.fn();
    }
    vi.stubGlobal('IntersectionObserver', Observer);
    try {
      render(
        <CommentList onLoadOlder={onLoadOlder}>{thread('one')}</CommentList>,
      );
      expect(onLoadOlder).not.toHaveBeenCalled();
      await act(async () => {
        notify(
          [{isIntersecting: true} as IntersectionObserverEntry],
          {} as IntersectionObserver,
        );
      });
      expect(onLoadOlder).toHaveBeenCalledTimes(1);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
