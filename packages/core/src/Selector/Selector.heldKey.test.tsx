// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Selector.heldKey.test.tsx
 * @input Uses Selector, Testing Library
 * @output Tests that a held Enter or Space acts once: its auto-repeat neither
 *   picks an option nor closes or reopens the list
 * @position Colocated behavior test for Selector keyboard activation
 */

import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {Selector} from './Selector';

const OPTIONS = ['Easy', 'Hard', 'Expert'];

function renderSelector(onChange = vi.fn()) {
  render(
    <Selector
      label="Level"
      options={OPTIONS}
      value="Hard"
      onChange={onChange}
    />,
  );
  const trigger = screen.getByRole('combobox');
  trigger.focus();
  return trigger;
}

function holdKey(key: string, repeats: number) {
  for (let i = 0; i < repeats; i++) {
    fireEvent.keyDown(document.activeElement!, {key, repeat: true});
  }
}

describe('Selector: a held key acts once', () => {
  it.each(['Enter', ' '])(
    'a held %j that opens the list leaves it open with nothing picked',
    key => {
      const onChange = vi.fn();
      const trigger = renderSelector(onChange);
      fireEvent.keyDown(trigger, {key});
      holdKey(key, 3);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it('a held Enter on an option picks it once and leaves the list closed', () => {
    const onChange = vi.fn();
    const trigger = renderSelector(onChange);
    fireEvent.keyDown(trigger, {key: 'ArrowDown'});
    fireEvent.keyDown(trigger, {key: 'ArrowDown'});
    fireEvent.keyDown(trigger, {key: 'Enter'});
    holdKey('Enter', 3);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('Expert');
  });

  it('a held Enter in the search input picks the highlighted option once', () => {
    const onChange = vi.fn();
    render(
      <Selector
        label="Level"
        options={OPTIONS}
        value="Hard"
        onChange={onChange}
        hasSearch
      />,
    );
    const trigger = screen.getByRole('button', {name: /^Level\b/});
    trigger.focus();
    fireEvent.keyDown(trigger, {key: 'Enter'});
    const search = screen.getByRole('combobox', {hidden: true});
    search.focus();
    fireEvent.keyDown(search, {key: 'ArrowDown'});
    fireEvent.keyDown(search, {key: 'Enter'});
    holdKey('Enter', 3);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('Easy');
  });
});
