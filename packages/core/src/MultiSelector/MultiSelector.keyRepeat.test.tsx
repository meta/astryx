// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file MultiSelector.keyRepeat.test.tsx
 * @input Uses MultiSelector, Testing Library
 * @output Tests that a held Enter or Space acts once: its auto-repeats
 *   neither toggle, fire an option action, nor create again, while a
 *   fresh press still does
 * @position Colocated behavior test for MultiSelector keyboard activation
 */

import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MultiSelector} from './MultiSelector';

const OPTIONS = ['Apple', 'Banana', 'Cherry'];
const h = {hidden: true} as const;

function press(control: HTMLElement, key: string, repeat = false) {
  fireEvent.keyDown(control, {key, repeat});
}

describe('MultiSelector: a held activation key acts once', () => {
  it('held Enter on the closed trigger opens once and toggles nothing', () => {
    const onChange = vi.fn();
    render(
      <MultiSelector
        label="Fruit"
        options={OPTIONS}
        value={[]}
        onChange={onChange}
      />,
    );
    const trigger = screen.getByRole('combobox');
    trigger.focus();
    press(trigger, 'Enter');
    press(trigger, 'Enter', true);
    press(trigger, 'Enter', true);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(onChange).not.toHaveBeenCalled();

    // A fresh press still toggles, and its repeats do not toggle back.
    press(trigger, 'Enter');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['Apple']);
    press(trigger, 'Enter', true);
    press(trigger, 'Enter', true);
    expect(onChange).toHaveBeenCalledTimes(1);

    // Another fresh press toggles again.
    press(trigger, 'Enter');
    expect(onChange).toHaveBeenCalledTimes(2);
  });

  it('held Space toggles the highlighted option once', () => {
    const onChange = vi.fn();
    render(
      <MultiSelector
        label="Fruit"
        options={OPTIONS}
        value={[]}
        onChange={onChange}
      />,
    );
    const trigger = screen.getByRole('combobox');
    trigger.focus();
    press(trigger, ' ');
    press(trigger, ' ', true);
    press(trigger, ' ', true);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(onChange).not.toHaveBeenCalled();

    press(trigger, ' ');
    press(trigger, ' ', true);
    press(trigger, ' ', true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['Apple']);
  });

  it('held Enter on an action cell fires the action once', () => {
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
    const trigger = screen.getByRole('combobox');
    trigger.focus();
    press(trigger, 'Enter');
    press(trigger, 'ArrowRight');
    press(trigger, 'Enter');
    press(trigger, 'Enter', true);
    press(trigger, 'Enter', true);
    expect(edit).toHaveBeenCalledTimes(1);
    expect(onChange).not.toHaveBeenCalled();

    press(trigger, 'Enter');
    expect(edit).toHaveBeenCalledTimes(2);
  });

  it('held Enter in the search input creates once', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(
      <MultiSelector
        label="Labels"
        options={['Bug', 'Feature']}
        value={[]}
        onChange={onChange}
        hasSearch
        hasCreate
      />,
    );
    await user.click(screen.getByRole('button', {name: 'Labels'}));
    const search = screen.getByRole('combobox', h);
    await user.type(search, 'Urgent');
    // A repeat of a press that began elsewhere creates nothing.
    press(search, 'Enter', true);
    expect(onChange).not.toHaveBeenCalled();
    press(search, 'Enter');
    press(search, 'Enter', true);
    press(search, 'Enter', true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith(['Urgent'], {
      type: 'create',
      query: 'Urgent',
    });
  });

  it('held Delete on the closed trigger clears once', () => {
    const onChange = vi.fn();
    render(
      <MultiSelector
        label="Fruit"
        options={OPTIONS}
        value={['Apple']}
        onChange={onChange}
        hasClear
      />,
    );
    const trigger = screen.getByRole('combobox');
    trigger.focus();
    press(trigger, 'Delete');
    press(trigger, 'Delete', true);
    press(trigger, 'Delete', true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith([]);
  });
});
