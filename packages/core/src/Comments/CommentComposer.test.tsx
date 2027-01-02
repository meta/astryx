// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file CommentComposer.test.tsx
 * @input Uses vitest, @testing-library/react, CommentComposer
 * @output Tests for CommentComposer: names, disabled states, submit
 * @position Testing; validates CommentComposer.tsx
 */

import {useState} from 'react';
import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {CommentComposer} from './CommentComposer';

function Controlled({onSubmit}: {onSubmit: (value: string) => void}) {
  const [value, setValue] = useState('Ship it');
  return (
    <CommentComposer
      value={value}
      onChange={setValue}
      onSubmit={onSubmit}
      submitLabel="Save"
      label="Edit comment"
    />
  );
}

describe('CommentComposer', () => {
  it('names the box "Comment" and the button "Post" by default', () => {
    render(<CommentComposer onSubmit={() => {}} />);
    expect(screen.getByRole('textbox', {name: 'Comment'})).toBeTruthy();
    expect(screen.getByRole('button', {name: 'Post'})).toBeTruthy();
  });

  it('disables the button while there is nothing to post', () => {
    const onSubmit = vi.fn();
    render(<CommentComposer onSubmit={onSubmit} value="" />);
    const post = screen.getByRole('button', {name: 'Post'});
    expect(post).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(post);
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('disables the button when the composer is disabled', () => {
    render(<CommentComposer onSubmit={() => {}} value="Hi" isDisabled />);
    expect(screen.getByRole('button', {name: 'Post'})).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('submits the current text, with the names the product gives', () => {
    const onSubmit = vi.fn();
    render(<Controlled onSubmit={onSubmit} />);
    expect(screen.getByRole('textbox', {name: 'Edit comment'})).toBeTruthy();
    fireEvent.click(screen.getByRole('button', {name: 'Save'}));
    expect(onSubmit).toHaveBeenCalledWith('Ship it');
  });
});
