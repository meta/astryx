// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file MultiSelector.heldKey.test.tsx
 * @input Uses MultiSelector, Testing Library
 * @output Tests that a held Enter or Space acts once: its auto-repeat does not
 *   toggle an option or fire its action again
 * @position Colocated behavior test for MultiSelector keyboard activation
 */

import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {useState} from 'react';
import {MultiSelector} from './MultiSelector';

function Host({onChange}: {onChange: (value: string[]) => void}) {
  const [value, setValue] = useState<string[]>([]);
  return (
    <MultiSelector
      label="Levels"
      options={['Easy', 'Hard', 'Expert']}
      value={value}
      onChange={next => {
        setValue(next);
        onChange(next);
      }}
    />
  );
}

function holdKey(key: string, repeats: number) {
  for (let i = 0; i < repeats; i++) {
    fireEvent.keyDown(document.activeElement!, {key, repeat: true});
  }
}

describe('MultiSelector: a held key acts once', () => {
  it.each(['Enter', ' '])(
    'a held %j that opens the list toggles nothing',
    key => {
      const onChange = vi.fn();
      render(<Host onChange={onChange} />);
      const trigger = screen.getByRole('combobox');
      trigger.focus();
      fireEvent.keyDown(trigger, {key});
      holdKey(key, 3);
      expect(trigger).toHaveAttribute('aria-expanded', 'true');
      expect(onChange).not.toHaveBeenCalled();
    },
  );

  it('a held Enter on an option toggles it once', () => {
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    const trigger = screen.getByRole('combobox');
    trigger.focus();
    fireEvent.keyDown(trigger, {key: 'ArrowDown'});
    fireEvent.keyDown(trigger, {key: 'ArrowDown'});
    fireEvent.keyDown(trigger, {key: 'Enter'});
    holdKey('Enter', 3);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(['Hard']);
  });
  it('a held Enter on an option action fires the action once', () => {
    const edit = vi.fn();
    const onChange = vi.fn();
    render(
      <MultiSelector
        label="Labels"
        options={[
          {
            value: 'bug',
            label: 'Bug',
            action: (
              <button
                type="button"
                onClick={() => {
                  edit('bug');
                }}>
                Edit Bug
              </button>
            ),
          },
          {value: 'feature', label: 'Feature'},
        ]}
        value={[]}
        onChange={onChange}
      />,
    );
    const trigger = screen.getByRole('combobox', {name: 'Labels'});
    trigger.focus();
    fireEvent.keyDown(trigger, {key: 'ArrowDown'});
    fireEvent.keyDown(trigger, {key: 'ArrowRight'});
    fireEvent.keyDown(trigger, {key: 'Enter'});
    holdKey('Enter', 3);
    expect(edit).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();
  });
});
