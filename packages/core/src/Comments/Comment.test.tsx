// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Comment.test.tsx
 * @input Uses vitest, @testing-library/react, Comment, CommentThread
 * @output Tests for Comment: slots, order, naming, passthrough
 * @position Testing; validates Comment.tsx
 */

import {createRef, Fragment, createElement} from 'react';
import {describe, it, expect} from 'vitest';
import {render, screen} from '@testing-library/react';
import {Comment} from './Comment';
import {CommentThread} from './CommentThread';
import {Link} from '../Link/Link';

const TIME = '2026-12-21T12:00:00Z';

function Avatar() {
  return <span data-testid="avatar">PS</span>;
}

describe('Comment', () => {
  it('renders the avatar column, then the name line and the body, in order', () => {
    render(
      <Comment
        name="Priya Shah"
        avatar={<Avatar />}
        time={TIME}
        actions={<button type="button">Reply</button>}>
        Looks good to me.
      </Comment>,
    );
    const article = screen.getByRole('article');
    const text = article.textContent ?? '';
    expect(text.indexOf('PS')).toBeLessThan(text.indexOf('Priya Shah'));
    expect(text.indexOf('Priya Shah')).toBeLessThan(text.indexOf('·'));
    expect(text.indexOf('·')).toBeLessThan(text.indexOf('Reply'));
    expect(text.indexOf('Reply')).toBeLessThan(text.indexOf('Looks good'));
    expect(article.querySelector('time')).not.toBeNull();
  });

  it('is named by the name and the time, and ignores a caller aria-labelledby', () => {
    render(
      <Comment
        name="Priya Shah"
        time={TIME}
        {...{'aria-labelledby': 'elsewhere'}}>
        Body
      </Comment>,
    );
    const article = screen.getByRole('article');
    const name = article.getAttribute('aria-labelledby') ?? '';
    const [nameId, timeId] = name.split(' ');
    expect(document.getElementById(nameId)?.textContent).toBe('Priya Shah');
    expect(
      document.getElementById(timeId)?.querySelector('time'),
    ).not.toBeNull();
    expect(name).not.toContain('elsewhere');
  });

  it('takes a linked name, and the link keeps its own role', () => {
    render(
      <Comment
        name={
          <Link href="#priya" type="inherit">
            Priya Shah
          </Link>
        }
        time={TIME}>
        Body
      </Comment>,
    );
    expect(screen.getByRole('link', {name: 'Priya Shah'})).toBeTruthy();
    const article = screen.getByRole('article');
    const [nameId] = (article.getAttribute('aria-labelledby') ?? '').split(' ');
    expect(document.getElementById(nameId)?.textContent).toBe('Priya Shah');
  });

  it.each([null, false, true, ''])(
    'makes no avatar or actions slot for %j',
    skipped => {
      render(
        <Comment name="Jo" avatar={skipped} actions={skipped} time={TIME}>
          Body
        </Comment>,
      );
      const article = screen.getByRole('article');
      expect(article).toHaveAttribute('data-astryx-comment-avatar', 'false');
      expect(article.querySelector('div:empty')).toBeNull();
    },
  );

  it('keeps 0 as a slot, and passes a wrapper whose content renders nothing to CSS', () => {
    const {rerender} = render(
      <Comment name="Jo" avatar={0} time={TIME}>
        Body
      </Comment>,
    );
    expect(screen.getByRole('article')).toHaveAttribute(
      'data-astryx-comment-avatar',
      'true',
    );
    expect(screen.getByRole('article').textContent).toContain('0');
    rerender(
      <Comment name="Jo" avatar={createElement(Fragment)} time={TIME}>
        Body
      </Comment>,
    );
    expect(screen.getByRole('article')).toHaveAttribute(
      'data-astryx-comment-avatar',
      'true',
    );
  });

  it('marks whether it has an avatar for the thread line, with no public attribute', () => {
    render(
      <>
        <Comment name="A" avatar={<Avatar />} time={TIME}>
          One
        </Comment>
        <Comment name="B" time={TIME}>
          Two
        </Comment>
      </>,
    );
    const [withAvatar, without] = screen.getAllByRole('article');
    expect(withAvatar).toHaveAttribute('data-astryx-comment-avatar', 'true');
    expect(without).toHaveAttribute('data-astryx-comment-avatar', 'false');
    expect(withAvatar).not.toHaveAttribute('data-avatar');
  });

  it('reads epoch milliseconds as the same instant as an ISO string', () => {
    render(
      <>
        <Comment name="A" time={Date.parse(TIME)}>
          One
        </Comment>
        <Comment name="B" time={TIME}>
          Two
        </Comment>
      </>,
    );
    const [a, b] = screen.getAllByRole('article');
    expect(a.querySelector('time')?.getAttribute('datetime')).toBe(
      b.querySelector('time')?.getAttribute('datetime'),
    );
  });

  it('passes ref, data, class and style to the article, which takes focus by script only', () => {
    const ref = createRef<HTMLElement>();
    render(
      <Comment
        ref={ref}
        name="Jo"
        time={TIME}
        data-testid="c"
        className="mine"
        style={{color: 'red'}}>
        Body
      </Comment>,
    );
    const article = screen.getByTestId('c');
    expect(ref.current).toBe(article);
    expect(article.className).toContain('mine');
    expect(article.className).toContain('astryx-comment');
    expect(article.style.color).toBe('red');
    expect(article).toHaveAttribute('tabindex', '-1');
  });

  it('marks a comment in a thread so the thread line and the empty column apply', () => {
    render(
      <CommentThread>
        <Comment name="A" avatar={<Avatar />} time={TIME}>
          One
        </Comment>
        <Comment name="B" time={TIME}>
          Two
        </Comment>
      </CommentThread>,
    );
    const [first, second] = screen.getAllByRole('article');
    // Both comments are rows of the same element, so the line reads siblings.
    expect(first.parentElement).toBe(second.parentElement);
    expect(first.nextElementSibling).toBe(second);
  });
});
