// Copyright (c) Meta Platforms, Inc. and affiliates.

/**
 * @file MultiSelector.keyRepeat.test.tsx
 * @input Uses MultiSelector, Testing Library
 * @output Tests that Enter in the search field creates a typed option once:
 *   a repeat of a press that began elsewhere, and the auto-repeats of a held
 *   Enter, create nothing
 * @position Colocated behavior test for MultiSelector keyboard activation
 */

import {describe, it, expect, vi} from 'vitest';
import {render, screen, fireEvent} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MultiSelector} from './MultiSelector';

const h = {hidden: true} as const;

function press(control: HTMLElement, key: string, repeat = false) {
  fireEvent.keyDown(control, {key, repeat});
}

describe('MultiSelector: a held Enter creates once', () => {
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
});
