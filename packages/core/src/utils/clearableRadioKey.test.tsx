// Copyright (c) Meta Platforms, Inc. and affiliates.

import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {clearableRadioSpace} from './clearableRadioKey';

function Radio({
  clearsWhenChecked,
  onClick,
}: {
  clearsWhenChecked: boolean;
  onClick: () => void;
}) {
  return (
    <input
      type="radio"
      aria-label="Option"
      onClick={onClick}
      onKeyDown={event => clearableRadioSpace(event, clearsWhenChecked)}
    />
  );
}

describe('clearableRadioSpace', () => {
  it('Space on a radio that clears sends one click and takes the key', () => {
    const onClick = vi.fn();
    render(<Radio clearsWhenChecked onClick={onClick} />);
    const radio = screen.getByRole('radio');
    const notCancelled = fireEvent.keyDown(radio, {key: ' '});
    expect(notCancelled).toBe(false);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('takes a held Space’s repeats, with no click, whether or not the radio clears', () => {
    for (const clearsWhenChecked of [true, false]) {
      const onClick = vi.fn();
      const {unmount} = render(
        <Radio clearsWhenChecked={clearsWhenChecked} onClick={onClick} />,
      );
      const notCancelled = fireEvent.keyDown(screen.getByRole('radio'), {
        key: ' ',
        repeat: true,
      });
      expect(notCancelled).toBe(false);
      expect(onClick).not.toHaveBeenCalled();
      unmount();
    }
  });

  it('leaves Space on a radio that does not clear, and other keys, to the browser', () => {
    const onClick = vi.fn();
    render(<Radio clearsWhenChecked={false} onClick={onClick} />);
    const radio = screen.getByRole('radio');
    expect(fireEvent.keyDown(radio, {key: ' '})).toBe(true);
    expect(fireEvent.keyDown(radio, {key: 'Enter'})).toBe(true);
    expect(onClick).not.toHaveBeenCalled();
  });
});
