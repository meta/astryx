// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CommentThread.test.tsx
 * @input Uses vitest, @testing-library/react, CommentThread, Comment
 * @output Tests for CommentThread: order, group name, focus, no Tab stop
 * @position Testing; validates CommentThread.tsx
 */

import {createRef} from 'react';
import {describe, it, expect} from 'vitest';
import {render, screen} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {Comment} from './Comment';
import {CommentThread} from './CommentThread';

const TIME = '2026-12-21T12:00:00Z';

describe('CommentThread', () => {
  it('renders its children in order, then the reply box', () => {
    render(
      <CommentThread composer={<textarea aria-label="Reply" />}>
        <Comment name="A" time={TIME}>
          First
        </Comment>
        <Comment name="B" time={TIME}>
          Second
        </Comment>
      </CommentThread>,
    );
    const group = screen.getByRole('group');
    const text = group.textContent ?? '';
    expect(text.indexOf('First')).toBeLessThan(text.indexOf('Second'));
    const reply = screen.getByRole('textbox', {name: 'Reply'});
    const second = screen.getAllByRole('article')[1];
    expect(
      second.compareDocumentPosition(reply) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // The reply box is not a sibling of the comments, so the line ends at
    // the last comment.
    expect(second.nextElementSibling).toBeNull();
  });

  it('makes no reply box slot for a skipped composer', () => {
    const {container} = render(
      <CommentThread composer={false}>
        <Comment name="A" time={TIME}>
          First
        </Comment>
      </CommentThread>,
    );
    expect(screen.getByRole('group').children).toHaveLength(1);
    expect(container.querySelector('div:empty')).toBeNull();
  });

  it('is a group named "Comment thread", or by label', () => {
    const {rerender} = render(
      <CommentThread>
        <Comment name="A" time={TIME}>
          First
        </Comment>
      </CommentThread>,
    );
    expect(screen.getByRole('group')).toHaveAccessibleName('Comment thread');
    rerender(
      <CommentThread label="Thread on line 12">
        <Comment name="A" time={TIME}>
          First
        </Comment>
      </CommentThread>,
    );
    expect(screen.getByRole('group')).toHaveAccessibleName('Thread on line 12');
  });

  it('takes focus by script and adds no Tab stop', async () => {
    const ref = createRef<HTMLDivElement>();
    const user = userEvent.setup();
    render(
      <>
        <button type="button">Before</button>
        <CommentThread ref={ref} data-testid="t" className="mine">
          <Comment name="A" time={TIME}>
            First
          </Comment>
        </CommentThread>
        <button type="button">After</button>
      </>,
    );
    const group = screen.getByTestId('t');
    expect(ref.current).toBe(group);
    expect(group.className).toContain('astryx-comment-thread');
    expect(group.className).toContain('mine');
    group.focus();
    expect(document.activeElement).toBe(group);
    screen.getByRole('button', {name: 'Before'}).focus();
    await user.tab();
    // The time's card trigger is the comment's one Tab stop.
    expect(document.activeElement).not.toBe(group);
    expect(document.activeElement).not.toBe(screen.getByRole('article'));
  });
});
