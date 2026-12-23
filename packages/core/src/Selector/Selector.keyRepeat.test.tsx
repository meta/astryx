// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file Selector.keyRepeat.test.tsx
 * @input Uses Selector, Testing Library
 * @output Tests that a held Enter or Space acts once: its auto-repeats
 *   neither pick, reopen, nor clear again, while a fresh press still does
 *   and held arrows keep moving the highlight
 * @position Colocated behavior test for Selector keyboard activation
 */

import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import {Selector} from './Selector';

const OPTIONS = ['Apple', 'Banana', 'Cherry'];
const h = {hidden: true} as const;

function press(control: HTMLElement, key: string, repeat = false) {
  fireEvent.keyDown(control, {key, repeat});
}

describe('Selector: a held activation key acts once', () => {
  it('held Enter on the closed trigger opens once and picks nothing', () => {
    const onChange = vi.fn();
    render(
      <Selector
        label="Fruit"
        options={OPTIONS}
        value={null}
        onChange={onChange}
      />,
    );
    const trigger = screen.getByRole('combobox');
    trigger.focus();
    press(trigger, 'Enter');
    press(trigger, 'Enter', true);
    press(trigger, 'Enter', true);
    press(trigger, 'Enter', true);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(onChange).not.toHaveBeenCalled();

    // A fresh press still picks, and the repeats of that held press do not
    // reopen the list it just closed.
    press(trigger, 'Enter');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenCalledWith('Apple');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    press(trigger, 'Enter', true);
    press(trigger, 'Enter', true);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('held Space on the closed trigger opens once and picks nothing', () => {
    const onChange = vi.fn();
    render(
      <Selector
        label="Fruit"
        options={OPTIONS}
        value={null}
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
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    press(trigger, ' ', true);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('held Enter in the search input picks once and does not reopen', () => {
    const onChange = vi.fn();
    render(
      <Selector
        label="Fruit"
        options={OPTIONS}
        value={null}
        onChange={onChange}
        hasSearch
      />,
    );
    fireEvent.click(screen.getByRole('button', {name: /^Fruit\b/}));
    const search = screen.getByRole('combobox', {
      name: 'Search options',
      ...h,
    });
    press(search, 'ArrowDown');
    // A repeat with no fresh press behind it in this input picks nothing.
    press(search, 'Enter', true);
    expect(onChange).not.toHaveBeenCalled();

    press(search, 'Enter');
    expect(onChange).toHaveBeenCalledTimes(1);
    // Picking returns focus to the trigger, so the held key's repeats land
    // there; they must not reopen the list.
    const trigger = screen.getByRole('button', {name: /^Fruit\b/});
    press(trigger, 'Enter', true);
    press(trigger, 'Enter', true);
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
  });

  it('held Delete on the closed trigger clears once', () => {
    const onChange = vi.fn();
    render(
      <Selector
        label="Fruit"
        options={OPTIONS}
        value="Banana"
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
    expect(onChange).toHaveBeenCalledWith(null);
  });

  it('held ArrowDown keeps moving the highlight', () => {
    render(
      <Selector
        label="Fruit"
        options={OPTIONS}
        value={null}
        onChange={() => {}}
      />,
    );
    const trigger = screen.getByRole('combobox');
    trigger.focus();
    press(trigger, 'Enter');
    const first = trigger.getAttribute('aria-activedescendant');
    press(trigger, 'ArrowDown', true);
    const second = trigger.getAttribute('aria-activedescendant');
    press(trigger, 'ArrowDown', true);
    const third = trigger.getAttribute('aria-activedescendant');
    expect(first).not.toBe(second);
    expect(second).not.toBe(third);
  });
});
